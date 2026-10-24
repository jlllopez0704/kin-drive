# KinDrive

KinDrive is a family organizer web application designed to manage family members and household details in one place. It features a React frontend powered by Vite and a Node.js + Express backend powered by SQLite.

---

## Project Structure

```text
remote-homenest/
├── backend/                  # Express REST API & SQLite database
│   ├── database/             # SQLite connection & table setup
│   ├── routes/               # API route handlers (family members, etc.)
│   ├── init-db.js            # Database initialization script
│   ├── schema.sql            # SQL schema definitions
│   ├── server.js             # Express application entry point
│   └── package.json          # Backend dependencies and scripts
├── src/                      # React frontend application
│   ├── App.jsx               # Main frontend interface
│   ├── App.css               # Application styles
│   └── main.jsx              # React DOM entry point
├── vite.config.js            # Vite configuration with API proxy
├── package.json              # Frontend dependencies and scripts
└── README.md
```

---

## Prerequisites

- **Node.js** (v18 or higher recommended)
- **npm** (comes with Node.js)

---

## Getting Started

To run the application locally, you will need to run both the **backend** and the **frontend** concurrently in two separate terminal windows.

### 1. Run the Backend

The backend runs an Express server on port `3001` with an SQLite database.

1. Open a terminal and navigate to the `backend` directory:
   ```bash
   cd backend
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

3. Configure the first administrator before starting a fresh installation:
   ```bash
   cp .env.example .env
   ```
   Set `ADMIN_USERNAME`, `ADMIN_NAME`, and a unique `ADMIN_PASSWORD` of at least 12 characters in `backend/.env`. The first administrator is created from these values only when the database contains no users. Existing databases are left unchanged. Keep `.env` private; it is ignored by Git.

4. Start the backend server:
   - **Development mode** (auto-reloads on file changes):
     ```bash
     npm run dev
     ```
   - **Production / standard mode**:
     ```bash
     npm start
     ```

5. The backend will be available at:
   - Base URL: `http://localhost:3001`
   - Health check: `http://localhost:3001/api/health`

> **Note:** The SQLite database is automatically created in `backend/data/homenest.db` upon starting the server. If you need to manually initialize or reset the schema, you can run:
> ```bash
> npm run db:init
> ```

---

### 2. Run the Frontend

The frontend is a React application served by Vite on port `5173`.

1. Open a second terminal window and navigate to the project root directory:
   ```bash
   cd /path/to/remote-homenest
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

3. Start the Vite development server:
   ```bash
   npm run dev
   ```

4. Open your browser and navigate to:
   ```text
   http://localhost:5173
   ```

> **API Proxy:** Vite is configured to automatically forward all `/api/*` requests to the backend server at `http://127.0.0.1:3001`. Ensure the backend server is running while using the frontend.

---

## Available Scripts

### Backend (`cd backend`)

| Command | Description |
|---|---|
| `npm run dev` | Runs the Express server in watch mode (`node --watch server.js`) |
| `npm start` | Runs the Express server (`node server.js`) |
| `npm run db:init` | Executes schema initialization script (`node init-db.js`) |

### Frontend (project root)

| Command | Description |
|---|---|
| `npm run dev` | Starts the Vite development server at `http://localhost:5173` |
| `npm run build` | Compiles and bundles production-ready frontend assets into `dist/` |
| `npm run preview` | Locally previews the production build |
| `npm run lint` | Runs ESLint to check for code issues |

---

## API Endpoints Overview

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/health` | Server health check and status |
| `GET` | `/api` | API information and version |
| `GET` | `/api/family-members` | Retrieve list of all family members |
| `POST` | `/api/family-members` | Create a new family member |
| `GET` | `/api/family-members/:id` | Retrieve a specific family member by ID |
| `DELETE` | `/api/family-members/:id` | Remove a family member by ID |
| `GET` | `/api/files` | List files stored in `backend/storage` |
| `POST` | `/api/files` | Upload a file to `backend/storage` (`multipart/form-data`, field: `file`) |
| `GET` | `/api/files/:filename` | View/download a file (`?download=true` to force download) |
| `DELETE` | `/api/files/:filename` | Delete a file from `backend/storage` |

