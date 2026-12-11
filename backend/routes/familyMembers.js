
const express = require('express');
const db = require('../database/database');
const { hashPassword } = require('../utils/auth');
const { requireAdmin } = require('../middleware/auth');

const router = express.Router();

// GET /api/family-members
router.get('/', requireAdmin, (req, res) => {
    const members = db.prepare(`
        SELECT 
            fm.*,
            u.username as user_username,
            u.name as user_name,
            u.role as user_role
        FROM family_members fm
        LEFT JOIN users u ON fm.user_id = u.id
        ORDER BY fm.id DESC
    `).all();

    res.json(members);
});

// POST /api/family-members
// Atomically creates a linked user account and family member record.
router.post('/', requireAdmin, (req, res) => {
    const {
        first_name,
        last_name,
        relationship,
        birth_date,
        contact_number,
        username,
        password,
        role,
    } = req.body;

    // Validate member fields
    if (typeof first_name !== 'string' || !first_name.trim() ||
        typeof last_name !== 'string' || !last_name.trim()) {
        return res.status(400).json({ message: 'First name and last name are required.' });
    }

    // Validate user account fields
    if (!username || typeof username !== 'string' || !username.trim()) {
        return res.status(400).json({ message: 'Username is required.' });
    }
    if (!password || typeof password !== 'string' || password.length < 4) {
        return res.status(400).json({ message: 'Password must be at least 4 characters.' });
    }

    const cleanUsername = username.trim().toLowerCase();
    const existing = db.prepare('SELECT id FROM users WHERE LOWER(username) = ?').get(cleanUsername);
    if (existing) {
        return res.status(400).json({ message: `Username "${cleanUsername}" is already taken.` });
    }

    // Map role: 'administrator' → 'administrator', anything else → 'standard'
    const normalizedRole = role === 'administrator' ? 'administrator' : 'standard';
    const displayName = `${first_name.trim()} ${last_name.trim()}`;
    const passwordHash = hashPassword(password);

    try {
        const createMemberWithUser = db.transaction(() => {
            const userResult = db.prepare(`
                INSERT INTO users (username, password_hash, name, role)
                VALUES (?, ?, ?, ?)
            `).run(cleanUsername, passwordHash, displayName, normalizedRole);

            const newUserId = userResult.lastInsertRowid;

            const memberResult = db.prepare(`
                INSERT INTO family_members (
                    first_name, last_name, relationship, birth_date, contact_number, user_id
                )
                VALUES (?, ?, ?, ?, ?, ?)
            `).run(
                first_name.trim(),
                last_name.trim(),
                relationship || null,
                birth_date || null,
                contact_number || null,
                newUserId
            );

            return memberResult.lastInsertRowid;
        });

        const newMemberId = createMemberWithUser();

        const member = db.prepare(`
            SELECT 
                fm.*,
                u.username as user_username,
                u.name as user_name,
                u.role as user_role
            FROM family_members fm
            LEFT JOIN users u ON fm.user_id = u.id
            WHERE fm.id = ?
        `).get(newMemberId);

        res.status(201).json(member);
    } catch (err) {
        res.status(500).json({ message: `Failed to create family member: ${err.message}` });
    }
});

// GET /api/family-members/:id
router.get('/:id', requireAdmin, (req, res) => {
    const id = Number(req.params.id);

    if (!Number.isSafeInteger(id) || id < 1) {
        return res.status(400).json({ message: 'Invalid family member ID.' });
    }

    const member = db.prepare(`
        SELECT 
            fm.*,
            u.username as user_username,
            u.name as user_name,
            u.role as user_role
        FROM family_members fm
        LEFT JOIN users u ON fm.user_id = u.id
        WHERE fm.id = ?
    `).get(id);

    if (!member) {
        return res.status(404).json({ message: 'Family member not found.' });
    }

    res.json(member);
});

// PUT /api/family-members/:id/account
router.put('/:id', requireAdmin, (req, res) => {
    const id = Number(req.params.id);
    const { first_name, last_name, relationship, birth_date, contact_number } = req.body;
    if (!Number.isSafeInteger(id) || id < 1) return res.status(400).json({ message: 'Invalid family member ID.' });
    if (!first_name || !last_name) return res.status(400).json({ message: 'First name and last name are required.' });
    const result = db.prepare(`UPDATE family_members SET first_name = ?, last_name = ?, relationship = ?, birth_date = ?, contact_number = ? WHERE id = ?`)
        .run(first_name.trim(), last_name.trim(), relationship?.trim() || null, birth_date || null, contact_number?.trim() || null, id);
    if (!result.changes) return res.status(404).json({ message: 'Family member not found.' });
    res.json(db.prepare('SELECT * FROM family_members WHERE id = ?').get(id));
});

