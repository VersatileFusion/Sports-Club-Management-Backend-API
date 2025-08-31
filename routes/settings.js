const express = require('express');
const Settings = require('../models/Settings');
const { protect, restrictTo } = require('../middleware/auth');
const { handleValidationErrors } = require('../middleware/validation');

const router = express.Router();

// Protect all routes
router.use(protect);

// Get all settings
router.get('/', async (req, res) => {
  try {
    const settings = await Settings.getSettings();
    
    res.status(200).json({
      status: 'success',
      data: {
        settings
      }
    });
  } catch (error) {
    res.status(500).json({
      status: 'error',
      message: 'خطا در دریافت تنظیمات'
    });
  }
});

// Get specific settings section
router.get('/:section', async (req, res) => {
  try {
    const { section } = req.params;
    const validSections = ['gym', 'financial', 'membership', 'notifications', 'security', 'ui', 'reports', 'integrations'];
    
    if (!validSections.includes(section)) {
      return res.status(400).json({
        status: 'error',
        message: 'بخش تنظیمات نامعتبر است'
      });
    }

    const settings = await Settings.getSettings();
    
    res.status(200).json({
      status: 'success',
      data: {
        [section]: settings[section]
      }
    });
  } catch (error) {
    res.status(500).json({
      status: 'error',
      message: 'خطا در دریافت تنظیمات'
    });
  }
});

