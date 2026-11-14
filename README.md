# KinDrive

KinDrive is a family file and movie organizer. The frontend is a React 19 single page app built with Vite. The backend is an Express API backed by SQLite, with local filesystem storage for files and movies.

## Features

- **Role-Based File Ownership & Privacy**:
  - Normal family members (`standard` role) only see, browse, and manage their own uploaded files and created folders.
  - Family Head (`administrator` role) has full, unrestricted visibility and management access across all family members' files and folders.
  - Every file and folder tracks the creator/uploader with automatic backfill for existing files.
- **File & Folder Management**:
  - Browse, search, filter by format (image, video, document, etc.), sort by size or date, upload, move, rename, and delete files and folders.
  - Create and edit text notes (`.txt`) directly in the browser.
- **Folder Context Menu & ZIP Downloads**:
  - Right-click any folder card for quick actions: download as compressed ZIP, lock/unlock, or delete.
  - Batch download selected files as a single ZIP archive.
  - Download entire folders and their nested contents as a ZIP archive with empty folder preservation.
- **Interactive File Previews & Gallery**:
  - Media previews for videos, images, text notes, PDFs, and Office documents.
  - Multi-image gallery navigation with previous/next controls, keyboard navigation, and an image counter (`1 / N`).
- **File Details Modal**:
  - Dedicated "Details" action in the file menu presenting comprehensive metadata (Name, Type, Formatted Size & Bytes, Storage Path, Upload Date/Time, Uploaded By, and Lock status) in a clean modal.
- **PIN Lock Protection**:
  - Protect individual files and folders with a six-digit PIN.
- **Guest Movie Streaming**:
  - Browse and stream movies from the `Movies` storage folder, with optional guest access authenticated by a shared access code.
- **Family & Account Administration**:
  - Administrator dashboard to manage family members and user accounts with role assignment.
  - Short-lived JWT access tokens with rotating HttpOnly refresh cookie sessions.
- **Optimized for Large Files**:
  - Configurable upload limits with zero-timeout streaming for multi-gigabyte files and movies.

## Requirements

- Node.js 20 or newer
- npm

## Local development

Run the API and frontend in separate terminals from the repository root.

### Backend

```sh
cd backend
npm install
```

Configure the initial administrator before the first launch. Create `backend/.env` with at least:

```dotenv
ADMIN_USERNAME=admin
ADMIN_NAME=KinDrive Administrator
ADMIN_PASSWORD=replace-with-a-unique-password-at-least-12-characters
```

Then start the API:

```sh
npm run dev
```

The API listens on `http://localhost:3001`; check `http://localhost:3001/api/health`. The database is created and migrated automatically at `backend/data/homenest.db`. To initialize it explicitly, run `npm run db:init` from `backend/`. Initialization is idempotent; it does not erase existing data. The first administrator is seeded only when the database has no users.

### Frontend

In another terminal, from the repository root:

```sh
npm install
npm run dev
```

Vite serves the app at `http://localhost:5173` and proxies `/api` requests to `http://127.0.0.1:3001`. `make dev` starts both frontend and backend development servers when `make` is available.

## Configuration

Set backend configuration in `backend/.env`:

| Variable | Purpose | Default |
| --- | --- | --- |
| `PORT` | API listen port | `3001` |
| `ADMIN_USERNAME` | Username for the initial administrator | None; required to seed an empty database |
| `ADMIN_NAME` | Display name for the initial administrator | `Administrator` |
| `ADMIN_PASSWORD` | Initial administrator password; minimum 12 characters | None; required to seed an empty database |
| `AUTH_ACCESS_TOKEN_SECRET` | Secret for signing access tokens; required in production | Random per process in development |
| `STORAGE_BASE_DIR` | Root directory for uploaded files and movies | `backend/storage` |
| `MAX_UPLOAD_FILE_SIZE_BYTES` | Maximum size of each uploaded file (0 for unlimited) | `0` (unlimited) |
| `GUEST_MOVIE_ACCESS_CODE` | Shared code for guest movie access | Guest verification is disabled when unset |

Keep `backend/.env` private. In production, provide a unique `AUTH_ACCESS_TOKEN_SECRET` with at least 32 bytes of randomness. Access tokens last 15 minutes; refresh tokens are stored in an HttpOnly, SameSite=Lax cookie and can last up to seven days. Production cookies use the Secure flag. The frontend does not persist access tokens and clears older browser-stored credentials when it starts, so users may need to sign in again after upgrading.

