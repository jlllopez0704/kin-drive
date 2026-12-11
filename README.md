# KinDrive

> A self-hosted family file vault and movie streamer — built for households, not enterprises.

**KinDrive** is a full-stack, self-hostable web application that lets families organize, share, and stream their own files and home movies. The frontend is a React 19 SPA built with Vite and Tailwind CSS v4. The backend is an Express API backed by SQLite, with local filesystem storage — no cloud dependency required.

---

## 📸 Screenshots

| Home Page | File Storage |
|---|---|
| ![Home Page](docs/screenshots/Home-page.png) | ![File Storage](docs/screenshots/Storage.png) |

| Guest Movies Cinema | Family Member & Account Management |
|---|---|
| ![Guest Movies](docs/screenshots/guests-movies.png) | ![Family Members](docs/screenshots/family-member-account.png) |

### Settings
![Settings](docs/screenshots/settings.png)

---

## ✨ Features

### 🗂 File & Folder Management
- Browse, search, filter by format (image, video, document, PDF, etc.), and sort by size or date.
- Upload files (single or batch, up to 100 at a time) with configurable size limits.
- Create, rename, move, and delete files and folders.
- Create and edit plain-text notes (`.txt`) directly in the browser.
- Paginated file listings (5 / 10 / 20 / 50 per page) with server-side filtering.

### 🔐 Role-Based Access & Privacy
- **Standard members** see only their own uploaded files and created folders.
- **Family Head (administrator)** has full unrestricted visibility and management access across all members.
- Every file and folder automatically records its creator/uploader.

### 🤝 File Sharing
- Share individual files or entire folders with specific family members or with everyone.
- Dedicated **Shared** section showing items shared with you and items you've shared.
- Manage and revoke shares at any time.

### 📦 Downloads & Compression
- Right-click any folder for quick actions: download as ZIP, lock/unlock, or delete.
- Batch-download selected files as a single ZIP archive.
- Download entire folder trees as a ZIP archive with empty-folder preservation.

### 🎬 Movie Streaming
- Dedicated **Movies** section backed by a `Movies/` subfolder in storage.
- Organize movies into subfolders; browse and stream directly in the browser.
- Optional **guest access** (`/guest/movies`) protected by a shared access code — share with extended family without giving them a user account, with dynamic background synchronization from Settings.
- Large video files (>500 MB) are automatically queued for `ffmpeg` optimization in the background (`+faststart` for smooth streaming).

### 🖼 Previews & Gallery
- Inline media preview for videos, images, PDFs, text notes, and Office documents.
- Multi-image gallery with previous/next navigation, keyboard control, and a counter (`1 / N`).

### 🔒 PIN Lock Protection
- Protect any individual file or folder with a six-digit PIN.
- PIN hashes are stored server-side; the lock status is surfaced in directory listings.

### 📋 File Details
- A **Details** modal for each file showing: name, type, formatted size, storage path, upload date/time, uploader, and lock status.

### 🔑 Authentication & Sessions
- Secure login with PBKDF2-hashed passwords (100 000 iterations, SHA-512).
- Short-lived JWT access tokens (15 min) signed with HMAC-SHA256.
- Rotating opaque refresh tokens stored in HttpOnly, `SameSite=Lax` cookies (7-day lifetime, path-scoped).
- Session invalidation on password change, with 7-day persistence when **Remember me** is checked (otherwise calendar-day rollover enforcement) and remembered username + browser password autofill on the login form.
- Production mode enforces the `Secure` cookie flag and requires a configured `AUTH_ACCESS_TOKEN_SECRET`.

### 👨‍👩‍👧 Family & Account Administration
- Administrator dashboard to add, edit, and remove family member profiles (name, relationship, birthday, contact).
- Create, update, reset passwords (configured via `RESET_PASSWORD`), and delete user accounts with role assignment (`standard` / `administrator`).

### 🎨 Personalization & Settings
- Theme preferences (**Light**, **Dark**, or **System**) persisted in `localStorage`.
- Custom background wallpaper upload with client-side optimization, live preview, and reset to default.
- Customizable **Home Page Title** and **Home Page Description** captions with live wallpaper preview and `localStorage` persistence.

### ⚙️ Performance & Configuration
- Zero-timeout streaming for multi-gigabyte file uploads and downloads.
- Configurable per-file upload size limit (`MAX_UPLOAD_FILE_SIZE_BYTES`; default unlimited).
- Uploads staged in a private `.uploads` directory and atomically moved into place after validation.
- Path traversal protection via double-resolution (`fs.realpathSync`) on all file access.
- SQLite WAL mode and foreign-key enforcement for data integrity.

