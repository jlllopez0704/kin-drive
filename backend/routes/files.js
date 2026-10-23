const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { spawn } = require('child_process');

const router = express.Router();

const storageDir = path.resolve(__dirname, '..', 'storage');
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

function resolveStorageDirectory(relativePath = '') {
    if (typeof relativePath !== 'string') {
        return null;
    }

    const segments = relativePath ? relativePath.split('/') : [];
    if (segments.some((segment) =>
        !segment || segment === '.' || segment === '..' || segment.includes('\\') || segment.includes('\0')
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
        !segment || segment === '.' || segment === '..' || segment.includes('\\') || segment.includes('\0')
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
    storage: multer.memoryStorage(),
    limits: {
        fileSize: 5 * 1024 * 1024 * 1024, // 5 GB
    }
});

function getSafeFilePath(filename) {
    const safeName = path.basename(filename);
    const resolvedPath = path.resolve(storageDir, safeName);
    if (!resolvedPath.startsWith(storageDir)) {
        return null;
    }
    return { safeName, resolvedPath };
}

// GET /api/files/browse?folder= - List files and folders at a storage path
router.get('/browse', (req, res) => {
    const currentFolder = req.query.folder || '';
    const directory = resolveStorageDirectory(currentFolder);
    if (!directory) {
        return res.status(404).json({ message: 'Folder not found.' });
    }

    try {
        const entries = fs.readdirSync(directory, { withFileTypes: true });
        const files = entries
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
                    url: `/api/files/item?path=${encodeURIComponent(relativePath)}`
                };
            })
            .sort((a, b) => b.updated_at - a.updated_at);

        const folders = entries
            .filter((entry) => entry.isDirectory())
            .map((entry) => ({
                name: entry.name,
                path: currentFolder ? `${currentFolder}/${entry.name}` : entry.name
            }))
            .sort((a, b) => a.name.localeCompare(b.name));

        res.json({ files, folders });
    } catch (err) {
        res.status(500).json({ message: `Failed to read storage directory: ${err.message}` });
    }
});

