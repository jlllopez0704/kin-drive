
const Database = require('better-sqlite3');
const path = require('path');
const fs = require('fs');

const databaseDirectory = path.join(__dirname, '..', 'database');

fs.mkdirSync(databaseDirectory, { recursive: true });

const databasePath = path.join(databaseDirectory, 'homenest.db');

const db = new Database(databasePath);

// Improve reliability for a small local application.
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');
db.pragma('busy_timeout = 5000');

console.log(`SQLite connected: ${databasePath}`);

module.exports = db;
