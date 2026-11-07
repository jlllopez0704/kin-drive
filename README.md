# KinDrive

KinDrive is a family organizer and shared file-storage app. The frontend uses React and Vite; the API uses Express and SQLite.

## Local development

Use Node.js 20 or newer. Install and run the backend and frontend in separate terminals:

### 1. Run the Backend

1. Install backend dependencies:
   ```bash
   cd backend && npm install
   ```

2. Configure the first administrator before starting a fresh installation:
   ```bash
   cp .env.example .env
   ```
   Set `ADMIN_USERNAME`, `ADMIN_NAME`, and a unique `ADMIN_PASSWORD` of at least 12 characters in `backend/.env`. The first administrator is created from these values only when the database contains no users. Existing databases are left unchanged. Keep `.env` private; it is ignored by Git.

3. Start the backend server:
   - **Development mode** (auto-reloads on file changes):
     ```bash
     npm run dev
     ```
   - **Production / standard mode**:
     ```bash
     npm start
     ```

4. The backend will be available at:
   - Base URL: `http://localhost:3001`
   - Health check: `http://localhost:3001/api/health`

> **Note:** The SQLite database is automatically created in `backend/data/homenest.db` upon starting the server. If you need to manually initialize or reset the schema, you can run:
> ```bash
> npm run db:init
> ```

---

### 2. Run the Frontend

```sh
npm install
npm run dev
```

Vite serves the app at `http://localhost:5173` and proxies `/api` to the backend on port 3001. The API health endpoint is `/api/health`.

The backend creates and migrates the canonical SQLite database at `backend/data/homenest.db` on startup. `cd backend && npm run db:init` runs the same idempotent initialization against that database; it does not reset or replace existing data.

## Configuration

Set these variables in `backend/.env` for production:

| Variable | Purpose |
| --- | --- |
| `AUTH_ACCESS_TOKEN_SECRET` | Secret used to sign access tokens; required when `NODE_ENV=production`. Use a unique random value of at least 32 bytes. |
| `ADMIN_USERNAME` | Username for the first seeded administrator (default `admin`). |
| `ADMIN_PASSWORD` | Password for the first seeded administrator (default `admin123`; set a unique value before first startup). |
| `MAX_UPLOAD_FILE_SIZE_BYTES` | Per-file upload limit (default 5 GiB). |
| `PORT` | API port (default 3001). |

The frontend keeps 15-minute access tokens in memory. A rotating, revocable refresh token is held in an HttpOnly, SameSite=Lax cookie for up to seven days. Existing browser-stored credentials are cleared at startup, so users sign in again after upgrading.

## File storage

Files are streamed to a private staging directory and moved into `backend/storage` after upload validation. A request may contain up to 100 files; each file defaults to a 5 GiB maximum, configurable with `MAX_UPLOAD_FILE_SIZE_BYTES`. Directory browsing is paginated on the server, 50 files per page, with server-side filename search and numbered navigation. Direct browser downloads and media previews use short-lived, path-scoped tickets.

## API overview

Protected API calls use `Authorization: Bearer <accessToken>`.

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `POST` | `/api/auth/login` | Sign in; returns an access token and sets the refresh cookie. |
| `POST` | `/api/auth/refresh` | Rotate the refresh cookie and issue a new access token. |
| `POST` | `/api/auth/logout` | Revoke the refresh session and clear its cookie. |
| `GET` | `/api/auth/me` | Return the authenticated user. |
| `GET` | `/api/files/browse?folder=&page=1&pageSize=50&search=` | Return one page of files, folders, and pagination metadata. |
| `POST` | `/api/files` | Upload multipart fields `files`, `folder`, and optional `conflictAction`. |
| `POST` | `/api/files/download-ticket` | Issue a short-lived ticket for a file path. |
| `GET` | `/api/files/download/:ticket` | Stream a ticket-authorized download or media response. |
| `GET`, `POST`, `PUT`, `DELETE` | `/api/family-members` | Manage family records and linked accounts (admin operations require an administrator). |
| `GET`, `POST`, `DELETE` | `/api/users` | List, create, or delete user accounts (admin writes require an administrator). |

Browse responses have `{ files, folders, pagination }`; `pagination` contains `page`, `pageSize`, `total`, and `totalPages`. Page size is capped at 50.

## Versioning

KinDrive follows Semantic Versioning (`MAJOR.MINOR.PATCH`). Versioning scripts in `package.json` can be invoked manually or automatically via CI/CD:

```sh
# Patch bump (bug fixes): e.g. 1.3.1 -> 1.3.2
npm run version:patch

# Minor bump (new features): e.g. 1.3.1 -> 1.4.0
npm run version:minor

# Major bump (breaking changes): e.g. 1.3.1 -> 2.0.0
npm run version:major
```

### Automated Versioning on Merge to `main`
When branches or pull requests are merged into `main`, the GitHub Actions deployment workflow automatically determines the version bump type from commit messages:
- **New Feature** (`feat:`, `feat(...)`, `feature/`): triggers `npm run version:minor`.
- **Bug Fix** (`fix:`, `fix(...)`, `fix/`, `bugfix/`): triggers `npm run version:patch`.
- **Breaking Change** (`BREAKING CHANGE:`, `feat!:`): triggers `npm run version:major`.

The workflow commits the version update back to GitHub with `[skip ci]`, creates a matching git tag (`vX.Y.Z`), and pushes both to `origin main`.

## Deployment & CI/CD

KinDrive uses GitHub Actions ([.github/workflows/deploy.yml](.github/workflows/deploy.yml)) running on a self-hosted Linux runner.

Upon pushing or merging to `main`:
1. **Pulls Code**: Fast-forwards `main` with `git merge --ff-only origin/main`.
2. **Installs Dependencies**: Runs `npm ci`.
3. **Auto-Updates Version**: Runs `npm run version:minor` or `npm run version:patch` based on merged commits, commits with `[skip ci]`, creates git tag `vX.Y.Z`, and pushes to `origin main`.
4. **Builds Frontend**: Runs `npm run build`.
5. **Restarts Services**: Reloads the application and restarts all PM2 services:
   ```bash
   pm2 reload kin-drive --update-env
   pm2 restart all
   ```

## Process Management (PM2)

In production, KinDrive services are managed by PM2:

```sh
# View process status
pm2 status

# Zero-downtime reload of Kin Drive
pm2 reload kin-drive --update-env

# Restart all running PM2 processes
pm2 restart all

# View streaming logs
pm2 logs

# Monitor CPU and memory usage
pm2 monit
```

## Checks

```sh
npm run build
npm run lint
```

Backend scripts are `npm start`, `npm run dev`, and `npm run db:init` from `backend/`.
