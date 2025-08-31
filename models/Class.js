const mongoose = require('mongoose');
const moment = require('moment-jalaali');

const classSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'نام کلاس الزامی است'],
    trim: true,
    maxLength: [100, 'نام کلاس نمی‌تواند بیش از 100 کاراکتر باشد']
  },
  description: {
    type: String,
    maxLength: [500, 'توضیحات نمی‌تواند بیش از 500 کاراکتر باشد']
  },
  type: {
    type: String,
    enum: ['bodybuilding', 'cardio', 'yoga', 'pilates', 'crossfit', 'martial_arts', 'swimming', 'group_fitness', 'personal_training'],
    required: [true, 'نوع کلاس الزامی است']
  },
  instructor: {
    type: String,
    required: [true, 'نام مربی الزامی است'],
    trim: true
  },
  capacity: {
    type: Number,
    required: [true, 'ظرفیت کلاس الزامی است'],
    min: [1, 'ظرفیت کلاس باید حداقل 1 نفر باشد'],
    max: [100, 'ظرفیت کلاس نمی‌تواند بیش از 100 نفر باشد']
  },
  currentEnrollment: {
    type: Number,
    default: 0,
    min: 0
  },
  schedule: {
    dayOfWeek: {
      type: [String],
      enum: ['saturday', 'sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday'],
      required: [true, 'روزهای هفته الزامی است']
    },
    startTime: {
      type: String,
      required: [true, 'زمان شروع الزامی است'],
      match: [/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/, 'فرمت زمان نامعتبر است (HH:MM)']
    },
    endTime: {
      type: String,
      required: [true, 'زمان پایان الزامی است'],
      match: [/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/, 'فرمت زمان نامعتبر است (HH:MM)']
    },
    duration: {
      type: Number, // in minutes
      required: [true, 'مدت زمان کلاس الزامی است'],
      min: [15, 'مدت کلاس باید حداقل 15 دقیقه باشد'],
      max: [180, 'مدت کلاس نمی‌تواند بیش از 180 دقیقه باشد']
    }
  },
  price: {
    perSession: {
      type: Number,
      min: [0, 'قیمت نمی‌تواند منفی باشد']
    },
    monthlyPackage: {
      type: Number,
      min: [0, 'قیمت نمی‌تواند منفی باشد']
    }
  },
  equipment: [{
    type: String,
    trim: true
  }],
  level: {
    type: String,
    enum: ['beginner', 'intermediate', 'advanced', 'all_levels'],
    default: 'all_levels'
  },
  status: {
    type: String,
    enum: ['active', 'inactive', 'cancelled', 'full'],
    default: 'active'
  },
  enrolledMembers: [{
    member: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Member'
    },
    enrollmentDate: {
      type: Date,
      default: Date.now
    },
    status: {
      type: String,
      enum: ['active', 'completed', 'dropped'],
      default: 'active'
    }
  }],
  sessions: [{
    date: {
      type: Date,
      required: true
    },
    attendance: [{
      member: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Member'
      },
      present: {
        type: Boolean,
        default: false
      },
      checkInTime: Date
    }],
    notes: String
  }],
  requirements: {
    minAge: {
      type: Number,
      min: 0,
      max: 100
    },
    maxAge: {
      type: Number,
      min: 0,
      max: 100
    },
    medicalClearance: {
      type: Boolean,
      default: false
    }
  },
  image: {
    type: String,
    default: null
  }
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Virtual for availability
classSchema.virtual('availableSpots').get(function() {
  return this.capacity - this.currentEnrollment;
});

// Virtual for occupancy percentage
classSchema.virtual('occupancyPercentage').get(function() {
  return Math.round((this.currentEnrollment / this.capacity) * 100);
});

// Virtual for Persian schedule display
classSchema.virtual('scheduleDisplay').get(function() {
  const dayNames = {
    saturday: 'شنبه',
    sunday: 'یکشنبه',
    monday: 'دوشنبه',
    tuesday: 'سه‌شنبه',
    wednesday: 'چهارشنبه',
    thursday: 'پنج‌شنبه',
    friday: 'جمعه'
  };
  
  const days = this.schedule.dayOfWeek.map(day => dayNames[day]).join('، ');
  return `${days} ${this.schedule.startTime} - ${this.schedule.endTime}`;
});

// Pre-save middleware to update status based on enrollment
classSchema.pre('save', function(next) {
  if (this.currentEnrollment >= this.capacity) {
    this.status = 'full';
  } else if (this.status === 'full' && this.currentEnrollment < this.capacity) {
    this.status = 'active';
  }
  next();
});

// Index for better search performance
classSchema.index({ name: 'text', instructor: 'text', type: 'text' });
classSchema.index({ type: 1 });
classSchema.index({ status: 1 });
classSchema.index({ 'schedule.dayOfWeek': 1 });

module.exports = mongoose.model('Class', classSchema);