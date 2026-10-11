const express = require('express');
const db = require('../database/database');
const { hashPassword } = require('../utils/auth');
const { requireAdmin } = require('../middleware/auth');

const router = express.Router();

// GET /api/users - List users (authenticated)
// Returns list of users so they can be assigned / linked to family members
router.get('/', (req, res) => {
    try {
        const users = db.prepare(`
            SELECT id, username, name, role, created_at
            FROM users
            ORDER BY id ASC
        `).all();

        res.json(users);
    } catch (err) {
        res.status(500).json({ message: `Failed to fetch users: ${err.message}` });
    }
});

// POST /api/users - Create new user (Admin only)
router.post('/', requireAdmin, (req, res) => {
    const { username, password, name, role } = req.body;

    if (!username || typeof username !== 'string' || !username.trim()) {
        return res.status(400).json({ message: 'Username is required.' });
    }

    if (!password || typeof password !== 'string' || password.length < 4) {
        return res.status(400).json({ message: 'Password is required and must be at least 4 characters.' });
    }

    const cleanUsername = username.trim().toLowerCase();
    const existing = db.prepare('SELECT id FROM users WHERE LOWER(username) = ?').get(cleanUsername);
    if (existing) {
        return res.status(400).json({ message: 'Username already exists.' });
    }

    const userRole = role === 'administrator' ? 'administrator' : 'standard';
    const passwordHash = hashPassword(password);
    const displayName = (name && typeof name === 'string' && name.trim()) ? name.trim() : cleanUsername;

    try {
        const result = db.prepare(`
            INSERT INTO users (username, password_hash, name, role)
            VALUES (?, ?, ?, ?)
        `).run(cleanUsername, passwordHash, displayName, userRole);

        const newUser = db.prepare(`
            SELECT id, username, name, role, created_at
            FROM users
            WHERE id = ?
        `).get(result.lastInsertRowid);

        res.status(201).json({
            message: 'User created successfully.',
            user: newUser
        });
    } catch (err) {
        res.status(500).json({ message: `Failed to create user: ${err.message}` });
    }
});

// DELETE /api/users/:id - Delete a user (Admin only, cannot delete self or last admin)
router.delete('/:id', requireAdmin, (req, res) => {
    const targetId = Number(req.params.id);

    if (!Number.isSafeInteger(targetId) || targetId < 1) {
        return res.status(400).json({ message: 'Invalid user ID.' });
    }

    if (req.user.id === targetId) {
        return res.status(400).json({ message: 'Cannot delete your own account.' });
    }

    const targetUser = db.prepare('SELECT id, role FROM users WHERE id = ?').get(targetId);
    if (!targetUser) {
        return res.status(404).json({ message: 'User not found.' });
    }

    try {
        db.prepare('DELETE FROM users WHERE id = ?').run(targetId);
        res.json({ message: 'User deleted successfully.' });
    } catch (err) {
        res.status(500).json({ message: `Failed to delete user: ${err.message}` });
    }
});

module.exports = router;
