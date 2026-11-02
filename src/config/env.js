/**
 * Environment Configuration Validation
 * Project: Smart Bus Transit & College Fee System
 */

function getEnv(key, defaultValue = undefined, required = false) {
  const value = process.env[key];
  if (value === undefined || value === '') {
    if (required) {
      throw new Error(`Missing required environment variable: ${key}`);
    }
    return defaultValue;
  }
  return value;
}

function getEnvInt(key, defaultValue = undefined, required = false) {
  const value = getEnv(key, defaultValue, required);
  if (value === undefined) {
    return defaultValue;
  }
  const parsed = parseInt(value, 10);
  if (isNaN(parsed)) {
    throw new Error(`Invalid integer value for ${key}: ${value}`);
  }
  return parsed;
}

function getEnvBool(key, defaultValue = false) {
  const value = process.env[key];
  if (value === undefined || value === '') {
    return defaultValue;
  }
  return value.toLowerCase() === 'true' || value === '1';
}

export const config = {
  server: {
    port: getEnvInt('PORT', 5000),
    nodeEnv: getEnv('NODE_ENV', 'development'),
  },

  database: {
    host: getEnv('DB_HOST', 'localhost'),
    user: getEnv('DB_USER', 'root'),
    password: getEnv('DB_PASSWORD', ''),
    name: getEnv('DB_NAME', 'bus_transit_db'),
    port: getEnvInt('DB_PORT', 3306),
  },

  hardware: {
    demoDeviceImei: getEnv('DEMO_DEVICE_IMEI', '864201040001234'),
  },

  logging: {
    level: getEnv('LOG_LEVEL', 'info'),
  },

  auth: {
    jwtSecret: getEnv('JWT_SECRET', 'syp-transit-super-secret-jwt-key-2026'),
    jwtExpiresIn: getEnv('JWT_EXPIRES_IN', '7d'),
  },

  // Payment gateway configs (optional, for production)
  payments: {
    esewa: {
      merchantId: getEnv('ESEWA_MERCHANT_ID'),
    },
    khalti: {
      secretKey: getEnv('KHALTI_SECRET_KEY'),
    },
    stripe: {
      secretKey: getEnv('STRIPE_SECRET_KEY'),
    },
    razorpay: {
      keyId: getEnv('RAZORPAY_KEY_ID'),
      keySecret: getEnv('RAZORPAY_KEY_SECRET'),
    },
  },
};

export function validateConfig() {
  const errors = [];
  if (!config.server.port) {
    errors.push('PORT is required');
  }
  if (!config.database.host) {
    errors.push('DB_HOST is required');
  }
  if (!config.database.name) {
    errors.push('DB_NAME is required');
  }
  if (errors.length > 0) {
    throw new Error(`Configuration validation failed: ${errors.join(', ')}`);
  }
  return true;
}
