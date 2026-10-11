const express = require('express');
const db = require('../database/database');
const { verifyPassword } = require('../utils/auth');

const router = express.Router();

// POST /api/auth/login
router.post('/login', (req, res) => {
    const { username, password } = req.body;

    if (!username || !password) {
        return res.status(400).json({ message: 'Username and password are required.' });
    }

    const user = db.prepare('SELECT * FROM users WHERE username = ?').get(username.trim());
    if (!user) {
        return res.status(401).json({ message: 'Invalid credentials.' });
    }

    const isValid = verifyPassword(password, user.password_hash);
    if (!isValid) {
        return res.status(401).json({ message: 'Invalid credentials.' });
    }

    // Generate basic auth token to store on client for subsequent requests
    const credentials = Buffer.from(`${user.username}:${password}`).toString('base64');

    res.json({
        message: 'Login successful.',
        user: {
            id: user.id,
            username: user.username,
            name: user.name || user.username,
            role: user.role || 'user'
        },
        token: credentials
    });
});

// GET /api/auth/me - Validate current authentication
router.get('/me', (req, res) => {
    if (!req.user) {
        return res.status(401).json({ message: 'Not authenticated.' });
    }
    res.json({ user: req.user });
});

module.exports = router;
