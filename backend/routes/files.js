const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const { spawn } = require('child_process');
const { ZipArchive } = require('archiver');
const db = require('../database/database');
const { createOpaqueToken, hashToken } = require('../utils/tokens');
const { hashPassword, verifyPassword } = require('../utils/auth');

const router = express.Router();

const storageDir = process.env.STORAGE_BASE_DIR && process.env.STORAGE_BASE_DIR.trim()
    ? path.resolve(process.env.STORAGE_BASE_DIR.trim())
    : path.resolve(__dirname, '..', 'storage');
const stagingDir = path.join(storageDir, '.uploads');
const moviesDir = path.join(storageDir, 'Movies');
// Environment variable MAX_UPLOAD_FILE_SIZE_BYTES controls the max file size.
// Set to 0, '0', or leave unset to allow unlimited file sizes for huge uploads.
const configuredUploadLimit = process.env.MAX_UPLOAD_FILE_SIZE_BYTES !== undefined && process.env.MAX_UPLOAD_FILE_SIZE_BYTES !== ''
    ? Number(process.env.MAX_UPLOAD_FILE_SIZE_BYTES)
    : NaN;
const MAX_UPLOAD_FILE_SIZE = Number.isFinite(configuredUploadLimit) && configuredUploadLimit > 0
    ? configuredUploadLimit
    : Infinity;
const MAX_UPLOAD_FILES = 100;
const PAGE_SIZE = 50;
const DOWNLOAD_TICKET_TTL_MS = 5 * 60 * 1000;
const GUEST_MOVIE_TICKET_TTL_MS = 15 * 60 * 1000;
const LARGE_VIDEO_SIZE = 500 * 1024 * 1024;
const VIDEO_EXTENSIONS = new Set(['.mp4', '.mkv', '.avi', '.mov', '.m4v', '.webm', '.mpeg', '.mpg']);

function optimizeLargeVideo(filePath) {
    const extension = path.extname(filePath).toLowerCase();
    if (!VIDEO_EXTENSIONS.has(extension) || fs.statSync(filePath).size < LARGE_VIDEO_SIZE) return;

    const outputPath = `${filePath}.tv.mp4`;
    const ffmpeg = spawn('ffmpeg', [
        '-y', '-i', filePath,
        '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '23',
        '-c:a', 'aac', '-b:a', '128k',
        '-movflags', '+faststart', outputPath
    ]);

    ffmpeg.on('error', (error) => {
        if (error.code !== 'ENOENT') console.error(`FFmpeg could not process ${filePath}:`, error.message);
    });
    ffmpeg.on('close', (code) => {
        if (code !== 0) {
            if (fs.existsSync(outputPath)) fs.rmSync(outputPath, { force: true });
            console.error(`FFmpeg exited with code ${code} for ${filePath}`);
        }
    });
}

function getFileType(filename) {
    const extension = path.extname(filename).slice(1).toUpperCase();
    return extension || 'Unknown';
}

if (!fs.existsSync(storageDir)) {
    fs.mkdirSync(storageDir, { recursive: true });
}
fs.mkdirSync(stagingDir, { recursive: true });
if (!fs.existsSync(moviesDir)) {
    fs.mkdirSync(moviesDir, { recursive: true });
}

function getStorageStats() {
    const stat = fs.statfsSync(storageDir);
    const total = stat.blocks * stat.bsize;
    const free = stat.bavail * stat.bsize;
    const used = total - free;
    return { total, free, used };
}

function resolveStorageDirectory(relativePath = '') {
    if (typeof relativePath !== 'string') {
        return null;
    }

    const segments = relativePath ? relativePath.split('/') : [];
    if (segments.some((segment) =>
        !segment || segment === '.' || segment === '..' || segment === '.uploads' || segment.includes('\\') || segment.includes('\0')
    )) {
        return null;
    }

    const resolvedPath = path.resolve(storageDir, ...segments);
    if (resolvedPath !== storageDir && !resolvedPath.startsWith(`${storageDir}${path.sep}`)) {
        return null;
    }
    if (!fs.existsSync(resolvedPath) || !fs.statSync(resolvedPath).isDirectory()) {
        return null;
    }

    const realStorageDir = fs.realpathSync(storageDir);
    const realPath = fs.realpathSync(resolvedPath);
    if (realPath !== realStorageDir && !realPath.startsWith(`${realStorageDir}${path.sep}`)) {
        return null;
    }
    return resolvedPath;
}

function resolveStorageFile(relativePath) {
    if (typeof relativePath !== 'string' || !relativePath) {
        return null;
    }

    const segments = relativePath.split('/');
    if (segments.some((segment) =>
        !segment || segment === '.' || segment === '..' || segment === '.uploads' || segment.includes('\\') || segment.includes('\0')
    )) {
        return null;
    }

    const resolvedPath = path.resolve(storageDir, ...segments);
    if (!resolvedPath.startsWith(`${storageDir}${path.sep}`) || !fs.existsSync(resolvedPath)) {
        return null;
    }

    const realStorageDir = fs.realpathSync(storageDir);
    const realPath = fs.realpathSync(resolvedPath);
    if (!realPath.startsWith(`${realStorageDir}${path.sep}`) || !fs.statSync(realPath).isFile()) {
        return null;
    }
    return resolvedPath;
}

const upload = multer({
    storage: multer.diskStorage({
        destination(req, _file, callback) {
            if (!req.uploadStagingDir) req.uploadStagingDir = fs.mkdtempSync(path.join(stagingDir, 'batch-'));
            callback(null, req.uploadStagingDir);
        },
        filename(_req, _file, callback) {
            callback(null, crypto.randomUUID());
        },
    }),
    limits: {
        fileSize: Number.isFinite(MAX_UPLOAD_FILE_SIZE) ? MAX_UPLOAD_FILE_SIZE : Infinity,
        files: MAX_UPLOAD_FILES,
    }
});

function cleanupStaging(req) {
    if (req.uploadStagingDir) fs.rmSync(req.uploadStagingDir, { recursive: true, force: true });
}

function getSafeFilePath(filename) {
    const safeName = path.basename(filename);
    const resolvedPath = path.resolve(storageDir, safeName);
    if (!resolvedPath.startsWith(storageDir)) {
        return null;
    }
    return { safeName, resolvedPath };
}

// Helpers for file ownership and role-based access
function isUserAdmin(user) {
    return Boolean(user && user.role === 'administrator');
}

function getUserOwnedPathSet(userId) {
    const rows = db.prepare('SELECT path FROM file_ownership WHERE user_id = ?').all(userId);
    return new Set(rows.map((r) => r.path));
}

function getUserAccessiblePathSet(userId) {
    const ownedRows = db.prepare('SELECT path FROM file_ownership WHERE user_id = ?').all(userId);
    const sharedRows = db.prepare(`
        SELECT path FROM file_shares
        WHERE shared_with_user_id = ? OR shared_with_user_id IS NULL
    `).all(userId);
    const set = new Set(ownedRows.map((r) => r.path));
    for (const r of sharedRows) {
        set.add(r.path);
    }
    return set;
}

function isPathSharedWithUser(userId, relPath) {
    if (!relPath) return false;
    const segments = relPath.split('/');
    const pathsToCheck = [];
    let current = '';
    for (const segment of segments) {
        current = current ? `${current}/${segment}` : segment;
        pathsToCheck.push(current);
    }
    const placeholders = pathsToCheck.map(() => '?').join(',');
    const share = db.prepare(`
        SELECT id FROM file_shares
        WHERE path IN (${placeholders})
          AND (shared_with_user_id = ? OR shared_with_user_id IS NULL)
        LIMIT 1
    `).get(...pathsToCheck, userId);
    return Boolean(share);
}