// GET /api/files - Keep the original root-level file listing for existing clients
router.get('/', (req, res) => {
    try {
        const files = fs.readdirSync(storageDir, { withFileTypes: true })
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
            })
            .sort((a, b) => b.updated_at - a.updated_at);
        res.json(files);
    } catch (err) {
        res.status(500).json({ message: `Failed to read storage directory: ${err.message}` });
    }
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

    const folderPath = path.join(parentDirectory, name);
    try {
        fs.mkdirSync(folderPath);
        res.status(201).json({
            message: 'Folder created successfully.',
            folder: {
                name,
                path: parent ? `${parent}/${name}` : name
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

    try {
        fs.renameSync(sourceDirectory, path.join(parentDirectory, name));
        res.json({ message: 'Folder renamed successfully.', folder: { name, path: parent ? `${parent}/${name}` : name } });
    } catch (err) {
        if (err.code === 'EEXIST') return res.status(409).json({ message: 'A folder with that name already exists.' });
        res.status(500).json({ message: `Failed to rename folder: ${err.message}` });
    }
});

// DELETE /api/files/folders?path= - Delete a folder and its contents
router.delete('/folders', (req, res) => {
    const folder = typeof req.query.path === 'string' ? req.query.path : '';
    const directory = resolveStorageDirectory(folder);
    if (!directory || !folder) return res.status(400).json({ message: 'Invalid folder path.' });

    try {
        fs.rmSync(directory, { recursive: true, force: false });
        res.json({ message: 'Folder deleted successfully.', path: folder });
    } catch (err) {
        res.status(500).json({ message: `Failed to delete folder: ${err.message}` });
    }
});

// POST /api/files - Upload file to storage
router.post('/', (req, res) => {
    // Disable request timeout for this upload
    req.setTimeout(0);
    if (req.socket) {
        req.socket.setTimeout(0);
    }

    const uploadFiles = upload.array('files');
    uploadFiles(req, res, (err) => {
        if (err instanceof multer.MulterError) {
            return res.status(400).json({ message: `Upload error: ${err.message}` });
        } else if (err) {
            return res.status(err.statusCode || 500).json({ message: `Upload error: ${err.message}` });
        }

        if (!req.files || req.files.length === 0) {
            return res.status(400).json({ message: 'No files provided in form field "files".' });
        }

        const folder = req.body.folder || '';
        const conflictAction = req.body.conflictAction;
        const destination = resolveStorageDirectory(folder);
        if (!destination) {
            return res.status(400).json({ message: 'The selected folder does not exist.' });
        }
        req.files.forEach((file) => {
            file.filename = path.basename(file.originalname).replace(/[^a-zA-Z0-9._-]/g, '_');
            file.path = path.join(destination, file.filename);
        });
        const conflicts = req.files.filter((file) => {
            const safeName = path.basename(file.originalname).replace(/[^a-zA-Z0-9._-]/g, '_');
            return fs.existsSync(path.join(destination, safeName));
        });
        if (conflicts.length && !['replace', 'add'].includes(conflictAction)) {
            return res.status(409).json({
                message: 'Some files already exist.',
                conflicts: conflicts.map((file) => req.body.folder ? `${req.body.folder}/${file.originalname}` : file.originalname)
            });
        }
        if (conflictAction === 'replace') {
            req.files.forEach((file) => {
                const safeName = path.basename(file.originalname).replace(/[^a-zA-Z0-9._-]/g, '_');
                const targetPath = path.join(resolveStorageDirectory(folder), safeName);
                file.path = targetPath;
                file.filename = safeName;
            });
        }
        if (conflictAction === 'add') {
            const reservedNames = new Set(req.files.map((file) => file.filename));
            req.files.forEach((file) => {
                const safeName = path.basename(file.originalname).replace(/[^a-zA-Z0-9._-]/g, '_');
                const ext = path.extname(safeName);
                const base = path.basename(safeName, ext);
                let finalName = safeName;
                let suffix = 1;
                while (fs.existsSync(path.join(destination, finalName)) || reservedNames.has(finalName)) {
                    finalName = `${base} (${suffix})${ext}`;
                    suffix += 1;
                }
                const finalPath = path.join(destination, finalName);
                file.path = finalPath;
                file.filename = finalName;
                reservedNames.add(finalName);
            });
        }

        req.files.forEach((file) => fs.writeFileSync(file.path, file.buffer, { flag: 'w' }));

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
                    url: `/api/files/item?path=${encodeURIComponent(filePath)}`
                };
            })
        });

        // Process large movies in the background so the upload request is not held open.
        req.files.forEach((file) => optimizeLargeVideo(file.path));
    });
});

// GET /api/files/item?path= - Download or view a file in any folder
router.get('/item', (req, res) => {
    const filePath = resolveStorageFile(req.query.path);
    if (!filePath) {
        return res.status(404).json({ message: 'File not found.' });
    }

    const filename = path.basename(filePath);
    if (req.query.download === 'true') {
        return res.download(filePath, filename);
    }
    res.sendFile(filePath);
});

// PATCH /api/files/item - Update a text file
router.patch('/item', (req, res) => {
    const filePath = resolveStorageFile(req.body.path);
    if (!filePath || path.extname(filePath).toLowerCase() !== '.txt') {
        return res.status(400).json({ message: 'Only .txt files can be updated.' });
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

    try {
        fs.unlinkSync(filePath);
        res.json({ message: 'File deleted successfully.', path: req.query.path });
    } catch (err) {
        res.status(500).json({ message: `Failed to delete file: ${err.message}` });
    }
});

// GET /api/files/:filename - Download or view file from storage
router.get('/:filename', (req, res) => {
    const fileInfo = getSafeFilePath(req.params.filename);

    if (!fileInfo || !fs.existsSync(fileInfo.resolvedPath)) {
        return res.status(404).json({ message: 'File not found.' });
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

    try {
        fs.unlinkSync(fileInfo.resolvedPath);
        res.json({ message: 'File deleted successfully.', name: fileInfo.safeName });
    } catch (err) {
        res.status(500).json({ message: `Failed to delete file: ${err.message}` });
    }
});

module.exports = router;
