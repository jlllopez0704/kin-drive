const db = require('../database/database');
const { verifyAccessToken } = require('../utils/tokens');
const { isLoginSessionExpired } = require('../utils/auth');

function authMiddleware(req, res, next) {
    const [scheme, token] = (req.headers.authorization || '').split(' ');
    if (scheme !== 'Bearer' || !token) return res.status(401).json({ message: 'Authentication required.' });

    const claims = verifyAccessToken(token);
    if (!claims) return res.status(401).json({ message: 'Access token is invalid or expired.' });
    const user = db.prepare('SELECT id, username, name, role, auth_version, last_login_at FROM users WHERE id = ?').get(claims.sub);
    const session = db.prepare(`
        SELECT id FROM refresh_tokens
        WHERE id = ? AND user_id = ? AND revoked_at IS NULL AND expires_at > ?
    `).get(claims.sid, claims.sub, Date.now());
    if (!user || !session || claims.ver !== (user.auth_version || 0)) {
        return res.status(401).json({ message: 'Access session is no longer valid.' });
    }

    if (isLoginSessionExpired(user.last_login_at)) {
        db.prepare('UPDATE refresh_tokens SET revoked_at = ? WHERE id = ?').run(Date.now(), claims.sid);
        return res.status(401).json({ message: 'Session expired – login date mismatch.' });
    }

    req.user = { id: user.id, username: user.username, name: user.name || user.username, role: user.role || 'standard' };
    req.authSessionId = claims.sid;
    next();
}

function requireAdmin(req, res, next) {
    if (!req.user || req.user.role !== 'administrator') return res.status(403).json({ message: 'Administrator access required.' });
    next();
}

module.exports = authMiddleware;
module.exports.requireAdmin = requireAdmin;