function getOwnershipDetailsMap(paths) {
    if (!paths || paths.length === 0) return new Map();
    const placeholders = paths.map(() => '?').join(',');
    const rows = db.prepare(`
        SELECT fo.path, fo.user_id, fo.type,
               u.username, u.name,
               fm.first_name, fm.last_name
        FROM file_ownership fo
        JOIN users u ON fo.user_id = u.id
        LEFT JOIN family_members fm ON fm.user_id = u.id
        WHERE fo.path IN (${placeholders})
    `).all(...paths);

    const map = new Map();
    for (const row of rows) {
        const fullName = [row.first_name, row.last_name].filter(Boolean).join(' ').trim();
        map.set(row.path, {
            id: row.user_id,
            username: row.username,
            name: fullName || row.name || row.username,
            type: row.type
        });
    }
    return map;
}

function checkItemAccess(user, relPath, type = null) {
    if (!user) return false;
    if (isUserAdmin(user)) return true;
    if (!relPath) return true; // root storage is accessible
    let query = 'SELECT user_id FROM file_ownership WHERE path = ?';
    const params = [relPath];
    if (type) {
        query += ' AND type = ?';
        params.push(type);
    }
    const record = db.prepare(query).get(...params);
    if (record && record.user_id === user.id) return true;

    return isPathSharedWithUser(user.id, relPath);
}

// GET /api/files/browse?folder= - List files and folders at a storage path
router.get('/browse', (req, res) => {
    const currentFolder = req.query.folder || '';
    const directory = resolveStorageDirectory(currentFolder);
    if (!directory) {
        return res.status(404).json({ message: 'Folder not found.' });
    }

    const isMoviesArea = currentFolder === 'Movies' || currentFolder.startsWith('Movies/');
    if (currentFolder && !isMoviesArea && !checkItemAccess(req.user, currentFolder, 'folder')) {
        return res.status(403).json({ message: 'You do not have permission to view this folder.' });
    }

    try {
        const lockRows = db.prepare('SELECT path FROM locks').all();
        const lockedPaths = new Set(lockRows.map((r) => r.path));

        const isAdmin = isUserAdmin(req.user);
        const accessiblePaths = isAdmin ? null : getUserAccessiblePathSet(req.user.id);
        const isParentShared = !isAdmin && currentFolder && (isMoviesArea || isPathSharedWithUser(req.user.id, currentFolder));

        const entries = fs.readdirSync(directory, { withFileTypes: true });
        let matchingFiles = entries
            .filter((entry) => entry.isFile())
            .map((entry) => {
                const filePath = path.join(directory, entry.name);
                const stats = fs.statSync(filePath);
                const relativePath = currentFolder ? `${currentFolder}/${entry.name}` : entry.name;
                return {
                    name: entry.name,
                    type: getFileType(entry.name),
                    path: relativePath,
                    size: stats.size,
                    created_at: stats.birthtime,
                    updated_at: stats.mtime,
                    url: `/api/files/item?path=${encodeURIComponent(relativePath)}`,
                    isLocked: lockedPaths.has(relativePath)
                };
            });

        // Filter files by ownership or share if normal family member
        if (!isAdmin && !isParentShared) {
            matchingFiles = matchingFiles.filter((file) => accessiblePaths.has(file.path));
        }

        matchingFiles = matchingFiles
            .filter((file) => !req.query.search || file.name.toLowerCase().includes(String(req.query.search).toLowerCase()))
            .filter((file) => {
                const format = String(req.query.format || '').toLowerCase();
                if (!format) return true;
                const extension = path.extname(file.name).slice(1).toLowerCase();
                const formatExtensions = {
                    image: ['png', 'jpg', 'jpeg', 'gif', 'webp', 'bmp', 'svg', 'tif', 'tiff', 'heic'],
                    pdf: ['pdf'],
                    word: ['doc', 'docx', 'odt', 'rtf'],
                    powerpoint: ['ppt', 'pptx', 'odp'],
                    video: ['mp4', 'webm', 'ogg', 'mov', 'm4v', 'avi'],
                };
                if (format === 'other') return !Object.values(formatExtensions).flat().includes(extension);
                return formatExtensions[format]?.includes(extension) ?? true;
            })
            .sort((a, b) => {
                const sizeOrder = String(req.query.sizeOrder || 'recent');
                if (sizeOrder === 'largest') return b.size - a.size || a.name.localeCompare(b.name);
                if (sizeOrder === 'smallest') return a.size - b.size || a.name.localeCompare(b.name);
                return new Date(b.updated_at) - new Date(a.updated_at) || a.name.localeCompare(b.name);
            });

        const parsedPage = Number.parseInt(req.query.page, 10);
        const requestedPage = Number.isSafeInteger(parsedPage) && parsedPage > 0 ? parsedPage : 1;
        const parsedPageSize = Number.parseInt(req.query.pageSize, 10);
        const pageSize = Number.isSafeInteger(parsedPageSize) && parsedPageSize > 0
            ? Math.min(parsedPageSize, PAGE_SIZE)
            : PAGE_SIZE;
        const total = matchingFiles.length;
        const totalPages = Math.ceil(total / pageSize);
        const page = Math.min(requestedPage, Math.max(1, totalPages));
        const files = matchingFiles.slice((page - 1) * pageSize, page * pageSize);

        let folders = entries
            .filter((entry) => entry.isDirectory() && entry.name !== '.uploads')
            .map((entry) => {
                const folderPath = currentFolder ? `${currentFolder}/${entry.name}` : entry.name;
                return {
                    name: entry.name,
                    path: folderPath,
                    isLocked: lockedPaths.has(folderPath)
                };
            });

        // Filter folders by ownership or share if normal family member
        if (!isAdmin && !isParentShared) {
            folders = folders.filter((folder) => accessiblePaths.has(folder.path));
        }

        folders.sort((a, b) => a.name.localeCompare(b.name));

        // Attach uploader ownership and share details to files and folders
        const allPathsToLookup = [...files.map((f) => f.path), ...folders.map((f) => f.path)];
        const ownershipMap = getOwnershipDetailsMap(allPathsToLookup);

        const sharedRows = db.prepare('SELECT DISTINCT path FROM file_shares').all();
        const sharedPathSet = new Set(sharedRows.map((r) => r.path));

        for (const file of files) {
            file.uploader = ownershipMap.get(file.path) || null;
            file.isShared = sharedPathSet.has(file.path);
        }
        for (const folder of folders) {
            folder.uploader = ownershipMap.get(folder.path) || null;
            folder.isShared = sharedPathSet.has(folder.path);
        }

        let storage = null;
        try {
            storage = getStorageStats();
        } catch {
            // Ignore if statfs is unavailable
        }

        res.json({
            files,
            folders,
            pagination: { page, pageSize, total, totalPages },
            storage,
        });
    } catch (err) {
        res.status(500).json({ message: `Failed to read storage directory: ${err.message}` });
    }
});

// GET /api/files/storage-info - Get storage space information
router.get('/storage-info', (_req, res) => {
    try {
        const stats = getStorageStats();
        res.json(stats);
    } catch (err) {
        res.status(500).json({ message: `Failed to get storage info: ${err.message}` });
    }
});

// GET /api/files/storage - Alias for storage-info
router.get('/storage', (_req, res) => {
    try {
        const stats = getStorageStats();
        res.json(stats);
    } catch (err) {
        res.status(500).json({ message: `Failed to get storage info: ${err.message}` });
    }
});

// GET /api/files - Keep the original root-level file listing for existing clients
router.get('/', (req, res) => {
    try {
        const isAdmin = isUserAdmin(req.user);
        const ownedPaths = isAdmin ? null : getUserOwnedPathSet(req.user.id);

        let files = fs.readdirSync(storageDir, { withFileTypes: true })
            .filter((entry) => entry.isFile())
            .map((entry) => {
                const filePath = path.join(storageDir, entry.name);
                const stats = fs.statSync(filePath);
                return {
                    name: entry.name,
                    type: getFileType(entry.name),
                    size: stats.size,
                    created_at: stats.birthtime,
                    updated_at: stats.mtime,
                    url: `/api/files/${encodeURIComponent(entry.name)}`
                };
            });

        if (!isAdmin) {
            files = files.filter((file) => ownedPaths.has(file.name));
        }

        files.sort((a, b) => b.updated_at - a.updated_at);

        const ownershipMap = getOwnershipDetailsMap(files.map((f) => f.name));
        for (const file of files) {
            file.uploader = ownershipMap.get(file.name) || null;
        }

        res.json(files);
    } catch (err) {
        res.status(500).json({ message: `Failed to read storage directory: ${err.message}` });
    }
});

