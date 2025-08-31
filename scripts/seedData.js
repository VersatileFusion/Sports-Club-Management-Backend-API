const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
require('dotenv').config();

// Import models
const User = require('../models/User');
const Member = require('../models/Member');
const Class = require('../models/Class');
const Subscription = require('../models/Subscription');
const Settings = require('../models/Settings');

// Sample data
const users = [
  {
    firstName: 'مدیر',
    lastName: 'سیستم',
    email: 'admin@sportsclub.com',
    phone: '09123456789',
    password: 'admin123',
    role: 'admin'
  },
  {
    firstName: 'مربی',
    lastName: 'اول',
    email: 'trainer1@sportsclub.com',
    phone: '09123456788',
    password: 'trainer123',
    role: 'staff'
  }
];

const members = [
  {
    firstName: 'علی',
    lastName: 'محمدی',
    nationalId: '1234567890',
    phone: '09121111111',
    email: 'ali@example.com',
    birthDate: new Date('1990-05-15'),
    gender: 'male',
    address: {
      street: 'خیابان آزادی، پلاک 123',
      city: 'تهران',
      postalCode: '1234567890'
    },
    emergencyContact: {
      name: 'مریم محمدی',
      phone: '09122222222',
      relationship: 'همسر'
    },
    status: 'active'
  },
  {
    firstName: 'سارا',
    lastName: 'کریمی',
    nationalId: '1234567891',
    phone: '09131111111',
    email: 'sara@example.com',
    birthDate: new Date('1995-08-20'),
    gender: 'female',
    address: {
      street: 'خیابان انقلاب، پلاک 456',
      city: 'تهران',
      postalCode: '1234567891'
    },
    emergencyContact: {
      name: 'احمد کریمی',
      phone: '09133333333',
      relationship: 'پدر'
    },
    status: 'active'
  },
  {
    firstName: 'مهدی',
    lastName: 'شمس',
    nationalId: '1234567892',
    phone: '09141111111',
    email: 'mehdi@example.com',
    birthDate: new Date('1988-12-10'),
    gender: 'male',
    address: {
      street: 'خیابان ولیعصر، پلاک 789',
      city: 'تهران',
      postalCode: '1234567892'
    },
    emergencyContact: {
      name: 'زهرا شمس',
      phone: '09144444444',
      relationship: 'مادر'
    },
    status: 'inactive'
  }
];

const classes = [
  {
    name: 'یوگا صبحگاهی',
    description: 'کلاس یوگا برای شروع انرژی‌بخش روز',
    type: 'yoga',
    instructor: 'مریم احمدی',
    capacity: 20,
    schedule: {
      dayOfWeek: ['sunday', 'tuesday', 'thursday'],
      startTime: '07:30',
      endTime: '08:30',
      duration: 60
    },
    price: {
      perSession: 150000,
      monthlyPackage: 1500000
    },
    level: 'all_levels',
    status: 'active'
  },
  {
    name: 'کراس‌فیت',
    description: 'تمرین قدرتی و استقامتی ترکیبی',
    type: 'crossfit',
    instructor: 'امیر حسینی',
    capacity: 15,
    schedule: {
      dayOfWeek: ['monday', 'wednesday', 'friday'],
      startTime: '18:30',
      endTime: '19:30',
      duration: 60
    },
    price: {
      perSession: 200000,
      monthlyPackage: 2000000
    },
    level: 'intermediate',
    status: 'active'
  },
  {
    name: 'بدنسازی',
    description: 'تمرین با وزنه برای رشد عضلات',
    type: 'bodybuilding',
    instructor: 'رضا مرادی',
    capacity: 12,
    schedule: {
      dayOfWeek: ['saturday', 'monday', 'wednesday'],
      startTime: '18:00',
      endTime: '19:00',
      duration: 60
    },
    price: {
      perSession: 180000,
      monthlyPackage: 1800000
    },
    level: 'intermediate',
    status: 'active'
  }
];

const subscriptionPlans = [
  {
    name: 'monthly',
    displayName: 'ماهانه',
    duration: 30,
    price: 1200000
  },
  {
    name: 'quarterly',
    displayName: 'سه‌ماهه',
    duration: 90,
    price: 3200000
  },
  {
    name: 'annual',
    displayName: 'سالانه',
    duration: 365,
    price: 10000000
  }
];

