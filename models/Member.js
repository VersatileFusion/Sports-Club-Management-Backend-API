const mongoose = require('mongoose');
const moment = require('moment-jalaali');

const memberSchema = new mongoose.Schema({
  firstName: {
    type: String,
    required: [true, 'نام الزامی است'],
    trim: true,
    maxLength: [50, 'نام نمی‌تواند بیش از 50 کاراکتر باشد']
  },
  lastName: {
    type: String,
    required: [true, 'نام خانوادگی الزامی است'],
    trim: true,
    maxLength: [50, 'نام خانوادگی نمی‌تواند بیش از 50 کاراکتر باشد']
  },
  nationalId: {
    type: String,
    required: [true, 'کد ملی الزامی است'],
    unique: true,
    match: [/^\d{10}$/, 'کد ملی باید 10 رقم باشد']
  },
  phone: {
    type: String,
    required: [true, 'شماره تلفن الزامی است'],
    match: [/^09\d{9}$/, 'شماره تلفن باید با 09 شروع شده و 11 رقم باشد']
  },
  email: {
    type: String,
    lowercase: true,
    match: [/^\w+([.-]?\w+)*@\w+([.-]?\w+)*(\.\w{2,3})+$/, 'لطفاً ایمیل معتبری وارد کنید']
  },
  birthDate: {
    type: Date,
    required: [true, 'تاریخ تولد الزامی است']
  },
  gender: {
    type: String,
    enum: ['male', 'female'],
    required: [true, 'جنسیت الزامی است']
  },
  address: {
    street: String,
    city: String,
    postalCode: String
  },
  emergencyContact: {
    name: {
      type: String,
      required: [true, 'نام تماس اضطراری الزامی است']
    },
    phone: {
      type: String,
      required: [true, 'شماره تماس اضطراری الزامی است'],
      match: [/^09\d{9}$/, 'شماره تلفن باید با 09 شروع شده و 11 رقم باشد']
    },
    relationship: {
      type: String,
      required: [true, 'نسبت تماس اضطراری الزامی است']
    }
  },
  medicalInfo: {
    allergies: [String],
    medications: [String],
    conditions: [String],
    doctorPermission: {
      type: Boolean,
      default: false
    }
  },
  membershipNumber: {
    type: String,
    unique: true,
    required: true
  },
  joinDate: {
    type: Date,
    default: Date.now
  },
  status: {
    type: String,
    enum: ['active', 'inactive', 'suspended', 'expired'],
    default: 'active'
  },
  avatar: {
    type: String,
    default: null
  },
  lastActivity: {
    type: Date,
    default: Date.now
  },
  subscription: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Subscription'
  },
  registeredClasses: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Class'
  }],
  notes: {
    type: String,
    maxLength: [500, 'یادداشت نمی‌تواند بیش از 500 کاراکتر باشد']
  }
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Virtual for full name
memberSchema.virtual('fullName').get(function() {
  return `${this.firstName} ${this.lastName}`;
});

// Virtual for age calculation
memberSchema.virtual('age').get(function() {
  return moment().diff(this.birthDate, 'years');
});

// Virtual for Persian join date
memberSchema.virtual('joinDatePersian').get(function() {
  return moment(this.joinDate).format('jYYYY/jMM/jDD');
});

// Pre-save middleware to generate membership number
memberSchema.pre('save', async function(next) {
  if (!this.membershipNumber) {
    const count = await this.constructor.countDocuments();
    this.membershipNumber = `GYM${String(count + 1).padStart(6, '0')}`;
  }
  next();
});

// Index for better search performance
memberSchema.index({ firstName: 'text', lastName: 'text', phone: 'text', nationalId: 'text' });
memberSchema.index({ status: 1 });
memberSchema.index({ joinDate: -1 });

module.exports = mongoose.model('Member', memberSchema);