// GET /api/files/folders - Get all available folders recursively
router.get('/folders', (req, res) => {
    try {
        const lockRows = db.prepare('SELECT path FROM locks WHERE type = ?').all('folder');
        const lockedPaths = new Set(lockRows.map((r) => r.path));

        const isAdmin = isUserAdmin(req.user);
        const accessiblePaths = isAdmin ? null : getUserAccessiblePathSet(req.user.id);

        function scanDirectories(dir, relativePath = '') {
            const entries = fs.readdirSync(dir, { withFileTypes: true });
            const list = [];
            for (const entry of entries) {
                if (entry.isDirectory() && entry.name !== '.uploads') {
                    const folderPath = relativePath ? `${relativePath}/${entry.name}` : entry.name;
                    if (isAdmin || accessiblePaths.has(folderPath) || isPathSharedWithUser(req.user.id, folderPath)) {
                        list.push({
                            name: entry.name,
                            path: folderPath,
                            isLocked: lockedPaths.has(folderPath),
                        });
                        const fullSubPath = path.join(dir, entry.name);
                        list.push(...scanDirectories(fullSubPath, folderPath));
                    }
                }
            }
            return list;
        }

        const folders = [
            { name: 'Storage', path: '', isLocked: false, isRoot: true },
            ...scanDirectories(storageDir)
        ];

        res.json(folders);
    } catch (err) {
        res.status(500).json({ message: `Failed to read folders: ${err.message}` });
    }
});

// GET /api/files/shared - List shared files and folders for current user
router.get('/shared', (req, res) => {
    try {
        const currentFolder = typeof req.query.folder === 'string' ? req.query.folder.trim() : '';
        const search = typeof req.query.search === 'string' ? req.query.search.toLowerCase() : '';
        const filter = typeof req.query.filter === 'string' ? req.query.filter : 'all'; // 'all', 'with_me', 'by_me'

        const lockRows = db.prepare('SELECT path FROM locks').all();
        const lockedPaths = new Set(lockRows.map((r) => r.path));

        if (currentFolder) {
            // User is browsing inside a shared folder
            if (!checkItemAccess(req.user, currentFolder, 'folder')) {
                return res.status(403).json({ message: 'Access denied to this shared folder.' });
            }
            const directory = resolveStorageDirectory(currentFolder);
            if (!directory) return res.status(404).json({ message: 'Folder not found.' });

            const entries = fs.readdirSync(directory, { withFileTypes: true });
            const files = entries
                .filter((e) => e.isFile())
                .filter((e) => !search || e.name.toLowerCase().includes(search))
                .map((e) => {
                    const filePath = path.join(directory, e.name);
                    const stats = fs.statSync(filePath);
                    const relativePath = `${currentFolder}/${e.name}`;
                    return {
                        name: e.name,
                        type: getFileType(e.name),
                        path: relativePath,
                        size: stats.size,
                        updated_at: stats.mtime,
                        url: `/api/files/item?path=${encodeURIComponent(relativePath)}`,
                        isLocked: lockedPaths.has(relativePath)
                    };
                });

            const folders = entries
                .filter((e) => e.isDirectory() && e.name !== '.uploads')
                .filter((e) => !search || e.name.toLowerCase().includes(search))
                .map((e) => {
                    const folderPath = `${currentFolder}/${e.name}`;
                    return {
                        name: e.name,
                        path: folderPath,
                        isLocked: lockedPaths.has(folderPath)
                    };
                });

            const allPaths = [...files.map((f) => f.path), ...folders.map((f) => f.path)];
            const ownershipMap = getOwnershipDetailsMap(allPaths);
            for (const f of files) f.uploader = ownershipMap.get(f.path) || null;
            for (const f of folders) f.uploader = ownershipMap.get(f.path) || null;

            return res.json({
                currentFolder,
                folders,
                files,
                total: files.length + folders.length
            });
        }

        // Root level of Shared section
        let query = `
            SELECT fs.id, fs.path, fs.type, fs.owner_id, fs.shared_with_user_id, fs.permission, fs.created_at,
                   u.username AS owner_username, u.name AS owner_name,
                   fm.first_name AS owner_first_name, fm.last_name AS owner_last_name
            FROM file_shares fs
            JOIN users u ON fs.owner_id = u.id
            LEFT JOIN family_members fm ON fm.user_id = u.id
        `;
        const params = [];

        if (filter === 'by_me') {
            query += ' WHERE fs.owner_id = ?';
            params.push(req.user.id);
        } else if (filter === 'with_me') {
            query += ' WHERE (fs.shared_with_user_id = ? OR fs.shared_with_user_id IS NULL) AND fs.owner_id != ?';
            params.push(req.user.id, req.user.id);
        } else {
            // 'all'
            if (!isUserAdmin(req.user)) {
                query += ' WHERE (fs.shared_with_user_id = ? OR fs.shared_with_user_id IS NULL OR fs.owner_id = ?)';
                params.push(req.user.id, req.user.id);
            }
        }

        query += ' ORDER BY fs.created_at DESC';
        const rows = db.prepare(query).all(...params);

        // Group by distinct path
        const pathMap = new Map();
        for (const row of rows) {
            if (!pathMap.has(row.path)) {
                pathMap.set(row.path, {
                    path: row.path,
                    type: row.type,
                    owner_id: row.owner_id,
                    owner: {
                        id: row.owner_id,
                        username: row.owner_username,
                        name: [row.owner_first_name, row.owner_last_name].filter(Boolean).join(' ').trim() || row.owner_name || row.owner_username
                    },
                    isOwnedByMe: row.owner_id === req.user.id,
                    sharedWithAll: row.shared_with_user_id === null,
                    shareCount: 1,
                    shares: [row]
                });
            } else {
                const existing = pathMap.get(row.path);
                existing.shareCount += 1;
                if (row.shared_with_user_id === null) existing.sharedWithAll = true;
                existing.shares.push(row);
            }
        }

        const folders = [];
        const files = [];

        for (const item of pathMap.values()) {
            const itemName = path.basename(item.path);
            if (search && !itemName.toLowerCase().includes(search)) continue;

            if (item.type === 'folder') {
                const resolved = resolveStorageDirectory(item.path);
                if (!resolved) continue;
                folders.push({
                    name: itemName,
                    path: item.path,
                    isLocked: lockedPaths.has(item.path),
                    uploader: item.owner,
                    sharedBy: item.owner,
                    isOwnedByMe: item.isOwnedByMe,
                    sharedWithAll: item.sharedWithAll,
                    shareCount: item.shareCount
                });
            } else {
                const resolved = resolveStorageFile(item.path);
                if (!resolved) continue;
                const stats = fs.statSync(resolved);
                files.push({
                    name: itemName,
                    type: getFileType(itemName),
                    path: item.path,
                    size: stats.size,
                    updated_at: stats.mtime,
                    url: `/api/files/item?path=${encodeURIComponent(item.path)}`,
                    isLocked: lockedPaths.has(item.path),
                    uploader: item.owner,
                    sharedBy: item.owner,
                    isOwnedByMe: item.isOwnedByMe,
                    sharedWithAll: item.sharedWithAll,
                    shareCount: item.shareCount
                });
            }
        }

        folders.sort((a, b) => a.name.localeCompare(b.name));
        files.sort((a, b) => new Date(b.updated_at) - new Date(a.updated_at));

        res.json({
            currentFolder: '',
            folders,
            files,
            total: folders.length + files.length
        });
    } catch (err) {
        res.status(500).json({ message: `Failed to load shared items: ${err.message}` });
    }
});

