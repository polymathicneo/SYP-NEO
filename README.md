# Integrated Bus Tracking, Digital Fare Payment, and Seat Reservation System

**2nd-Year Semester Project (SYP 2026)**  
**Institution:** Itahari International College / London Metropolitan University  
**Student Name:** Shubham Sedai | **Student ID:** 25028947  
**Supervisor:** Mr. Achyut Parajuli  

---

## 🌟 Executive Summary

This project delivers an end-to-end smart public and university transit platform designed for beginner-friendly deployment, high reliability, and real-time interaction. It combines IoT hardware telemetry with a modular Node.js backend and a responsive Leaflet.js web application.

### Key Capabilities:
1. **Live GPS Bus Tracking & Telemetry**: Streams coordinates from an ESP32 micro-controller (or browser Device GPS) via HTTP POST / WebSockets to an interactive OpenStreetMap view.
2. **Dynamic 10-Minute Seat Reservation**: Atomic reservation engine with a 10-minute hold timer, seat layout visualization, and double-booking conflict prevention.
3. **Contactless RFID Tap-to-Pay**: Physical RC522 card reader emulation with student smart cards, instant balance deduction, and audio feedback.
4. **College Bus Fees & Student Pass Portal**: Semester and monthly transit pass issuance with eSewa, Khalti, Stripe, and Razorpay payment options.
5. **System Device Geolocation & Driver Mode**: Live browser GPS locating the user, computing distance to bus and ETA, and allowing any phone/laptop to act as the live bus beacon.
6. **JWT Authentication**: Complete registration and login system with bcrypt password hashing and role-based permissions (`PASSENGER`, `DRIVER`, `ADMIN`).

---

## 💻 Tech Stack (Minimal & Easy to Run)

| Layer | Technologies Used | Purpose |
|---|---|---|
| **Backend API** | Node.js (ES Modules), Express.js | REST API endpoints, routing, validation |
| **Real-Time Stream** | Socket.IO (WebSockets) | Sub-second telemetry & seat change broadcast |
| **Database** | MySQL 8.0+ / In-Memory Fallback | Dual-mode storage (runs with or without MySQL installed) |
| **Authentication** | JWT (`jsonwebtoken`), `bcryptjs` | Secure session tokens and encrypted passwords |
| **Frontend UI** | HTML5, CSS3, Vanilla JavaScript | Fast, zero-build lightweight frontend |
| **Interactive Map** | Leaflet.js, OpenStreetMap | Route polyline, stop markers, animated bus icon |
| **Hardware** | ESP32, NEO-6M GPS, RC522 RFID, SIM800L | Firmware written in Arduino C++ (`firmware/`) |

---

## 🚀 Quick Start Guide (Run in 1 Minute)

