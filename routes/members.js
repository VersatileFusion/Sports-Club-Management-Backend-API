const express = require('express');
const Member = require('../models/Member');
const Subscription = require('../models/Subscription');
const { protect, restrictTo } = require('../middleware/auth');
const { memberCreation, mongoId, pagination, search, handleValidationErrors } = require('../middleware/validation');

const router = express.Router();

// Protect all routes after this middleware
router.use(protect);

// Get all members with filtering, sorting, and pagination
router.get('/', pagination, search, handleValidationErrors, async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const skip = (page - 1) * limit;

    // Build query
    let query = {};

    // Status filter
    if (req.query.status) {
      query.status = req.query.status;
    }

    // Search functionality
    if (req.query.search) {
      query.$text = { $search: req.query.search };
    }

    // Date range filter
    if (req.query.joinDateFrom || req.query.joinDateTo) {
      query.joinDate = {};
      if (req.query.joinDateFrom) {
        query.joinDate.$gte = new Date(req.query.joinDateFrom);
      }
      if (req.query.joinDateTo) {
        query.joinDate.$lte = new Date(req.query.joinDateTo);
      }
    }

    // Gender filter
    if (req.query.gender) {
      query.gender = req.query.gender;
    }

    // Sort options
    let sortBy = '-createdAt'; // default: newest first
    if (req.query.sortBy) {
      const sortField = req.query.sortBy;
      const sortOrder = req.query.sortOrder === 'asc' ? '' : '-';
      sortBy = sortOrder + sortField;
    }

    // Execute query
    const members = await Member.find(query)
      .populate('subscription', 'plan status endDate')
      .populate('registeredClasses', 'name schedule.dayOfWeek schedule.startTime')
      .sort(sortBy)
      .skip(skip)
      .limit(limit);

    // Get total count for pagination
    const total = await Member.countDocuments(query);

    res.status(200).json({
      status: 'success',
      results: members.length,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit)
      },
      data: {
        members
      }
    });
  } catch (error) {
    res.status(500).json({
      status: 'error',
      message: 'خطا در دریافت لیست اعضا',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
});

// Get member statistics
router.get('/stats', async (req, res) => {
  try {
    const stats = await Member.aggregate([
      {
        $group: {
          _id: null,
          totalMembers: { $sum: 1 },
          activeMembers: {
            $sum: { $cond: [{ $eq: ['$status', 'active'] }, 1, 0] }
          },
          inactiveMembers: {
            $sum: { $cond: [{ $eq: ['$status', 'inactive'] }, 1, 0] }
          },
          suspendedMembers: {
            $sum: { $cond: [{ $eq: ['$status', 'suspended'] }, 1, 0] }
          },
          expiredMembers: {
            $sum: { $cond: [{ $eq: ['$status', 'expired'] }, 1, 0] }
          },
          maleMembers: {
            $sum: { $cond: [{ $eq: ['$gender', 'male'] }, 1, 0] }
          },
          femaleMembers: {
            $sum: { $cond: [{ $eq: ['$gender', 'female'] }, 1, 0] }
          }
        }
      }
    ]);

    // Get monthly growth data
    const monthlyGrowth = await Member.aggregate([
      {
        $group: {
          _id: {
            year: { $year: '$joinDate' },
            month: { $month: '$joinDate' }
          },
          count: { $sum: 1 }
        }
      },
      {
        $sort: { '_id.year': 1, '_id.month': 1 }
      },
      {
        $limit: 12
      }
    ]);

    res.status(200).json({
      status: 'success',
      data: {
        stats: stats[0] || {
          totalMembers: 0,
          activeMembers: 0,
          inactiveMembers: 0,
          suspendedMembers: 0,
          expiredMembers: 0,
          maleMembers: 0,
          femaleMembers: 0
        },
        monthlyGrowth
      }
    });
  } catch (error) {
    res.status(500).json({
      status: 'error',
      message: 'خطا در دریافت آمار اعضا'
    });
  }
});

// Get single member
router.get('/:id', mongoId, handleValidationErrors, async (req, res) => {
  try {
    const member = await Member.findById(req.params.id)
      .populate('subscription')
      .populate('registeredClasses');

    if (!member) {
      return res.status(404).json({
        status: 'error',
        message: 'عضو یافت نشد'
      });
    }

    res.status(200).json({
      status: 'success',
      data: {
        member
      }
    });
  } catch (error) {
    res.status(500).json({
      status: 'error',
      message: 'خطا در دریافت اطلاعات عضو'
    });
  }
});

// Create new member
router.post('/', memberCreation, handleValidationErrors, async (req, res) => {
  try {
    // Check if member already exists with same national ID
    const existingMember = await Member.findOne({ nationalId: req.body.nationalId });
    if (existingMember) {
      return res.status(400).json({
        status: 'error',
        message: 'عضوی با این کد ملی قبلاً ثبت‌نام کرده است'
      });
    }

    const newMember = await Member.create(req.body);

    res.status(201).json({
      status: 'success',
      message: 'عضو جدید با موفقیت ثبت شد',
      data: {
        member: newMember
      }
    });
  } catch (error) {
    res.status(500).json({
      status: 'error',
      message: 'خطا در ثبت عضو جدید',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
});

// Update member
router.patch('/:id', mongoId, handleValidationErrors, async (req, res) => {
  try {
    // Don't allow updating certain fields
    const restrictedFields = ['membershipNumber', 'joinDate'];
    restrictedFields.forEach(field => delete req.body[field]);

    const member = await Member.findByIdAndUpdate(req.params.id, req.body, {
      new: true,
      runValidators: true
    }).populate('subscription');

    if (!member) {
      return res.status(404).json({
        status: 'error',
        message: 'عضو یافت نشد'
      });
    }

    res.status(200).json({
      status: 'success',
      message: 'اطلاعات عضو با موفقیت به‌روزرسانی شد',
      data: {
        member
      }
    });
  } catch (error) {
    res.status(500).json({
      status: 'error',
      message: 'خطا در به‌روزرسانی اطلاعات عضو',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
});

// Delete member (only admins)
router.delete('/:id', restrictTo('admin'), mongoId, handleValidationErrors, async (req, res) => {
  try {
    const member = await Member.findById(req.params.id);

    if (!member) {
      return res.status(404).json({
        status: 'error',
        message: 'عضو یافت نشد'
      });
    }

    // Check if member has active subscription
    const activeSubscription = await Subscription.findOne({
      member: req.params.id,
      status: 'active'
    });

    if (activeSubscription) {
      return res.status(400).json({
        status: 'error',
        message: 'نمی‌توان عضوی با اشتراک فعال را حذف کرد. ابتدا اشتراک را لغو کنید'
      });
    }

    await Member.findByIdAndDelete(req.params.id);

    res.status(204).json({
      status: 'success',
      message: 'عضو با موفقیت حذف شد'
    });
  } catch (error) {
    res.status(500).json({
      status: 'error',
      message: 'خطا در حذف عضو'
    });
  }
});

// Update member status
router.patch('/:id/status', mongoId, handleValidationErrors, async (req, res) => {
  try {
    const { status } = req.body;

    if (!status || !['active', 'inactive', 'suspended', 'expired'].includes(status)) {
      return res.status(400).json({
        status: 'error',
        message: 'وضعیت نامعتبر است'
      });
    }

    const member = await Member.findByIdAndUpdate(
      req.params.id,
      { status },
      { new: true }
    );

    if (!member) {
      return res.status(404).json({
        status: 'error',
        message: 'عضو یافت نشد'
      });
    }

    res.status(200).json({
      status: 'success',
      message: 'وضعیت عضو با موفقیت به‌روزرسانی شد',
      data: {
        member
      }
    });
  } catch (error) {
    res.status(500).json({
      status: 'error',
      message: 'خطا در به‌روزرسانی وضعیت عضو'
    });
  }
});

// Add member to class
router.post('/:id/classes/:classId', mongoId, handleValidationErrors, async (req, res) => {
  try {
    const member = await Member.findById(req.params.id);
    const classObj = await require('../models/Class').findById(req.params.classId);

    if (!member || !classObj) {
      return res.status(404).json({
        status: 'error',
        message: 'عضو یا کلاس یافت نشد'
      });
    }

    // Check if member is already registered
    if (member.registeredClasses.includes(req.params.classId)) {
      return res.status(400).json({
        status: 'error',
        message: 'عضو قبلاً در این کلاس ثبت‌نام کرده است'
      });
    }

    // Check class capacity
    if (classObj.currentEnrollment >= classObj.capacity) {
      return res.status(400).json({
        status: 'error',
        message: 'ظرفیت کلاس تکمیل است'
      });
    }

    // Add member to class
    member.registeredClasses.push(req.params.classId);
    await member.save();

    // Update class enrollment
    classObj.currentEnrollment += 1;
    classObj.enrolledMembers.push({
      member: req.params.id,
      enrollmentDate: new Date(),
      status: 'active'
    });
    await classObj.save();

    res.status(200).json({
      status: 'success',
      message: 'عضو با موفقیت در کلاس ثبت‌نام شد'
    });
  } catch (error) {
    res.status(500).json({
      status: 'error',
      message: 'خطا در ثبت‌نام عضو در کلاس'
    });
  }
});

// Remove member from class
router.delete('/:id/classes/:classId', mongoId, handleValidationErrors, async (req, res) => {
  try {
    const member = await Member.findById(req.params.id);
    const classObj = await require('../models/Class').findById(req.params.classId);

    if (!member || !classObj) {
      return res.status(404).json({
        status: 'error',
        message: 'عضو یا کلاس یافت نشد'
      });
    }

    // Remove member from class
    member.registeredClasses = member.registeredClasses.filter(
      classId => classId.toString() !== req.params.classId
    );
    await member.save();

    // Update class enrollment
    classObj.currentEnrollment = Math.max(0, classObj.currentEnrollment - 1);
    classObj.enrolledMembers = classObj.enrolledMembers.filter(
      enrollment => enrollment.member.toString() !== req.params.id
    );
    await classObj.save();

    res.status(200).json({
      status: 'success',
      message: 'عضو از کلاس حذف شد'
    });
  } catch (error) {
    res.status(500).json({
      status: 'error',
      message: 'خطا در حذف عضو از کلاس'
    });
  }
});

// Get member activity history
router.get('/:id/activity', mongoId, handleValidationErrors, async (req, res) => {
  try {
    const member = await Member.findById(req.params.id);
    if (!member) {
      return res.status(404).json({
        status: 'error',
        message: 'عضو یافت نشد'
      });
    }

    // Get member's subscription history
    const subscriptions = await Subscription.find({ member: req.params.id })
      .sort('-createdAt')
      .limit(10);

    // Get class attendance (simplified - you can expand this)
    const classes = await require('../models/Class').find({
      'enrolledMembers.member': req.params.id
    }).select('name schedule');

    res.status(200).json({
      status: 'success',
      data: {
        member: {
          fullName: member.fullName,
          membershipNumber: member.membershipNumber,
          joinDate: member.joinDate,
          lastActivity: member.lastActivity
        },
        subscriptionHistory: subscriptions,
        enrolledClasses: classes
      }
    });
  } catch (error) {
    res.status(500).json({
      status: 'error',
      message: 'خطا در دریافت تاریخچه فعالیت عضو'
    });
  }
});

module.exports = router;