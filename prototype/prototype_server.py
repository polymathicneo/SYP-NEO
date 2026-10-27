#!/usr/bin/env python3
"""
Integrated Transit Tracking, Fare Payment & Seat Reservation System
Software-in-the-Loop (HIL) Prototype Server
Zero-Dependency Standalone Server using Python standard library (http.server + sqlite3)
"""

import http.server
import socketserver
import sqlite3
import json
import os
import sys
import time
from datetime import datetime, timedelta
from urllib.parse import urlparse, parse_qs

PORT = 5000
DB_FILE = os.path.join(os.path.dirname(__file__), "transit_prototype.db")
PUBLIC_DIR = os.path.join(os.path.dirname(__file__), "public")

# -----------------------------------------------------------------------------
# DATABASE INITIALIZATION (Matches MySQL Schema)
# -----------------------------------------------------------------------------
def init_db():
    conn = sqlite3.connect(DB_FILE)
    cursor = conn.cursor()

    cursor.executescript("""
    DROP TABLE IF EXISTS transactions;
    DROP TABLE IF EXISTS bookings;
    DROP TABLE IF EXISTS seats;
    DROP TABLE IF EXISTS buses;
    DROP TABLE IF EXISTS bus_stops;
    DROP TABLE IF EXISTS routes;
    DROP TABLE IF EXISTS users;

    CREATE TABLE users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        full_name TEXT NOT NULL,
        email TEXT UNIQUE NOT NULL,
        phone TEXT UNIQUE NOT NULL,
        role TEXT NOT NULL,
        rfid_uid TEXT UNIQUE,
        wallet_balance REAL NOT NULL DEFAULT 0.00,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE routes (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        route_number TEXT UNIQUE NOT NULL,
        origin TEXT NOT NULL,
        destination TEXT NOT NULL,
        total_distance_km REAL NOT NULL,
        base_fare REAL NOT NULL
    );

    CREATE TABLE bus_stops (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        route_id INTEGER NOT NULL,
        stop_name TEXT NOT NULL,
        sequence_order INTEGER NOT NULL,
        latitude REAL NOT NULL,
        longitude REAL NOT NULL,
        fare_from_origin REAL NOT NULL,
        FOREIGN KEY (route_id) REFERENCES routes(id)
    );

    CREATE TABLE buses (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        bus_number TEXT UNIQUE NOT NULL,
        license_plate TEXT UNIQUE NOT NULL,
        route_id INTEGER,
        total_seats INTEGER NOT NULL DEFAULT 8,
        current_latitude REAL,
        current_longitude REAL,
        speed_kmh REAL DEFAULT 0.00,
        last_telemetry_at TIMESTAMP,
        FOREIGN KEY (route_id) REFERENCES routes(id)
    );

    CREATE TABLE seats (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        bus_id INTEGER NOT NULL,
        seat_number TEXT NOT NULL,
        seat_type TEXT NOT NULL,
        FOREIGN KEY (bus_id) REFERENCES buses(id)
    );

    CREATE TABLE bookings (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        booking_reference TEXT UNIQUE NOT NULL,
        user_id INTEGER NOT NULL,
        bus_id INTEGER NOT NULL,
        seat_id INTEGER NOT NULL,
        boarding_stop_id INTEGER NOT NULL,
        drop_stop_id INTEGER NOT NULL,
        travel_date TEXT NOT NULL,
        fare_amount REAL NOT NULL,
        status TEXT NOT NULL, -- 'LOCKED', 'CONFIRMED', 'CANCELLED', 'EXPIRED'
        locked_until TEXT NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(id),
        FOREIGN KEY (bus_id) REFERENCES buses(id),
        FOREIGN KEY (seat_id) REFERENCES seats(id)
    );

    CREATE TABLE transactions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        transaction_reference TEXT UNIQUE NOT NULL,
        user_id INTEGER NOT NULL,
        booking_id INTEGER,
        transaction_type TEXT NOT NULL,
        payment_method TEXT NOT NULL,
        gateway_provider TEXT NOT NULL,
        amount REAL NOT NULL,
        status TEXT NOT NULL,
        remarks TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(id)
    );

    -- Seed Data
    INSERT INTO users (full_name, email, phone, role, rfid_uid, wallet_balance) VALUES
    ('Student Passenger', 'student@transit.local', '+9779800000003', 'PASSENGER', 'E2806894', 350.00),
    ('Commuter Jane', 'jane@transit.local', '+9779800000004', 'PASSENGER', 'A1B2C3D4', 20.00);

    INSERT INTO routes (route_number, origin, destination, total_distance_km, base_fare) VALUES
    ('LINE-101', 'Central Terminal', 'University Campus', 14.50, 25.00);

    INSERT INTO bus_stops (route_id, stop_name, sequence_order, latitude, longitude, fare_from_origin) VALUES
    (1, 'Central Terminal', 1, 27.700769, 85.300140, 0.00),
    (1, 'City Square Stop', 2, 27.708210, 85.315480, 25.00),
    (1, 'Hospital Junction', 3, 27.717520, 85.328900, 35.00),
    (1, 'University Campus', 4, 27.728900, 85.342100, 50.00);

    INSERT INTO buses (bus_number, license_plate, route_id, total_seats, current_latitude, current_longitude, speed_kmh) VALUES
    ('BUS-01', 'BA-2-KHA-1024', 1, 8, 27.700769, 85.300140, 0.00);

    INSERT INTO seats (bus_id, seat_number, seat_type) VALUES
    (1, '1A', 'WINDOW'),
    (1, '1B', 'AISLE'),
    (1, '2A', 'WINDOW'),
    (1, '2B', 'AISLE'),
    (1, '3A', 'WINDOW'),
    (1, '3B', 'AISLE'),
    (1, '4A', 'WINDOW'),
    (1, '4B', 'AISLE');
    """)
    conn.commit()
    conn.close()
    print("[DB] Initialized transit_prototype.db with full schema & seeds.")

