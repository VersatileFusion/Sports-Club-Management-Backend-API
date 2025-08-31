const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs').promises;
const User = require('../models/User');
const { protect } = require('../middleware/auth');
const { handleValidationErrors } = require('../middleware/validation');

const router = express.Router();

// Protect all routes
router.use(protect);

// Configure multer for file uploads
const storage = multer.diskStorage({
  destination: async (req, file, cb) => {
    const uploadPath = path.join(__dirname, '../uploads/avatars');
    try {
      await fs.mkdir(uploadPath, { recursive: true });
      cb(null, uploadPath);
    } catch (error) {
      cb(error);
    }
  },
  filename: (req, file, cb) => {
    // Generate unique filename
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    const extension = path.extname(file.originalname);
    cb(null, `avatar-${req.user._id}-${uniqueSuffix}${extension}`);
  }
});

const fileFilter = (req, file, cb) => {
  // Check file type
  const allowedMimes = ['image/jpeg', 'image/jpg', 'image/png', 'image/gif'];
  if (allowedMimes.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new Error('فرمت فایل پشتیبانی نمی‌شود. فقط فایل‌های JPEG، PNG و GIF مجاز هستند.'), false);
  }
};

const upload = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: 5 * 1024 * 1024 // 5MB limit
  }
});

// Get current user profile
router.get('/', async (req, res) => {
  try {
    const user = await User.findById(req.user._id);
    
    if (!user) {
      return res.status(404).json({
        status: 'error',
        message: 'کاربر یافت نشد'
      });
    }

    res.status(200).json({
      status: 'success',
      data: {
        user
      }
    });
  } catch (error) {
    res.status(500).json({
      status: 'error',
      message: 'خطا در دریافت اطلاعات پروفایل'
    });
  }
});

