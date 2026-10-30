/**
 * Request Validation Middleware
 * Project: Smart Bus Transit & College Fee System
 */

export function validateBody(schema) {
  return (req, res, next) => {
    const errors = [];

    for (const [field, rules] of Object.entries(schema)) {
      const value = req.body[field];

      if (rules.required && (value === undefined || value === null || value === '')) {
        errors.push({ field, message: `${field} is required` });
        continue;
      }

      if (value !== undefined && value !== null) {
        if (rules.type && typeof value !== rules.type) {
          errors.push({ field, message: `${field} must be of type ${rules.type}` });
        }

        if (rules.min !== undefined && typeof value === 'number' && value < rules.min) {
          errors.push({ field, message: `${field} must be at least ${rules.min}` });
        }

        if (rules.max !== undefined && typeof value === 'number' && value > rules.max) {
          errors.push({ field, message: `${field} must be at most ${rules.max}` });
        }

        if (rules.enum && !rules.enum.includes(value)) {
          errors.push({ field, message: `${field} must be one of: ${rules.enum.join(', ')}` });
        }

        if (rules.pattern && typeof value === 'string' && !rules.pattern.test(value)) {
          errors.push({ field, message: `${field} format is invalid` });
        }
      }
    }

    if (errors.length > 0) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors,
      });
    }

    next();
  };
}

// Common validation schemas
export const schemas = {
  seatLock: {
    seatId: { required: true, type: 'number', min: 1 },
    userId: { required: true, type: 'number', min: 1 },
    busId: { required: false, type: 'number', min: 1 },
    boardingStopId: { required: true, type: 'number', min: 1 },
    dropStopId: { required: true, type: 'number', min: 1 },
    travelDate: { required: false, type: 'string' },
  },

  seatConfirm: {
    bookingReference: { required: true, type: 'string' },
    paymentMethod: {
      required: false,
      type: 'string',
      enum: ['STRIPE', 'KHALTI', 'ESEWA', 'RAZORPAY', 'CASH'],
    },
  },

  rfidTap: {
    rfid_uid: { required: true, type: 'string' },
    bus_id: { required: false, type: 'string' },
  },

  telemetry: {
    imei: { required: false, type: 'string' },
    bus_id: { required: false, type: 'string' },
    latitude: { required: true, type: 'number', min: -90, max: 90 },
    longitude: { required: true, type: 'number', min: -180, max: 180 },
    speed: { required: false, type: 'number', min: 0 },
  },

  collegeFeePay: {
    userId: { required: true, type: 'number', min: 1 },
    feeOptionId: {
      required: true,
      type: 'string',
      enum: [
        'SEMESTER_PASS',
        'MONTHLY_PASS',
        'WALLET_TOPUP_500',
        'WALLET_TOPUP_1000',
        'CUSTOM_WALLET',
      ],
    },
    paymentGateway: {
      required: false,
      type: 'string',
      enum: ['STRIPE', 'KHALTI', 'ESEWA', 'RAZORPAY'],
    },
    customAmount: { required: false, type: 'number', min: 1 },
  },
};
