const crypto = require('crypto');
const express = require('express');
const db = require('../database/database');
const { hashPassword, verifyPassword, isLoginSessionExpired } = require('../utils/auth');
const {
    REFRESH_TTL_SECONDS, REFRESH_COOKIE, signAccessToken, createOpaqueToken,
    hashToken, readCookie, setRefreshCookie, clearRefreshCookie,
} = require('../utils/tokens');

const router = express.Router();
const publicUser = (user) => {
    const fullName = [user.first_name, user.last_name].filter(Boolean).join(' ').trim();
    return {
        id: user.id,
        username: user.username,
        name: fullName || user.name || user.username,
        first_name: user.first_name || '',
        last_name: user.last_name || '',
        role: user.role || 'standard',
    };
};

function createSession(user, rememberMe = true) {
    db.prepare('DELETE FROM refresh_tokens WHERE revoked_at IS NOT NULL OR expires_at <= ?').run(Date.now());
    const id = crypto.randomUUID();
    const refreshToken = createOpaqueToken();
    const expiresAt = Date.now() + REFRESH_TTL_SECONDS * 1000;
    db.prepare('INSERT INTO refresh_tokens (id, user_id, token_hash, expires_at, remember_me) VALUES (?, ?, ?, ?, ?)')
        .run(id, user.id, hashToken(refreshToken), expiresAt, rememberMe ? 1 : 0);
    return { id, refreshToken, accessToken: signAccessToken(user, id) };
}

router.post('/login', (req, res) => {
    const { username, password, rememberMe } = req.body;
    if (!username || !password) return res.status(400).json({ message: 'Username and password are required.' });
    const user = db.prepare(`
        SELECT u.*, fm.first_name, fm.last_name
        FROM users u
        LEFT JOIN family_members fm ON fm.user_id = u.id
        WHERE u.username = ?
    `).get(username.trim());
    if (!user || !verifyPassword(password, user.password_hash)) return res.status(401).json({ message: 'Invalid credentials.' });
    const now = Date.now();
    db.prepare('UPDATE users SET last_login_at = ? WHERE id = ?').run(now, user.id);
    user.last_login_at = now;
    const shouldRemember = rememberMe === true;
    const session = createSession(user, shouldRemember);
    setRefreshCookie(res, session.refreshToken, shouldRemember);
    res.json({ accessToken: session.accessToken, expiresIn: 900, user: publicUser(user) });
});

router.post('/refresh', (req, res) => {
    const token = readCookie(req, REFRESH_COOKIE);
    if (!token) return res.status(401).json({ message: 'Refresh token is required.' });
    const now = Date.now();
    const session = db.prepare(`
        SELECT rt.id AS session_id, rt.remember_me, u.id, u.username, u.name, u.role, u.auth_version, u.last_login_at,
               fm.first_name, fm.last_name
        FROM refresh_tokens rt
        JOIN users u ON u.id = rt.user_id
        LEFT JOIN family_members fm ON fm.user_id = u.id
        WHERE rt.token_hash = ? AND rt.revoked_at IS NULL AND rt.expires_at > ?
    `).get(hashToken(token), now);
    if (!session) {
        clearRefreshCookie(res);
        return res.status(401).json({ message: 'Refresh token is invalid or expired.' });
    }

    if (!session.remember_me && isLoginSessionExpired(session.last_login_at, now)) {
        db.prepare('UPDATE refresh_tokens SET revoked_at = ? WHERE id = ?').run(now, session.session_id);
        clearRefreshCookie(res);
        return res.status(401).json({ message: 'Session expired – login date mismatch.' });
    }

    const nextRefresh = createOpaqueToken();
    const nextExpiry = now + REFRESH_TTL_SECONDS * 1000;
    db.prepare('UPDATE refresh_tokens SET token_hash = ?, expires_at = ? WHERE id = ?')
        .run(hashToken(nextRefresh), nextExpiry, session.session_id);
    setRefreshCookie(res, nextRefresh, Boolean(session.remember_me));
    res.json({ accessToken: signAccessToken(session, session.session_id), expiresIn: 900, user: publicUser(session) });
});

router.post('/logout', (req, res) => {
    const now = Date.now();
    const token = readCookie(req, REFRESH_COOKIE);
    if (token) db.prepare('UPDATE refresh_tokens SET revoked_at = ? WHERE token_hash = ?').run(now, hashToken(token));
    clearRefreshCookie(res);
    res.json({ message: 'Logged out.' });
});

router.get('/me', (req, res) => res.json({ user: req.user }));

