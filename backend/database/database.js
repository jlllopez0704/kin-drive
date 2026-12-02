const Database = require('better-sqlite3');
const fs = require('fs');
const path = require('path');

// Load backend/.env even when this module is imported by db:init or another cwd.
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

const dataDirectory = path.join(__dirname, '..', 'data');
fs.mkdirSync(dataDirectory, { recursive: true });

const databasePath = path.join(dataDirectory, 'homenest.db');
const db = new Database(databasePath);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');
db.pragma('busy_timeout = 5000');

const schema = fs.readFileSync(path.join(__dirname, '..', 'schema.sql'), 'utf8');
db.exec(schema);

const refreshTokenColumns = db.prepare('PRAGMA table_info(refresh_tokens)').all().map((column) => column.name);
if (!refreshTokenColumns.includes('remember_me')) {
    db.exec('ALTER TABLE refresh_tokens ADD COLUMN remember_me INTEGER NOT NULL DEFAULT 1');
}

function columns(table) {
    return db.prepare(`PRAGMA table_info(${table})`).all().map((column) => column.name);
}

const userColumns = columns('users');
if (!userColumns.includes('role')) {
    db.exec("ALTER TABLE users ADD COLUMN role TEXT NOT NULL DEFAULT 'standard'");
}
if (!userColumns.includes('auth_version')) {
    db.exec('ALTER TABLE users ADD COLUMN auth_version INTEGER NOT NULL DEFAULT 0');
}
if (!userColumns.includes('last_login_at')) {
    db.exec('ALTER TABLE users ADD COLUMN last_login_at INTEGER NOT NULL DEFAULT 0');
}
db.prepare("UPDATE users SET role = 'administrator' WHERE role = 'admin'").run();
db.prepare("UPDATE users SET role = 'standard' WHERE role = 'user'").run();

const memberColumns = columns('family_members');
if (!memberColumns.includes('user_id')) {
    db.exec('ALTER TABLE family_members ADD COLUMN user_id INTEGER REFERENCES users(id) ON DELETE SET NULL');
}

db.exec(`
    CREATE TABLE IF NOT EXISTS refresh_tokens (
        id TEXT PRIMARY KEY,
        user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        token_hash TEXT NOT NULL UNIQUE,
        expires_at INTEGER NOT NULL,
        revoked_at INTEGER,
        created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
    );
    CREATE INDEX IF NOT EXISTS refresh_tokens_user_id_idx ON refresh_tokens(user_id);
    CREATE TABLE IF NOT EXISTS download_tickets (
        token_hash TEXT PRIMARY KEY,
        user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
        file_path TEXT NOT NULL,
        expires_at INTEGER NOT NULL,
        created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
    );
    CREATE INDEX IF NOT EXISTS download_tickets_expires_at_idx ON download_tickets(expires_at);

    CREATE TABLE IF NOT EXISTS locks (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        path TEXT UNIQUE NOT NULL,
        type TEXT NOT NULL CHECK(type IN ('folder', 'file')),
        pin_hash TEXT NOT NULL,
        created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
        updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
    );
    CREATE INDEX IF NOT EXISTS locks_path_idx ON locks(path);

    CREATE TABLE IF NOT EXISTS file_ownership (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        path TEXT UNIQUE NOT NULL,
        user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        type TEXT NOT NULL CHECK(type IN ('folder', 'file')),
        created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
        updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
    );
    CREATE INDEX IF NOT EXISTS file_ownership_user_id_idx ON file_ownership(user_id);
    CREATE INDEX IF NOT EXISTS file_ownership_path_idx ON file_ownership(path);

    CREATE TABLE IF NOT EXISTS file_shares (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        path TEXT NOT NULL,
        type TEXT NOT NULL CHECK(type IN ('folder', 'file')),
        owner_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        shared_with_user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
        permission TEXT NOT NULL DEFAULT 'view',
        created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
    );
    CREATE INDEX IF NOT EXISTS file_shares_path_idx ON file_shares(path);
    CREATE INDEX IF NOT EXISTS file_shares_user_idx ON file_shares(shared_with_user_id);
    CREATE INDEX IF NOT EXISTS file_shares_owner_idx ON file_shares(owner_id);
    CREATE UNIQUE INDEX IF NOT EXISTS file_shares_user_unique_idx ON file_shares(path, shared_with_user_id) WHERE shared_with_user_id IS NOT NULL;
    CREATE UNIQUE INDEX IF NOT EXISTS file_shares_all_unique_idx ON file_shares(path) WHERE shared_with_user_id IS NULL;
`);

// Backfill unowned storage files and folders to the first administrator
try {
    const adminUser = db.prepare("SELECT id FROM users WHERE role = 'administrator' ORDER BY id ASC LIMIT 1").get();
    if (adminUser) {
        const storageDirectory = process.env.STORAGE_BASE_DIR && process.env.STORAGE_BASE_DIR.trim()
            ? path.resolve(process.env.STORAGE_BASE_DIR.trim())
            : path.resolve(__dirname, '..', 'storage');

        if (fs.existsSync(storageDirectory)) {
            const insertOwnership = db.prepare(`
                INSERT OR IGNORE INTO file_ownership (path, user_id, type)
                VALUES (?, ?, ?)
            `);

            function seedDirectory(dir, relPath = '') {
                const entries = fs.readdirSync(dir, { withFileTypes: true });
                for (const entry of entries) {
                    if (entry.name === '.uploads') continue;
                    const itemRelPath = relPath ? `${relPath}/${entry.name}` : entry.name;
                    if (entry.isDirectory()) {
                        insertOwnership.run(itemRelPath, adminUser.id, 'folder');
                        seedDirectory(path.join(dir, entry.name), itemRelPath);
                    } else if (entry.isFile()) {
                        insertOwnership.run(itemRelPath, adminUser.id, 'file');
                    }
                }
            }

            const seedTransaction = db.transaction(() => {
                seedDirectory(storageDirectory);
            });
            seedTransaction();
        }
    }
} catch (e) {
    console.error('Warning: Failed to backfill file ownership:', e.message);
}

const userCount = db.prepare('SELECT COUNT(*) AS count FROM users').get().count;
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

module.exports = db;