---

## 🛠 Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React 19, Vite 8, Tailwind CSS v4, shadcn/ui (Base UI), React Router v7 |
| Backend | Node.js 20+, Express 5, better-sqlite3 |
| Auth | Custom JWT (HMAC-SHA256) + opaque refresh tokens |
| Storage | Local filesystem + SQLite |
| Build | Vite (frontend), node --watch (backend dev) |

---

## 🚀 Getting Started

### Requirements

- **Node.js 20** or newer
- **npm**
- *(Optional)* `ffmpeg` on `PATH` for automatic large-video optimization

### 1. Clone the repository

```sh
git clone https://github.com/your-username/kin-drive.git
cd kin-drive
```

### 2. Configure the backend

```sh
cd backend
cp .env.example .env
```

Edit `backend/.env` and fill in your values:

```dotenv
# Initial administrator — used only to seed an empty database
ADMIN_USERNAME=admin
ADMIN_NAME=Your Name
ADMIN_PASSWORD=replace-with-a-unique-password-at-least-12-characters

# Secret for signing JWT access tokens (required in production, min 32 bytes)
AUTH_ACCESS_TOKEN_SECRET=replace-with-a-long-random-secret

# Password assigned when an administrator resets a user's password
RESET_PASSWORD=replace-with-a-unique-password-at-least-12-characters

# Optional: guest movie access code
GUEST_MOVIE_ACCESS_CODE=replace-with-a-long-random-code

# Optional: custom storage path and upload size limit
# STORAGE_BASE_DIR=/mnt/my-storage
# MAX_UPLOAD_FILE_SIZE_BYTES=10737418240
```

> [!IMPORTANT]
> Never commit `backend/.env`. It is listed in `.gitignore`. Always keep real credentials out of version control.

### 3. Install dependencies and start

**Backend** (from `backend/`):

```sh
npm install
npm run dev
```

The API starts at `http://localhost:3001`. Verify it: `http://localhost:3001/api/health`.

The SQLite database is created automatically at `backend/data/homenest.db` on first start. The initial administrator account is seeded once from your `.env` values when the database is empty.

**Frontend** (from the repository root, in a second terminal):

```sh
npm install
npm run dev
```

Vite serves the app at `http://localhost:5173` and proxies all `/api` requests to the backend.

> [!TIP]
> Run `make dev` from the repository root to start both servers in parallel (requires `make`).

---

## ⚙️ Configuration Reference

All backend configuration goes in `backend/.env`.

| Variable | Purpose | Default |
|---|---|---|
| `PORT` | API listen port | `3001` |
| `ADMIN_USERNAME` | Username for the initial administrator | Required to seed an empty database |
| `ADMIN_NAME` | Display name for the initial administrator | `Administrator` |
| `ADMIN_PASSWORD` | Initial administrator password (min 12 characters) | Required to seed an empty database |
| `AUTH_ACCESS_TOKEN_SECRET` | Secret for signing JWT access tokens (min 32 bytes) | Random per process (dev only — **required in production**) |
| `RESET_PASSWORD` | Password assigned when an administrator resets a user account | Required for admin password reset |
| `STORAGE_BASE_DIR` | Root directory for uploaded files and movies | `backend/storage` |
| `MAX_UPLOAD_FILE_SIZE_BYTES` | Maximum size per uploaded file; `0` for unlimited | `0` (unlimited) |
| `GUEST_MOVIE_ACCESS_CODE` | Shared code for guest movie access | Guest verification disabled when unset |

---

## 🗄 Storage & Database

### File Storage

Uploaded files live under `STORAGE_BASE_DIR` (defaults to `backend/storage/`). Movies are placed in the `Movies/` subfolder. Uploads are staged in a hidden `.uploads/` directory and moved atomically into place after validation.

### SQLite Database

The database lives at `backend/data/homenest.db` and is created on startup with schema migrations applied automatically.

| Table | Purpose |
|---|---|
| `users` | Credentials, roles, auth version, activity timestamps |
| `family_members` | Profile info (name, relationship, birthday, contact) linked to user accounts |
| `refresh_tokens` | Active rotating session tokens |
| `locks` | PIN hashes protecting individual files and folders |
| `file_ownership` | Maps file/folder paths to their owning user |
| `file_shares` | Share grants (per-user or family-wide) |
| `download_tickets` | Time-limited, path-scoped download tokens |

> [!CAUTION]
> Back up both `backend/data/` and your storage directory regularly. Losing either means losing data.

---

## 📡 API Overview