// Connect to database
const connectDB = async () => {
  try {
    const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/sports_club';
    await mongoose.connect(MONGODB_URI, {
      useNewUrlParser: true,
      useUnifiedTopology: true,
    });
    console.log('اتصال به پایگاه داده برقرار شد');
  } catch (error) {
    console.error('خطا در اتصال به پایگاه داده:', error);
    process.exit(1);
  }
};

// Clear existing data
const clearData = async () => {
  try {
    await User.deleteMany({});
    await Member.deleteMany({});
    await Class.deleteMany({});
    await Subscription.deleteMany({});
    await Settings.deleteMany({});
    console.log('داده‌های موجود پاک شدند');
  } catch (error) {
    console.error('خطا در پاک کردن داده‌ها:', error);
  }
};

// Seed users
const seedUsers = async () => {
  try {
    const createdUsers = await User.create(users);
    console.log(`${createdUsers.length} کاربر ایجاد شد`);
    return createdUsers;
  } catch (error) {
    console.error('خطا در ایجاد کاربران:', error);
  }
};

// Seed members
const seedMembers = async () => {
  try {
    const createdMembers = await Member.create(members);
    console.log(`${createdMembers.length} عضو ایجاد شد`);
    return createdMembers;
  } catch (error) {
    console.error('خطا در ایجاد اعضا:', error);
  }
};

// Seed classes
const seedClasses = async () => {
  try {
    const createdClasses = await Class.create(classes);
    console.log(`${createdClasses.length} کلاس ایجاد شد`);
    return createdClasses;
  } catch (error) {
    console.error('خطا در ایجاد کلاس‌ها:', error);
  }
};

// Seed subscriptions
const seedSubscriptions = async (createdMembers, createdUsers) => {
  try {
    const subscriptions = [];
    
    // Create subscriptions for first two members
    for (let i = 0; i < Math.min(2, createdMembers.length); i++) {
      const member = createdMembers[i];
      const plan = subscriptionPlans[i % subscriptionPlans.length];
      
      subscriptions.push({
        member: member._id,
        plan,
        amount: plan.price,
        paymentStatus: 'paid',
        createdBy: createdUsers[0]._id // admin user
      });
    }
    
    const createdSubscriptions = await Subscription.create(subscriptions);
    
    // Update members with subscription references
    for (let i = 0; i < createdSubscriptions.length; i++) {
      const member = createdMembers[i];
      member.subscription = createdSubscriptions[i]._id;
      await member.save();
    }
    
    console.log(`${createdSubscriptions.length} اشتراک ایجاد شد`);
    return createdSubscriptions;
  } catch (error) {
    console.error('خطا در ایجاد اشتراک‌ها:', error);
  }
};

// Seed settings
const seedSettings = async () => {
  try {
    const settings = await Settings.getSettings(); // This will create default settings
    console.log('تنظیمات پیش‌فرض ایجاد شد');
    return settings;
  } catch (error) {
    console.error('خطا در ایجاد تنظیمات:', error);
  }
};

// Main seeding function
const seedDatabase = async () => {
  try {
    console.log('شروع پر کردن پایگاه داده...');
    
    await connectDB();
    await clearData();
    
    const createdUsers = await seedUsers();
    const createdMembers = await seedMembers();
    const createdClasses = await seedClasses();
    const createdSubscriptions = await seedSubscriptions(createdMembers, createdUsers);
    const settings = await seedSettings();
    
    console.log('✅ پایگاه داده با موفقیت پر شد!');
    console.log('\n📊 خلاصه:');
    console.log(`- کاربران: ${createdUsers?.length || 0}`);
    console.log(`- اعضا: ${createdMembers?.length || 0}`);
    console.log(`- کلاس‌ها: ${createdClasses?.length || 0}`);
    console.log(`- اشتراک‌ها: ${createdSubscriptions?.length || 0}`);
    console.log(`- تنظیمات: ${settings ? 'ایجاد شد' : 'خطا'}`);
    
    console.log('\n🔑 اطلاعات ورود:');
    console.log('ایمیل: admin@sportsclub.com');
    console.log('رمز عبور: admin123');
    
    process.exit(0);
  } catch (error) {
    console.error('خطا در پر کردن پایگاه داده:', error);
    process.exit(1);
  }
};

// Run seeding if called directly
if (require.main === module) {
  seedDatabase();
}

module.exports = {
  seedDatabase,
  clearData,
  seedUsers,
  seedMembers,
  seedClasses,
  seedSubscriptions,
  seedSettings
};