// GET /api/files/share-info?path= - Get share status of a file or folder
router.get('/share-info', (req, res) => {
    const relPath = typeof req.query.path === 'string' ? req.query.path.trim() : '';
    if (!relPath) return res.status(400).json({ message: 'Path is required.' });

    const ownerRecord = db.prepare(`
        SELECT fo.user_id, u.username, u.name, fm.first_name, fm.last_name
        FROM file_ownership fo
        JOIN users u ON fo.user_id = u.id
        LEFT JOIN family_members fm ON fm.user_id = u.id
        WHERE fo.path = ?
    `).get(relPath);

    const isOwner = Boolean(
        isUserAdmin(req.user) ||
        (ownerRecord && ownerRecord.user_id === req.user.id) ||
        (!ownerRecord && isUserAdmin(req.user))
    );

    const ownerName = ownerRecord
        ? [ownerRecord.first_name, ownerRecord.last_name].filter(Boolean).join(' ').trim() || ownerRecord.name || ownerRecord.username
        : 'Family Admin';

    // Get all shares for this item
    const shareRows = db.prepare(`
        SELECT fs.id, fs.path, fs.type, fs.shared_with_user_id, fs.permission, fs.created_at,
               u.username, u.name, u.role,
               fm.first_name, fm.last_name
        FROM file_shares fs
        LEFT JOIN users u ON fs.shared_with_user_id = u.id
        LEFT JOIN family_members fm ON fm.user_id = u.id
        WHERE fs.path = ?
    `).all(relPath);

    const sharedWithAll = shareRows.some((s) => s.shared_with_user_id === null);
    const shares = shareRows
        .filter((s) => s.shared_with_user_id !== null)
        .map((s) => ({
            id: s.id,
            userId: s.shared_with_user_id,
            username: s.username,
            name: [s.first_name, s.last_name].filter(Boolean).join(' ').trim() || s.name || s.username,
            role: s.role,
            permission: s.permission,
            created_at: s.created_at
        }));

    res.json({
        path: relPath,
        isOwner,
        owner: ownerRecord ? { id: ownerRecord.user_id, username: ownerRecord.username, name: ownerName } : { id: 1, username: 'admin', name: 'Administrator' },
        sharedWithAll,
        shares
    });
});

// POST /api/files/share - Share file or folder
router.post('/share', (req, res) => {
    const { path: relPath, type, shareWith, permission = 'view' } = req.body;
    if (!relPath || typeof relPath !== 'string') {
        return res.status(400).json({ message: 'Path is required.' });
    }
    const itemType = type === 'folder' ? 'folder' : 'file';

    const ownerRecord = db.prepare('SELECT user_id FROM file_ownership WHERE path = ?').get(relPath);
    const isOwner = isUserAdmin(req.user) || (ownerRecord && ownerRecord.user_id === req.user.id) || !ownerRecord;
    if (!isOwner) {
        return res.status(403).json({ message: 'Only the owner or an administrator can share this item.' });
    }

    const ownerId = ownerRecord ? ownerRecord.user_id : req.user.id;

    if (shareWith === 'all') {
        const existing = db.prepare('SELECT id FROM file_shares WHERE path = ? AND shared_with_user_id IS NULL').get(relPath);
        if (!existing) {
            db.prepare(`
                INSERT INTO file_shares (path, type, owner_id, shared_with_user_id, permission)
                VALUES (?, ?, ?, NULL, ?)
            `).run(relPath, itemType, ownerId, permission);
        }
        return res.json({ message: 'Item shared with all family members.' });
    }

    const targetUserId = Number(shareWith);
    if (!Number.isSafeInteger(targetUserId) || targetUserId <= 0) {
        return res.status(400).json({ message: 'Valid target user ID is required.' });
    }
    if (targetUserId === req.user.id) {
        return res.status(400).json({ message: 'You cannot share an item with yourself.' });
    }

    const targetUser = db.prepare('SELECT id, username FROM users WHERE id = ?').get(targetUserId);
    if (!targetUser) {
        return res.status(404).json({ message: 'Target user not found.' });
    }

    const existing = db.prepare('SELECT id FROM file_shares WHERE path = ? AND shared_with_user_id = ?').get(relPath, targetUserId);
    if (existing) {
        db.prepare('UPDATE file_shares SET permission = ? WHERE id = ?').run(permission, existing.id);
    } else {
        db.prepare(`
            INSERT INTO file_shares (path, type, owner_id, shared_with_user_id, permission)
            VALUES (?, ?, ?, ?, ?)
        `).run(relPath, itemType, ownerId, targetUserId, permission);
    }

    res.json({ message: `Successfully shared with ${targetUser.username}.` });
});

// DELETE /api/files/share - Remove share
router.delete('/share', (req, res) => {
    const relPath = typeof req.query.path === 'string' ? req.query.path : req.body?.path;
    const shareId = req.query.shareId ? Number(req.query.shareId) : req.body?.shareId ? Number(req.body?.shareId) : null;
    const shareWith = req.query.shareWith !== undefined ? req.query.shareWith : req.body?.shareWith;

    if (!relPath) return res.status(400).json({ message: 'Path is required.' });

    const ownerRecord = db.prepare('SELECT user_id FROM file_ownership WHERE path = ?').get(relPath);
    const isOwner = isUserAdmin(req.user) || (ownerRecord && ownerRecord.user_id === req.user.id) || !ownerRecord;
    if (!isOwner) {
        return res.status(403).json({ message: 'Only the owner or an administrator can modify sharing settings.' });
    }

    if (shareId) {
        db.prepare('DELETE FROM file_shares WHERE id = ? AND path = ?').run(shareId, relPath);
    } else if (shareWith === 'all') {
        db.prepare('DELETE FROM file_shares WHERE path = ? AND shared_with_user_id IS NULL').run(relPath);
    } else if (shareWith !== undefined && Number.isSafeInteger(Number(shareWith))) {
        db.prepare('DELETE FROM file_shares WHERE path = ? AND shared_with_user_id = ?').run(relPath, Number(shareWith));
    } else {
        db.prepare('DELETE FROM file_shares WHERE path = ?').run(relPath);
    }

    res.json({ message: 'Share removed successfully.' });
});

// POST /api/files/folders - Create a folder inside the selected storage folder
router.post('/folders', (req, res) => {
    const name = typeof req.body.name === 'string' ? req.body.name.trim() : '';
    const parent = typeof req.body.parent === 'string' ? req.body.parent : '';
    const parentDirectory = resolveStorageDirectory(parent);

    if (
        !name ||
        name === '.' ||
        name === '..' ||
        name.includes('/') ||
        name.includes('\\') ||
        name.includes('\0')
    ) {
        return res.status(400).json({ message: 'Enter a valid folder name.' });
    }
    if (!parentDirectory) {
        return res.status(404).json({ message: 'Parent folder not found.' });
    }

    const isMoviesArea = parent === 'Movies' || parent.startsWith('Movies/');
    if (parent && !isMoviesArea && !checkItemAccess(req.user, parent, 'folder')) {
        return res.status(403).json({ message: 'You do not have permission to create a folder inside this folder.' });
    }

    const folderPath = path.join(parentDirectory, name);
    const newRelativePath = parent ? `${parent}/${name}` : name;
    try {
        fs.mkdirSync(folderPath);

        db.prepare(`
            INSERT INTO file_ownership (path, user_id, type)
            VALUES (?, ?, 'folder')
            ON CONFLICT(path) DO UPDATE SET user_id = excluded.user_id, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
        `).run(newRelativePath, req.user.id);

        res.status(201).json({
            message: 'Folder created successfully.',
            folder: {
                name,
                path: newRelativePath
            }
        });
    } catch (err) {
        if (err.code === 'EEXIST') {
            return res.status(409).json({ message: 'A folder with that name already exists.' });
        }
        res.status(500).json({ message: `Failed to create folder: ${err.message}` });
    }
});