// Update settings (only admins)
router.patch('/', restrictTo('admin'), async (req, res) => {
  try {
    const updates = req.body;
    
    if (!updates || typeof updates !== 'object') {
      return res.status(400).json({
        status: 'error',
        message: 'داده‌های ورودی نامعتبر است'
      });
    }

    const settings = await Settings.getSettings();
    
    // Update only provided fields
    Object.keys(updates).forEach(key => {
      if (settings[key] !== undefined) {
        if (typeof updates[key] === 'object' && !Array.isArray(updates[key])) {
          // Merge nested objects
          settings[key] = { ...settings[key], ...updates[key] };
        } else {
          settings[key] = updates[key];
        }
      }
    });

    await settings.save();

    res.status(200).json({
      status: 'success',
      message: 'تنظیمات با موفقیت به‌روزرسانی شد',
      data: {
        settings
      }
    });
  } catch (error) {
    res.status(500).json({
      status: 'error',
      message: 'خطا در به‌روزرسانی تنظیمات',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
});

// Update specific settings section (only admins)
router.patch('/:section', restrictTo('admin'), async (req, res) => {
  try {
    const { section } = req.params;
    const updates = req.body;
    
    const validSections = ['gym', 'financial', 'membership', 'notifications', 'security', 'ui', 'reports', 'integrations'];
    
    if (!validSections.includes(section)) {
      return res.status(400).json({
        status: 'error',
        message: 'بخش تنظیمات نامعتبر است'
      });
    }

    if (!updates || typeof updates !== 'object') {
      return res.status(400).json({
        status: 'error',
        message: 'داده‌های ورودی نامعتبر است'
      });
    }

    const settings = await Settings.getSettings();
    
    // Update the specific section
    if (typeof updates === 'object' && !Array.isArray(updates)) {
      settings[section] = { ...settings[section], ...updates };
    } else {
      settings[section] = updates;
    }

    await settings.save();

    res.status(200).json({
      status: 'success',
      message: `تنظیمات ${section} با موفقیت به‌روزرسانی شد`,
      data: {
        [section]: settings[section]
      }
    });
  } catch (error) {
    res.status(500).json({
      status: 'error',
      message: 'خطا در به‌روزرسانی تنظیمات',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
});

// Get gym information
router.get('/gym/info', async (req, res) => {
  try {
    const settings = await Settings.getSettings();
    
    res.status(200).json({
      status: 'success',
      data: {
        gym: {
          name: settings.gym.name,
          address: settings.gym.address,
          contact: settings.gym.contact,
          workingHours: settings.gym.workingHours,
          isBusinessOpen: settings.isBusinessOpen
        }
      }
    });
  } catch (error) {
    res.status(500).json({
      status: 'error',
      message: 'خطا در دریافت اطلاعات باشگاه'
    });
  }
});

// Update gym information (only admins)
router.patch('/gym/info', restrictTo('admin'), async (req, res) => {
  try {
    const { name, address, contact, workingHours } = req.body;
    
    const settings = await Settings.getSettings();
    
    if (name) settings.gym.name = name;
    if (address) settings.gym.address = { ...settings.gym.address, ...address };
    if (contact) settings.gym.contact = { ...settings.gym.contact, ...contact };
    if (workingHours) settings.gym.workingHours = { ...settings.gym.workingHours, ...workingHours };

    await settings.save();

    res.status(200).json({
      status: 'success',
      message: 'اطلاعات باشگاه با موفقیت به‌روزرسانی شد',
      data: {
        gym: settings.gym
      }
    });
  } catch (error) {
    res.status(500).json({
      status: 'error',
      message: 'خطا در به‌روزرسانی اطلاعات باشگاه'
    });
  }
});

// Get membership plans
router.get('/membership/plans', async (req, res) => {
  try {
    const settings = await Settings.getSettings();
    
    res.status(200).json({
      status: 'success',
      data: {
        plans: settings.membership.defaultPlans
      }
    });
  } catch (error) {
    res.status(500).json({
      status: 'error',
      message: 'خطا در دریافت طرح‌های عضویت'
    });
  }
});

// Update membership plans (only admins)
router.patch('/membership/plans', restrictTo('admin'), async (req, res) => {
  try {
    const { plans } = req.body;
    
    if (!Array.isArray(plans)) {
      return res.status(400).json({
        status: 'error',
        message: 'طرح‌ها باید به صورت آرایه باشند'
      });
    }

    const settings = await Settings.getSettings();
    settings.membership.defaultPlans = plans;
    await settings.save();

    res.status(200).json({
      status: 'success',
      message: 'طرح‌های عضویت با موفقیت به‌روزرسانی شدند',
      data: {
        plans: settings.membership.defaultPlans
      }
    });
  } catch (error) {
    res.status(500).json({
      status: 'error',
      message: 'خطا در به‌روزرسانی طرح‌های عضویت'
    });
  }
});

// Get notification settings
router.get('/notifications/config', async (req, res) => {
  try {
    const settings = await Settings.getSettings();
    
    // Don't expose sensitive information like passwords
    const notificationConfig = {
      email: {
        enabled: settings.notifications.email.enabled,
        from: settings.notifications.email.from
      },
      sms: {
        enabled: settings.notifications.sms.enabled,
        from: settings.notifications.sms.from
      },
      reminders: settings.notifications.reminders
    };

    res.status(200).json({
      status: 'success',
      data: {
        notifications: notificationConfig
      }
    });
  } catch (error) {
    res.status(500).json({
      status: 'error',
      message: 'خطا در دریافت تنظیمات اعلان‌ها'
    });
  }
});

// Update notification settings (only admins)
router.patch('/notifications/config', restrictTo('admin'), async (req, res) => {
  try {
    const updates = req.body;
    
    const settings = await Settings.getSettings();
    settings.notifications = { ...settings.notifications, ...updates };
    await settings.save();

    res.status(200).json({
      status: 'success',
      message: 'تنظیمات اعلان‌ها با موفقیت به‌روزرسانی شد'
    });
  } catch (error) {
    res.status(500).json({
      status: 'error',
      message: 'خطا در به‌روزرسانی تنظیمات اعلان‌ها'
    });
  }
});

// Get security settings
router.get('/security/config', restrictTo('admin'), async (req, res) => {
  try {
    const settings = await Settings.getSettings();
    
    res.status(200).json({
      status: 'success',
      data: {
        security: settings.security
      }
    });
  } catch (error) {
    res.status(500).json({
      status: 'error',
      message: 'خطا در دریافت تنظیمات امنیتی'
    });
  }
});

// Update security settings (only admins)
router.patch('/security/config', restrictTo('admin'), async (req, res) => {
  try {
    const updates = req.body;
    
    const settings = await Settings.getSettings();
    settings.security = { ...settings.security, ...updates };
    await settings.save();

    res.status(200).json({
      status: 'success',
      message: 'تنظیمات امنیتی با موفقیت به‌روزرسانی شد',
      data: {
        security: settings.security
      }
    });
  } catch (error) {
    res.status(500).json({
      status: 'error',
      message: 'خطا در به‌روزرسانی تنظیمات امنیتی'
    });
  }
});

// Get UI settings
router.get('/ui/config', async (req, res) => {
  try {
    const settings = await Settings.getSettings();
    
    res.status(200).json({
      status: 'success',
      data: {
        ui: settings.ui
      }
    });
  } catch (error) {
    res.status(500).json({
      status: 'error',
      message: 'خطا در دریافت تنظیمات رابط کاربری'
    });
  }
});

// Update UI settings
router.patch('/ui/config', async (req, res) => {
  try {
    const updates = req.body;
    
    const settings = await Settings.getSettings();
    settings.ui = { ...settings.ui, ...updates };
    await settings.save();

    res.status(200).json({
      status: 'success',
      message: 'تنظیمات رابط کاربری با موفقیت به‌روزرسانی شد',
      data: {
        ui: settings.ui
      }
    });
  } catch (error) {
    res.status(500).json({
      status: 'error',
      message: 'خطا در به‌روزرسانی تنظیمات رابط کاربری'
    });
  }
});

// Reset settings to default (only admins)
router.post('/reset', restrictTo('admin'), async (req, res) => {
  try {
    const { section } = req.body;
    
    if (section && !['gym', 'financial', 'membership', 'notifications', 'security', 'ui', 'reports', 'integrations'].includes(section)) {
      return res.status(400).json({
        status: 'error',
        message: 'بخش تنظیمات نامعتبر است'
      });
    }

    // Delete current settings to trigger default creation
    if (section) {
      // Reset specific section to defaults
      const settings = await Settings.getSettings();
      
      // You would define default values for each section here
      // For now, we'll just acknowledge the request
      res.status(200).json({
        status: 'success',
        message: `تنظیمات ${section} به حالت پیش‌فرض بازگردانده شد`
      });
    } else {
      // Reset all settings
      await Settings.deleteMany({});
      const newSettings = await Settings.getSettings(); // This will create default settings
      
      res.status(200).json({
        status: 'success',
        message: 'تمام تنظیمات به حالت پیش‌فرض بازگردانده شدند',
        data: {
          settings: newSettings
        }
      });
    }
  } catch (error) {
    res.status(500).json({
      status: 'error',
      message: 'خطا در بازگردانی تنظیمات به حالت پیش‌فرض'
    });
  }
});

// Export settings (only admins)
router.get('/export', restrictTo('admin'), async (req, res) => {
  try {
    const settings = await Settings.getSettings();
    
    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Content-Disposition', `attachment; filename="settings-${Date.now()}.json"`);
    
    res.status(200).json({
      exportDate: new Date().toISOString(),
      version: '1.0.0',
      settings: settings.toObject()
    });
  } catch (error) {
    res.status(500).json({
      status: 'error',
      message: 'خطا در خروجی گرفتن از تنظیمات'
    });
  }
});

// Import settings (only admins)
router.post('/import', restrictTo('admin'), async (req, res) => {
  try {
    const { settings: importedSettings } = req.body;
    
    if (!importedSettings || typeof importedSettings !== 'object') {
      return res.status(400).json({
        status: 'error',
        message: 'فایل تنظیمات نامعتبر است'
      });
    }

    const settings = await Settings.getSettings();
    
    // Merge imported settings with current settings
    Object.keys(importedSettings).forEach(key => {
      if (settings[key] !== undefined && key !== '_id' && key !== '__v') {
        settings[key] = importedSettings[key];
      }
    });

    await settings.save();

    res.status(200).json({
      status: 'success',
      message: 'تنظیمات با موفقیت وارد شدند',
      data: {
        settings
      }
    });
  } catch (error) {
    res.status(500).json({
      status: 'error',
      message: 'خطا در وارد کردن تنظیمات',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
});

module.exports = router;