### Prerequisites:
- [Node.js](https://nodejs.org/) (v18.0.0 or higher)

### 1. Install Dependencies
```bash
npm install
```

### 2. Start the Server
```bash
npm start
```

Open your browser at:  
👉 **[http://localhost:5000](http://localhost:5000)**

> **Note on Database Storage:**  
> The system features an **automatic dual-mode database**. If MySQL is running locally on port 3306, it connects seamlessly. If MySQL is not installed, it automatically boots in **In-Memory Relational Mode** so all features work out-of-the-box with zero setup required!

### 3. Run Automated Tests
```bash
npm test
```
*(Runs 13 automated integration tests verifying authentication, seat holds, RFID transactions, and college fee passes).*

---

## 🏗️ System Architecture Diagram

```
+-------------------------------------------------------------+
|                     HARDWARE LAYER                          |
|  [ESP32] + [NEO-6M GPS] + [SIM800L GSM] + [RC522 RFID]      |
+-------------------------------------------------------------+
            | HTTP POST (Coordinates / RFID UID)
            v
+-------------------------------------------------------------+
|                      NODE.JS BACKEND                        |
|  - Express REST API (/api/telemetry, /api/seats, /api/auth) |
|  - Dual-Mode DAL: MySQL Pool <-> In-Memory Fallback         |
|  - Socket.IO Server (Event Emitter: bus_location_update)    |
+-------------------------------------------------------------+
       |                           |
       | WebSockets (Real-Time)    | REST API (JSON)
       v                           v
+-------------------------------------------------------------+
|                   WEB CLIENT (LEAFLET.JS)                   |
|  - Interactive Map (Route 101, Waypoints, Live Bus Marker)  |
|  - Device Geolocation & Proximity Metrics (ETA, Distance)   |
|  - 10-Minute Seat Reservation Grid (1A - 4B)                |
|  - College Bus Fee & Student Digital Pass Portal            |
|  - Contactless RFID Tap-to-Pay Simulator                    |
+-------------------------------------------------------------+
```

---

## 📁 Project Directory Structure

```
SYP-NEO/
├── server.js                     # Server entry point & Socket.IO initialization
├── schema.sql                    # Production MySQL 8.0 DDL scripts & seed data
├── package.json                  # Dependencies & npm scripts
├── firmware/
│   └── esp32_bus_tracker.ino     # C++ firmware for ESP32 + GPS + RFID + SIM800L
├── public/                       # Frontend Web Application
│   ├── index.html                # Main transit dashboard & modals
│   ├── css/
│   │   └── style.css             # Unified dark-mode stylesheet
│   └── js/
│       ├── socket.js             # Socket.IO client & activity logger
│       ├── auth.js               # Login, registration & user session state
│       ├── map.js                # Leaflet map, device GPS & digital twin
│       ├── seats.js              # Seat grid & 10-minute hold reservation
│       ├── rfid.js               # Tap-to-pay simulation & chime audio
│       └── collegeFees.js        # College bus fees & student transit pass
├── src/                          # Backend Architecture
│   ├── app.js                    # Express app & middleware config
│   ├── config/                   # Central configuration & seed data
│   ├── db/                       # Database queries & relational memory store
│   ├── middleware/               # JWT authentication middleware
│   ├── routes/                   # Modular REST API endpoints
│   └── services/                 # Socket.IO notification service
├── tests/                        # Automated Integration Tests
│   └── integration/
│       └── api.test.js           # 13 automated tests for all features
└── docs/                         # Academic documentation & hardware wiring guides
```

---

## 🎓 Academic Defense & Viva Demonstration Guide

When presenting this project to your university supervisor and external examiner:

1. **Demonstrate User Authentication**:
   - Show the **Log In** / **Register** modal in the header.
   - Click the **Quick Demo: Student** button to instantly authenticate as `student@transit.edu`.
   - Explain how `bcryptjs` securely hashes passwords and `jsonwebtoken` secures API calls.
2. **Demonstrate Real-Time Bus Tracking**:
   - Click **▶ Start Bus Movement** in the Digital Twin card.
   - Point to the live animated bus moving smoothly along Route 101 stops.
   - Explain that coordinates are broadcasted to the browser via Socket.IO events within milliseconds.
3. **Demonstrate System Device GPS & Driver Mode**:
   - Show that your browser accesses your real device position (`navigator.geolocation`).
   - Click **📍 Center On Me** to view distance to the bus and arrival ETA.
   - Toggle **📲 Driver Mode** to show that your phone/laptop can act as the physical transit bus.
4. **Demonstrate 10-Minute Seat Reservation**:
   - Click any green seat (e.g., Seat 2B).
   - Click **Hold Seat (10 Mins)**: seat turns yellow, hold reference is generated, and concurrent bookings are rejected (`409 Conflict`).
   - Click **Pay & Confirm** to simulate payment authorization via Stripe/Razorpay.
5. **Demonstrate College Bus Fees & Passes**:
   - Click **🎓 Pay College Bus Fees & Passes**.
   - Show the student pass card for **Shubham Sedai** (`NP05CP4A250062`).
   - Select **Semester Bus Pass (Rs. 12,000)** via **eSewa** or **Khalti** and process payment.
6. **Demonstrate Contactless RFID Tap-to-Pay**:
   - Select Student Shubham's RFID card (`E2806894`).
   - Click **Tap RFID Card Onboard** to demonstrate instant fare deduction and audio chime.
