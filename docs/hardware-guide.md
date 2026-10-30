# Hardware Integration Guide

## Bill of Materials (BOM)

| Component | Model | Qty | Est. Cost | Purpose |
|-----------|-------|-----|-----------|---------|
| Microcontroller | ESP32-WROOM-32 DevKit | 1 | $4.50 | Main controller |
| GPS Module | u-blox NEO-6M | 1 | $3.50 | Position/speed telemetry |
| GSM Module | SIM800L | 1 | $4.00 | Cellular data (GPRS) |
| RFID Reader | RC522 13.56MHz | 1 | $2.00 | Contactless tap-to-pay |
| Power Regulator | LM2596 Buck Converter | 1 | $1.20 | 5V/12V → 4.0V (2A peak) for SIM800L |
| Buzzer | 5V Active Buzzer | 1 | $0.50 | Audio feedback |
| LEDs | 5mm Green/Red | 2 | $0.30 | Visual feedback |
| Breadboard + Wires | - | 1 | $2.00 | Prototyping |

**Total: ~$18 USD / ~NPR 2,400**

## Wiring Diagram

### NEO-6M GPS (UART2)
| GPS Pin | ESP32 Pin | Notes |
|---------|-----------|-------|
| VCC | 3.3V or 5V | Check module LDO |
| GND | GND | Common ground |
| TX | GPIO 16 (RX2) | GPS TX → ESP32 RX |
| RX | GPIO 17 (TX2) | GPS RX ← ESP32 TX |

### SIM800L GSM (UART1)
| SIM800L Pin | ESP32 Pin | Notes |
|-------------|-----------|-------|
| VCC | LM2596 OUT (4.0V) | **Critical: 3.8-4.2V, 2A peak!** |
| GND | GND (common with ESP32) | Must share ground |
| TXD | GPIO 26 (RX1) | SIM800L TX → ESP32 RX |
| RXD | GPIO 27 (TX1) | **Use voltage divider** (3.3V logic) |

### RC522 RFID (SPI)
| RC522 Pin | ESP32 Pin |
|-----------|-----------|
| 3.3V | 3.3V |
| RST | GPIO 22 |
| GND | GND |
| MISO | GPIO 19 |
| MOSI | GPIO 23 |
| SCK | GPIO 18 |
| SDA | GPIO 5 |

### Feedback
| Component | ESP32 Pin |
|-----------|-----------|
| Buzzer + | GPIO 4 |
| Green LED + | GPIO 2 (with 220Ω) |
| Red LED + | GPIO 15 (with 220Ω) |
| All - | GND |

## Power Supply Requirements

**Critical**: SIM800L requires 3.8V-4.2V at up to 2A peak during transmission.

- Use LM2596 buck converter from 5V/12V supply
- Set output to 4.0V **before** connecting SIM800L
- Add 470µF+100µF capacitors near SIM800L VCC/GND
- ESP32 can be powered from USB or same 5V rail

## Firmware Configuration

Edit `firmware/esp32_bus_tracker.ino`:

```cpp
// Network APN (carrier-specific)
const char* APN = "internet";  // NTC: "ntnet", Ncell: "web"

// Server URLs (update with your server IP)
const char* SERVER_TELEMETRY_URL = "http://YOUR_SERVER_IP:5000/api/telemetry";
const char* SERVER_RFID_URL      = "http://YOUR_SERVER_IP:5000/api/rfid/tap";

// Device IMEI (must match backend)
const char* DEVICE_IMEI = "864201040001234";
```

## Flashing Firmware

### Arduino IDE
1. Install ESP32 board package: `https://dl.espressif.com/dl/package_esp32_index.json`
2. Select board: "ESP32 Dev Module"
3. Install libraries: `TinyGPS++`, `MFRC522`
4. Open `.ino` file and upload

### PlatformIO (Recommended)
```bash
cd firmware
pio run -t upload
pio device monitor -b 115200
```

## Testing Without Hardware

The system includes a **Digital Twin** in the web UI:
- "▶ Start Bus Movement" simulates GPS telemetry
- RFID card selector simulates card taps
- Device GPS can act as bus ("📲 Driver Mode")

## API Contract for Hardware

### Telemetry (POST /api/telemetry)
```json
{
  "imei": "864201040001234",
  "bus_id": "BUS-01",
  "latitude": 27.700769,
  "longitude": 85.300140,
  "speed": 18.5
}
```
Response:
```json
{
  "success": true,
  "message": "Telemetry received & broadcasted.",
  "data": { "busNumber": "BUS-01", "latitude": 27.700769, "longitude": 85.300140, "speedKmh": 18.5, "timestamp": "..." }
}
```

### RFID Tap (POST /api/rfid/tap)
```json
{
  "rfid_uid": "E2806894",
  "bus_id": "BUS-01"
}
```
Response:
```json
{
  "success": true,
  "message": "Tap successful!",
  "userName": "Shubham Sedai",
  "deducted": 25,
  "remainingBalance": 400,
  "busNumber": "BUS-01"
}
```

## Troubleshooting Hardware

| Issue | Solution |
|-------|----------|
| SIM800L not responding | Check 4.0V supply, common ground, voltage divider on RX |
| GPS no fix | Ensure outdoor, ceramic antenna clear sky view |
| RFID not reading | Check 3.3V supply, SPI wiring, try different cards |
| HTTP POST fails | Verify APN, signal strength, server reachable |
| Brownout reset | Add larger capacitors, check power supply current |

## Safety Notes

- **SIM800L**: Never power directly from ESP32 3.3V/5V pins
- **LiPo**: If using battery, add proper charging/protection circuit
- **Antenna**: Keep GSM antenna away from GPS antenna
- **ESD**: Handle ESP32 with anti-static precautions