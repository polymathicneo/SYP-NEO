# ESP32 Firmware

## Overview

Production-ready firmware for the ESP32-based bus tracking unit. Interfaces with:
- **NEO-6M GPS** - Real-time position & speed
- **SIM800L GSM/GPRS** - Cellular data connectivity
- **RC522 RFID** - Contactless fare collection

## Hardware Requirements

See [Hardware Guide](../docs/hardware-guide.md) for complete BOM and wiring.

## Quick Start

### Arduino IDE
1. Install ESP32 board support
2. Install libraries: `TinyGPS++`, `MFRC522`
3. Open `esp32_bus_tracker.ino`
4. Configure APN and server URLs
5. Upload

### PlatformIO (Recommended)
```bash
cd firmware
pio run -t upload
pio device monitor -b 115200
```

## Configuration

Edit these constants in `esp32_bus_tracker.ino`:

```cpp
// Carrier APN (NTC: "ntnet", Ncell: "web", etc.)
const char* APN = "internet";

// Your server IP (use LAN IP for local, public IP for remote)
const char* SERVER_TELEMETRY_URL = "http://YOUR_SERVER_IP:5000/api/telemetry";
const char* SERVER_RFID_URL      = "http://YOUR_SERVER_IP:5000/api/rfid/tap";

// Must match backend DEMO_DEVICE_IMEI in .env
const char* DEVICE_IMEI = "864201040001234";
```

## Pin Mapping

| Component | ESP32 Pin |
|-----------|-----------|
| GPS TX | GPIO 16 (RX2) |
| GPS RX | GPIO 17 (TX2) |
| GSM TXD | GPIO 26 (RX1) |
| GSM RXD | GPIO 27 (TX1) *with voltage divider* |
| RFID RST | GPIO 22 |
| RFID SDA | GPIO 5 |
| RFID MOSI | GPIO 23 |
| RFID MISO | GPIO 19 |
| RFID SCK | GPIO 18 |
| Buzzer | GPIO 4 |
| Green LED | GPIO 2 |
| Red LED | GPIO 15 |

## Operation

### Power Up
1. ESP32 boots, initializes GPS, GSM, RFID
2. Connects to GPRS via SIM800L
3. Starts 5-second telemetry loop

### Telemetry Loop (Every 5s)
1. Reads GPS coordinates
2. If valid fix: POST to `/api/telemetry`
3. Updates bus position on map in real-time

### RFID Tap
1. Detects card on RC522
2. Reads UID
3. POST to `/api/rfid/tap`
4. Beeps buzzer (success) or double-beep (fail)
5. Shows green/red LED

## API Payloads

### Telemetry
```json
{
  "imei": "864201040001234",
  "latitude": 27.700769,
  "longitude": 85.300140,
  "speed": 18.5
}
```

### RFID Tap
```json
{
  "rfid_uid": "E2806894",
  "bus_id": "BUS-01"
}
```

## Testing with Prototype

The firmware works with both servers:
- **Prototype**: `python prototype/prototype_server.py` (port 5000)
- **Production**: `npm start` (port 5000)

Just update `SERVER_TELEMETRY_URL` and `SERVER_RFID_URL` to point to the correct server.

## Troubleshooting

### SIM800L Issues
| Symptom | Fix |
|---------|-----|
| No network | Check APN, antenna, SIM card |
| HTTP fails | Verify 4.0V supply, common ground |
| Resets on TX | Add 470µF capacitor near VCC |

### GPS Issues
| Symptom | Fix |
|---------|-----|
| No fix | Move outdoors, check antenna |
| Wrong coords | Check baud rate (9600), wiring |

### RFID Issues
| Symptom | Fix |
|---------|-----|
| No detection | Check 3.3V, SPI wiring |
| Wrong UID | Try different cards, check library |

## Serial Debug Output

Monitor at 115200 baud:
```
=== SMART TRANSIT BUS ONBOARD UNIT ===
Configuring SIM800L GPRS bearer...
[GSM OK] AT
[GSM OK] ATE0
[GSM OK] AT+CPIN? => READY
[GSM OK] AT+CREG? => +CREG: 0,1
[GSM OK] AT+SAPBR=1,1 => OK
[GPS] Location: 27.700769, 85.300140, Speed: 0.00 km/h
[HTTP] POST telemetry: 200 OK
[RFID Tap] Card UID: E2806894
[HTTP] POST RFID: 200 OK
```

## Safety & Compliance

- SIM800L requires 3.8-4.2V @ 2A peak - **never power from ESP32 directly**
- Use LM2596 buck converter with proper heatsinking
- Keep GSM antenna away from GPS antenna
- Add ESD protection for production deployment
- Follow local regulations for RF transmission