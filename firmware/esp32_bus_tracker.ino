/**
 * ============================================================================
 * ESP32 BUS TRACKING & TELEMETRY FIRMWARE
 * Project: Integrated Smart Bus Transit System
 * Author: Shubham Sedai (ID: 25028947) | SYP 2026
 * Hardware: ESP32 DevKit + NEO-6M GPS (UART2) + SIM800L GSM (UART1) + RC522 (SPI)
 * ============================================================================
 * 
 * WIRING GUIDE:
 * 1. NEO-6M GPS:
 *    - VCC  -> ESP32 3.3V or 5V (Check module LDO)
 *    - GND  -> ESP32 GND
 *    - TX   -> ESP32 GPIO 16 (RX2)
 *    - RX   -> ESP32 GPIO 17 (TX2)
 * 
 * 2. SIM800L GSM/GPRS:
 *    - VCC  -> External LM2596 Buck Converter (3.8V - 4.2V, 2A peak!)
 *    - GND  -> External GND AND Common with ESP32 GND
 *    - TXD  -> ESP32 GPIO 26 (RX1)
 *    - RXD  -> ESP32 GPIO 27 (TX1) [Use voltage divider for 3.3V logic]
 * 
 * 3. RC522 RFID:
 *    - 3.3V -> ESP32 3.3V
 *    - RST  -> GPIO 22
 *    - GND  -> ESP32 GND
 *    - MISO -> GPIO 19
 *    - MOSI -> GPIO 23
 *    - SCK  -> GPIO 18
 *    - SDA  -> GPIO 5
 */

#include <HardwareSerial.h>
#include <TinyGPS++.h>
#include <SPI.h>
#include <MFRC522.h>

// Pins
#define GPS_RX_PIN 16
#define GPS_TX_PIN 17
#define GSM_RX_PIN 26
#define GSM_TX_PIN 27

#define SS_PIN  5
#define RST_PIN 22

// Network & API Target
const char* APN = "internet"; // Local SIM APN (e.g. 'ntnet' for NTC, 'web' for Ncell)
const char* SERVER_TELEMETRY_URL = "http://YOUR_SERVER_IP:5000/api/telemetry";
const char* SERVER_RFID_URL      = "http://YOUR_SERVER_IP:5000/api/rfid/tap";
const char* DEVICE_IMEI          = "864201040001234";

TinyGPSPlus gps;
HardwareSerial SerialGPS(2);
HardwareSerial SerialGSM(1);
MFRC522 rfid(SS_PIN, RST_PIN);

unsigned long lastTelemetry = 0;
const unsigned long INTERVAL_MS = 5000; // 5-second telemetry loop

bool sendAT(String cmd, String expected, unsigned long timeout = 3000) {
  SerialGSM.println(cmd);
  unsigned long start = millis();
  String resp = "";
  while (millis() - start < timeout) {
    while (SerialGSM.available()) {
      resp += (char)SerialGSM.read();
    }
    if (resp.indexOf(expected) != -1) {
      Serial.println("[GSM OK] " + cmd);
      return true;
    }
  }
  Serial.println("[GSM FAIL] " + cmd + " => " + resp);
  return false;
}

void initGPRS() {
  Serial.println("Configuring SIM800L GPRS bearer...");
  sendAT("AT", "OK");
  sendAT("ATE0", "OK");
  sendAT("AT+CPIN?", "READY");
  sendAT("AT+CREG?", "+CREG: 0,1");
  sendAT("AT+SAPBR=0,1", "OK", 5000);
  sendAT("AT+SAPBR=3,1,\"Contype\",\"GPRS\"", "OK");
  sendAT(String("AT+SAPBR=3,1,\"APN\",\"") + APN + "\"", "OK");
  sendAT("AT+SAPBR=1,1", "OK", 10000);
  sendAT("AT+SAPBR=2,1", "OK");
}

void postHTTP(String url, String json) {
  sendAT("AT+HTTPINIT", "OK");
  sendAT("AT+HTTPPARA=\"CID\",1", "OK");
  sendAT(String("AT+HTTPPARA=\"URL\",\"") + url + "\"", "OK");
  sendAT("AT+HTTPPARA=\"CONTENT\",\"application/json\"", "OK");
  
  String cmdData = "AT+HTTPDATA=" + String(json.length()) + ",5000";
  if (sendAT(cmdData, "DOWNLOAD", 5000)) {
    SerialGSM.print(json);
    delay(500);
  }
  sendAT("AT+HTTPACTION=1", "+HTTPACTION: 1,200", 8000);
  sendAT("AT+HTTPTERM", "OK");
}

void setup() {
  Serial.begin(115200);
  SerialGPS.begin(9600, SERIAL_8N1, GPS_RX_PIN, GPS_TX_PIN);
  SerialGSM.begin(9600, SERIAL_8N1, GSM_RX_PIN, GSM_TX_PIN);

  SPI.begin();
  rfid.PCD_Init();

  Serial.println("\n=== SMART TRANSIT BUS ONBOARD UNIT ===");
  delay(2500);
  initGPRS();
}

void loop() {
  // Feed GPS parser
  while (SerialGPS.available() > 0) {
    gps.encode(SerialGPS.read());
  }

  // Periodic Telemetry
  if (millis() - lastTelemetry >= INTERVAL_MS) {
    lastTelemetry = millis();
    if (gps.location.isValid()) {
      String json = "{\"imei\":\"" + String(DEVICE_IMEI) + "\",\"latitude\":" + 
                    String(gps.location.lat(), 6) + ",\"longitude\":" + 
                    String(gps.location.lng(), 6) + ",\"speed\":" + 
                    String(gps.speed.kmph(), 2) + "}";
      postHTTP(SERVER_TELEMETRY_URL, json);
    }
  }

  // Check RFID Card Tap
  if (rfid.PICC_IsNewCardPresent() && rfid.PICC_ReadCardSerial()) {
    String uid = "";
    for (byte i = 0; i < rfid.uid.size; i++) {
      uid += String(rfid.uid.uidByte[i] < 0x10 ? "0" : "");
      uid += String(rfid.uid.uidByte[i], HEX);
    }
    uid.toUpperCase();
    Serial.println("[RFID Tap] Card UID: " + uid);

    String rfidJson = "{\"rfid_uid\":\"" + uid + "\",\"bus_id\":\"BUS-01\"}";
    postHTTP(SERVER_RFID_URL, rfidJson);

    rfid.PICC_HaltA();
    rfid.PCD_StopCrypto1();
    delay(1000); // Prevent duplicate rapid taps
  }
}

