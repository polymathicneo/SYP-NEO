# Prototype Server (HIL - Hardware-in-the-Loop)

## Overview

This is a zero-dependency Python prototype server that replicates the full API of the Node.js backend using only Python standard library (`http.server`, `sqlite3`, `json`). It's designed for:

- Rapid testing without Node.js/MySQL setup
- Hardware-in-the-Loop (HIL) simulation
- CI/CD environments
- Offline development

## Features

- ✅ Identical REST API to Node.js backend
- ✅ SQLite database (file-based, no server needed)
- ✅ 10-minute seat locking with auto-expiry
- ✅ RFID tap-to-pay simulation
- ✅ College fee payment with pass generation
- ✅ Live telemetry ingestion
- ✅ Serves the same frontend (`prototype/public/index.html`)
- ✅ Runs on Python 3.8+ with zero pip packages

## Quick Start

```bash
# From project root
python prototype/prototype_server.py

# Or via npm
npm run prototype
```

Server runs at `http://localhost:5000`

## API Compatibility

All endpoints match the Node.js backend exactly:

| Endpoint | Method | Status |
|----------|--------|--------|
| `/api/buses` | GET | ✅ |
| `/api/stops` | GET | ✅ |
| `/api/seats` | GET | ✅ |
| `/api/seats/lock` | POST | ✅ |
| `/api/seats/confirm` | POST | ✅ |
| `/api/telemetry` | POST | ✅ |
| `/api/rfid/tap` | POST | ✅ |
| `/api/college-fees/profile/:id` | GET | ✅ |
| `/api/college-fees/pay` | POST | ✅ |
| `/api/transactions` | GET | ✅ |
| `/api/users` | GET | ✅ |

## Database

SQLite database file: `prototype/transit_prototype.db`

Auto-created on first run with schema matching MySQL.

To reset:
```bash
rm prototype/transit_prototype.db
python prototype/prototype_server.py
```

## Frontend

Located at `prototype/public/index.html` - identical to main frontend but with prototype-specific adjustments.

## Hardware Integration

The prototype server accepts the same payloads as the production server:

- ESP32 telemetry → `POST /api/telemetry`
- ESP32 RFID taps → `POST /api/rfid/tap`

No firmware changes needed when switching between prototype and production.

## Architecture

```
prototype_server.py
├── SQLite Database (transit_prototype.db)
├── HTTP Server (port 5000)
│   ├── Static file server (/ → index.html)
│   ├── REST API (/api/*)
│   └── CORS enabled
└── In-memory seat lock cleanup (background thread)
```

## Differences from Production

| Feature | Prototype | Production |
|---------|-----------|------------|
| Database | SQLite | MySQL / In-Memory |
| Real-time | Polling (no WebSocket) | Socket.IO |
| Concurrency | Thread-safe SQLite | MySQL transactions / JS atomic |
| Auth | None | None |
| Deployment | Single file | Docker/PM2 |

## Extending

To add new endpoints:
1. Add route in `do_GET` or `do_POST`
2. Add SQL in `init_db()` if needed
3. Follow existing patterns

## Troubleshooting

| Issue | Solution |
|-------|----------|
| Port 5000 busy | Kill existing process or change PORT in script |
| DB locked | Delete `transit_prototype.db` and restart |
| Module not found | Ensure Python 3.8+ (uses only stdlib) |