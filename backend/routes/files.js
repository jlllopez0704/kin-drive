const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');

const router = express.Router();

const storageDir = path.resolve(__dirname, '..', 'storage');

if (!fs.existsSync(storageDir)) {
    fs.mkdirSync(storageDir, { recursive: true });
}

const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, storageDir);
    },
    filename: (req, file, cb) => {
        const safeName = path.basename(file.originalname).replace(/[^a-zA-Z0-9._-]/g, '_');
        const ext = path.extname(safeName);
        const base = path.basename(safeName, ext);
        const finalName = fs.existsSync(path.join(storageDir, safeName))
            ? `${base}-${Date.now()}${ext}`
            : safeName;
        cb(null, finalName);
    }
});

const upload = multer({
    storage,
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

// GET /api/files - List files in storage
router.get('/', (req, res) => {
    try {
        const entries = fs.readdirSync(storageDir, { withFileTypes: true });
        const files = entries
            .filter((entry) => entry.isFile())
            .map((entry) => {
                const filePath = path.join(storageDir, entry.name);
                const stats = fs.statSync(filePath);
                return {
                    name: entry.name,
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

// POST /api/files - Upload file to storage
router.post('/', (req, res) => {
    // Disable request timeout for this upload
    req.setTimeout(0);
    if (req.socket) {
        req.socket.setTimeout(0);
    }

    upload.single('file')(req, res, (err) => {
        if (err instanceof multer.MulterError) {
            return res.status(400).json({ message: `Upload error: ${err.message}` });
        } else if (err) {
            return res.status(500).json({ message: `Upload error: ${err.message}` });
        }

        if (!req.file) {
            return res.status(400).json({ message: 'No file provided in form field "file".' });
        }

        res.status(201).json({
            message: 'File uploaded successfully.',
            file: {
                name: req.file.filename,
                original_name: req.file.originalname,
                size: req.file.size,
                mimetype: req.file.mimetype,
                url: `/api/files/${encodeURIComponent(req.file.filename)}`
            }
        });
    });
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