// PUT /api/family-members/:id/account
router.put('/:id/account', requireAdmin, (req, res) => {
    const id = Number(req.params.id);
    const { username, name, role } = req.body;

    if (!Number.isSafeInteger(id) || id < 1) {
        return res.status(400).json({ message: 'Invalid family member ID.' });
    }
    if (!username || typeof username !== 'string' || !username.trim()) {
        return res.status(400).json({ message: 'Username is required.' });
    }

    const member = db.prepare('SELECT user_id FROM family_members WHERE id = ?').get(id);
    if (!member || !member.user_id) {
        return res.status(404).json({ message: 'Linked user account not found.' });
    }

    const cleanUsername = username.trim().toLowerCase();
    const duplicate = db.prepare('SELECT id FROM users WHERE LOWER(username) = ? AND id != ?').get(cleanUsername, member.user_id);
    if (duplicate) {
        return res.status(400).json({ message: `Username "${cleanUsername}" is already taken.` });
    }

    try {
        db.prepare(`
            UPDATE users
            SET username = ?, name = ?, role = ?
            WHERE id = ?
        `).run(cleanUsername, (name || '').trim() || cleanUsername, role === 'administrator' ? 'administrator' : 'standard', member.user_id);

        const updated = db.prepare('SELECT id, username, name, role, created_at FROM users WHERE id = ?').get(member.user_id);
        res.json(updated);
    } catch (err) {
        res.status(500).json({ message: `Failed to update account: ${err.message}` });
    }
});

// PUT /api/family-members/:id/account/reset-password
router.put('/:id/account/reset-password', requireAdmin, (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isSafeInteger(id) || id < 1) {
        return res.status(400).json({ message: 'Invalid family member ID.' });
    }

    const member = db.prepare('SELECT user_id FROM family_members WHERE id = ?').get(id);
    if (!member || !member.user_id) {
        return res.status(404).json({ message: 'Linked user account not found.' });
    }

    const configuredResetPassword = (process.env.RESET_PASSWORD || process.env.reset_password || '').trim();
    if (!configuredResetPassword) {
        return res.status(500).json({ message: 'RESET_PASSWORD is not configured on the server.' });
    }

    try {
        const passwordHash = hashPassword(configuredResetPassword);
        db.prepare('UPDATE users SET password_hash = ?, auth_version = auth_version + 1 WHERE id = ?').run(passwordHash, member.user_id);
        db.prepare('UPDATE refresh_tokens SET revoked_at = ? WHERE user_id = ? AND revoked_at IS NULL')
            .run(Date.now(), member.user_id);
        res.json({ message: 'Password reset successfully.', resetPassword: configuredResetPassword });
    } catch (err) {
        res.status(500).json({ message: `Failed to reset password: ${err.message}` });
    }
});

// DELETE /api/family-members/:id
// Also deletes the linked user account if one exists.
router.delete('/:id', requireAdmin, (req, res) => {
    const id = Number(req.params.id);

    if (!Number.isSafeInteger(id) || id < 1) {
        return res.status(400).json({ message: 'Invalid family member ID.' });
    }

    const member = db.prepare('SELECT * FROM family_members WHERE id = ?').get(id);
    if (!member) {
        return res.status(404).json({ message: 'Family member not found.' });
    }

    try {
        db.transaction(() => {
            db.prepare('DELETE FROM family_members WHERE id = ?').run(id);
            // Also remove the linked user account (if any) unless it's the only admin
            if (member.user_id) {
                const linkedUser = db.prepare('SELECT role FROM users WHERE id = ?').get(member.user_id);
                if (linkedUser && linkedUser.role !== 'administrator') {
                    db.prepare('DELETE FROM users WHERE id = ?').run(member.user_id);
                } else if (linkedUser && linkedUser.role === 'administrator') {
                    // Count admins: only delete if more than 1 administrator remains
                    const adminCount = db.prepare("SELECT COUNT(*) as c FROM users WHERE role = 'administrator'").get().c;
                    if (adminCount > 1) {
                        db.prepare('DELETE FROM users WHERE id = ?').run(member.user_id);
                    }
                    // else keep the last administrator account
                }
            }
        })();

        res.status(204).send();
    } catch (err) {
        res.status(500).json({ message: `Failed to delete family member: ${err.message}` });
    }
});

module.exports = router;
