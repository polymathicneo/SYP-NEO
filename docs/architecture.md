# System Architecture

## Overview

The Smart Bus Transit System is a full-stack application consisting of:

1. **Backend API** (Node.js + Express + Socket.IO)
2. **Frontend** (Vanilla JS + Leaflet.js)
3. **Database** (MySQL 8.0+ with in-memory fallback)
4. **Prototype Server** (Python + SQLite for HIL testing)
5. **Firmware** (ESP32 C++ for physical hardware)

## Backend Architecture

```
src/
├── app.js                 # Express app setup
├── server.js              # Entry point
├── config/                # Configuration
│   ├── index.js           # Central config export
│   ├── env.js             # Environment validation
│   └── seedData.js        # Seed data for in-memory mode
├── db/                    # Database layer
│   ├── index.js           # Main DB export
│   ├── connection.js      # MySQL pool + in-memory fallback
│   ├── memoryStore.js     # In-memory relational store
│   └── queries/           # Domain-specific queries
│       ├── buses.js       # Bus & route queries
│       ├── seats.js       # Seat reservation queries
│       ├── telemetry.js   # GPS telemetry queries
│       ├── rfid.js        # RFID tap-to-pay queries
│       ├── collegeFees.js # College fee queries
│       ├── transactions.js # Transaction queries
│       └── users.js       # User queries
├── routes/                # API route handlers
│   ├── index.js           # Route registration
│   ├── buses.js           # Bus & stop endpoints
│   ├── seats.js           # Seat reservation endpoints
│   ├── telemetry.js       # Telemetry ingestion
│   ├── rfid.js            # RFID endpoints
│   ├── collegeFees.js     # College fee endpoints
│   └── transactions.js    # Transaction & user endpoints
├── services/              # Business logic services
│   ├── socketService.js   # Socket.IO connection management
│   └── notificationService.js # Real-time event emissions
├── middleware/            # Express middleware
│   ├── errorHandler.js    # Global error handling
│   ├── validation.js      # Request validation
│   └── rateLimiter.js     # Rate limiting
└── utils/                 # Shared utilities
    ├── helpers.js         # Helper functions
    └── constants.js       # Application constants
```

## Database Design

### Dual-Mode Operation

The system supports two database modes:

1. **MySQL Mode**: Production-ready with connection pooling
2. **In-Memory Mode**: Zero-config fallback for development/testing

Both modes expose identical APIs through the database layer.

### Schema

Key tables:
- `users` - Passengers, drivers, admins with RFID wallet
- `routes` - Transit routes
- `bus_stops` - Geocoded stops with sequence
- `buses` - Bus fleet with live telemetry
- `seats` - Seat inventory per bus
- `bookings` - Seat reservations with 10-min locks
- `transactions` - Audit trail for all payments
- `college_bus_passes` - Semester/monthly passes

## Real-Time Communication

Socket.IO events:
- `bus_location_update` - Live GPS broadcast
- `seat_status_changed` - Seat lock/confirm notifications
- `rfid_tap_notification` - Tap-to-pay confirmation
- `college_fee_paid` - Fee payment confirmation

## Frontend Architecture

```
public/
├── index.html             # Main SPA
├── css/style.css          # Styles
└── js/
    ├── app.js             # Entry point
    ├── socket.js          # Socket.IO client
    ├── map/               # Map module
    ├── seats/             # Seat reservation module
    ├── rfid/              # RFID module
    ├── collegeFees/       # College fees module
    └── utils/             # Shared utilities
```

## API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/buses` | List buses |
| GET | `/api/stops` | List transit stops |
| GET | `/api/routes` | List routes |
| GET | `/api/seats` | Get seat availability |
| POST | `/api/seats/lock` | Lock seat (10 min) |
| POST | `/api/seats/confirm` | Confirm booking |
| POST | `/api/telemetry` | Ingest GPS data |
| POST | `/api/rfid/tap` | Process RFID tap |
| GET | `/api/college-fees/profile/:id` | Student profile |
| POST | `/api/college-fees/pay` | Process fee payment |
| GET | `/api/transactions` | Transaction history |
| GET | `/api/users` | List users |

## Hardware Integration

The firmware (`firmware/esp32_bus_tracker.ino`) interfaces with:
- NEO-6M GPS (UART2)
- SIM800L GSM (UART1) for HTTP POST
- RC522 RFID (SPI)

Sends data to:
- `POST /api/telemetry` - GPS coordinates
- `POST /api/rfid/tap` - Card UID taps

## Deployment

1. Configure `.env` with database credentials
2. Run `npm start` or use `run_app.bat`/`run_app.ps1`
3. Access at `http://localhost:5000`

For prototype: `npm run prototype` (Python server on port 5000)