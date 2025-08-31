const mongoose = require('mongoose');

const settingsSchema = new mongoose.Schema({
  gym: {
    name: {
      type: String,
      default: 'باشگاه ورزشی من',
      maxLength: [100, 'نام باشگاه نمی‌تواند بیش از 100 کاراکتر باشد']
    },
    logo: {
      type: String,
      default: null
    },
    address: {
      street: String,
      city: String,
      postalCode: String,
      country: {
        type: String,
        default: 'ایران'
      }
    },
    contact: {
      phone: {
        type: String,
        match: [/^09\d{9}$/, 'شماره تلفن باید با 09 شروع شده و 11 رقم باشد']
      },
      email: {
        type: String,
        lowercase: true,
        match: [/^\w+([.-]?\w+)*@\w+([.-]?\w+)*(\.\w{2,3})+$/, 'لطفاً ایمیل معتبری وارد کنید']
      },
      website: String,
      socialMedia: {
        instagram: String,
        telegram: String,
        whatsapp: String
      }
    },
    workingHours: {
      saturday: { open: String, close: String, closed: { type: Boolean, default: false } },
      sunday: { open: String, close: String, closed: { type: Boolean, default: false } },
      monday: { open: String, close: String, closed: { type: Boolean, default: false } },
      tuesday: { open: String, close: String, closed: { type: Boolean, default: false } },
      wednesday: { open: String, close: String, closed: { type: Boolean, default: false } },
      thursday: { open: String, close: String, closed: { type: Boolean, default: false } },
      friday: { open: String, close: String, closed: { type: Boolean, default: true } }
    }
  },
  financial: {
    currency: {
      type: String,
      default: 'تومان'
    },
    taxRate: {
      type: Number,
      default: 0,
      min: [0, 'نرخ مالیات نمی‌تواند منفی باشد'],
      max: [100, 'نرخ مالیات نمی‌تواند بیش از 100 درصد باشد']
    },
    lateFeeRate: {
      type: Number,
      default: 5,
      min: [0, 'نرخ جریمه دیرکرد نمی‌تواند منفی باشد']
    },
    gracePeriodDays: {
      type: Number,
      default: 3,
      min: [0, 'دوره مهلت نمی‌تواند منفی باشد']
    }
  },
  membership: {
    defaultPlans: [{
      name: String,
      displayName: String,
      duration: Number, // in days
      price: Number,
      features: {
        gymAccess: { type: Boolean, default: true },
        classAccess: { type: Boolean, default: true },
        personalTraining: { type: Boolean, default: false },
        swimmingPool: { type: Boolean, default: false },
        sauna: { type: Boolean, default: false },
        lockerAccess: { type: Boolean, default: true },
        guestPasses: { type: Number, default: 0 }
      }
    }],
    autoNumbering: {
      enabled: { type: Boolean, default: true },
      prefix: { type: String, default: 'GYM' },
      startNumber: { type: Number, default: 1 }
    },
    expirationWarningDays: {
      type: Number,
      default: 7,
      min: [1, 'روزهای هشدار انقضا باید حداقل 1 روز باشد']
    }
  },
  notifications: {
    email: {
      enabled: { type: Boolean, default: true },
      host: String,
      port: Number,
      username: String,
      password: String,
      from: String
    },
    sms: {
      enabled: { type: Boolean, default: false },
      provider: String,
      apiKey: String,
      from: String
    },
    reminders: {
      membershipExpiry: { type: Boolean, default: true },
      classSchedule: { type: Boolean, default: true },
      paymentDue: { type: Boolean, default: true }
    }
  },
  security: {
    sessionTimeout: {
      type: Number,
      default: 30, // minutes
      min: [5, 'زمان انقضای جلسه باید حداقل 5 دقیقه باشد']
    },
    passwordPolicy: {
      minLength: { type: Number, default: 6 },
      requireUppercase: { type: Boolean, default: false },
      requireNumbers: { type: Boolean, default: false },
      requireSpecialChars: { type: Boolean, default: false }
    },
    backupFrequency: {
      type: String,
      enum: ['daily', 'weekly', 'monthly'],
      default: 'weekly'
    }
  },
  ui: {
    theme: {
      type: String,
      enum: ['light', 'dark', 'auto'],
      default: 'auto'
    },
    language: {
      type: String,
      enum: ['fa', 'en'],
      default: 'fa'
    },
    dateFormat: {
      type: String,
      enum: ['persian', 'gregorian'],
      default: 'persian'
    },
    dashboardWidgets: [{
      name: String,
      enabled: { type: Boolean, default: true },
      order: Number
    }]
  },
  reports: {
    autoGenerate: {
      enabled: { type: Boolean, default: false },
      frequency: {
        type: String,
        enum: ['daily', 'weekly', 'monthly'],
        default: 'monthly'
      },
      recipients: [String]
    },
    retention: {
      days: {
        type: Number,
        default: 365,
        min: [30, 'دوره نگهداری گزارش‌ها باید حداقل 30 روز باشد']
      }
    }
  },
  integrations: {
    paymentGateways: [{
      name: String,
      enabled: { type: Boolean, default: false },
      config: mongoose.Schema.Types.Mixed
    }],
    accessControl: {
      enabled: { type: Boolean, default: false },
      provider: String,
      config: mongoose.Schema.Types.Mixed
    }
  }
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Ensure only one settings document exists
settingsSchema.statics.getSettings = async function() {
  let settings = await this.findOne();
  if (!settings) {
    settings = await this.create({});
  }
  return settings;
};

// Virtual for business status (open/closed)
settingsSchema.virtual('isBusinessOpen').get(function() {
  const now = new Date();
  const dayNames = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
  const today = dayNames[now.getDay()];
  const currentTime = now.toTimeString().slice(0, 5); // HH:MM format
  
  const todayHours = this.gym.workingHours[today];
  if (!todayHours || todayHours.closed) {
    return false;
  }
  
  return currentTime >= todayHours.open && currentTime <= todayHours.close;
});

module.exports = mongoose.model('Settings', settingsSchema);