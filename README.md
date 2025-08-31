# Sports Club Management Backend API
# API بک‌اند مدیریت باشگاه ورزشی

[🇺🇸 English](#english) | [🇮🇷 فارسی](#persian)

---

## English

A comprehensive backend API for sports club management built with Express.js and MongoDB, designed to work seamlessly with the Persian RTL frontend dashboard.

### 🚀 Quick Start

```bash
# Install dependencies
npm install

# Copy environment variables
cp .env.example .env
# Edit .env with your configuration

# Seed database with sample data
npm run seed

# Start development server
npm run dev
```

### 📋 Prerequisites

- Node.js (v16+ recommended)
- MongoDB (v4.4+ recommended)
- npm or yarn

### 🛠️ Environment Variables

Create a `.env` file in the root directory:

```env
# Server Configuration
NODE_ENV=development
PORT=5000
FRONTEND_URL=http://localhost:3000

# Database Configuration
MONGODB_URI=mongodb://localhost:27017/sports_club

# JWT Configuration
JWT_SECRET=your_jwt_secret_key_here_change_in_production
JWT_EXPIRES_IN=7d

# File Upload Configuration
MAX_FILE_SIZE=50MB
UPLOAD_PATH=./uploads

# Security Configuration
BCRYPT_ROUNDS=12

# Email Configuration (for notifications)
EMAIL_HOST=smtp.gmail.com
EMAIL_PORT=587
EMAIL_USER=your_email@gmail.com
EMAIL_PASS=your_app_password
EMAIL_FROM=Sports Club <noreply@sportsclub.com>

# Persian Calendar Configuration
LOCALE=fa-IR
TIMEZONE=Asia/Tehran
```

### 📡 API Endpoints

#### Authentication
- `POST /api/auth/login` - User login
- `POST /api/auth/register` - Register new user
- `POST /api/auth/logout` - User logout
- `GET /api/auth/me` - Get current user
- `PATCH /api/auth/updateMe` - Update user profile
- `PATCH /api/auth/updateMyPassword` - Change password
- `GET /api/auth/check` - Check token validity

#### Members Management
- `GET /api/members` - Get all members (with filtering, pagination)
- `GET /api/members/stats` - Get member statistics
- `GET /api/members/:id` - Get single member
- `POST /api/members` - Create new member
- `PATCH /api/members/:id` - Update member
- `DELETE /api/members/:id` - Delete member (admin only)
- `PATCH /api/members/:id/status` - Update member status
- `POST /api/members/:id/classes/:classId` - Add member to class
- `DELETE /api/members/:id/classes/:classId` - Remove member from class
- `GET /api/members/:id/activity` - Get member activity history

#### Classes Management
- `GET /api/classes` - Get all classes (with filtering, pagination)
- `GET /api/classes/stats` - Get class statistics
- `GET /api/classes/schedule` - Get class schedule
- `GET /api/classes/:id` - Get single class
- `POST /api/classes` - Create new class
- `PATCH /api/classes/:id` - Update class
- `DELETE /api/classes/:id` - Delete class (admin/manager only)
- `POST /api/classes/:id/enroll` - Enroll member in class
- `POST /api/classes/:id/unenroll` - Remove member from class
- `POST /api/classes/:id/attendance` - Record class attendance
- `GET /api/classes/:id/attendance-report` - Get attendance report

#### Subscription Management
- `GET /api/subscriptions` - Get all subscriptions (with filtering, pagination)
- `GET /api/subscriptions/stats` - Get subscription statistics
- `GET /api/subscriptions/plans` - Get available subscription plans
- `GET /api/subscriptions/:id` - Get single subscription
- `POST /api/subscriptions` - Create new subscription
- `POST /api/subscriptions/:id/renew` - Renew subscription
- `PATCH /api/subscriptions/:id` - Update subscription
- `PATCH /api/subscriptions/:id/cancel` - Cancel subscription
- `PATCH /api/subscriptions/:id/suspend` - Suspend subscription
- `PATCH /api/subscriptions/:id/reactivate` - Reactivate subscription
- `PATCH /api/subscriptions/:id/payment` - Update payment status
- `GET /api/subscriptions/expiring/soon` - Get expiring subscriptions

#### Dashboard Analytics
- `GET /api/dashboard/overview` - Get dashboard overview statistics
- `GET /api/dashboard/member-growth` - Get member growth chart data
- `GET /api/dashboard/revenue-breakdown` - Get revenue breakdown
- `GET /api/dashboard/monthly-revenue` - Get monthly revenue chart
- `GET /api/dashboard/recent-activities` - Get recent activities
- `GET /api/dashboard/class-occupancy` - Get class occupancy stats
- `GET /api/dashboard/alerts/expiring-subscriptions` - Get expiring subscriptions alert
- `GET /api/dashboard/demographics` - Get member demographics

#### Reports
- `GET /api/reports/financial` - Generate financial report
- `GET /api/reports/membership` - Generate membership report
- `GET /api/reports/attendance` - Generate attendance report
- `GET /api/reports/subscription-analytics` - Generate subscription analytics
- `GET /api/reports/export/:type` - Export data to CSV (admin/manager only)

#### Profile Management
- `GET /api/profile` - Get user profile
- `PATCH /api/profile` - Update user profile
- `POST /api/profile/avatar` - Upload avatar
- `DELETE /api/profile/avatar` - Delete avatar
- `PATCH /api/profile/change-password` - Change password
- `GET /api/profile/activity` - Get user activity log
- `GET /api/profile/preferences` - Get user preferences
- `PATCH /api/profile/preferences` - Update user preferences
- `DELETE /api/profile/deactivate` - Deactivate account

#### Settings Management
- `GET /api/settings` - Get all settings
- `GET /api/settings/:section` - Get specific settings section
- `PATCH /api/settings` - Update settings (admin only)
- `PATCH /api/settings/:section` - Update specific settings section (admin only)
- `GET /api/settings/gym/info` - Get gym information
- `PATCH /api/settings/gym/info` - Update gym information (admin only)
- `GET /api/settings/membership/plans` - Get membership plans
- `PATCH /api/settings/membership/plans` - Update membership plans (admin only)
- `POST /api/settings/reset` - Reset settings to default (admin only)
- `GET /api/settings/export` - Export settings (admin only)
- `POST /api/settings/import` - Import settings (admin only)

### 🔐 Authentication

All protected routes require a JWT token in the Authorization header:
```
Authorization: Bearer <your-jwt-token>
```

**Default admin credentials:**
- Email: `admin@sportsclub.com`
- Password: `admin123`

### 👥 User Roles

- **Admin**: Full access to all features
- **Manager**: Access to most features except system settings
- **Staff**: Basic access to member and class management

### 🏗️ Project Structure

```
sports-club-backend/
├── models/           # MongoDB models (User, Member, Class, Subscription, Settings)
├── routes/           # API route handlers
├── middleware/       # Custom middleware (auth, validation, error handling)
├── utils/            # Utility functions and error classes
├── scripts/          # Database seeding scripts
├── uploads/          # File upload directory
├── server.js         # Main server configuration
├── package.json      # Dependencies and scripts
└── README.md         # This documentation
```

### 📊 Core Features

- ✅ **Member Management**: Complete CRUD operations, search, filtering, activity tracking
- ✅ **Class Scheduling**: Workout classes, capacity management, attendance tracking
- ✅ **Subscription Billing**: Multiple plans, renewals, payment tracking, discounts
- ✅ **Real-time Analytics**: Dashboard statistics, member growth, revenue tracking
- ✅ **Advanced Reporting**: Financial reports, membership analytics, CSV export
- ✅ **Authentication**: JWT-based auth with role-based access control
- ✅ **File Upload**: Avatar and document upload with validation
- ✅ **Persian Support**: All messages and responses in Persian/English
- ✅ **Security**: Rate limiting, helmet protection, data sanitization
- ✅ **Validation**: Comprehensive input validation with localized error messages

### 📱 API Testing Examples

**Login Request:**
```bash
curl -X POST http://localhost:5000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@sportsclub.com","password":"admin123"}'
```

**Get Members:**
```bash
curl -X GET http://localhost:5000/api/members \
  -H "Authorization: Bearer YOUR_JWT_TOKEN"
```

**Create Member:**
```bash
curl -X POST http://localhost:5000/api/members \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "firstName": "John",
    "lastName": "Doe",
    "nationalId": "1234567893",
    "phone": "09151111111",
    "birthDate": "1992-03-15",
    "gender": "male",
    "emergencyContact": {
      "name": "Jane Doe",
      "phone": "09155555555",
      "relationship": "spouse"
    }
  }'
```

### 🔧 Development Scripts

```bash
# Development mode with auto-reload
npm run dev

# Seed database with sample data
npm run seed

# Start production server
npm start
```

### 🚀 Deployment

1. Set `NODE_ENV=production`
2. Use a process manager like PM2
3. Set up reverse proxy (nginx recommended)
4. Use production MongoDB instance
5. Configure proper logging and monitoring

---

## Persian

API جامع بک‌اند برای مدیریت باشگاه ورزشی با Express.js و MongoDB که برای کار با داشبورد فارسی راست‌به‌چپ طراحی شده است.

### 🚀 شروع سریع

```bash
# نصب وابستگی‌ها
npm install

# کپی متغیرهای محیطی
cp .env.example .env
# ویرایش .env با تنظیمات شما

# پر کردن پایگاه داده با داده‌های نمونه
npm run seed

# اجرای سرور توسعه
npm run dev
```

### 📋 پیش‌نیازها

- Node.js (نسخه 16+ پیشنهادی)
- MongoDB (نسخه 4.4+ پیشنهادی)
- npm یا yarn

### 🛠️ متغیرهای محیطی

فایل `.env` را در دایرکتوری اصلی ایجاد کنید:

```env
# تنظیمات سرور
NODE_ENV=development
PORT=5000
FRONTEND_URL=http://localhost:3000

# تنظیمات پایگاه داده
MONGODB_URI=mongodb://localhost:27017/sports_club

# تنظیمات JWT
JWT_SECRET=کلید_مخفی_jwt_خود_را_در_تولید_تغییر_دهید
JWT_EXPIRES_IN=7d

# تنظیمات آپلود فایل
MAX_FILE_SIZE=50MB
UPLOAD_PATH=./uploads

# تنظیمات امنیتی
BCRYPT_ROUNDS=12

# تنظیمات ایمیل (برای اعلان‌ها)
EMAIL_HOST=smtp.gmail.com
EMAIL_PORT=587
EMAIL_USER=your_email@gmail.com
EMAIL_PASS=your_app_password
EMAIL_FROM=باشگاه ورزشی <noreply@sportsclub.com>

# تنظیمات تقویم فارسی
LOCALE=fa-IR
TIMEZONE=Asia/Tehran
```

### 📡 نقاط پایانی API

#### احراز هویت
- `POST /api/auth/login` - ورود کاربر
- `POST /api/auth/register` - ثبت‌نام کاربر جدید
- `POST /api/auth/logout` - خروج کاربر
- `GET /api/auth/me` - دریافت کاربر فعلی
- `PATCH /api/auth/updateMe` - به‌روزرسانی پروفایل کاربر
- `PATCH /api/auth/updateMyPassword` - تغییر رمز عبور
- `GET /api/auth/check` - بررسی اعتبار توکن

#### مدیریت اعضا
- `GET /api/members` - دریافت همه اعضا (با فیلتر و صفحه‌بندی)
- `GET /api/members/stats` - دریافت آمار اعضا
- `GET /api/members/:id` - دریافت عضو منفرد
- `POST /api/members` - ایجاد عضو جدید
- `PATCH /api/members/:id` - به‌روزرسانی عضو
- `DELETE /api/members/:id` - حذف عضو (فقط ادمین)
- `PATCH /api/members/:id/status` - به‌روزرسانی وضعیت عضو
- `POST /api/members/:id/classes/:classId` - اضافه کردن عضو به کلاس
- `DELETE /api/members/:id/classes/:classId` - حذف عضو از کلاس
- `GET /api/members/:id/activity` - دریافت تاریخچه فعالیت عضو

#### مدیریت کلاس‌ها
- `GET /api/classes` - دریافت همه کلاس‌ها (با فیلتر و صفحه‌بندی)
- `GET /api/classes/stats` - دریافت آمار کلاس‌ها
- `GET /api/classes/schedule` - دریافت برنامه کلاس‌ها
- `GET /api/classes/:id` - دریافت کلاس منفرد
- `POST /api/classes` - ایجاد کلاس جدید
- `PATCH /api/classes/:id` - به‌روزرسانی کلاس
- `DELETE /api/classes/:id` - حذف کلاس (فقط ادمین/مدیر)
- `POST /api/classes/:id/enroll` - ثبت‌نام عضو در کلاس
- `POST /api/classes/:id/unenroll` - حذف عضو از کلاس
- `POST /api/classes/:id/attendance` - ثبت حضور و غیاب کلاس
- `GET /api/classes/:id/attendance-report` - دریافت گزارش حضور و غیاب

#### مدیریت اشتراک‌ها
- `GET /api/subscriptions` - دریافت همه اشتراک‌ها (با فیلتر و صفحه‌بندی)
- `GET /api/subscriptions/stats` - دریافت آمار اشتراک‌ها
- `GET /api/subscriptions/plans` - دریافت طرح‌های اشتراک موجود
- `GET /api/subscriptions/:id` - دریافت اشتراک منفرد
- `POST /api/subscriptions` - ایجاد اشتراک جدید
- `POST /api/subscriptions/:id/renew` - تمدید اشتراک
- `PATCH /api/subscriptions/:id` - به‌روزرسانی اشتراک
- `PATCH /api/subscriptions/:id/cancel` - لغو اشتراک
- `PATCH /api/subscriptions/:id/suspend` - تعلیق اشتراک
- `PATCH /api/subscriptions/:id/reactivate` - فعال‌سازی مجدد اشتراک
- `PATCH /api/subscriptions/:id/payment` - به‌روزرسانی وضعیت پرداخت
- `GET /api/subscriptions/expiring/soon` - دریافت اشتراک‌های رو به اتمام

#### تحلیل‌های داشبورد
- `GET /api/dashboard/overview` - دریافت آمار کلی داشبورد
- `GET /api/dashboard/member-growth` - دریافت داده‌های نمودار رشد اعضا
- `GET /api/dashboard/revenue-breakdown` - دریافت تفکیک درآمد
- `GET /api/dashboard/monthly-revenue` - دریافت نمودار درآمد ماهانه
- `GET /api/dashboard/recent-activities` - دریافت فعالیت‌های اخیر
- `GET /api/dashboard/class-occupancy` - دریافت آمار اشغال کلاس‌ها
- `GET /api/dashboard/alerts/expiring-subscriptions` - دریافت هشدار اشتراک‌های رو به اتمام
- `GET /api/dashboard/demographics` - دریافت جمعیت‌شناسی اعضا

#### گزارش‌ها
- `GET /api/reports/financial` - تولید گزارش مالی
- `GET /api/reports/membership` - تولید گزارش عضویت
- `GET /api/reports/attendance` - تولید گزارش حضور و غیاب
- `GET /api/reports/subscription-analytics` - تولید تحلیل اشتراک‌ها
- `GET /api/reports/export/:type` - خروجی داده‌ها به فرمت CSV (فقط ادمین/مدیر)

#### مدیریت پروفایل
- `GET /api/profile` - دریافت پروفایل کاربر
- `PATCH /api/profile` - به‌روزرسانی پروفایل کاربر
- `POST /api/profile/avatar` - آپلود تصویر پروفایل
- `DELETE /api/profile/avatar` - حذف تصویر پروفایل
- `PATCH /api/profile/change-password` - تغییر رمز عبور
- `GET /api/profile/activity` - دریافت لاگ فعالیت کاربر
- `GET /api/profile/preferences` - دریافت تنظیمات کاربر
- `PATCH /api/profile/preferences` - به‌روزرسانی تنظیمات کاربر
- `DELETE /api/profile/deactivate` - غیرفعال کردن حساب

#### مدیریت تنظیمات
- `GET /api/settings` - دریافت همه تنظیمات
- `GET /api/settings/:section` - دریافت بخش خاص تنظیمات
- `PATCH /api/settings` - به‌روزرسانی تنظیمات (فقط ادمین)
- `PATCH /api/settings/:section` - به‌روزرسانی بخش خاص تنظیمات (فقط ادمین)
- `GET /api/settings/gym/info` - دریافت اطلاعات باشگاه
- `PATCH /api/settings/gym/info` - به‌روزرسانی اطلاعات باشگاه (فقط ادمین)
- `GET /api/settings/membership/plans` - دریافت طرح‌های عضویت
- `PATCH /api/settings/membership/plans` - به‌روزرسانی طرح‌های عضویت (فقط ادمین)
- `POST /api/settings/reset` - بازگردانی تنظیمات به حالت پیش‌فرض (فقط ادمین)
- `GET /api/settings/export` - خروجی تنظیمات (فقط ادمین)
- `POST /api/settings/import` - وارد کردن تنظیمات (فقط ادمین)

### 🔐 احراز هویت

همه مسیرهای محافظت شده نیاز به توکن JWT در هدر Authorization دارند:
```
Authorization: Bearer <your-jwt-token>
```

**اطلاعات ورود پیش‌فرض ادمین:**
- ایمیل: `admin@sportsclub.com`
- رمز عبور: `admin123`

### 👥 نقش‌های کاربر

- **ادمین**: دسترسی کامل به همه ویژگی‌ها
- **مدیر**: دسترسی به اکثر ویژگی‌ها به جز تنظیمات سیستم
- **کارمند**: دسترسی پایه به مدیریت اعضا و کلاس‌ها

### 🏗️ ساختار پروژه

```
sports-club-backend/
├── models/           # مدل‌های MongoDB (کاربر، عضو، کلاس، اشتراک، تنظیمات)
├── routes/           # کنترلرهای مسیر API
├── middleware/       # میان‌افزار سفارشی (احراز هویت، اعتبارسنجی، مدیریت خطا)
├── utils/            # توابع کمکی و کلاس‌های خطا
├── scripts/          # اسکریپت‌های پر کردن پایگاه داده
├── uploads/          # دایرکتوری آپلود فایل
├── server.js         # تنظیمات اصلی سرور
├── package.json      # وابستگی‌ها و اسکریپت‌ها
└── README.md         # این مستندات
```

### 📊 ویژگی‌های اصلی

- ✅ **مدیریت اعضا**: عملیات CRUD کامل، جستجو، فیلتر، ردیابی فعالیت
- ✅ **برنامه‌ریزی کلاس‌ها**: کلاس‌های ورزشی، مدیریت ظرفیت، ردیابی حضور
- ✅ **صورتحساب اشتراک**: چندین طرح، تمدید، ردیابی پرداخت، تخفیف
- ✅ **تحلیل‌های بلادرنگ**: آمار داشبورد، رشد اعضا، ردیابی درآمد
- ✅ **گزارش‌گیری پیشرفته**: گزارش‌های مالی، تحلیل عضویت، خروجی CSV
- ✅ **احراز هویت**: احراز هویت مبتنی بر JWT با کنترل دسترسی مبتنی بر نقش
- ✅ **آپلود فایل**: آپلود تصویر پروفایل و اسناد با اعتبارسنجی
- ✅ **پشتیبانی فارسی**: همه پیام‌ها و پاسخ‌ها به فارسی/انگلیسی
- ✅ **امنیت**: محدودیت نرخ، حفاظت helmet، پاک‌سازی داده
- ✅ **اعتبارسنجی**: اعتبارسنجی جامع ورودی با پیام‌های خطای محلی‌سازی شده

### 📱 نمونه تست API

**درخواست ورود:**
```bash
curl -X POST http://localhost:5000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@sportsclub.com","password":"admin123"}'
```

**دریافت اعضا:**
```bash
curl -X GET http://localhost:5000/api/members \
  -H "Authorization: Bearer YOUR_JWT_TOKEN"
```

**ایجاد عضو:**
```bash
curl -X POST http://localhost:5000/api/members \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "firstName": "احمد",
    "lastName": "رضایی",
    "nationalId": "1234567893",
    "phone": "09151111111",
    "birthDate": "1992-03-15",
    "gender": "male",
    "emergencyContact": {
      "name": "فاطمه رضایی",
      "phone": "09155555555",
      "relationship": "همسر"
    }
  }'
```

### 🔧 اسکریپت‌های توسعه

```bash
# حالت توسعه با بارگیری مجدد خودکار
npm run dev

# پر کردن پایگاه داده با داده‌های نمونه
npm run seed

# اجرای سرور تولید
npm start
```

### 🚀 استقرار

1. تنظیم `NODE_ENV=production`
2. استفاده از مدیر فرآیند مانند PM2
3. تنظیم پروکسی معکوس (nginx پیشنهادی)
4. استفاده از نمونه MongoDB تولید
5. تنظیم لاگ‌گیری و نظارت مناسب

---

**Built with ❤️ for Persian sports club management**  
**ساخته شده با ❤️ برای مدیریت باشگاه‌های ورزشی فارسی**