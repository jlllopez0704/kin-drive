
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
        app: 'HomeNest',
        message: 'HomeNest API is running',
        timestamp: new Date().toISOString(),
    });
});

// Root endpoint
app.get('/api', (req, res) => {
    res.json({
        name: 'HomeNest API',
        version: '1.0.0',
    });
});

// Family members API
app.use(
    '/api/family-members',
    require('./routes/familyMembers')
);

// File storage API
app.use(
    '/api/files',
    require('./routes/files')
);

// Start server
const server = app.listen(PORT, '0.0.0.0', () => {
    console.log(`HomeNest API running at http://localhost:${PORT}`);
});

// Disable timeout (0 = infinite) for large file uploads (up to 5GB)
server.timeout = 0;
server.keepAliveTimeout = 120000;
server.headersTimeout = 120000;
server.requestTimeout = 0;
