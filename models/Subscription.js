const mongoose = require('mongoose');
const moment = require('moment-jalaali');

const subscriptionSchema = new mongoose.Schema({
  member: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Member',
    required: [true, 'عضو الزامی است']
  },
  plan: {
    name: {
      type: String,
      required: [true, 'نام طرح الزامی است'],
      enum: ['daily', 'weekly', 'monthly', 'quarterly', 'semi_annual', 'annual'],
    },
    displayName: {
      type: String,
      required: [true, 'نام نمایشی طرح الزامی است']
    },
    duration: {
      type: Number, // in days
      required: [true, 'مدت طرح الزامی است']
    },
    price: {
      type: Number,
      required: [true, 'قیمت طرح الزامی است'],
      min: [0, 'قیمت نمی‌تواند منفی باشد']
    }
  },
  startDate: {
    type: Date,
    required: [true, 'تاریخ شروع الزامی است'],
    default: Date.now
  },
  endDate: {
    type: Date,
    required: [true, 'تاریخ پایان الزامی است']
  },
  status: {
    type: String,
    enum: ['active', 'expired', 'cancelled', 'suspended', 'expiring_soon'],
    default: 'active'
  },
  paymentStatus: {
    type: String,
    enum: ['paid', 'pending', 'failed', 'refunded'],
    default: 'pending'
  },
  amount: {
    type: Number,
    required: [true, 'مبلغ الزامی است'],
    min: [0, 'مبلغ نمی‌تواند منفی باشد']
  },
  discount: {
    amount: {
      type: Number,
      default: 0,
      min: [0, 'تخفیف نمی‌تواند منفی باشد']
    },
    percentage: {
      type: Number,
      default: 0,
      min: [0, 'درصد تخفیف نمی‌تواند منفی باشد'],
      max: [100, 'درصد تخفیف نمی‌تواند بیش از 100 باشد']
    },
    reason: String
  },
  finalAmount: {
    type: Number,
    required: [true, 'مبلغ نهایی الزامی است']
  },
  paymentMethod: {
    type: String,
    enum: ['cash', 'card', 'bank_transfer', 'online'],
    default: 'cash'
  },
  invoiceNumber: {
    type: String,
    unique: true
  },
  renewalHistory: [{
    renewalDate: {
      type: Date,
      default: Date.now
    },
    previousEndDate: Date,
    newEndDate: Date,
    amount: Number,
    paymentMethod: String
  }],
  features: {
    gymAccess: {
      type: Boolean,
      default: true
    },
    classAccess: {
      type: Boolean,
      default: true
    },
    personalTraining: {
      type: Boolean,
      default: false
    },
    swimmingPool: {
      type: Boolean,
      default: false
    },
    sauna: {
      type: Boolean,
      default: false
    },
    lockerAccess: {
      type: Boolean,
      default: true
    },
    guestPasses: {
      type: Number,
      default: 0
    }
  },
  autoRenewal: {
    enabled: {
      type: Boolean,
      default: false
    },
    reminderSent: {
      type: Boolean,
      default: false
    },
    reminderDate: Date
  },
  notes: {
    type: String,
    maxLength: [500, 'یادداشت نمی‌تواند بیش از 500 کاراکتر باشد']
  },
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  }
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Virtual for remaining days
subscriptionSchema.virtual('remainingDays').get(function() {
  const now = new Date();
  const diffTime = this.endDate - now;
  return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
});

// Virtual for Persian dates
subscriptionSchema.virtual('startDatePersian').get(function() {
  return moment(this.startDate).format('jYYYY/jMM/jDD');
});

subscriptionSchema.virtual('endDatePersian').get(function() {
  return moment(this.endDate).format('jYYYY/jMM/jDD');
});

// Virtual for status display
subscriptionSchema.virtual('statusDisplay').get(function() {
  const statusMap = {
    active: 'فعال',
    expired: 'منقضی',
    cancelled: 'لغو شده',
    suspended: 'تعلیق',
    expiring_soon: 'رو به اتمام'
  };
  return statusMap[this.status] || this.status;
});

// Pre-save middleware to calculate final amount and set end date
subscriptionSchema.pre('save', function(next) {
  // Calculate final amount with discount
  if (this.discount.percentage > 0) {
    this.finalAmount = this.amount * (1 - this.discount.percentage / 100);
  } else {
    this.finalAmount = this.amount - this.discount.amount;
  }

  // Set end date based on start date and plan duration
  if (!this.endDate && this.startDate && this.plan.duration) {
    this.endDate = new Date(this.startDate.getTime() + (this.plan.duration * 24 * 60 * 60 * 1000));
  }

  // Generate invoice number if not exists
  if (!this.invoiceNumber) {
    const timestamp = Date.now().toString();
    this.invoiceNumber = `INV-${timestamp.slice(-8)}`;
  }

  next();
});

// Pre-save middleware to update status based on dates
subscriptionSchema.pre('save', function(next) {
  const now = new Date();
  const remainingDays = Math.ceil((this.endDate - now) / (1000 * 60 * 60 * 24));

  if (now > this.endDate) {
    this.status = 'expired';
  } else if (remainingDays <= 7 && this.status === 'active') {
    this.status = 'expiring_soon';
  }

  next();
});

// Index for better search performance
subscriptionSchema.index({ member: 1 });
subscriptionSchema.index({ status: 1 });
subscriptionSchema.index({ endDate: 1 });
subscriptionSchema.index({ 'plan.name': 1 });

module.exports = mongoose.model('Subscription', subscriptionSchema);