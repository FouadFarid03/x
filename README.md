# Moménte — Custom Seiko Mod Configurator

A full-stack web application for configuring and purchasing custom Seiko mod watches. Built as a university final-year project.

## Features

- **Watch Configurator** — 15 real dial designs, 8 real case photos, live preview with real-time pricing
- **AR Try-On** — MediaPipe Hands wrist tracking, watch overlays your real wrist via camera
- **Full Backend** — Node.js + Express + SQLite, JWT auth, cart, checkout, order tracking
- **Admin Dashboard** — order management, status updates, AR analytics

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | HTML, CSS, JavaScript |
| Backend | Node.js + Express |
| Database | SQLite (better-sqlite3) |
| Auth | JWT + bcrypt |
| AR | MediaPipe Hands (Google CDN) |

## Project Structure

```
momente/
├── index.html          ← Main app (configurator + AR + checkout + auth)
├── admin.html          ← Admin dashboard
├── backend/
│   ├── server.js       ← Express entry point
│   ├── package.json
│   ├── .env.example    ← Copy to .env and fill in
│   ├── db/
│   │   └── database.js ← SQLite schema + auto-seed
│   ├── middleware/
│   │   └── auth.js     ← JWT middleware
│   ├── routes/
│   │   └── index.js    ← All API routes
│   ├── scripts/
│   │   └── seed-admin.js
│   └── tests/
│       └── api.test.js
└── README.md
```

## Setup (5 minutes)

### 1. Install Node.js
Download from https://nodejs.org (LTS version)

### 2. Install backend dependencies
```bash
cd backend
npm install
```

### 3. Create environment file
```bash
cp .env.example .env
# Edit .env and set a proper JWT_SECRET
```

### 4. Start the backend
```bash
node server.js
# Runs at http://localhost:3001
# Database created automatically on first run
# Test: http://localhost:3001/api/health
```

### 5. Serve the frontend (new terminal)
```bash
cd ..
python3 -m http.server 8080
```

### 6. Open in browser
- **Main site:** http://localhost:8080/index.html
- **Admin:** http://localhost:8080/admin.html

## Create Admin Account

```bash
cd backend
node scripts/seed-admin.js admin@example.com yourpassword
```

Then log into admin.html with those credentials.

## Run Tests

Make sure the backend is running, then:
```bash
cd backend
node tests/api.test.js
```

## API Reference

| Method | Endpoint | Description |
|---|---|---|
| GET | /api/health | Health check |
| POST | /api/auth/register | Create account |
| POST | /api/auth/login | Login, get JWT |
| GET | /api/auth/me | Get profile |
| GET | /api/products/dials | All dials |
| GET | /api/products/cases | All cases |
| POST | /api/configurations | Save a build |
| GET | /api/configurations | My saved builds |
| DELETE | /api/configurations/:id | Delete build |
| GET | /api/cart | View cart |
| POST | /api/cart | Add to cart |
| DELETE | /api/cart/:id | Remove from cart |
| POST | /api/cart/merge | Merge guest cart on login |
| POST | /api/orders/checkout | Place order |
| GET | /api/orders | My orders |
| GET | /api/orders/admin/all | All orders (admin) |
| PUT | /api/orders/:id/status | Update order status (admin) |
| POST | /api/ar/session | Log AR session |
| GET | /api/ar/analytics | AR analytics (admin) |

## AR Notes

The AR feature requires the app to be served over HTTP (not opened as a file). Running `python3 -m http.server 8080` and opening `http://localhost:8080` is sufficient — no HTTPS needed on localhost.

## Disclaimer

Not affiliated with Seiko Watch Corporation. All mod components are aftermarket parts. Built for academic demonstration purposes.
