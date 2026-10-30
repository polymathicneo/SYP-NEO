# API Reference

## Base URL
\\\
http://localhost:5000/api
\\\

## Authentication
Currently no authentication required (academic project).

## Endpoints

### Buses & Routes

#### GET /buses
List all registered buses with route details.

#### GET /buses/:id
Get bus by ID.

#### GET /routes
List all active routes.

#### GET /stops
List all transit stops ordered by sequence.

#### GET /routes/:routeId/stops
Get stops for a specific route.

### Seat Reservation

#### GET /seats
Get seat availability for a bus on a date.

#### POST /seats/lock
Lock a seat for 10 minutes.

#### POST /seats/confirm
Confirm a locked seat after payment.

### Telemetry

#### POST /telemetry
Ingest GPS coordinates from ESP32 or simulator.

### RFID Tap-to-Pay

#### POST /rfid/tap
Process contactless card tap for fare deduction.

### College Fees

#### GET /college-fees/profile/:userId
Get student profile, active pass, and fee options.

#### POST /college-fees/pay
Process fee payment or wallet top-up.

### Transactions & Users

#### GET /transactions
Get recent transactions (default 20).

#### GET /users
List all users.

#### GET /users/:id
Get user by ID.

#### GET /users/rfid/:rfidUid
Get user by RFID UID.
