# Academic Semester Project (SYP) Proposal & System Architecture
## Title: Integrated Real-Time Bus Tracking, Automated Fare Collection, and Dynamic Seat Reservation System

---

### 1. Executive Summary & Abstract
Public transportation systems in developing urban environments face chronic inefficiencies: unpredictable bus arrival intervals, manual cash-based fare collection prone to revenue leakage, and chaotic on-board seat allocation. 

This project develops an integrated, end-to-end Intelligent Transit Solution comprising:
1. **IoT Edge Telemetry & Tap-to-Pay Unit**: An ESP32 microcontroller interfaced with a NEO-6M GPS module for real-time coordinate streaming over 2G/GPRS (SIM800L) and an RC522 RFID reader for tap-and-pay automated fare deduction.
2. **Centralized Event-Driven Backend**: A RESTful and WebSocket API managing relational persistence, live telemetry broadcasting, and atomic concurrency locking for seat reservations.
3. **Interactive Passenger Web Portal**: Real-time vehicle visualization on an interactive Leaflet.js map, dynamic seat selection with a 10-minute hold window, and payment gateway checkout.

To ensure immediate project delivery and empirical validation before physical hardware procurement, this project adopts an industry-standard **Hardware-in-the-Loop (HIL) Digital Twin methodology**. The software architecture exposes identical API contracts, allowing physical hardware to be hot-swapped into the system without server-side modifications.

---

### 2. Problem Statement & Motivation
* **Commuter Uncertainty**: Passengers lack visibility into bus locations, causing extended wait times at stops.
* **Cash Handling Inefficiencies**: Physical cash ticketing slows boarding times, causes change disputes, and prevents auditability.
* **Seat Allocation Conflicts**: Without centralized reservation mechanisms, peak-hour seat contention leads to poor passenger experiences.

---

### 3. Phased Implementation Methodology

```
+-----------------------------------------------------------------------------------+
| PHASE 1: DIGITAL TWIN / HIL PROTOTYPE (COMPLETED & READY FOR EVALUATION)          |
| - Virtual IoT bus simulator streaming live telemetry along Route 101             |
| - Virtual RFID card reader testing card authentication, deduction & balance limits|
| - 10-Minute seat locking concurrency engine with automatic expiration             |
| - Live interactive Leaflet.js map tracking vehicle trajectory in real-time        |
+-----------------------------------------------------------------------------------+
                                         │
                                         ▼ (Plug-and-play hardware acquisition)
+-----------------------------------------------------------------------------------+
| PHASE 2: PHYSICAL EMBEDDED SYSTEM DEPLOYMENT (DROP-IN UPGRADE)                    |
| - Flash pre-written C++ firmware onto ESP32 microcontroller                       |
| - Interconnect NEO-6M GPS (UART), SIM800L (UART), and RC522 (SPI)                 |
| - Power SIM800L via dedicated LM2596 buck converter (4.0V, 2A peak)               |
| - Zero backend changes: physical hardware hits identical /api/telemetry endpoints  |
+-----------------------------------------------------------------------------------+
```

---

### 4. Hardware Bill of Materials (BOM) for Phase 2

When you are ready to procure physical components, here is the exact specification sheet:

| Component | Model / Spec | Purpose | Est. Cost (USD/NPR) |
| :--- | :--- | :--- | :--- |
| **Microcontroller** | ESP32-WROOM-32 (30-pin DevKit) | Core processing, SPI, UART | ~\$4.50 / ~NPR 600 |
| **GPS Receiver** | u-blox NEO-6M with Ceramic Antenna | Position & Speed telemetry | ~\$3.50 / ~NPR 500 |
| **Cellular Modem** | SIM800L GPRS Module (Micro SIM) | HTTP POST over cellular data | ~\$4.00 / ~NPR 550 |
| **RFID Module** | RC522 13.56 MHz RFID Reader + Tags | Contactless fare tap-to-pay | ~\$2.00 / ~NPR 300 |
| **Power Regulator** | LM2596 DC-DC Buck Converter Step-Down | Regulates 5V/12V down to 4.0V (2A peak) for SIM800L | ~\$1.20 / ~NPR 180 |
| **Feedback** | 5V Active Buzzer + Green/Red 5mm LEDs | Audio/visual confirmation on card tap | ~\$0.80 / ~NPR 120 |
| **Wiring** | Breadboard + Dupont Jumper Wires (M-M, M-F) | Circuit prototyping | ~\$2.00 / ~NPR 300 |

---

### 5. Architectural Specifications & Concurrency Design

#### 5.1 The 10-Minute Seat Lock Mechanism
To prevent simultaneous double-booking without complex external queue brokers:
1. When a user selects seat $S$, the system verifies:
   $$\text{Available} \iff (\text{status} \ne \text{'CONFIRMED'}) \land (\text{status} \ne \text{'LOCKED'} \lor \text{locked\_until} < \text{NOW}())$$
2. If available, an atomic reservation is inserted with `locked_until = NOW() + INTERVAL 10 MINUTE`.
3. If payment succeeds within 10 minutes, status transitions to `CONFIRMED`.
4. If payment is abandoned, subsequent availability queries treat the seat as vacant once `NOW() > locked_until`.

---

### 6. Project Directory Artifacts

The project repository is structured as follows:

* `schema.sql`: Complete MySQL 8.0 DDL script with foreign keys, indexes, and seed data.
* `prototype/prototype_server.py`: Executable HIL prototype server running zero-dependency Python.
* `prototype/public/index.html`: Interactive Leaflet.js map, virtual IoT console, and seat reservation UI.
* `firmware/esp32_bus_tracker.ino`: Complete ESP32 C++ firmware for future hardware deployment.
* `backend_nodejs/server.js`: Production Node.js + Express + MySQL + Socket.IO server.
* `run_prototype.bat`: One-click Windows launch script.