# -----------------------------------------------------------------------------
# HTTP REQUEST HANDLER
# -----------------------------------------------------------------------------
class TransitApiHandler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=PUBLIC_DIR, **kwargs)

    def _send_json(self, data, status_code=200):
        self.send_response(status_code)
        self.send_header('Content-Type', 'application/json')
        self.send_header('Access-Control-Allow-Origin', '*')
        self.send_header('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
        self.send_header('Access-Control-Allow-Headers', 'Content-Type')
        self.end_headers()
        self.wfile.write(json.dumps(data).encode('utf-8'))

    def do_OPTIONS(self):
        self.send_response(204)
        self.send_header('Access-Control-Allow-Origin', '*')
        self.send_header('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
        self.send_header('Access-Control-Allow-Headers', 'Content-Type')
        self.end_headers()

    def do_GET(self):
        parsed = urlparse(self.path)
        path = parsed.path

        if path == "/api/buses":
            conn = sqlite3.connect(DB_FILE)
            conn.row_factory = sqlite3.Row
            c = conn.cursor()
            rows = c.execute("SELECT b.*, r.route_number, r.origin, r.destination FROM buses b LEFT JOIN routes r ON b.route_id = r.id").fetchall()
            buses = [dict(row) for row in rows]
            conn.close()
            return self._send_json(buses)

        elif path == "/api/stops":
            conn = sqlite3.connect(DB_FILE)
            conn.row_factory = sqlite3.Row
            c = conn.cursor()
            rows = c.execute("SELECT * FROM bus_stops ORDER BY sequence_order ASC").fetchall()
            stops = [dict(row) for row in rows]
            conn.close()
            return self._send_json(stops)

        elif path == "/api/seats":
            travel_date = datetime.now().strftime("%Y-%m-%d")
            now_iso = datetime.now().isoformat()

            conn = sqlite3.connect(DB_FILE)
            conn.row_factory = sqlite3.Row
            c = conn.cursor()

            # Dynamic status query checking the 10-minute hold window
            rows = c.execute("""
                SELECT 
                    s.id AS seat_id,
                    s.seat_number,
                    s.seat_type,
                    b.status AS booking_status,
                    b.locked_until,
                    b.booking_reference
                FROM seats s
                LEFT JOIN bookings b 
                    ON s.id = b.seat_id 
                    AND b.travel_date = ?
                    AND (b.status = 'CONFIRMED' OR (b.status = 'LOCKED' AND b.locked_until > ?))
                WHERE s.bus_id = 1
                ORDER BY s.seat_number ASC
            """, (travel_date, now_iso)).fetchall()

            result = []
            for r in rows:
                item = dict(r)
                if item['booking_status'] == 'CONFIRMED':
                    item['availability'] = 'BOOKED'
                elif item['booking_status'] == 'LOCKED':
                    item['availability'] = 'LOCKED'
                else:
                    item['availability'] = 'AVAILABLE'
                result.append(item)

            conn.close()
            return self._send_json({"travel_date": travel_date, "seats": result})

        elif path == "/api/transactions":
            conn = sqlite3.connect(DB_FILE)
            conn.row_factory = sqlite3.Row
            c = conn.cursor()
            rows = c.execute("""
                SELECT t.*, u.full_name, u.email 
                FROM transactions t 
                JOIN users u ON t.user_id = u.id 
                ORDER BY t.id DESC LIMIT 15
            """).fetchall()
            txs = [dict(r) for r in rows]
            conn.close()
            return self._send_json(txs)

        elif path == "/api/users":
            conn = sqlite3.connect(DB_FILE)
            conn.row_factory = sqlite3.Row
            c = conn.cursor()
            rows = c.execute("SELECT id, full_name, email, rfid_uid, wallet_balance FROM users").fetchall()
            users = [dict(r) for r in rows]
            conn.close()
            return self._send_json(users)

        elif path == "/api/reset":
            init_db()
            return self._send_json({"status": "SUCCESS", "message": "Demo data reset successfully"})

        # Serve static frontend files
        return super().do_GET()

    def do_POST(self):
        parsed = urlparse(self.path)
        path = parsed.path
        length = int(self.headers.get('Content-Length', 0))
        body = self.rfile.read(length).decode('utf-8') if length > 0 else '{}'
        try:
            payload = json.loads(body)
        except Exception:
            payload = {}

        if path == "/api/telemetry":
            # Hardware Telemetry Ingestion (ESP32 / SIM800L or Simulator)
            bus_id = payload.get('bus_id', 'BUS-01')
            lat = payload.get('latitude')
            lng = payload.get('longitude')
            speed = payload.get('speed', 0.0)

            if lat is None or lng is None:
                return self._send_json({"error": "Missing latitude/longitude"}, 400)

            conn = sqlite3.connect(DB_FILE)
            c = conn.cursor()
            c.execute("""
                UPDATE buses 
                SET current_latitude = ?, current_longitude = ?, speed_kmh = ?, last_telemetry_at = ?
                WHERE bus_number = ?
            """, (lat, lng, speed, datetime.now().isoformat(), bus_id))
            conn.commit()
            conn.close()

            return self._send_json({"status": "SUCCESS", "bus_id": bus_id, "lat": lat, "lng": lng, "speed": speed})

        elif path == "/api/rfid/tap":
            # RFID Card Tap Ingestion
            bus_id = payload.get('bus_id', 'BUS-01')
            rfid_uid = payload.get('rfid_uid')

            if not rfid_uid:
                return self._send_json({"error": "Missing rfid_uid"}, 400)

            conn = sqlite3.connect(DB_FILE)
            conn.row_factory = sqlite3.Row
            c = conn.cursor()

            # 1. Lookup user
            user = c.execute("SELECT * FROM users WHERE rfid_uid = ?", (rfid_uid,)).fetchone()
            if not user:
                conn.close()
                return self._send_json({"error": f"Card {rfid_uid} not registered"}, 404)

            # 2. Check route fare
            fare = 25.00
            current_balance = user['wallet_balance']

            if current_balance < fare:
                conn.close()
                return self._send_json({
                    "error": "INSUFFICIENT_FUNDS",
                    "passenger": user['full_name'],
                    "balance": current_balance,
                    "fare": fare
                }, 402)

            # 3. Deduct fare
            new_balance = round(current_balance - fare, 2)
            c.execute("UPDATE users SET wallet_balance = ? WHERE id = ?", (new_balance, user['id']))

            # 4. Insert transaction
            tx_ref = f"TX-TAP-{int(time.time()*1000)}"
            c.execute("""
                INSERT INTO transactions (
                    transaction_reference, user_id, transaction_type, payment_method,
                    gateway_provider, amount, status, remarks
                ) VALUES (?, ?, 'RFID_TAP_FARE', 'RFID_WALLET', 'INTERNAL_WALLET', ?, 'SUCCESS', ?)
            """, (tx_ref, user['id'], fare, f"Bus tap fare on {bus_id}"))

            conn.commit()
            conn.close()

            return self._send_json({
                "status": "SUCCESS",
                "passenger": user['full_name'],
                "fare_deducted": fare,
                "remaining_balance": new_balance,
                "transaction_reference": tx_ref
            })

        elif path == "/api/seats/lock":
            # 10-Minute Seat Lock Mechanism
            seat_id = payload.get('seat_id')
            user_id = payload.get('user_id', 1)
            travel_date = payload.get('travel_date', datetime.now().strftime("%Y-%m-%d"))
            fare = payload.get('fare_amount', 50.00)

            if not seat_id:
                return self._send_json({"error": "Missing seat_id"}, 400)

            conn = sqlite3.connect(DB_FILE)
            conn.row_factory = sqlite3.Row
            c = conn.cursor()

            now_iso = datetime.now().isoformat()
            existing = c.execute("""
                SELECT * FROM bookings 
                WHERE seat_id = ? 
                  AND travel_date = ?
                  AND (status = 'CONFIRMED' OR (status = 'LOCKED' AND locked_until > ?))
            """, (seat_id, travel_date, now_iso)).fetchone()

            if existing:
                conn.close()
                return self._send_json({"error": "Seat is currently locked or booked"}, 409)

            lock_until = (datetime.now() + timedelta(minutes=10)).isoformat()
            booking_ref = f"BK-{int(time.time()*1000)}"

            c.execute("""
                INSERT INTO bookings (
                    booking_reference, user_id, bus_id, seat_id, boarding_stop_id,
                    drop_stop_id, travel_date, fare_amount, status, locked_until
                ) VALUES (?, ?, 1, ?, 1, 4, ?, ?, 'LOCKED', ?)
            """, (booking_ref, user_id, seat_id, travel_date, fare, lock_until))

            conn.commit()
            conn.close()

            return self._send_json({
                "status": "LOCKED",
                "booking_reference": booking_ref,
                "locked_until": lock_until,
                "duration_seconds": 600,
                "message": "Seat held for 10 minutes. Proceed to payment."
            })

        elif path == "/api/seats/confirm":
            booking_ref = payload.get('booking_reference')
            method = payload.get('payment_method', 'STRIPE')

            if not booking_ref:
                return self._send_json({"error": "Missing booking_reference"}, 400)

            conn = sqlite3.connect(DB_FILE)
            conn.row_factory = sqlite3.Row
            c = conn.cursor()

            now_iso = datetime.now().isoformat()
            booking = c.execute("""
                SELECT * FROM bookings 
                WHERE booking_reference = ? AND status = 'LOCKED' AND locked_until > ?
            """, (booking_ref, now_iso)).fetchone()

            if not booking:
                conn.close()
                return self._send_json({"error": "Booking expired or not found"}, 400)

            # Confirm booking
            c.execute("UPDATE bookings SET status = 'CONFIRMED' WHERE id = ?", (booking['id'],))

            # Record transaction
            tx_ref = f"TX-PAY-{int(time.time()*1000)}"
            c.execute("""
                INSERT INTO transactions (
                    transaction_reference, user_id, booking_id, transaction_type,
                    payment_method, gateway_provider, amount, status, remarks
                ) VALUES (?, ?, ?, 'TICKET_PURCHASE', 'ONLINE_GATEWAY', ?, ?, 'SUCCESS', ?)
            """, (tx_ref, booking['user_id'], booking['id'], method, booking['fare_amount'], f"Online Ticket Purchase {booking_ref}"))

            conn.commit()
            conn.close()

            return self._send_json({
                "status": "CONFIRMED",
                "booking_reference": booking_ref,
                "transaction_reference": tx_ref,
                "message": "Payment verified and ticket confirmed!"
            })

        return self._send_json({"error": "Not Found"}, 404)

def run_server():
    init_db()
    os.makedirs(PUBLIC_DIR, exist_ok=True)
    socketserver.TCPServer.allow_reuse_address = True
    server = socketserver.TCPServer(("", PORT), TransitApiHandler)
    print(f"\n==================================================================")
    print(f"  TRANSIT TRACKING & RESERVATION SYSTEM - PROTOTYPE RUNNING")
    print(f"  URL: http://localhost:{PORT}")
    print(f"==================================================================\n")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nShutting down server.")
        server.server_close()

if __name__ == "__main__":
    run_server()
