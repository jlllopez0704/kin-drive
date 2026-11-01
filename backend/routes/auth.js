const crypto = require('crypto');
const express = require('express');
const db = require('../database/database');
const { verifyPassword, isLoginSessionExpired } = require('../utils/auth');
const {
    REFRESH_TTL_SECONDS, REFRESH_COOKIE, signAccessToken, createOpaqueToken,
    hashToken, readCookie, setRefreshCookie, clearRefreshCookie,
} = require('../utils/tokens');

const router = express.Router();
const publicUser = (user) => ({
    id: user.id, username: user.username, name: user.name || user.username, role: user.role || 'standard',
});

function createSession(user) {
    db.prepare('DELETE FROM refresh_tokens WHERE revoked_at IS NOT NULL OR expires_at <= ?').run(Date.now());
    const id = crypto.randomUUID();
    const refreshToken = createOpaqueToken();
    const expiresAt = Date.now() + REFRESH_TTL_SECONDS * 1000;
    db.prepare('INSERT INTO refresh_tokens (id, user_id, token_hash, expires_at) VALUES (?, ?, ?, ?)')
        .run(id, user.id, hashToken(refreshToken), expiresAt);
    return { id, refreshToken, accessToken: signAccessToken(user, id) };
}

router.post('/login', (req, res) => {
    const { username, password } = req.body;
    if (!username || !password) return res.status(400).json({ message: 'Username and password are required.' });
    const user = db.prepare('SELECT * FROM users WHERE username = ?').get(username.trim());
    if (!user || !verifyPassword(password, user.password_hash)) return res.status(401).json({ message: 'Invalid credentials.' });
    const now = Date.now();
    db.prepare('UPDATE users SET last_login_at = ? WHERE id = ?').run(now, user.id);
    user.last_login_at = now;
    const session = createSession(user);
    setRefreshCookie(res, session.refreshToken);
    res.json({ accessToken: session.accessToken, expiresIn: 900, user: publicUser(user) });
});

router.post('/refresh', (req, res) => {
    const token = readCookie(req, REFRESH_COOKIE);
    if (!token) return res.status(401).json({ message: 'Refresh token is required.' });
    const now = Date.now();
    const session = db.prepare(`
        SELECT rt.id AS session_id, u.id, u.username, u.name, u.role, u.auth_version, u.last_login_at
        FROM refresh_tokens rt JOIN users u ON u.id = rt.user_id
        WHERE rt.token_hash = ? AND rt.revoked_at IS NULL AND rt.expires_at > ?
    `).get(hashToken(token), now);
    if (!session) {
        clearRefreshCookie(res);
        return res.status(401).json({ message: 'Refresh token is invalid or expired.' });
    }

    if (isLoginSessionExpired(session.last_login_at, now)) {
        db.prepare('UPDATE refresh_tokens SET revoked_at = ? WHERE id = ?').run(now, session.session_id);
        clearRefreshCookie(res);
        return res.status(401).json({ message: 'Session expired – login date mismatch.' });
    }

    const nextRefresh = createOpaqueToken();
    const nextExpiry = now + REFRESH_TTL_SECONDS * 1000;
    db.prepare('UPDATE refresh_tokens SET token_hash = ?, expires_at = ? WHERE id = ?')
        .run(hashToken(nextRefresh), nextExpiry, session.session_id);
    setRefreshCookie(res, nextRefresh);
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

module.exports = router;