Protected endpoints require `Authorization: Bearer <accessToken>`. Public endpoints: `POST /api/auth/login`, `POST /api/auth/refresh`, `POST /api/auth/logout`, `GET /api/health`, and all `/api/guest/movies` routes.

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/health` | API health check |
| `POST` | `/api/auth/login` | Sign in and set the refresh cookie |
| `POST` | `/api/auth/refresh` | Rotate refresh session and issue a new access token |
| `POST` | `/api/auth/logout` | Revoke the current refresh session |
| `GET` | `/api/auth/me` | Return the authenticated user |
| `GET`, `PUT` | `/api/auth/profile` | Read or update the current user's profile |
| `PUT` | `/api/auth/change-password` | Change the current user's password |
| `GET`, `POST`, `DELETE` | `/api/users` | List users; admins can create and delete accounts |
| `GET`, `POST`, `PUT`, `DELETE` | `/api/family-members` | Manage family member profiles (admin only) |
| `GET` | `/api/files/browse` | Browse paginated files and folders with ownership filtering |
| `GET` | `/api/files/folders` | Return full folder tree for navigation/move dialogs |
| `GET` | `/api/files/shared` | List items shared with or by the current user |
| `GET`, `POST`, `DELETE` | `/api/files/share` | Get, create, or remove share grants |
| `POST` | `/api/files` | Upload files or create text notes |
| `POST` | `/api/files/folders` | Create a new folder |
| `PATCH` | `/api/files/folders` | Rename a folder (cascades locks and ownership) |
| `DELETE` | `/api/files/folders` | Delete a folder and its contents |
| `GET` | `/api/files/item` | Retrieve or stream a file (verifies ownership and lock) |
| `PATCH` | `/api/files/item` | Update a text note's content |
| `DELETE` | `/api/files/item` | Delete a file |
| `POST` | `/api/files/move` | Move files to a target folder |
| `POST` | `/api/files/download-zip` | Download selected files as a ZIP |
| `POST` | `/api/files/download-folder-zip` | Download an entire folder as a ZIP |
| `POST`, `DELETE` | `/api/files/lock`, `/api/files/unlock` | Set or remove a PIN lock |
| `POST` | `/api/files/verify-pin` | Verify a PIN before accessing a locked item |
| `POST` | `/api/files/download-ticket` | Issue a short-lived download ticket |
| `GET` | `/api/files/download/:ticket` | Stream ticket-authorized file content |
| `POST` | `/api/guest/movies/verify` | Verify guest access code and issue a guest session |
| `GET` | `/api/guest/movies` | List movies (guest session required) |
| `POST` | `/api/files/guest-movie-ticket` | Create a guest movie streaming ticket |
| `GET` | `/api/files/guest-movie/:ticket` | Stream a guest movie with a valid ticket |

---

## 🏗 Build & Lint

From the repository root:

```sh
npm run build   # Vite production build → dist/
npm run lint    # ESLint
```

Backend scripts (run from `backend/`):

```sh
npm start       # Production server
npm run dev     # Development server with --watch
npm run db:init # Initialize/migrate database explicitly (idempotent)
```

---

## 🚢 Deployment

1. **Build the frontend**: `npm run build` from the repository root. Output is in `dist/`.
2. **Configure environment**: Set all required `backend/.env` variables, especially `AUTH_ACCESS_TOKEN_SECRET` (≥32 random bytes) and `STORAGE_BASE_DIR`.
3. **Serve behind a reverse proxy** (nginx, Caddy, etc.):
   - Serve `dist/` for all non-API routes.
   - Proxy `/api` requests to the Node.js backend (`http://localhost:3001` by default).
4. **Use HTTPS**: Production refresh cookies use the `Secure` flag and will not be sent over plain HTTP.
5. **Persist data**: Mount or symlink `backend/data/` and your `STORAGE_BASE_DIR` to durable storage.
6. **Process management**: Use `pm2`, `systemd`, or Docker to keep the backend alive.

---

## 🔒 Security Notes

- Passwords are hashed with PBKDF2 (SHA-512, 100 000 iterations, random salt).
- Refresh token values are never stored; only their SHA-256 hash is persisted.
- Access token verification uses `crypto.timingSafeEqual` to prevent timing attacks.
- All file and directory resolution uses `path.resolve` + `fs.realpathSync` to prevent path traversal.
- Download tickets are single-use, path-scoped, and expire after 5 minutes.
- In production, `AUTH_ACCESS_TOKEN_SECRET` is required (enforced at startup) and must be ≥32 bytes.

---

## 📄 License

[MIT](LICENSE) © 2026 John Lenn Lopez
