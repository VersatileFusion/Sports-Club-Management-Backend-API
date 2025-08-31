const express = require('express');
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const User = require('../models/User');
const { createSendToken, protect } = require('../middleware/auth');
const { userRegistration, userLogin, handleValidationErrors } = require('../middleware/validation');

const router = express.Router();

// Register new user
router.post('/register', userRegistration, handleValidationErrors, async (req, res) => {
  try {
    const { firstName, lastName, email, phone, password, role } = req.body;

    // Check if user already exists
    const existingUser = await User.findOne({ 
      $or: [{ email }, { phone }] 
    });

    if (existingUser) {
      return res.status(400).json({
        status: 'error',
        message: 'کاربری با این ایمیل یا شماره تلفن قبلاً ثبت‌نام کرده است'
      });
    }

    // Create new user
    const newUser = await User.create({
      firstName,
      lastName,
      email,
      phone,
      password,
      role: role || 'staff'
    });

    // Send token
    createSendToken(newUser, 201, res);
  } catch (error) {
    res.status(500).json({
      status: 'error',
      message: 'خطا در ثبت‌نام کاربر',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
});

// Login user
router.post('/login', userLogin, handleValidationErrors, async (req, res) => {
  try {
    const { email, password } = req.body;

    // Check if user exists and password is correct
    const user = await User.findOne({ email }).select('+password');

    if (!user || !(await user.correctPassword(password, user.password))) {
      return res.status(401).json({
        status: 'error',
        message: 'ایمیل یا رمز عبور اشتباه است'
      });
    }

    // Check if user is active
    if (!user.isActive) {
      return res.status(401).json({
        status: 'error',
        message: 'حساب کاربری شما غیرفعال است. لطفاً با مدیریت تماس بگیرید'
      });
    }

    // Update last login
    user.lastLogin = new Date();
    await user.save({ validateBeforeSave: false });

    // Send token
    createSendToken(user, 200, res);
  } catch (error) {
    res.status(500).json({
      status: 'error',
      message: 'خطا در ورود به سیستم',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
});

// Logout user
router.post('/logout', (req, res) => {
  res.cookie('jwt', 'loggedout', {
    expires: new Date(Date.now() + 10 * 1000),
    httpOnly: true
  });
  
  res.status(200).json({
    status: 'success',
    message: 'با موفقیت از سیستم خارج شدید'
  });
});

// Get current user
router.get('/me', protect, async (req, res) => {
  try {
    const user = await User.findById(req.user.id);
    
    res.status(200).json({
      status: 'success',
      data: {
        user
      }
    });
  } catch (error) {
    res.status(500).json({
      status: 'error',
      message: 'خطا در دریافت اطلاعات کاربر'
    });
  }
});

// Update current user data (not password)
router.patch('/updateMe', protect, async (req, res) => {
  try {
    // Create error if user POSTs password data
    if (req.body.password || req.body.passwordConfirm) {
      return res.status(400).json({
        status: 'error',
        message: 'این مسیر برای به‌روزرسانی رمز عبور نیست. لطفاً از /updateMyPassword استفاده کنید'
      });
    }

    // Filter out unwanted fields
    const allowedFields = ['firstName', 'lastName', 'phone', 'avatar'];
    const filteredBody = {};
    Object.keys(req.body).forEach(el => {
      if (allowedFields.includes(el)) filteredBody[el] = req.body[el];
    });

    // Update user document
    const updatedUser = await User.findByIdAndUpdate(req.user.id, filteredBody, {
      new: true,
      runValidators: true
    });

    res.status(200).json({
      status: 'success',
      message: 'اطلاعات با موفقیت به‌روزرسانی شد',
      data: {
        user: updatedUser
      }
    });
  } catch (error) {
    res.status(500).json({
      status: 'error',
      message: 'خطا در به‌روزرسانی اطلاعات کاربر',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
});

// Update current user password
router.patch('/updateMyPassword', protect, async (req, res) => {
  try {
    const { passwordCurrent, password, passwordConfirm } = req.body;

    // Check if all required fields are provided
    if (!passwordCurrent || !password || !passwordConfirm) {
      return res.status(400).json({
        status: 'error',
        message: 'رمز عبور فعلی، رمز عبور جدید و تأیید رمز عبور الزامی است'
      });
    }

    // Check if new passwords match
    if (password !== passwordConfirm) {
      return res.status(400).json({
        status: 'error',
        message: 'رمز عبور جدید و تأیید آن یکسان نیست'
      });
    }

    // Get user from collection
    const user = await User.findById(req.user.id).select('+password');

    // Check if POSTed current password is correct
    if (!(await user.correctPassword(passwordCurrent, user.password))) {
      return res.status(401).json({
        status: 'error',
        message: 'رمز عبور فعلی اشتباه است'
      });
    }

    // If so, update password
    user.password = password;
    await user.save();

    // Log user in, send JWT
    createSendToken(user, 200, res);
  } catch (error) {
    res.status(500).json({
      status: 'error',
      message: 'خطا در تغییر رمز عبور',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
});

// Deactivate current user
router.delete('/deleteMe', protect, async (req, res) => {
  try {
    await User.findByIdAndUpdate(req.user.id, { isActive: false });

    res.status(204).json({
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

// Check if token is valid (for frontend auth check)
router.get('/check', protect, (req, res) => {
  res.status(200).json({
    status: 'success',
    message: 'توکن معتبر است',
    data: {
      user: {
        id: req.user._id,
        firstName: req.user.firstName,
        lastName: req.user.lastName,
        email: req.user.email,
        role: req.user.role
      }
    }
  });
});

module.exports = router;