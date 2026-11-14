
require('dotenv').config();

const express = require('express');
const app = express();

const PORT = process.env.PORT || 3001;

// Middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Health check
app.get('/api/health', (req, res) => {
    res.json({
        success: true,
        app: 'KinDrive',
        message: 'KinDrive API is running',
        timestamp: new Date().toISOString(),
    });
});

// Root endpoint
app.get('/api', (req, res) => {
    res.json({
        name: 'KinDrive API',
        version: '1.0.0',
    });
});

// Guest movies API (public access protected by GUEST_MOVIE_ACCESS_CODE)
app.use('/api/guest/movies', require('./routes/guestMovies'));

const basicAuth = require('./middleware/auth');

// Auth API (login is public, /me is protected)
const authRouter = require('./routes/auth');
app.use('/api/auth', (req, res, next) => {
    if (req.path === '/login' || req.path === '/refresh' || req.path === '/logout') {
        return next();
    }
    return basicAuth(req, res, next);
}, authRouter);

// Users API (protected, admin actions enforced inside router)
app.use(
    '/api/users',
    basicAuth,
    require('./routes/users')
);

// Family members API (protected)
app.use(
    '/api/family-members',
    basicAuth,
    require('./routes/familyMembers')
);

// File storage API (protected)
app.use(
    '/api/files',
    (req, res, next) => {
        // Disable timeout completely for large file uploads and downloads
        req.setTimeout(0);
        res.setTimeout(0);
        if (req.socket) req.socket.setTimeout(0);

        if ((req.method === 'GET' || req.method === 'HEAD') && req.path.startsWith('/download/')) return next();
        return basicAuth(req, res, next);
    },
    require('./routes/files')
);

// Start server
const server = app.listen(PORT, '0.0.0.0', () => {
    console.log(`KinDrive API running at http://localhost:${PORT}`);
});

// Disable timeouts (0 = infinite) to support uploading huge files without time limits
server.timeout = 0;
server.keepAliveTimeout = 120000;
server.headersTimeout = 120000;
server.requestTimeout = 0;