// Update user profile
router.patch('/', async (req, res) => {
  try {
    // Filter allowed fields for update
    const allowedFields = ['firstName', 'lastName', 'phone'];
    const filteredBody = {};
    
    Object.keys(req.body).forEach(key => {
      if (allowedFields.includes(key)) {
        filteredBody[key] = req.body[key];
      }
    });

    // Validate phone number if provided
    if (filteredBody.phone) {
      const phoneRegex = /^09\d{9}$/;
      if (!phoneRegex.test(filteredBody.phone)) {
        return res.status(400).json({
          status: 'error',
          message: 'شماره تلفن باید با 09 شروع شده و 11 رقم باشد'
        });
      }

      // Check if phone number is already taken by another user
      const existingUser = await User.findOne({
        phone: filteredBody.phone,
        _id: { $ne: req.user._id }
      });

      if (existingUser) {
        return res.status(400).json({
          status: 'error',
          message: 'این شماره تلفن قبلاً توسط کاربر دیگری استفاده شده است'
        });
      }
    }

    // Update user
    const updatedUser = await User.findByIdAndUpdate(
      req.user._id,
      filteredBody,
      {
        new: true,
        runValidators: true
      }
    );

    res.status(200).json({
      status: 'success',
      message: 'پروفایل با موفقیت به‌روزرسانی شد',
      data: {
        user: updatedUser
      }
    });
  } catch (error) {
    res.status(500).json({
      status: 'error',
      message: 'خطا در به‌روزرسانی پروفایل',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
});

// Upload avatar
router.post('/avatar', upload.single('avatar'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        status: 'error',
        message: 'لطفاً یک فایل انتخاب کنید'
      });
    }

    const user = await User.findById(req.user._id);
    
    // Delete old avatar if exists
    if (user.avatar) {
      const oldAvatarPath = path.join(__dirname, '../uploads/avatars', path.basename(user.avatar));
      try {
        await fs.unlink(oldAvatarPath);
      } catch (error) {
        // Ignore error if file doesn't exist
        console.warn('Old avatar file not found:', oldAvatarPath);
      }
    }

    // Update user with new avatar path
    const avatarUrl = `/uploads/avatars/${req.file.filename}`;
    user.avatar = avatarUrl;
    await user.save();

    res.status(200).json({
      status: 'success',
      message: 'تصویر پروفایل با موفقیت به‌روزرسانی شد',
      data: {
        avatarUrl
      }
    });
  } catch (error) {
    // Delete uploaded file if database update fails
    if (req.file) {
      try {
        await fs.unlink(req.file.path);
      } catch (unlinkError) {
        console.error('Error deleting uploaded file:', unlinkError);
      }
    }

    res.status(500).json({
      status: 'error',
      message: 'خطا در آپلود تصویر پروفایل',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
});

// Delete avatar
router.delete('/avatar', async (req, res) => {
  try {
    const user = await User.findById(req.user._id);
    
    if (!user.avatar) {
      return res.status(400).json({
        status: 'error',
        message: 'هیچ تصویر پروفایلی وجود ندارد'
      });
    }

    // Delete avatar file
    const avatarPath = path.join(__dirname, '../uploads/avatars', path.basename(user.avatar));
    try {
      await fs.unlink(avatarPath);
    } catch (error) {
      console.warn('Avatar file not found:', avatarPath);
    }

    // Update user
    user.avatar = null;
    await user.save();

    res.status(200).json({
      status: 'success',
      message: 'تصویر پروفایل با موفقیت حذف شد'
    });
  } catch (error) {
    res.status(500).json({
      status: 'error',
      message: 'خطا در حذف تصویر پروفایل'
    });
  }
});

// Change password
router.patch('/change-password', async (req, res) => {
  try {
    const { currentPassword, newPassword, confirmPassword } = req.body;

    // Validate input
    if (!currentPassword || !newPassword || !confirmPassword) {
      return res.status(400).json({
        status: 'error',
        message: 'تمام فیلدها الزامی هستند'
      });
    }

    if (newPassword !== confirmPassword) {
      return res.status(400).json({
        status: 'error',
        message: 'رمز عبور جدید و تأیید آن یکسان نیستند'
      });
    }

    if (newPassword.length < 6) {
      return res.status(400).json({
        status: 'error',
        message: 'رمز عبور جدید باید حداقل 6 کاراکتر باشد'
      });
    }

    // Get user with password
    const user = await User.findById(req.user._id).select('+password');

    // Verify current password
    const isCurrentPasswordCorrect = await user.correctPassword(currentPassword, user.password);
    if (!isCurrentPasswordCorrect) {
      return res.status(401).json({
        status: 'error',
        message: 'رمز عبور فعلی اشتباه است'
      });
    }

    // Update password
    user.password = newPassword;
    await user.save();

    res.status(200).json({
      status: 'success',
      message: 'رمز عبور با موفقیت تغییر کرد'
    });
  } catch (error) {
    res.status(500).json({
      status: 'error',
      message: 'خطا در تغییر رمز عبور',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
});

// Get user activity log (simplified)
router.get('/activity', async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 20;

    // This is a simplified activity log
    // In a real application, you would store activity logs in a separate collection
    const user = await User.findById(req.user._id).select('lastLogin createdAt');

    const activities = [
      {
        type: 'login',
        description: 'ورود به سیستم',
        timestamp: user.lastLogin || new Date(),
        ip: req.ip,
        userAgent: req.get('User-Agent')
      },
      {
        type: 'profile_update',
        description: 'به‌روزرسانی پروفایل',
        timestamp: user.updatedAt || new Date(),
        ip: req.ip
      },
      {
        type: 'account_created',
        description: 'ایجاد حساب کاربری',
        timestamp: user.createdAt,
        ip: 'N/A'
      }
    ];

    // Sort by timestamp (newest first)
    activities.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));

    // Apply pagination
    const startIndex = (page - 1) * limit;
    const endIndex = startIndex + limit;
    const paginatedActivities = activities.slice(startIndex, endIndex);

    res.status(200).json({
      status: 'success',
      results: paginatedActivities.length,
      pagination: {
        page,
        limit,
        total: activities.length,
        pages: Math.ceil(activities.length / limit)
      },
      data: {
        activities: paginatedActivities
      }
    });
  } catch (error) {
    res.status(500).json({
      status: 'error',
      message: 'خطا در دریافت تاریخچه فعالیت‌ها'
    });
  }
});

// Get user preferences
router.get('/preferences', async (req, res) => {
  try {
    const user = await User.findById(req.user._id);
    
    // Default preferences (can be stored in user model or separate collection)
    const preferences = {
      theme: 'auto', // light, dark, auto
      language: 'fa', // fa, en
      notifications: {
        email: true,
        browser: true,
        membershipExpiry: true,
        newMemberRegistration: true,
        paymentReminders: true
      },
      dashboard: {
        showWelcomeMessage: true,
        defaultView: 'overview', // overview, analytics
        refreshInterval: 300000 // 5 minutes in milliseconds
      }
    };

    res.status(200).json({
      status: 'success',
      data: {
        preferences
      }
    });
  } catch (error) {
    res.status(500).json({
      status: 'error',
      message: 'خطا در دریافت تنظیمات کاربری'
    });
  }
});

// Update user preferences
router.patch('/preferences', async (req, res) => {
  try {
    const { preferences } = req.body;

    if (!preferences || typeof preferences !== 'object') {
      return res.status(400).json({
        status: 'error',
        message: 'تنظیمات نامعتبر است'
      });
    }

    // In a real application, you would store preferences in the user model
    // or a separate preferences collection
    // For now, we'll just return success

    res.status(200).json({
      status: 'success',
      message: 'تنظیمات کاربری با موفقیت به‌روزرسانی شد',
      data: {
        preferences
      }
    });
  } catch (error) {
    res.status(500).json({
      status: 'error',
      message: 'خطا در به‌روزرسانی تنظیمات کاربری'
    });
  }
});

// Deactivate account
router.delete('/deactivate', async (req, res) => {
  try {
    const { password, reason } = req.body;

    if (!password) {
      return res.status(400).json({
        status: 'error',
        message: 'رمز عبور برای غیرفعال کردن حساب الزامی است'
      });
    }

    // Get user with password
    const user = await User.findById(req.user._id).select('+password');

    // Verify password
    const isPasswordCorrect = await user.correctPassword(password, user.password);
    if (!isPasswordCorrect) {
      return res.status(401).json({
        status: 'error',
        message: 'رمز عبور اشتباه است'
      });
    }

    // Deactivate account
    user.isActive = false;
    user.deactivationReason = reason || 'درخواست کاربر';
    user.deactivatedAt = new Date();
    await user.save();

    res.status(200).json({
      status: 'success',
      message: 'حساب کاربری با موفقیت غیرفعال شد'
    });
  } catch (error) {
    res.status(500).json({
      status: 'error',
      message: 'خطا در غیرفعال کردن حساب کاربری'
    });
  }
});

module.exports = router;