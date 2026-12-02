const express = require('express');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const db = require('../database/database');
const { createOpaqueToken, hashToken } = require('../utils/tokens');

const router = express.Router();

const storageDir = process.env.STORAGE_BASE_DIR && process.env.STORAGE_BASE_DIR.trim()
    ? path.resolve(process.env.STORAGE_BASE_DIR.trim())
    : path.resolve(__dirname, '..', 'storage');
const moviesDir = path.join(storageDir, 'Movies');
const VIDEO_EXTENSIONS = new Set(['.mp4', '.mkv', '.avi', '.mov', '.m4v', '.webm', '.mpeg', '.mpg']);
const GUEST_TICKET_TTL_MS = 6 * 60 * 60 * 1000; // 6 hours

// In-memory guest sessions with expiration (24 hours)
const guestSessions = new Map();
const SESSION_TTL_MS = 24 * 60 * 60 * 1000;

function cleanExpiredSessions() {
    const now = Date.now();
    for (const [token, data] of guestSessions.entries()) {
        if (data.expiresAt <= now) {
            guestSessions.delete(token);
        }
    }
}

function verifyGuestCode(code) {
    const expected = (process.env.GUEST_MOVIE_ACCESS_CODE || '').trim();
    if (!expected) return false;
    if (typeof code !== 'string') return false;
    const trimmed = code.trim();
    if (trimmed.length !== expected.length) return false;
    return crypto.timingSafeEqual(Buffer.from(trimmed), Buffer.from(expected));
}

// Middleware to check guest authorization
function requireGuest(req, res, next) {
    cleanExpiredSessions();
    const token = req.headers['x-guest-token'] ||
        (req.headers.authorization && req.headers.authorization.startsWith('Bearer ')
            ? req.headers.authorization.slice(7)
            : null);

    if (token && guestSessions.has(token)) {
        const session = guestSessions.get(token);
        if (session.expiresAt > Date.now()) {
            return next();
        }
        guestSessions.delete(token);
    }

    // Also support direct code header or query
    const code = req.headers['x-guest-code'] || req.query.code;
    if (code && verifyGuestCode(code)) {
        return next();
    }

    return res.status(401).json({ message: 'Guest access code required or session expired.' });
}

// POST /api/guest/movies/verify - Validate access code and return session token
router.post('/verify', (req, res) => {
    const configuredCode = (process.env.GUEST_MOVIE_ACCESS_CODE || '').trim();
    if (!configuredCode) {
        return res.status(500).json({ message: 'Guest movie access code is not configured on server.' });
    }

    const { code } = req.body || {};
    if (!verifyGuestCode(code)) {
        return res.status(401).json({ message: 'Incorrect guest access code.' });
    }

    const token = createOpaqueToken();
    guestSessions.set(token, {
        createdAt: Date.now(),
        expiresAt: Date.now() + SESSION_TTL_MS,
    });

    res.json({
        success: true,
        token,
        expiresAt: Date.now() + SESSION_TTL_MS,
    });
});

// GET /api/guest/movies - List all movies in Movies folder
router.get('/', requireGuest, (req, res) => {
    if (!fs.existsSync(moviesDir)) {
        return res.json({ movies: [], total: 0 });
    }

    try {
        const folder = typeof req.query.folder === 'string' ? req.query.folder : 'Movies';
        const normalizedFolder = path.posix.normalize(folder);
        if (normalizedFolder !== 'Movies' && !normalizedFolder.startsWith('Movies/')) {
            return res.status(400).json({ message: 'Invalid movie folder.' });
        }
        const requestedDir = path.resolve(storageDir, normalizedFolder);
        if (requestedDir !== moviesDir && !requestedDir.startsWith(`${moviesDir}${path.sep}`)) {
            return res.status(400).json({ message: 'Invalid movie folder.' });
        }
        const movies = [];
        const folders = [];
        const search = typeof req.query.search === 'string' ? req.query.search.trim().toLowerCase() : '';

        if (!fs.existsSync(requestedDir) || !fs.statSync(requestedDir).isDirectory()) {
            return res.json({ movies: [], folders: [], total: 0 });
        }

        function scanDir(dir, prefix = normalizedFolder, recursive = false) {
            const entries = fs.readdirSync(dir, { withFileTypes: true });
            for (const entry of entries) {
                if (entry.name.startsWith('.')) continue;
                const fullPath = path.join(dir, entry.name);
                const relPath = `${prefix}/${entry.name}`;
                if (entry.isDirectory()) {
                    if (!recursive) folders.push({ name: entry.name, path: relPath });
                    else scanDir(fullPath, relPath, true);
                } else if (entry.isFile()) {
                    const ext = path.extname(entry.name).toLowerCase();
                    if (VIDEO_EXTENSIONS.has(ext)) {
                        const stats = fs.statSync(fullPath);
                        const movie = {
                            name: entry.name,
                            path: relPath,
                            size: stats.size,
                            updated_at: stats.mtime.toISOString(),
                            type: ext.slice(1).toUpperCase(),
                        };
                        if (!search || movie.name.toLowerCase().includes(search)) movies.push(movie);
                    }
                }
            }
        }
        scanDir(requestedDir, normalizedFolder);

        // Sort recent first
        movies.sort((a, b) => new Date(b.updated_at) - new Date(a.updated_at));

        res.json({
            movies,
            folders,
            total: movies.length,
        });
    } catch (err) {
        console.error('Error listing guest movies:', err);
        res.status(500).json({ message: 'Failed to list movies.' });
    }
});

// POST /api/guest/movies/ticket - Create a streaming ticket for a movie
router.post('/ticket', requireGuest, (req, res) => {
    const moviePath = typeof req.body.path === 'string' ? req.body.path.trim() : '';
    const movieName = path.posix.basename(moviePath);
    const extension = path.extname(movieName).toLowerCase();

    if (!moviePath.startsWith('Movies/') || !VIDEO_EXTENSIONS.has(extension)) {
        return res.status(404).json({ message: 'Movie not found.' });
    }

    const relSubPath = moviePath.slice('Movies/'.length);
    const fullPath = path.resolve(moviesDir, relSubPath);
    if (!fullPath.startsWith(moviesDir) || !fs.existsSync(fullPath) || !fs.statSync(fullPath).isFile()) {
        return res.status(404).json({ message: 'Movie not found.' });
    }

    const ticket = createOpaqueToken();
    const expiresAt = Date.now() + GUEST_TICKET_TTL_MS;
    const systemUser = db.prepare('SELECT id FROM users ORDER BY id ASC LIMIT 1').get();
    const userId = systemUser ? systemUser.id : null;

    db.prepare('DELETE FROM download_tickets WHERE expires_at <= ?').run(Date.now());
    db.prepare('INSERT INTO download_tickets (token_hash, user_id, file_path, expires_at) VALUES (?, ?, ?, ?)')
        .run(hashToken(ticket), userId, moviePath, expiresAt);

    res.json({
        name: movieName,
        url: `/api/files/download/${ticket}?inline=true`,
        expiresAt,
    });
});

module.exports = router;