// PATCH /api/files/folders - Rename a folder
router.patch('/folders', (req, res) => {
    const folder = typeof req.body.folder === 'string' ? req.body.folder : '';
    const name = typeof req.body.name === 'string' ? req.body.name.trim() : '';
    const sourceDirectory = resolveStorageDirectory(folder);
    const parent = folder.split('/').slice(0, -1).join('/');
    const parentDirectory = resolveStorageDirectory(parent);

    if (!sourceDirectory || !parentDirectory || !name || name === '.' || name === '..' || name.includes('/') || name.includes('\\') || name.includes('\0')) {
        return res.status(400).json({ message: 'Enter a valid folder name.' });
    }

    if (!checkItemAccess(req.user, folder, 'folder')) {
        return res.status(403).json({ message: 'You do not have permission to rename this folder.' });
    }

    try {
        const newFolderPath = parent ? `${parent}/${name}` : name;
        fs.renameSync(sourceDirectory, path.join(parentDirectory, name));

        try {
            const oldPrefix = `${folder}/`;
            const newPrefix = `${newFolderPath}/`;
            db.prepare('UPDATE locks SET path = ? WHERE path = ?').run(newFolderPath, folder);
            const childLocks = db.prepare('SELECT id, path FROM locks WHERE path LIKE ?').all(`${oldPrefix}%`);
            for (const cl of childLocks) {
                const updatedPath = newPrefix + cl.path.slice(oldPrefix.length);
                db.prepare('UPDATE locks SET path = ? WHERE id = ?').run(updatedPath, cl.id);
            }

            db.prepare('UPDATE file_ownership SET path = ? WHERE path = ?').run(newFolderPath, folder);
            const childOwnerships = db.prepare('SELECT id, path FROM file_ownership WHERE path LIKE ?').all(`${oldPrefix}%`);
            for (const co of childOwnerships) {
                const updatedPath = newPrefix + co.path.slice(oldPrefix.length);
                db.prepare('UPDATE file_ownership SET path = ? WHERE id = ?').run(updatedPath, co.id);
            }

            db.prepare('UPDATE file_shares SET path = ? WHERE path = ?').run(newFolderPath, folder);
            const childShares = db.prepare('SELECT id, path FROM file_shares WHERE path LIKE ?').all(`${oldPrefix}%`);
            for (const cs of childShares) {
                const updatedPath = newPrefix + cs.path.slice(oldPrefix.length);
                db.prepare('UPDATE file_shares SET path = ? WHERE id = ?').run(updatedPath, cs.id);
            }
        } catch {
            // ignore lock migration errors
        }

        res.json({ message: 'Folder renamed successfully.', folder: { name, path: newFolderPath } });
    } catch (err) {
        if (err.code === 'EEXIST') return res.status(409).json({ message: 'A folder with that name already exists.' });
        res.status(500).json({ message: `Failed to rename folder: ${err.message}` });
    }
});

// DELETE /api/files/folders?path= - Delete a folder and its contents
router.delete('/folders', (req, res) => {
    const folder = typeof req.query.path === 'string' ? req.query.path : '';
    if (folder === 'Movies') {
        return res.status(400).json({ message: 'The Movies folder cannot be deleted.' });
    }
    const directory = resolveStorageDirectory(folder);
    if (!directory || !folder) return res.status(400).json({ message: 'Invalid folder path.' });

    if (!checkItemAccess(req.user, folder, 'folder')) {
        return res.status(403).json({ message: 'You do not have permission to delete this folder.' });
    }

    try {
        fs.rmSync(directory, { recursive: true, force: false });
        try {
            db.prepare('DELETE FROM locks WHERE path = ? OR path LIKE ?').run(folder, `${folder}/%`);
            db.prepare('DELETE FROM file_ownership WHERE path = ? OR path LIKE ?').run(folder, `${folder}/%`);
            db.prepare('DELETE FROM file_shares WHERE path = ? OR path LIKE ?').run(folder, `${folder}/%`);
        } catch {
            // ignore
        }
        res.json({ message: 'Folder deleted successfully.', path: folder });
    } catch (err) {
        res.status(500).json({ message: `Failed to delete folder: ${err.message}` });
    }
});

// POST /api/files - Upload file to storage
router.post('/', (req, res) => {
    // Disable request and response timeouts completely for this upload
    req.setTimeout(0);
    res.setTimeout(0);
    if (req.socket) {
        req.socket.setTimeout(0);
    }

    const uploadFiles = upload.array('files');
    req.on('aborted', () => cleanupStaging(req));
    uploadFiles(req, res, (err) => {
        if (err instanceof multer.MulterError) {
            cleanupStaging(req);
            return res.status(400).json({ message: `Upload error: ${err.message}` });
        } else if (err) {
            cleanupStaging(req);
            return res.status(err.statusCode || 500).json({ message: `Upload error: ${err.message}` });
        }

        if (!req.files || req.files.length === 0) {
            cleanupStaging(req);
            return res.status(400).json({ message: 'No files provided in form field "files".' });
        }

        const folder = req.body.folder || '';
        const isMoviesArea = folder === 'Movies' || folder.startsWith('Movies/');
        if (folder && !isMoviesArea && !checkItemAccess(req.user, folder, 'folder')) {
            cleanupStaging(req);
            return res.status(403).json({ message: 'You do not have permission to upload files to this folder.' });
        }
        const conflictAction = req.body.conflictAction;
        const destination = resolveStorageDirectory(folder);
        if (!destination) {
            cleanupStaging(req);
            return res.status(400).json({ message: 'The selected folder does not exist.' });
        }
        const safeName = (file) => path.basename(file.originalname).replace(/[^a-zA-Z0-9._-]/g, '_');
        const names = req.files.map(safeName);
        if (names.some((name) => !name || name === '.' || name === '..' || name === '.uploads')) {
            cleanupStaging(req);
            return res.status(400).json({ message: 'One or more filenames are invalid.' });
        }
        const counts = new Map();
        names.forEach((name) => counts.set(name, (counts.get(name) || 0) + 1));
        const conflicts = req.files.filter((file, index) =>
            fs.existsSync(path.join(destination, names[index])) || counts.get(names[index]) > 1
        );
        if (conflicts.length && !['replace', 'add'].includes(conflictAction)) {
            cleanupStaging(req);
            return res.status(409).json({
                message: 'Some files already exist.',
                conflicts: [...new Set(conflicts.map((file) => req.body.folder ? `${req.body.folder}/${safeName(file)}` : safeName(file)))],
            });
        }

        const reservedNames = new Set();
        try {
            req.files.forEach((file, index) => {
                let finalName = names[index];
                if (conflictAction === 'add') {
                    const extension = path.extname(finalName);
                    const base = path.basename(finalName, extension);
                    let suffix = 1;
                    while (fs.existsSync(path.join(destination, finalName)) || reservedNames.has(finalName)) {
                        finalName = `${base} (${suffix++})${extension}`;
                    }
                }
                if (reservedNames.has(finalName) && conflictAction !== 'add') {
                    throw new Error('The upload contains duplicate filenames. Choose add as copies to keep both.');
                }
                reservedNames.add(finalName);
                const finalPath = path.join(destination, finalName);
                fs.renameSync(file.path, finalPath);
                file.filename = finalName;
                file.path = finalPath;
            });
        } catch (moveError) {
            cleanupStaging(req);
            return res.status(500).json({ message: `Failed to save uploaded files: ${moveError.message}` });
        }
        cleanupStaging(req);

        // Record ownership for each uploaded file
        const insertFileOwnership = db.prepare(`
            INSERT INTO file_ownership (path, user_id, type)
            VALUES (?, ?, 'file')
            ON CONFLICT(path) DO UPDATE SET user_id = excluded.user_id, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
        `);
        const insertManyOwnership = db.transaction((filesList) => {
            for (const file of filesList) {
                const filePath = req.body.folder ? `${req.body.folder}/${file.filename}` : file.filename;
                insertFileOwnership.run(filePath, req.user.id);
            }
        });
        insertManyOwnership(req.files);

        const uploaderInfo = {
            id: req.user.id,
            username: req.user.username,
            name: req.user.name,
            type: 'file'
        };

        res.status(201).json({
            message: 'Files uploaded successfully.',
            files: req.files.map((file) => {
                const filePath = req.body.folder ? `${req.body.folder}/${file.filename}` : file.filename;
                return {
                    name: file.filename,
                    path: filePath,
                    original_name: file.originalname,
                    size: file.size,
                    mimetype: file.mimetype,
                    url: `/api/files/item?path=${encodeURIComponent(filePath)}`,
                    uploader: uploaderInfo
                };
            })
        });

        // Process large movies in the background so the upload request is not held open.
        req.files.forEach((file) => optimizeLargeVideo(file.path));
    });
});

