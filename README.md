# 🚍 Integrated Smart Bus Transit System

**Second Year Project (SYP 2026)**  
**Institution:** Itahari International College / London Metropolitan University  

---

## 📌 Overview
This project is an integrated public and college transit management system designed to address common transit challenges such as unpredictable bus arrivals, manual cash handling, and uncontrolled seat booking. 

The system connects an IoT hardware tracking device (ESP32 with GPS and RFID) to a Node.js/Express backend, serving real-time telemetry and map updates to a web dashboard built with Leaflet.js and Socket.IO.

---

## ✨ Core Features
* **Live GPS Bus Tracking:** Real-time bus position tracking along designated routes using Socket.IO and Leaflet.js.
* **Dynamic Seat Reservation:** Seat booking with an automatic 10-minute hold lock to prevent double bookings.
* **Contactless RFID Tap-to-Pay:** Simulates automated on-board card tap fare deduction with instant wallet balance updates.
* **College Bus Fees & Student Pass:** Manages monthly and semester transit pass subscriptions with integrated payment simulations (eSewa, Khalti, Stripe, Razorpay).
* **Driver & Device Geolocation Mode:** Allows drivers to stream their live device GPS (`navigator.geolocation`) directly as the bus position.
* **Admin Dashboard:** Full fleet, route, stop, user, seat, and transaction management portal for administrators.
* **JWT Authentication & RBAC:** Secure user registration and login with bcrypt password hashing and Role-Based Access Control (Passenger, Driver, Admin).

---

## 🛠️ Tech Stack
* **Backend:** Node.js (ES Modules), Express.js
* **Real-Time Communication:** Socket.IO
* **Database:** MySQL 8.0+ (with an automatic in-memory fallback for local development)
* **Frontend:** HTML5, CSS3, Vanilla JavaScript, Leaflet.js
* **Authentication:** JSON Web Tokens (JWT), bcryptjs
* **Hardware/Firmware:** ESP32, NEO-6M GPS Module, RC522 RFID Reader, SIM800L GSM (located in `firmware/`)
* **Testing & Linting:** Jest, Supertest, ESLint

---

## 📂 Project Structure
```text
SYP-NEO/
├── backend/
│   ├── database/
│   │   └── schema.sql              # Database schema & initial seed data
│   ├── scripts/
│   │   ├── seed-db.js              # Database seeding script
│   │   ├── start-dev.ps1           # Windows startup script
│   │   └── start-dev.sh            # Unix/Linux/macOS startup script
│   ├── src/
│   │   ├── config/                 # Environment & seed data configs
│   │   ├── db/                     # Connection pool & query handlers
│   │   ├── middleware/             # JWT auth, rate limiting & validation middlewares
│   │   ├── routes/                 # Express API routes (auth, buses, seats, admin, etc.)
│   │   ├── services/               # Socket.IO broadcasting service
│   │   ├── utils/                  # Helper functions & constants
│   │   └── app.js                  # Express app configuration
│   ├── tests/
│   │   └── integration/            # API & Admin integration test suites
│   └── server.js                   # Application entry point
├── frontend/
│   ├── css/                        # Stylesheets
│   ├── js/                         # Client scripts (auth, map, seats, rfid, collegeFees, admin, socket)
│   └── index.html                  # Main web portal (Login, Student & Admin Dashboards)
├── ERD/
│   └── bus_transit_erd.drawio      # Entity-Relationship Diagram (Draw.io format)
├── Wireframes/                     # UI/UX wireframes (Login, Register, Student, Seats, Pass, Admin)
├── firmware/
│   └── esp32_bus_tracker.ino       # Arduino C++ code for ESP32 tracking unit
├── package.json                    # Dependencies & scripts
└── README.md                       # Project documentation (this file)
```

---

## 🚀 Getting Started

### Prerequisites
* **Node.js** (v18 or higher)
* **MySQL 8.0+** (Optional: the application runs with an automatic in-memory fallback if MySQL is not running)

### Installation
1. Clone or open the project directory:
   ```bash
   cd SYP-NEO
   ```
2. Install dependencies:
   ```bash
   npm install
   ```
3. Configure environment variables (if needed):
   A default `.env` file is included with standard ports and configurations (or copy `.env.example` to `.env`).
4. Initialize database (if using local MySQL):
   ```bash
   npm run db:init
   ```
5. Run the server:
   ```bash
   npm start
   ```
6. Open your browser and visit:
   ```text
   http://localhost:5000
   ```

---

## 🔑 Demo Accounts
All demo accounts use the password `password123`:
* **Student / Passenger:** `student@transit.edu`
* **Driver:** `driver.ram@transit.edu`
* **Administrator:** `admin@transit.edu`

---

## 🧪 Running Tests & Linting
Run the automated integration test suite to verify all endpoints (auth, seat lock, RFID, bus routes, telemetry, admin):
```bash
npm test
```

Run ESLint to check code quality:
```bash
npm run lint
```