## Storage and database

By default, uploaded content is stored under `backend/storage`, with movie files placed in `backend/storage/Movies`. Set `STORAGE_BASE_DIR` to move the storage root. Uploads are first written to a private `.uploads` staging directory and moved into place after validation. A request can include up to 100 files; the per-file size limit is configurable. Storage browsing returns paginated results with configurable page sizes (5, 10, 20, 50) and supports server-side filename and format filtering.

The SQLite database lives at `backend/data/homenest.db` and is created on startup. It contains tables for:
- `users`: User credentials, roles (`administrator` or `standard`), authentication versions, and activity timestamps.
- `family_members`: Detailed member profile information linked to user accounts.
- `refresh_tokens`: Active session tokens for authentication rotation.
- `locks`: PIN hashes protecting specific files and folders.
- `file_ownership`: Maps file and folder paths to owning `user_id`s, ensuring strict role-based access control. Unowned pre-existing files are automatically backfilled to the initial administrator on startup.
- `download_tickets`: Time-limited, single-use tokens for authorized media downloads and guest streaming.

Back up both the database and storage directory to preserve the application data.

## API overview

Protected calls use `Authorization: Bearer <accessToken>`. Login, refresh, logout, health, and guest movie verification are public; other account, family, and file APIs require authentication. User and family management operations require an administrator. Standard members can only access and manage files/folders they own.

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `GET` | `/api/health` | API health status |
| `POST` | `/api/auth/login` | Sign in and set the refresh cookie |
| `POST` | `/api/auth/refresh` | Rotate the refresh session and issue an access token |
| `POST` | `/api/auth/logout` | Revoke the refresh session |
| `GET` | `/api/auth/me` | Return the authenticated user |
| `GET`, `PUT` | `/api/auth/profile` | Read or update the current profile |
| `PUT` | `/api/auth/change-password` | Change the current password |
| `GET`, `POST`, `DELETE` | `/api/users` | List users; administrators can create and delete accounts |
| `GET`, `POST`, `PUT`, `DELETE` | `/api/family-members` | Manage family members (administrator only) |
| `GET` | `/api/files/browse?folder=&page=1&pageSize=10&search=&format=&sizeOrder=` | Browse paginated files and folders with ownership filtering and uploader details |
| `GET` | `/api/files/folders` | Return folder tree structure for navigation and move dialogs |
| `POST` | `/api/files` | Upload multipart files or create notes (records ownership) |
| `POST` | `/api/files/folders` | Create a folder (records ownership) |
| `PATCH` | `/api/files/folders` | Rename a folder (cascades locks & ownership) |
| `DELETE` | `/api/files/folders?path=` | Delete a folder and its contents |
| `GET` | `/api/files/item?path=` | Retrieve or stream file content (verifies ownership & lock) |
| `PATCH` | `/api/files/item` | Update text note content (verifies ownership) |
| `DELETE` | `/api/files/item?path=` | Delete a specific file (verifies ownership) |
| `POST` | `/api/files/move` | Move files to a target destination folder |
| `POST` | `/api/files/download-zip` | Download multiple selected files as a compressed ZIP |
| `POST` | `/api/files/download-folder-zip` | Download an entire folder and contents as a compressed ZIP |
| `POST`, `DELETE` | `/api/files/lock`, `/api/files/unlock` | Set or remove a six-digit PIN lock on a file or folder |
| `POST` | `/api/files/verify-pin` | Verify a PIN lock before accessing protected items |
| `POST` | `/api/files/download-ticket` | Issue a short-lived, path-scoped download ticket |
| `GET` | `/api/files/download/:ticket` | Stream ticket-authorized file content |
| `POST` | `/api/guest/movies/verify` | Verify the guest access code and issue a guest session |
| `GET` | `/api/guest/movies` | List movies using `x-guest-token` |
| `POST` | `/api/files/guest-movie-ticket` | Create a guest movie streaming ticket |
| `GET` | `/api/files/guest-movie/:ticket` | Stream guest movie with valid ticket |

## Build and lint

Run from the repository root:

```sh
npm run build
npm run lint
```

Backend scripts (run from `backend/`) are `npm start`, `npm run dev`, and `npm run db:init`.

## Deployment notes

The Vite production build is generated in `dist/`. The API and frontend hosting are separate processes; configure production hosting or a reverse proxy to serve the build and route `/api` to the backend. Set the backend environment variables, persist the SQLite data and storage directories, and use HTTPS so production refresh cookies can be sent securely.