// POST /api/files/download-zip - Download multiple files as a single ZIP archive
router.post('/download-zip', (req, res) => {
    const { paths } = req.body;
    if (!Array.isArray(paths) || paths.length < 2) {
        return res.status(400).json({ message: 'At least 2 file paths are required.' });
    }
    if (paths.length > 200) {
        return res.status(400).json({ message: 'Too many files selected. Maximum is 200.' });
    }

    // Validate all paths before starting the archive
    const resolvedFiles = [];
    for (const filePath of paths) {
        if (typeof filePath !== 'string') {
            return res.status(400).json({ message: 'Invalid file path.' });
        }
        if (!checkItemAccess(req.user, filePath, 'file')) {
            return res.status(403).json({ message: `You do not have permission to download "${path.basename(filePath)}".` });
        }
        const resolved = resolveStorageFile(filePath);
        if (!resolved) {
            return res.status(400).json({ message: `File not found or invalid path: ${filePath}` });
        }
        const lock = db.prepare('SELECT pin_hash FROM locks WHERE path = ?').get(filePath);
        if (lock) {
            return res.status(403).json({ message: `"${path.basename(filePath)}" is locked. Unlock it first to include in ZIP download.` });
        }
        resolvedFiles.push({ absolutePath: resolved, archiveName: path.basename(filePath) });
    }

    // Deduplicate archive entry names by appending (1), (2), etc.
    const usedNames = new Map();
    for (const file of resolvedFiles) {
        const base = usedNames.get(file.archiveName) || 0;
        if (base > 0) {
            const ext = path.extname(file.archiveName);
            const stem = path.basename(file.archiveName, ext);
            file.archiveName = `${stem} (${base})${ext}`;
        }
        usedNames.set(file.archiveName, (usedNames.get(file.archiveName) || 0) + 1);
    }

    // Disable timeouts for large archive responses
    req.setTimeout(0);
    res.setTimeout(0);
    if (req.socket) req.socket.setTimeout(0);

    const archive = new ZipArchive({ store: true }); // store = no recompression (fast for already-compressed files)
    archive.on('error', (err) => {
        console.error('Archive error:', err);
        if (!res.headersSent) {
            res.status(500).json({ message: 'Failed to create ZIP archive.' });
        }
    });

    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Disposition', 'attachment; filename="kindrive-files.zip"');

    archive.pipe(res);

    for (const file of resolvedFiles) {
        archive.file(file.absolutePath, { name: file.archiveName });
    }

    archive.finalize();
});

