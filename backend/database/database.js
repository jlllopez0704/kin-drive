
const Database = require('better-sqlite3');
const path = require('path');
const fs = require('fs');

// Load backend/.env even when this module is imported by db:init or another cwd.
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

const dataDirectory = path.join(__dirname, '..', 'data');

fs.mkdirSync(dataDirectory, { recursive: true });

const databasePath = path.join(dataDirectory, 'homenest.db');

const db = new Database(databasePath);

// Enable foreign key enforcement.
db.pragma('foreign_keys = ON');

// Create tables
db.exec(`
    CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        username TEXT UNIQUE NOT NULL,
        password_hash TEXT NOT NULL,
        name TEXT,
        role TEXT NOT NULL DEFAULT 'standard',
        created_at TEXT NOT NULL DEFAULT (
            strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
        )
    );

    CREATE TABLE IF NOT EXISTS family_members (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        first_name TEXT NOT NULL,
        last_name TEXT NOT NULL,
        relationship TEXT,
        birth_date TEXT,
        contact_number TEXT,
        user_id INTEGER,
        created_at TEXT NOT NULL DEFAULT (
            strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
        ),
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
    );
`);

// Safe migrations for existing databases without columns
try {
    const userCols = db.prepare("PRAGMA table_info(users)").all();
    if (!userCols.some(c => c.name === 'role')) {
        db.exec("ALTER TABLE users ADD COLUMN role TEXT NOT NULL DEFAULT 'standard'");
    }
    // Migrate old role values to new names
    db.prepare("UPDATE users SET role = 'administrator' WHERE role = 'admin'").run();
    db.prepare("UPDATE users SET role = 'standard' WHERE role = 'user'").run();
} catch (e) {
    console.error('Migration warning (users.role):', e.message);
}

try {
    const memberCols = db.prepare("PRAGMA table_info(family_members)").all();
    if (!memberCols.some(c => c.name === 'user_id')) {
        db.exec("ALTER TABLE family_members ADD COLUMN user_id INTEGER REFERENCES users(id) ON DELETE SET NULL");
    }
} catch (e) {
    console.error('Migration warning (family_members.user_id):', e.message);
}

// Seed default admin user if no users exist
const userCount = db.prepare('SELECT COUNT(*) as count FROM users').get().count;
if (userCount === 0) {
    const defaultUsername = process.env.ADMIN_USERNAME?.trim();
    const defaultPassword = process.env.ADMIN_PASSWORD;
    if (!defaultUsername || !defaultPassword) {
        throw new Error(
            'No users exist. Set ADMIN_USERNAME and ADMIN_PASSWORD in backend/.env to create the first administrator.'
        );
    }
    if (defaultPassword.length < 12) {
        throw new Error('ADMIN_PASSWORD must be at least 12 characters for first-time administrator setup.');
    }

    const { hashPassword } = require('../utils/auth');
    const hashed = hashPassword(defaultPassword);
    
    db.prepare('INSERT INTO users (username, password_hash, name, role) VALUES (?, ?, ?, ?)')
      .run(defaultUsername.toLowerCase(), hashed, process.env.ADMIN_NAME?.trim() || 'Administrator', 'administrator');
    console.log(`First administrator created from backend/.env (username="${defaultUsername.toLowerCase()}").`);
}

console.log('SQLite database connected.');

module.exports = db;
