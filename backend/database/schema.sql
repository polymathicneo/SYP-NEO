-- ============================================================================
-- Academic Semester Project (SYP) Database Schema
-- Project: Integrated Bus Tracking, Digital Fare Payment, and Seat Reservation
-- Target RDBMS: MySQL 8.0+ / MariaDB 10.5+
-- ============================================================================

CREATE DATABASE IF NOT EXISTS `bus_transit_db`
CHARACTER SET utf8mb4
COLLATE utf8mb4_unicode_ci;

USE `bus_transit_db`;

-- Drop existing tables in reverse dependency order (safe re-run)
SET FOREIGN_KEY_CHECKS = 0;
DROP TABLE IF EXISTS `college_bus_passes`;
DROP TABLE IF EXISTS `transactions`;
DROP TABLE IF EXISTS `bookings`;
DROP TABLE IF EXISTS `seats`;
DROP TABLE IF EXISTS `buses`;
DROP TABLE IF EXISTS `bus_stops`;
DROP TABLE IF EXISTS `routes`;
DROP TABLE IF EXISTS `users`;
SET FOREIGN_KEY_CHECKS = 1;

-- ----------------------------------------------------------------------------
-- 1. USERS TABLE
-- Handles authentication, roles (passengers, drivers, admins), and RFID wallet.
-- ----------------------------------------------------------------------------
CREATE TABLE `users` (
    `id` INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    `full_name` VARCHAR(100) NOT NULL,
    `email` VARCHAR(150) NOT NULL UNIQUE,
    `phone` VARCHAR(20) NOT NULL UNIQUE,
    `password_hash` VARCHAR(255) NOT NULL,
    `role` ENUM('PASSENGER', 'DRIVER', 'ADMIN') NOT NULL DEFAULT 'PASSENGER',
    `is_active` BOOLEAN NOT NULL DEFAULT TRUE COMMENT 'Administrators can disable an account without deleting it',
    `student_id` VARCHAR(50) NULL COMMENT 'College student identifier',
    `college_name` VARCHAR(150) NULL COMMENT 'College / institution name',
    `rfid_uid` VARCHAR(50) NULL UNIQUE COMMENT 'Unique RFID card hex identifier (e.g. 4-byte or 7-byte UID)',
    `wallet_balance` DECIMAL(10, 2) NOT NULL DEFAULT 0.00 COMMENT 'Stored balance for tap-and-pay transactions',
    `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX `idx_rfid_uid` (`rfid_uid`),
    INDEX `idx_role` (`role`)
) ENGINE=InnoDB;

-- ----------------------------------------------------------------------------
-- 2. ROUTES TABLE
-- Represents transit routes connecting an origin and destination.
-- ----------------------------------------------------------------------------
CREATE TABLE `routes` (
    `id` INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    `route_number` VARCHAR(50) NOT NULL UNIQUE COMMENT 'e.g. ROUTE-101, LINE-A',
    `origin` VARCHAR(100) NOT NULL,
    `destination` VARCHAR(100) NOT NULL,
    `total_distance_km` DECIMAL(6, 2) NOT NULL DEFAULT 0.00,
    `base_fare` DECIMAL(10, 2) NOT NULL DEFAULT 20.00 COMMENT 'Base minimum ticket fare',
    `is_active` BOOLEAN NOT NULL DEFAULT TRUE,
    `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- ----------------------------------------------------------------------------
-- 3. BUS STOPS TABLE
-- Sequence of intermediate stops along a route with geographic coordinates.
-- ----------------------------------------------------------------------------
CREATE TABLE `bus_stops` (
    `id` INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    `route_id` INT UNSIGNED NOT NULL,
    `stop_name` VARCHAR(100) NOT NULL,
    `sequence_order` INT UNSIGNED NOT NULL COMMENT '1 = Origin, 2 = Next Stop, etc.',
    `latitude` DECIMAL(10, 7) NOT NULL,
    `longitude` DECIMAL(10, 7) NOT NULL,
    `fare_from_origin` DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
    `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (`route_id`) REFERENCES `routes` (`id`) ON DELETE CASCADE,
    UNIQUE KEY `unique_route_sequence` (`route_id`, `sequence_order`),
    INDEX `idx_route_stops` (`route_id`, `sequence_order`)
) ENGINE=InnoDB;

-- ----------------------------------------------------------------------------
-- 4. BUSES TABLE
-- Hardware device telemetry and assignment to a route.
-- ----------------------------------------------------------------------------
CREATE TABLE `buses` (
    `id` INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    `bus_number` VARCHAR(50) NOT NULL UNIQUE COMMENT 'Fleet identifier, e.g. BUS-01',
    `license_plate` VARCHAR(30) NOT NULL UNIQUE,
    `route_id` INT UNSIGNED NULL,
    `device_imei` VARCHAR(30) NULL UNIQUE COMMENT 'SIM800L / ESP32 identifier for API authentication',
    `total_seats` INT UNSIGNED NOT NULL DEFAULT 32,
    `current_latitude` DECIMAL(10, 7) NULL,
    `current_longitude` DECIMAL(10, 7) NULL,
    `speed_kmh` DECIMAL(5, 2) NOT NULL DEFAULT 0.00,
    `is_active` BOOLEAN NOT NULL DEFAULT TRUE,
    `last_telemetry_at` TIMESTAMP NULL,
    `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (`route_id`) REFERENCES `routes` (`id`) ON DELETE SET NULL,
    INDEX `idx_bus_route` (`route_id`),
    INDEX `idx_device_imei` (`device_imei`)
) ENGINE=InnoDB;

-- ----------------------------------------------------------------------------
-- 5. SEATS TABLE
-- Physical seats for each bus layout.
-- ----------------------------------------------------------------------------
CREATE TABLE `seats` (
    `id` INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    `bus_id` INT UNSIGNED NOT NULL,
    `seat_number` VARCHAR(10) NOT NULL COMMENT 'e.g. 1A, 1B, 2A, 2B',
    `seat_type` ENUM('WINDOW', 'AISLE') NOT NULL DEFAULT 'WINDOW',
    `is_operational` BOOLEAN NOT NULL DEFAULT TRUE COMMENT 'False if seat is damaged or broken',
    FOREIGN KEY (`bus_id`) REFERENCES `buses` (`id`) ON DELETE CASCADE,
    UNIQUE KEY `unique_bus_seat` (`bus_id`, `seat_number`),
    INDEX `idx_bus_seats` (`bus_id`)
) ENGINE=InnoDB;

-- ----------------------------------------------------------------------------
-- 6. BOOKINGS TABLE
-- Handles the reservation lifecycle: 10-minute hold (LOCKED) -> CONFIRMED -> COMPLETED.
-- ----------------------------------------------------------------------------
CREATE TABLE `bookings` (
    `id` INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    `booking_reference` VARCHAR(36) NOT NULL UNIQUE COMMENT 'UUID or random alphanumeric code',
    `user_id` INT UNSIGNED NOT NULL,
    `bus_id` INT UNSIGNED NOT NULL,
    `seat_id` INT UNSIGNED NOT NULL,
    `boarding_stop_id` INT UNSIGNED NOT NULL,
    `drop_stop_id` INT UNSIGNED NOT NULL,
    `travel_date` DATE NOT NULL,
    `fare_amount` DECIMAL(10, 2) NOT NULL,
    `status` ENUM('LOCKED', 'CONFIRMED', 'CANCELLED', 'EXPIRED', 'COMPLETED') NOT NULL DEFAULT 'LOCKED',
    `locked_until` DATETIME NOT NULL COMMENT 'Timestamp when lock expires (NOW() + 10 mins)',
    `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE RESTRICT,
    FOREIGN KEY (`bus_id`) REFERENCES `buses` (`id`) ON DELETE RESTRICT,
    FOREIGN KEY (`seat_id`) REFERENCES `seats` (`id`) ON DELETE RESTRICT,
    FOREIGN KEY (`boarding_stop_id`) REFERENCES `bus_stops` (`id`) ON DELETE RESTRICT,
    FOREIGN KEY (`drop_stop_id`) REFERENCES `bus_stops` (`id`) ON DELETE RESTRICT,
    INDEX `idx_seat_travel_date` (`seat_id`, `travel_date`),
    INDEX `idx_status_locked_until` (`status`, `locked_until`)
) ENGINE=InnoDB;

-- ----------------------------------------------------------------------------
-- 7. TRANSACTIONS TABLE
-- Auditable ledger for Stripe/Razorpay payments, wallet top-ups, and RFID taps.
-- ----------------------------------------------------------------------------
CREATE TABLE `transactions` (
    `id` INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    `transaction_reference` VARCHAR(64) NOT NULL UNIQUE,
    `user_id` INT UNSIGNED NOT NULL,
    `booking_id` INT UNSIGNED NULL COMMENT 'Null for direct RFID tap or wallet top-ups',
    `transaction_type` ENUM('TICKET_PURCHASE', 'RFID_TAP_FARE', 'WALLET_TOPUP', 'COLLEGE_BUS_FEE', 'REFUND') NOT NULL,
    `payment_method` ENUM('ONLINE_GATEWAY', 'RFID_WALLET', 'CASH') NOT NULL,
    `gateway_provider` ENUM('STRIPE', 'RAZORPAY', 'ESEWA', 'KHALTI', 'INTERNAL_WALLET', 'MANUAL') NOT NULL DEFAULT 'INTERNAL_WALLET',
    `gateway_transaction_id` VARCHAR(100) NULL COMMENT 'Stripe PaymentIntent ID, Razorpay Order ID, or eSewa/Khalti Ref',
    `amount` DECIMAL(10, 2) NOT NULL,
    `status` ENUM('PENDING', 'SUCCESS', 'FAILED') NOT NULL DEFAULT 'PENDING',
    `remarks` VARCHAR(255) NULL,
    `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE RESTRICT,
    FOREIGN KEY (`booking_id`) REFERENCES `bookings` (`id`) ON DELETE SET NULL,
    INDEX `idx_user_transactions` (`user_id`),
    INDEX `idx_gateway_ref` (`gateway_transaction_id`)
) ENGINE=InnoDB;

-- ----------------------------------------------------------------------------
-- 8. COLLEGE BUS PASSES TABLE
-- Manages semester/monthly college bus subscriptions, passes, and digital ID cards.
-- ----------------------------------------------------------------------------
CREATE TABLE `college_bus_passes` (
    `id` INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    `user_id` INT UNSIGNED NOT NULL,
    `student_id` VARCHAR(50) NOT NULL COMMENT 'e.g. NP05CP4A250062 / 25028947',
    `route_id` INT UNSIGNED NOT NULL,
    `pass_type` ENUM('MONTHLY', 'SEMESTER', 'ANNUAL') NOT NULL DEFAULT 'SEMESTER',
    `valid_from` DATE NOT NULL,
    `valid_until` DATE NOT NULL,
    `amount_paid` DECIMAL(10, 2) NOT NULL,
    `pass_token` VARCHAR(64) NOT NULL UNIQUE,
    `status` ENUM('ACTIVE', 'EXPIRED', 'SUSPENDED') NOT NULL DEFAULT 'ACTIVE',
    `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE,
    FOREIGN KEY (`route_id`) REFERENCES `routes` (`id`) ON DELETE RESTRICT,
    INDEX `idx_student_pass` (`student_id`),
    INDEX `idx_pass_status` (`status`)
) ENGINE=InnoDB;

-- ============================================================================
-- SAMPLE SEED DATA FOR TESTING & DEVELOPMENT
-- ============================================================================

-- 1. Seed Users
INSERT INTO `users` (`full_name`, `email`, `phone`, `password_hash`, `role`, `rfid_uid`, `wallet_balance`) VALUES
('Admin Officer', 'admin@transit.local', '+9779800000001', '$2b$10$w09Zk.hashPlaceholderForAdmin123', 'ADMIN', NULL, 0.00),
('Driver Ram', 'driver1@transit.local', '+9779800000002', '$2b$10$w09Zk.hashPlaceholderForDriver12', 'DRIVER', NULL, 0.00),
('Student Passenger', 'student@transit.local', '+9779800000003', '$2b$10$w09Zk.hashPlaceholderForStudent1', 'PASSENGER', 'E2806894', 350.00),
('Commuter Jane', 'jane@transit.local', '+9779800000004', '$2b$10$w09Zk.hashPlaceholderForJane1234', 'PASSENGER', 'A1B2C3D4', 50.00);

-- 2. Seed Route
INSERT INTO `routes` (`route_number`, `origin`, `destination`, `total_distance_km`, `base_fare`) VALUES
('LINE-101', 'Central Terminal', 'University Campus', 14.50, 25.00);

-- 3. Seed Bus Stops
INSERT INTO `bus_stops` (`route_id`, `stop_name`, `sequence_order`, `latitude`, `longitude`, `fare_from_origin`) VALUES
(1, 'Central Terminal', 1, 27.700769, 85.300140, 0.00),
(1, 'City Square Stop', 2, 27.708210, 85.315480, 25.00),
(1, 'Hospital Junction', 3, 27.717520, 85.328900, 35.00),
(1, 'University Campus', 4, 27.728900, 85.342100, 50.00);

-- 4. Seed Bus
INSERT INTO `buses` (`bus_number`, `license_plate`, `route_id`, `device_imei`, `total_seats`, `current_latitude`, `current_longitude`, `speed_kmh`) VALUES
('BUS-01', 'BA-2-KHA-1024', 1, '864201040001234', 8, 27.700769, 85.300140, 0.00);

-- 5. Seed Seats for BUS-01 (8-seat demonstration layout)
INSERT INTO `seats` (`bus_id`, `seat_number`, `seat_type`) VALUES
(1, '1A', 'WINDOW'),
(1, '1B', 'AISLE'),
(1, '2A', 'WINDOW'),
(1, '2B', 'AISLE'),
(1, '3A', 'WINDOW'),
(1, '3B', 'AISLE'),
(1, '4A', 'WINDOW'),
(1, '4B', 'AISLE');