// POST /api/files/download-folder-zip - Download an entire folder and its contents as a compressed ZIP archive
router.post('/download-folder-zip', (req, res) => {
    const { folder, pin } = req.body;
    if (typeof folder !== 'string' || !folder.trim()) {
        return res.status(400).json({ message: 'Folder path is required.' });
    }

    const folderPath = folder.trim();
    const directory = resolveStorageDirectory(folderPath);
    if (!directory) {
        return res.status(404).json({ message: 'Folder not found or invalid path.' });
    }

    const isMoviesArea = folderPath === 'Movies' || folderPath.startsWith('Movies/');
    if (!isMoviesArea && !checkItemAccess(req.user, folderPath, 'folder')) {
        return res.status(403).json({ message: 'You do not have permission to download this folder.' });
    }

    // Check if the target folder is locked
    const folderLock = db.prepare('SELECT pin_hash FROM locks WHERE path = ?').get(folderPath);
    if (folderLock) {
        if (!pin || !verifyPassword(pin, folderLock.pin_hash)) {
            return res.status(403).json({ message: 'This folder is locked. PIN verification required.', requiresPin: true });
        }
    }

    // Check if any descendant items inside this folder are locked
    const childLocks = db.prepare('SELECT path, pin_hash FROM locks WHERE path LIKE ?').all(`${folderPath}/%`);
    for (const cl of childLocks) {
        if (!pin || !verifyPassword(pin, cl.pin_hash)) {
            return res.status(403).json({
                message: `"${path.basename(cl.path)}" inside this folder is locked. Unlock it first to include in ZIP download.`
            });
        }
    }

    const folderName = path.basename(directory);
    const safeArchiveName = folderName.replace(/[/\\?%*:|"<>]/g, '_') || 'folder';

    // Disable timeouts for large archive responses
    req.setTimeout(0);
    res.setTimeout(0);
    if (req.socket) req.socket.setTimeout(0);

    const archive = new ZipArchive({ zlib: { level: 6 } });
    archive.on('error', (err) => {
        console.error('Folder archive error:', err);
        if (!res.headersSent) {
            res.status(500).json({ message: 'Failed to create ZIP archive.' });
        }
    });

    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Disposition', `attachment; filename="${safeArchiveName}.zip"`);

    archive.pipe(res);

    // Create root folder entry so even empty folders are preserved
    archive.append(null, { name: `${folderName}/` });

    // Recursively add directory contents
    archive.directory(directory, folderName, (entryData) => {
        const entryRel = entryData.name || '';
        if (entryRel === '.uploads' || entryRel.startsWith('.uploads/') || entryRel.includes('/.uploads')) {
            return false;
        }
        return entryData;
    });

    archive.finalize();
});

router.post('/download-ticket', (req, res) => {
    const filePath = typeof req.body.path === 'string' ? req.body.path : '';
    if (!resolveStorageFile(filePath)) return res.status(404).json({ message: 'File not found.' });

    const isMoviesArea = filePath.startsWith('Movies/');
    if (!isMoviesArea && !checkItemAccess(req.user, filePath, 'file')) {
        return res.status(403).json({ message: 'You do not have permission to access this file.' });
    }

    const lock = db.prepare('SELECT pin_hash FROM locks WHERE path = ?').get(filePath);
    if (lock) {
        const pin = req.body.pin;
        if (!pin || !verifyPassword(pin, lock.pin_hash)) {
            return res.status(403).json({ message: 'This file is locked. PIN verification required.', requiresPin: true });
        }
    }

    const ticket = createOpaqueToken();
    const expiresAt = Date.now() + DOWNLOAD_TICKET_TTL_MS;
    db.prepare('INSERT INTO download_tickets (token_hash, user_id, file_path, expires_at) VALUES (?, ?, ?, ?)')
        .run(hashToken(ticket), req.user.id, filePath, expiresAt);
    db.prepare('DELETE FROM download_tickets WHERE expires_at <= ?').run(Date.now());
    res.json({ url: `/api/files/download/${ticket}`, expiresAt });
});

// POST /api/files/guest-movie-ticket - Verify a movie PIN and issue guest playback access
router.post('/guest-movie-ticket', (req, res) => {
    const moviePath = typeof req.body.path === 'string' ? req.body.path.trim() : '';
    const pin = req.body.pin;
    const movieName = path.posix.basename(moviePath);
    const extension = path.extname(movieName).toLowerCase();

    if (!moviePath.startsWith('Movies/') || !VIDEO_EXTENSIONS.has(extension)) {
        return res.status(404).json({ message: 'Movie not found.' });
    }
    if (typeof pin !== 'string' || !/^\d{6}$/.test(pin)) {
        return res.status(400).json({ message: 'Enter the movie’s six-digit guest code.' });
    }

    const filePath = resolveStorageFile(moviePath);
    if (!filePath || (!filePath.startsWith(`${moviesDir}${path.sep}`) && filePath !== moviesDir) || path.extname(filePath).toLowerCase() !== extension) {
        return res.status(404).json({ message: 'Movie not found.' });
    }
    const lock = db.prepare('SELECT pin_hash FROM locks WHERE path = ? AND type = ?').get(moviePath, 'file');
    if (!lock || !verifyPassword(pin, lock.pin_hash)) {
        return res.status(401).json({ message: 'Incorrect guest code.' });
    }

    const ticket = createOpaqueToken();
    const expiresAt = Date.now() + GUEST_MOVIE_TICKET_TTL_MS;
    db.prepare('DELETE FROM download_tickets WHERE expires_at <= ?').run(Date.now());
    db.prepare('INSERT INTO download_tickets (token_hash, user_id, file_path, expires_at) VALUES (?, NULL, ?, ?)')
        .run(hashToken(ticket), moviePath, expiresAt);
    res.json({
        name: movieName,
        streamUrl: `/api/files/guest-movie/${ticket}`,
        expiresAt,
    });
});

// GET /api/files/guest-movie/:ticket - Stream the movie scoped to a valid guest ticket
router.get('/guest-movie/:ticket', (req, res) => {
    const record = db.prepare('SELECT file_path FROM download_tickets WHERE token_hash = ? AND user_id IS NULL AND expires_at > ?')
        .get(hashToken(req.params.ticket), Date.now());
    if (!record) return res.status(404).json({ message: 'Guest movie access is invalid or expired.' });

    const filePath = resolveStorageFile(record.file_path);
    if (!filePath || path.dirname(filePath) !== moviesDir || !VIDEO_EXTENSIONS.has(path.extname(filePath).toLowerCase())) {
        return res.status(404).json({ message: 'Movie not found.' });
    }
    return res.sendFile(filePath);
});

router.get('/download/:ticket', (req, res) => {
    const record = db.prepare('SELECT file_path FROM download_tickets WHERE token_hash = ? AND expires_at > ?')
        .get(hashToken(req.params.ticket), Date.now());
    if (!record) return res.status(404).json({ message: 'Download ticket is invalid or expired.' });
    const filePath = resolveStorageFile(record.file_path);
    if (!filePath) return res.status(404).json({ message: 'File not found.' });
    if (req.query.inline === 'true') {
        return res.sendFile(filePath);
    }
    return res.download(filePath, path.basename(filePath));
});

// GET /api/files/item?path= - Download or view a file in any folder
router.get('/item', (req, res) => {
    const filePath = resolveStorageFile(req.query.path);
    if (!filePath) {
        return res.status(404).json({ message: 'File not found.' });
    }

    if (!checkItemAccess(req.user, req.query.path, 'file')) {
        return res.status(403).json({ message: 'You do not have permission to access this file.' });
    }

    const filename = path.basename(filePath);
    if (req.query.download === 'true') {
        return res.download(filePath, filename);
    }
    res.sendFile(filePath);
});

// PATCH /api/files/item - Rename a file or update a text file
router.patch('/item', (req, res) => {
    if (typeof req.body.name === 'string') {
        const oldRelPath = req.body.path;
        const sourceFile = resolveStorageFile(oldRelPath);
        const name = req.body.name.trim();
        if (!sourceFile) return res.status(404).json({ message: 'File not found.' });
        if (!checkItemAccess(req.user, oldRelPath, 'file')) {
            return res.status(403).json({ message: 'You do not have permission to rename this file.' });
        }
        if (!name || name === '.' || name === '..' || /[\\/\0]/.test(name) || name.startsWith('.')) {
            return res.status(400).json({ message: 'Enter a valid file name.' });
        }
        const extension = path.extname(sourceFile);
        if (path.extname(name) !== extension) {
            return res.status(400).json({ message: 'The file extension cannot be changed.' });
        }
        const destination = path.join(path.dirname(sourceFile), name);
        if (fs.existsSync(destination)) return res.status(409).json({ message: 'A file with that name already exists.' });
        const newRelPath = path.posix.join(path.posix.dirname(oldRelPath), name);
        try {
            fs.renameSync(sourceFile, destination);
            const tvSource = `${sourceFile}.tv.mp4`;
            if (fs.existsSync(tvSource)) fs.renameSync(tvSource, `${destination}.tv.mp4`);
            for (const table of ['file_ownership', 'file_shares', 'locks']) {
                db.prepare(`UPDATE ${table} SET path = ? WHERE path = ?`).run(newRelPath, oldRelPath);
            }
            return res.json({ message: 'File renamed successfully.', path: newRelPath, name });
        } catch (err) {
            return res.status(500).json({ message: `Failed to rename file: ${err.message}` });
        }
    }
    const filePath = resolveStorageFile(req.body.path);
    if (!filePath || path.extname(filePath).toLowerCase() !== '.txt') {
        return res.status(400).json({ message: 'Only .txt files can be updated.' });
    }

    if (!checkItemAccess(req.user, req.body.path, 'file')) {
        return res.status(403).json({ message: 'You do not have permission to update this file.' });
    }

    if (typeof req.body.content !== 'string') {
        return res.status(400).json({ message: 'Text content is required.' });
    }
    try {
        fs.writeFileSync(filePath, req.body.content, 'utf8');
        res.json({ message: 'Text file updated successfully.' });
    } catch (err) {
        res.status(500).json({ message: `Failed to update file: ${err.message}` });
    }
});

// DELETE /api/files/item?path= - Delete a file in any folder
router.delete('/item', (req, res) => {
    const filePath = resolveStorageFile(req.query.path);
    if (!filePath) {
        return res.status(404).json({ message: 'File not found.' });
    }

    if (!checkItemAccess(req.user, req.query.path, 'file')) {
        return res.status(403).json({ message: 'You do not have permission to delete this file.' });
    }

    try {
        fs.unlinkSync(filePath);
        try {
            db.prepare('DELETE FROM locks WHERE path = ?').run(req.query.path);
            db.prepare('DELETE FROM file_ownership WHERE path = ?').run(req.query.path);
            db.prepare('DELETE FROM file_shares WHERE path = ?').run(req.query.path);
        } catch {
            // ignore
        }
        res.json({ message: 'File deleted successfully.', path: req.query.path });
    } catch (err) {
        res.status(500).json({ message: `Failed to delete file: ${err.message}` });
    }
});

// POST /api/files/move - Move one or more files to a destination folder
router.post('/move', (req, res) => {
    const { source, paths, destination } = req.body;
    const targetPaths = Array.isArray(paths) ? paths : (typeof source === 'string' && source ? [source] : []);

    if (targetPaths.length === 0) {
        return res.status(400).json({ message: 'At least one file path must be specified to move.' });
    }

    const destFolder = typeof destination === 'string' ? destination : '';
    const destDirectory = resolveStorageDirectory(destFolder);
    if (!destDirectory) {
        return res.status(400).json({ message: 'Destination folder does not exist or is invalid.' });
    }

    for (const relPath of targetPaths) {
        if (!checkItemAccess(req.user, relPath, 'file')) {
            return res.status(403).json({ message: `You do not have permission to move "${path.basename(relPath)}".` });
        }
    }
    const isDestMovies = destFolder === 'Movies' || destFolder.startsWith('Movies/');
    if (destFolder && !isDestMovies && !checkItemAccess(req.user, destFolder, 'folder')) {
        return res.status(403).json({ message: 'You do not have permission to move files to this destination folder.' });
    }

    const moved = [];
    const errors = [];

    for (const relPath of targetPaths) {
        const sourceFile = resolveStorageFile(relPath);
        if (!sourceFile) {
            errors.push({ path: relPath, message: 'Source file not found.' });
            continue;
        }

        const fileName = path.basename(sourceFile);
        const destFile = path.join(destDirectory, fileName);
        const newRelPath = destFolder ? `${destFolder}/${fileName}` : fileName;

        if (sourceFile === destFile) {
            errors.push({ path: relPath, message: 'File is already in the destination folder.' });
            continue;
        }

        if (fs.existsSync(destFile)) {
            errors.push({ path: relPath, message: `A file named "${fileName}" already exists in the destination folder.` });
            continue;
        }

        try {
            fs.renameSync(sourceFile, destFile);

            const tvSource = `${sourceFile}.tv.mp4`;
            const tvDest = `${destFile}.tv.mp4`;
            if (fs.existsSync(tvSource)) {
                try {
                    fs.renameSync(tvSource, tvDest);
                } catch {
                    // non-fatal
                }
            }

            try {
                db.prepare('UPDATE locks SET path = ? WHERE path = ?').run(newRelPath, relPath);
                db.prepare('UPDATE file_ownership SET path = ? WHERE path = ?').run(newRelPath, relPath);
                db.prepare('UPDATE file_shares SET path = ? WHERE path = ?').run(newRelPath, relPath);
            } catch {
                // ignore
            }

            moved.push({ from: relPath, to: newRelPath, name: fileName });
        } catch (err) {
            errors.push({ path: relPath, message: `Failed to move file: ${err.message}` });
        }
    }

    if (moved.length === 0 && errors.length > 0) {
        return res.status(409).json({ message: errors[0].message, errors });
    }

    const folderDisplayName = destFolder ? path.basename(destFolder) : 'Storage';
    res.json({
        message: `Successfully moved to "${folderDisplayName}"`,
        destinationFolder: folderDisplayName,
        moved,
        errors: errors.length > 0 ? errors : undefined,
    });
});

// GET /api/files/:filename - Download or view file from storage
router.get('/:filename', (req, res) => {
    const fileInfo = getSafeFilePath(req.params.filename);

    if (!fileInfo || !fs.existsSync(fileInfo.resolvedPath)) {
        return res.status(404).json({ message: 'File not found.' });
    }

    if (!checkItemAccess(req.user, fileInfo.safeName, 'file')) {
        return res.status(403).json({ message: 'You do not have permission to access this file.' });
    }

    if (req.query.download === 'true') {
        return res.download(fileInfo.resolvedPath, fileInfo.safeName);
    }

    res.sendFile(fileInfo.resolvedPath);
});

// DELETE /api/files/:filename - Delete file from storage
router.delete('/:filename', (req, res) => {
    const fileInfo = getSafeFilePath(req.params.filename);

    if (!fileInfo || !fs.existsSync(fileInfo.resolvedPath)) {
        return res.status(404).json({ message: 'File not found.' });
    }

    if (!checkItemAccess(req.user, fileInfo.safeName, 'file')) {
        return res.status(403).json({ message: 'You do not have permission to delete this file.' });
    }

    try {
        fs.unlinkSync(fileInfo.resolvedPath);
        try {
            db.prepare('DELETE FROM locks WHERE path = ?').run(fileInfo.safeName);
            db.prepare('DELETE FROM file_ownership WHERE path = ?').run(fileInfo.safeName);
            db.prepare('DELETE FROM file_shares WHERE path = ?').run(fileInfo.safeName);
        } catch {
            // ignore
        }
        res.json({ message: 'File deleted successfully.', name: fileInfo.safeName });
    } catch (err) {
        res.status(500).json({ message: `Failed to delete file: ${err.message}` });
    }
});

// POST /api/files/lock - Set or update a 6-digit PIN lock on a folder or file
router.post('/lock', (req, res) => {
    const { path: itemPath, type, pin } = req.body;
    if (typeof itemPath !== 'string' || !itemPath.trim()) {
        return res.status(400).json({ message: 'A valid path is required.' });
    }
    if (type !== 'folder' && type !== 'file') {
        return res.status(400).json({ message: 'Type must be either "folder" or "file".' });
    }
    if (typeof pin !== 'string' || !/^\d{6}$/.test(pin)) {
        return res.status(400).json({ message: 'PIN must be exactly 6 digits.' });
    }

    const trimmedPath = itemPath.trim();
    if (!checkItemAccess(req.user, trimmedPath, type)) {
        return res.status(403).json({ message: 'You do not have permission to lock this item.' });
    }

    if (type === 'folder') {
        const resolved = resolveStorageDirectory(trimmedPath);
        if (!resolved) {
            return res.status(404).json({ message: 'Folder not found.' });
        }
    } else {
        const resolved = resolveStorageFile(trimmedPath);
        if (!resolved) {
            return res.status(404).json({ message: 'File not found.' });
        }
    }

    const pinHash = hashPassword(pin);
    try {
        db.prepare(`
            INSERT INTO locks (path, type, pin_hash, updated_at)
            VALUES (?, ?, ?, strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
            ON CONFLICT(path) DO UPDATE SET
                pin_hash = excluded.pin_hash,
                type = excluded.type,
                updated_at = excluded.updated_at
        `).run(trimmedPath, type, pinHash);

        res.json({
            success: true,
            message: 'Lock PIN saved successfully.',
            path: trimmedPath,
            isLocked: true
        });
    } catch (err) {
        res.status(500).json({ message: `Failed to save lock: ${err.message}` });
    }
});

// POST /api/files/verify-pin - Verify 6-digit PIN for a locked folder or file
router.post('/verify-pin', (req, res) => {
    const { path: itemPath, pin } = req.body;
    if (typeof itemPath !== 'string' || !itemPath.trim()) {
        return res.status(400).json({ message: 'A valid path is required.' });
    }
    if (typeof pin !== 'string' || !/^\d{6}$/.test(pin)) {
        return res.status(400).json({ message: 'PIN must be exactly 6 digits.' });
    }

    const trimmedPath = itemPath.trim();
    if (!checkItemAccess(req.user, trimmedPath)) {
        return res.status(403).json({ success: false, verified: false, message: 'You do not have permission to access this item.' });
    }

    const lock = db.prepare('SELECT pin_hash FROM locks WHERE path = ?').get(trimmedPath);
    if (!lock) {
        return res.json({ success: true, verified: true, isLocked: false });
    }

    const isValid = verifyPassword(pin, lock.pin_hash);
    if (!isValid) {
        return res.status(401).json({ success: false, verified: false, message: 'Incorrect PIN.' });
    }

    res.json({ success: true, verified: true, isLocked: true });
});

// POST /api/files/unlock - Remove lock using 6-digit PIN
router.post('/unlock', (req, res) => {
    const { path: itemPath, pin } = req.body;
    if (typeof itemPath !== 'string' || !itemPath.trim()) {
        return res.status(400).json({ message: 'A valid path is required.' });
    }
    const trimmedPath = itemPath.trim();

    if (!checkItemAccess(req.user, trimmedPath)) {
        return res.status(403).json({ success: false, message: 'You do not have permission to unlock this item.' });
    }

    const lock = db.prepare('SELECT pin_hash FROM locks WHERE path = ?').get(trimmedPath);
    if (!lock) {
        return res.json({ success: true, message: 'Item is not locked.', isLocked: false });
    }

    if (typeof pin !== 'string' || !/^\d{6}$/.test(pin)) {
        return res.status(400).json({ message: 'PIN must be exactly 6 digits.' });
    }

    const isValid = verifyPassword(pin, lock.pin_hash);
    if (!isValid) {
        return res.status(401).json({ success: false, message: 'Incorrect PIN.' });
    }

    db.prepare('DELETE FROM locks WHERE path = ?').run(trimmedPath);
    res.json({ success: true, message: 'Lock removed successfully.', isLocked: false });
});

module.exports = router;