router.get('/profile', (req, res) => {
    try {
        const user = db.prepare(`
            SELECT 
                u.id, u.username, u.name, u.role, u.created_at,
                fm.id as member_id, fm.first_name, fm.last_name, fm.relationship, fm.birth_date, fm.contact_number
            FROM users u
            LEFT JOIN family_members fm ON fm.user_id = u.id
            WHERE u.id = ?
        `).get(req.user.id);

        if (!user) {
            return res.status(404).json({ message: 'User not found.' });
        }

        const fullName = [user.first_name, user.last_name].filter(Boolean).join(' ').trim();

        res.json({
            id: user.id,
            username: user.username,
            name: fullName || user.name || user.username,
            role: user.role || 'standard',
            created_at: user.created_at,
            member_id: user.member_id,
            first_name: user.first_name || '',
            last_name: user.last_name || '',
            relationship: user.relationship || '',
            birth_date: user.birth_date || '',
            contact_number: user.contact_number || '',
        });
    } catch (err) {
        res.status(500).json({ message: `Failed to fetch profile: ${err.message}` });
    }
});

router.put('/profile', (req, res) => {
    try {
        const { name, first_name, last_name, relationship, birth_date, contact_number } = req.body;
        const trimmedFirst = typeof first_name === 'string' ? first_name.trim() : null;
        const trimmedLast = typeof last_name === 'string' ? last_name.trim() : null;
        const displayName = (name && typeof name === 'string' && name.trim()) ? name.trim() : null;

        const member = db.prepare('SELECT id, first_name, last_name FROM family_members WHERE user_id = ?').get(req.user.id);
        if (member) {
            db.prepare(`
                UPDATE family_members
                SET first_name = COALESCE(?, first_name),
                    last_name = COALESCE(?, last_name),
                    relationship = ?,
                    birth_date = ?,
                    contact_number = ?
                WHERE id = ?
            `).run(
                trimmedFirst,
                trimmedLast,
                relationship !== undefined ? (relationship?.trim() || null) : null,
                birth_date || null,
                contact_number !== undefined ? (contact_number?.trim() || null) : null,
                member.id
            );
        } else if (trimmedFirst !== null || trimmedLast !== null) {
            db.prepare(`
                INSERT INTO family_members (first_name, last_name, relationship, birth_date, contact_number, user_id)
                VALUES (?, ?, ?, ?, ?, ?)
            `).run(
                trimmedFirst || displayName || req.user.username,
                trimmedLast || '',
                relationship?.trim() || null,
                birth_date || null,
                contact_number?.trim() || null,
                req.user.id
            );
        }

        const effectiveFirst = trimmedFirst !== null ? trimmedFirst : (member?.first_name || '');
        const effectiveLast = trimmedLast !== null ? trimmedLast : (member?.last_name || '');
        const computedFullName = [effectiveFirst, effectiveLast].filter(Boolean).join(' ').trim();
        const finalDisplayName = computedFullName || displayName || req.user.username;

        db.prepare('UPDATE users SET name = ? WHERE id = ?').run(finalDisplayName, req.user.id);

        const updated = db.prepare(`
            SELECT 
                u.id, u.username, u.name, u.role, u.created_at,
                fm.id as member_id, fm.first_name, fm.last_name, fm.relationship, fm.birth_date, fm.contact_number
            FROM users u
            LEFT JOIN family_members fm ON fm.user_id = u.id
            WHERE u.id = ?
        `).get(req.user.id);

        const fullUpdatedName = [updated.first_name, updated.last_name].filter(Boolean).join(' ').trim() || updated.name || updated.username;

        res.json({
            message: 'Profile updated successfully.',
            user: {
                id: updated.id,
                username: updated.username,
                name: fullUpdatedName,
                role: updated.role || 'standard',
                created_at: updated.created_at,
                member_id: updated.member_id,
                first_name: updated.first_name || '',
                last_name: updated.last_name || '',
                relationship: updated.relationship || '',
                birth_date: updated.birth_date || '',
                contact_number: updated.contact_number || '',
            }
        });
    } catch (err) {
        res.status(500).json({ message: `Failed to update profile: ${err.message}` });
    }
});

router.put('/change-password', (req, res) => {
    try {
        const { currentPassword, newPassword } = req.body;
        if (!currentPassword || !newPassword) {
            return res.status(400).json({ message: 'Current password and new password are required.' });
        }
        if (typeof newPassword !== 'string' || newPassword.length < 4) {
            return res.status(400).json({ message: 'New password must be at least 4 characters.' });
        }

        const user = db.prepare('SELECT password_hash FROM users WHERE id = ?').get(req.user.id);
        if (!user || !verifyPassword(currentPassword, user.password_hash)) {
            return res.status(400).json({ message: 'Current password is incorrect.' });
        }

        const newHash = hashPassword(newPassword);
        db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(newHash, req.user.id);

        res.json({ message: 'Password changed successfully.' });
    } catch (err) {
        res.status(500).json({ message: `Failed to change password: ${err.message}` });
    }
});

module.exports = router;
