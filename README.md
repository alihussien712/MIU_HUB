# MIU Hub — Fullstack Demo (PHP + SQLite backend, Vite + React frontend)

A small demo fullstack app (ready-to-run) using:
- **Backend**: PHP 8+ (SQLite, file uploads)
- **Frontend**: Vite + React + TailwindCSS
- API base path: `/api` (exposed by `backend/public/index.php`)

This README contains very detailed instructions to run locally (development) and short notes about production deployment and troubleshooting.

---

## Table of contents
1. Prerequisites
2. Quick start (fastest path)
3. Detailed backend setup (Linux/macOS & Windows)
4. Detailed frontend setup
5. Running both together (dev)
6. Testing & verifying the API (curl examples)
7. Build for production & serve frontend with PHP
8. Common problems & fixes
9. Where to customize data / code
10. Security & production notes

---

## 1. Prerequisites

Make sure you have these installed:

**Required**
- PHP 8.0+ with `pdo_sqlite` enabled.
  - Check: `php -v` and `php -m | grep sqlite` (Linux/macOS) or `php -m` (Windows) and look for `pdo_sqlite`.
- Node.js 18+ and npm (or yarn). Check: `node -v` and `npm -v`.
- Git (optional, but handy).

**Optional but recommended**
- A modern browser (Chrome/Edge/Firefox).
- For Linux/macOS: `curl` for tests (or use Postman).

---

## 2. Quick start (fastest path)

Open two terminals.

Terminal A — backend:
```bash
cd miu-hub/backend
php seed.php           # optional: creates demo users & posts (overwrites demo data)
php -S localhost:8000 -t public
