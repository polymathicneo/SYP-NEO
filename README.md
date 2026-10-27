# Smart Bus Transit System: Tracking, Tap-to-Pay & Dynamic Seat Reservation

**Academic Project (SYP 2026)** — London Metropolitan University / Itahari International College  
**Author:** Shubham Sedai (ID: 25028947) | **Supervisor:** Mr. Achyut Parajuli  

---

## 🚀 One-Click Quickstart

The project has been installed and configured on your machine.

### Option 1: Double-Click Desktop Launcher
Simply double-click `run_app.bat` (or execute `.\run_app.ps1` in PowerShell).  
This automatically starts the Node.js API server and opens the live transit map at:
👉 **[http://localhost:5000](http://localhost:5000)**

### Option 2: Command Line
```bash
npm start
```

---

## 🛠 Features & Capabilities

1. **Device Location of System (Real GPS Integration):**
   - Accesses your laptop/phone's hardware GPS via browser `navigator.geolocation`.
   - Plots your real position on OpenStreetMap with a pulsing blue marker.
   - Calculates real-time **Distance to Bus** (km) using the Haversine formula and computes live **Bus Arrival ETA**.
   - Identifies the nearest bus stop along Route 101.
   - **Driver Mode Switch (`📲 Use My GPS as Bus`):** Allows you to use your device as a physical GPS transmitter, streaming your real movement to the server as BUS-01!

2. **College Bus Fees & Student Pass Portal:**
   - Dedicated campus transport fee payment system for university students.
   - Student profile: **Shubham Sedai** (College ID: `NP05CP4A250062`, University ID: `25028947`).
   - Supports:
     - **Semester College Bus Pass (6 Months):** Rs. 12,000 (Unlimited rides).
     - **Monthly College Bus Pass (30 Days):** Rs. 2,500.
     - **RFID Smart Card Wallet Recharge:** Instant top-up (Rs. 500 / Rs. 1,000).
   - Multi-gateway checkout options: **eSewa**, **Khalti**, **Stripe**, and **Razorpay**.
   - Generates an official digital transit pass with verification token and barcode.

3. **Interactive Leaflet.js Map:**
   - Real-time OpenStreetMap rendering of transit stops along Route 101.
   - Live animated bus marker traversing the route coordinates with speed and ETA.
2. **Dynamic 10-Minute Seat Reservation:**
   - Visual 8-seat bus floorplan (1A–4B).
   - Seats are color-coded:
     - 🟢 **Green:** Available for booking
     - 🟡 **Yellow:** Temporarily locked (10-minute hold window)
     - 🔴 **Red:** Confirmed ticket
   - Atomic reservation engine prevents double-booking race conditions.
3. **Contactless RFID Tap-to-Pay (RC522):**
   - Emulates onboard bus card reader.
   - Pre-loaded with Student Shubham (`E2806894`, Rs. 450) and Commuter Sunita (`A1B2C3D4`, Rs. 50).
   - Instant automated fare deduction with balance validation and audible feedback.
4. **Hardware Simulator / Digital Twin:**
   - "▶ Start Bus Movement" button moves the bus along the route automatically via simulated SIM800L HTTP POST requests.
5. **Database Flexibility:**
   - Supports MySQL 8.0+ connection pooling via `mysql2`.
   - Includes zero-configuration in-memory relational fallback that works out of the box even before local MySQL service is started!

---

## 📂 Repository File Structure

- `server.js` — Core Express + Socket.IO + MySQL API backend.
- `public/index.html` — Interactive Leaflet.js real-time passenger dashboard.
- `schema.sql` — Complete MySQL 8.0 DDL scripts with keys, constraints, and seed data.
- `firmware/esp32_bus_tracker.ino` — ESP32 C++ firmware for NEO-6M GPS, SIM800L, and RC522 RFID.
- `run_app.bat` — 1-click Windows batch launcher.
- `run_app.ps1` — 1-click PowerShell launcher.
- `.env` — Database and port environment settings.
