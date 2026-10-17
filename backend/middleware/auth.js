const db = require('../database/database');
const { verifyPassword } = require('../utils/auth');

/**
 * Basic Authentication middleware checking against users table in SQLite.
 */
function basicAuthMiddleware(req, res, next) {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Basic ')) {
        res.setHeader('WWW-Authenticate', 'Basic realm="KinDrive"');
        return res.status(401).json({ message: 'Authentication required.' });
    }

    try {
        const credentials = Buffer.from(authHeader.split(' ')[1], 'base64').toString('utf8');
        const colonIndex = credentials.indexOf(':');

        if (colonIndex === -1) {
            return res.status(401).json({ message: 'Invalid authentication format.' });
        }

        const username = credentials.substring(0, colonIndex);
        const password = credentials.substring(colonIndex + 1);

        const user = db.prepare('SELECT * FROM users WHERE username = ?').get(username);
        if (!user || !verifyPassword(password, user.password_hash)) {
            return res.status(401).json({ message: 'Invalid username or password.' });
        }

        req.user = {
            id: user.id,
            username: user.username,
            name: user.name || user.username,
            role: user.role || 'user'
        };

        next();
    } catch {
        return res.status(401).json({ message: 'Invalid authentication header.' });
    }
}

/**
 * Middleware to restrict endpoints to admin users
 */
function requireAdmin(req, res, next) {
    if (!req.user || req.user.role !== 'administrator') {
        return res.status(403).json({ message: 'Administrator access required.' });
    }
    next();
}

/**
 * Flexible auth middleware that also checks req.query.token for file preview/downloads
 */
function flexibleAuthMiddleware(req, res, next) {
    if (req.query && req.query.token && !req.headers.authorization) {
        req.headers.authorization = `Basic ${req.query.token}`;
    }
    return basicAuthMiddleware(req, res, next);
}

module.exports = flexibleAuthMiddleware;
module.exports.basicAuth = basicAuthMiddleware;
module.exports.requireAdmin = requireAdmin;
