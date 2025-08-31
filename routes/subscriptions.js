const express = require('express');
const Subscription = require('../models/Subscription');
const Member = require('../models/Member');
const { protect, restrictTo } = require('../middleware/auth');
const { subscriptionCreation, mongoId, pagination, search, handleValidationErrors } = require('../middleware/validation');
const moment = require('moment-jalaali');

const router = express.Router();

// Protect all routes after this middleware
router.use(protect);

// Get all subscriptions with filtering, sorting, and pagination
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

    // Plan type filter
    if (req.query.planType) {
      query['plan.name'] = req.query.planType;
    }

    // Payment status filter
    if (req.query.paymentStatus) {
      query.paymentStatus = req.query.paymentStatus;
    }

    // Date range filter
    if (req.query.startDateFrom || req.query.startDateTo) {
      query.startDate = {};
      if (req.query.startDateFrom) {
        query.startDate.$gte = new Date(req.query.startDateFrom);
      }
      if (req.query.startDateTo) {
        query.startDate.$lte = new Date(req.query.startDateTo);
      }
    }

    // Expiring soon filter
    if (req.query.expiringSoon === 'true') {
      const sevenDaysFromNow = new Date();
      sevenDaysFromNow.setDate(sevenDaysFromNow.getDate() + 7);
      query.endDate = { $lte: sevenDaysFromNow };
      query.status = 'active';
    }

    // Member filter (by name or membership number)
    if (req.query.member) {
      const members = await Member.find({
        $or: [
          { firstName: new RegExp(req.query.member, 'i') },
          { lastName: new RegExp(req.query.member, 'i') },
          { membershipNumber: new RegExp(req.query.member, 'i') }
        ]
      }).select('_id');
      
      query.member = { $in: members.map(m => m._id) };
    }

    // Sort options
    let sortBy = '-createdAt'; // default: newest first
    if (req.query.sortBy) {
      const sortField = req.query.sortBy;
      const sortOrder = req.query.sortOrder === 'asc' ? '' : '-';
      sortBy = sortOrder + sortField;
    }

    // Execute query
    const subscriptions = await Subscription.find(query)
      .populate('member', 'firstName lastName membershipNumber phone status')
      .populate('createdBy', 'firstName lastName')
      .sort(sortBy)
      .skip(skip)
      .limit(limit);

    // Get total count for pagination
    const total = await Subscription.countDocuments(query);

    res.status(200).json({
      status: 'success',
      results: subscriptions.length,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit)
      },
      data: {
        subscriptions
      }
    });
  } catch (error) {
    res.status(500).json({
      status: 'error',
      message: 'خطا در دریافت لیست اشتراک‌ها',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
});

// Get subscription statistics
router.get('/stats', async (req, res) => {
  try {
    const stats = await Subscription.aggregate([
      {
        $group: {
          _id: null,
          totalSubscriptions: { $sum: 1 },
          activeSubscriptions: {
            $sum: { $cond: [{ $eq: ['$status', 'active'] }, 1, 0] }
          },
          expiredSubscriptions: {
            $sum: { $cond: [{ $eq: ['$status', 'expired'] }, 1, 0] }
          },
          cancelledSubscriptions: {
            $sum: { $cond: [{ $eq: ['$status', 'cancelled'] }, 1, 0] }
          },
          suspendedSubscriptions: {
            $sum: { $cond: [{ $eq: ['$status', 'suspended'] }, 1, 0] }
          },
          expiringSoonSubscriptions: {
            $sum: { $cond: [{ $eq: ['$status', 'expiring_soon'] }, 1, 0] }
          },
          totalRevenue: {
            $sum: { $cond: [{ $eq: ['$paymentStatus', 'paid'] }, '$finalAmount', 0] }
          },
          pendingRevenue: {
            $sum: { $cond: [{ $eq: ['$paymentStatus', 'pending'] }, '$finalAmount', 0] }
          }
        }
      }
    ]);

    // Get revenue by plan type
    const revenueByPlan = await Subscription.aggregate([
      { $match: { paymentStatus: 'paid' } },
      {
        $group: {
          _id: '$plan.name',
          count: { $sum: 1 },
          totalRevenue: { $sum: '$finalAmount' },
          averageRevenue: { $avg: '$finalAmount' }
        }
      }
    ]);

    // Get monthly revenue trend
    const monthlyRevenue = await Subscription.aggregate([
      { $match: { paymentStatus: 'paid' } },
      {
        $group: {
          _id: {
            year: { $year: '$startDate' },
            month: { $month: '$startDate' }
          },
          revenue: { $sum: '$finalAmount' },
          count: { $sum: 1 }
        }
      },
      {
        $sort: { '_id.year': 1, '_id.month': 1 }
      },
      { $limit: 12 }
    ]);

    // Get expiring subscriptions count
    const expiringSoon = await Subscription.countDocuments({
      status: 'active',
      endDate: { $lte: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000) }
    });

    res.status(200).json({
      status: 'success',
      data: {
        stats: stats[0] || {
          totalSubscriptions: 0,
          activeSubscriptions: 0,
          expiredSubscriptions: 0,
          cancelledSubscriptions: 0,
          suspendedSubscriptions: 0,
          expiringSoonSubscriptions: 0,
          totalRevenue: 0,
          pendingRevenue: 0
        },
        revenueByPlan,
        monthlyRevenue,
        expiringSoon
      }
    });
  } catch (error) {
    res.status(500).json({
      status: 'error',
      message: 'خطا در دریافت آمار اشتراک‌ها'
    });
  }
});

// Get default subscription plans
router.get('/plans', async (req, res) => {
  try {
    const defaultPlans = [
      {
        name: 'daily',
        displayName: 'روزانه',
        duration: 1,
        price: 50000,
        features: {
          gymAccess: true,
          classAccess: false,
          personalTraining: false,
          swimmingPool: false,
          sauna: false,
          lockerAccess: true,
          guestPasses: 0
        }
      },
      {
        name: 'weekly',
        displayName: 'هفتگی',
        duration: 7,
        price: 300000,
        features: {
          gymAccess: true,
          classAccess: true,
          personalTraining: false,
          swimmingPool: false,
          sauna: false,
          lockerAccess: true,
          guestPasses: 1
        }
      },
      {
        name: 'monthly',
        displayName: 'ماهانه',
        duration: 30,
        price: 1200000,
        features: {
          gymAccess: true,
          classAccess: true,
          personalTraining: true,
          swimmingPool: false,
          sauna: false,
          lockerAccess: true,
          guestPasses: 2
        }
      },
      {
        name: 'quarterly',
        displayName: 'سه‌ماهه',
        duration: 90,
        price: 3200000,
        features: {
          gymAccess: true,
          classAccess: true,
          personalTraining: true,
          swimmingPool: true,
          sauna: false,
          lockerAccess: true,
          guestPasses: 5
        }
      },
      {
        name: 'semi_annual',
        displayName: 'شش‌ماهه',
        duration: 180,
        price: 6000000,
        features: {
          gymAccess: true,
          classAccess: true,
          personalTraining: true,
          swimmingPool: true,
          sauna: true,
          lockerAccess: true,
          guestPasses: 10
        }
      },
      {
        name: 'annual',
        displayName: 'سالانه',
        duration: 365,
        price: 10000000,
        features: {
          gymAccess: true,
          classAccess: true,
          personalTraining: true,
          swimmingPool: true,
          sauna: true,
          lockerAccess: true,
          guestPasses: 20
        }
      }
    ];

    res.status(200).json({
      status: 'success',
      data: {
        plans: defaultPlans
      }
    });
  } catch (error) {
    res.status(500).json({
      status: 'error',
      message: 'خطا در دریافت طرح‌های اشتراک'
    });
  }
});

// Get single subscription
router.get('/:id', mongoId, handleValidationErrors, async (req, res) => {
  try {
    const subscription = await Subscription.findById(req.params.id)
      .populate('member')
      .populate('createdBy', 'firstName lastName');

    if (!subscription) {
      return res.status(404).json({
        status: 'error',
        message: 'اشتراک یافت نشد'
      });
    }

    res.status(200).json({
      status: 'success',
      data: {
        subscription
      }
    });
  } catch (error) {
    res.status(500).json({
      status: 'error',
      message: 'خطا در دریافت اطلاعات اشتراک'
    });
  }
});

// Create new subscription
router.post('/', subscriptionCreation, handleValidationErrors, async (req, res) => {
  try {
    const { member: memberId, plan, amount, paymentMethod, discount } = req.body;

    // Check if member exists
    const member = await Member.findById(memberId);
    if (!member) {
      return res.status(404).json({
        status: 'error',
        message: 'عضو یافت نشد'
      });
    }

    // Check if member has active subscription
    const activeSubscription = await Subscription.findOne({
      member: memberId,
      status: 'active'
    });

    if (activeSubscription) {
      return res.status(400).json({
        status: 'error',
        message: 'عضو دارای اشتراک فعال است. ابتدا اشتراک فعلی را تمدید یا لغو کنید'
      });
    }

    // Create subscription
    const subscriptionData = {
      member: memberId,
      plan,
      amount,
      paymentMethod: paymentMethod || 'cash',
      discount: discount || { amount: 0, percentage: 0 },
      createdBy: req.user._id
    };

    const newSubscription = await Subscription.create(subscriptionData);

    // Update member's subscription reference and status
    member.subscription = newSubscription._id;
    member.status = 'active';
    await member.save();

    res.status(201).json({
      status: 'success',
      message: 'اشتراک جدید با موفقیت ایجاد شد',
      data: {
        subscription: newSubscription
      }
    });
  } catch (error) {
    res.status(500).json({
      status: 'error',
      message: 'خطا در ایجاد اشتراک جدید',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
});

// Renew subscription
router.post('/:id/renew', mongoId, handleValidationErrors, async (req, res) => {
  try {
    const { plan, paymentMethod, discount } = req.body;

    const subscription = await Subscription.findById(req.params.id)
      .populate('member');

    if (!subscription) {
      return res.status(404).json({
        status: 'error',
        message: 'اشتراک یافت نشد'
      });
    }

    // Create renewal data
    const renewalData = {
      member: subscription.member._id,
      plan: plan || subscription.plan,
      amount: plan ? plan.price : subscription.amount,
      paymentMethod: paymentMethod || 'cash',
      discount: discount || { amount: 0, percentage: 0 },
      startDate: new Date(),
      createdBy: req.user._id
    };

    // Create new subscription for renewal
    const renewedSubscription = await Subscription.create(renewalData);

    // Update old subscription status
    subscription.status = 'expired';
    subscription.renewalHistory.push({
      renewalDate: new Date(),
      previousEndDate: subscription.endDate,
      newEndDate: renewedSubscription.endDate,
      amount: renewedSubscription.finalAmount,
      paymentMethod: renewedSubscription.paymentMethod
    });
    await subscription.save();

    // Update member's subscription reference
    const member = subscription.member;
    member.subscription = renewedSubscription._id;
    member.status = 'active';
    await member.save();

    res.status(201).json({
      status: 'success',
      message: 'اشتراک با موفقیت تمدید شد',
      data: {
        subscription: renewedSubscription
      }
    });
  } catch (error) {
    res.status(500).json({
      status: 'error',
      message: 'خطا در تمدید اشتراک',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
});

// Update subscription
router.patch('/:id', mongoId, handleValidationErrors, async (req, res) => {
  try {
    // Don't allow updating certain fields
    const restrictedFields = ['member', 'invoiceNumber', 'createdBy'];
    restrictedFields.forEach(field => delete req.body[field]);

    const subscription = await Subscription.findByIdAndUpdate(
      req.params.id,
      req.body,
      {
        new: true,
        runValidators: true
      }
    ).populate('member');

    if (!subscription) {
      return res.status(404).json({
        status: 'error',
        message: 'اشتراک یافت نشد'
      });
    }

    res.status(200).json({
      status: 'success',
      message: 'اطلاعات اشتراک با موفقیت به‌روزرسانی شد',
      data: {
        subscription
      }
    });
  } catch (error) {
    res.status(500).json({
      status: 'error',
      message: 'خطا در به‌روزرسانی اطلاعات اشتراک',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
});

// Cancel subscription
router.patch('/:id/cancel', mongoId, handleValidationErrors, async (req, res) => {
  try {
    const { reason } = req.body;

    const subscription = await Subscription.findById(req.params.id)
      .populate('member');

    if (!subscription) {
      return res.status(404).json({
        status: 'error',
        message: 'اشتراک یافت نشد'
      });
    }

    subscription.status = 'cancelled';
    subscription.notes = reason || 'لغو شده توسط کاربر';
    await subscription.save();

    // Update member status
    const member = subscription.member;
    member.status = 'inactive';
    member.subscription = null;
    await member.save();

    res.status(200).json({
      status: 'success',
      message: 'اشتراک با موفقیت لغو شد'
    });
  } catch (error) {
    res.status(500).json({
      status: 'error',
      message: 'خطا در لغو اشتراک'
    });
  }
});

// Suspend subscription
router.patch('/:id/suspend', mongoId, handleValidationErrors, async (req, res) => {
  try {
    const { reason } = req.body;

    const subscription = await Subscription.findById(req.params.id)
      .populate('member');

    if (!subscription) {
      return res.status(404).json({
        status: 'error',
        message: 'اشتراک یافت نشد'
      });
    }

    subscription.status = 'suspended';
    subscription.notes = reason || 'تعلیق شده توسط مدیریت';
    await subscription.save();

    // Update member status
    const member = subscription.member;
    member.status = 'suspended';
    await member.save();

    res.status(200).json({
      status: 'success',
      message: 'اشتراک با موفقیت تعلیق شد'
    });
  } catch (error) {
    res.status(500).json({
      status: 'error',
      message: 'خطا در تعلیق اشتراک'
    });
  }
});

// Reactivate subscription
router.patch('/:id/reactivate', mongoId, handleValidationErrors, async (req, res) => {
  try {
    const subscription = await Subscription.findById(req.params.id)
      .populate('member');

    if (!subscription) {
      return res.status(404).json({
        status: 'error',
        message: 'اشتراک یافت نشد'
      });
    }

    // Check if subscription is not expired
    if (new Date() > subscription.endDate) {
      return res.status(400).json({
        status: 'error',
        message: 'اشتراک منقضی شده است. لطفاً تمدید کنید'
      });
    }

    subscription.status = 'active';
    subscription.notes = 'فعال شده مجدد';
    await subscription.save();

    // Update member status
    const member = subscription.member;
    member.status = 'active';
    member.subscription = subscription._id;
    await member.save();

    res.status(200).json({
      status: 'success',
      message: 'اشتراک با موفقیت فعال شد'
    });
  } catch (error) {
    res.status(500).json({
      status: 'error',
      message: 'خطا در فعال‌سازی اشتراک'
    });
  }
});

// Update payment status
router.patch('/:id/payment', mongoId, handleValidationErrors, async (req, res) => {
  try {
    const { paymentStatus, paymentMethod } = req.body;

    if (!paymentStatus || !['paid', 'pending', 'failed', 'refunded'].includes(paymentStatus)) {
      return res.status(400).json({
        status: 'error',
        message: 'وضعیت پرداخت نامعتبر است'
      });
    }

    const subscription = await Subscription.findByIdAndUpdate(
      req.params.id,
      { 
        paymentStatus,
        ...(paymentMethod && { paymentMethod })
      },
      { new: true }
    );

    if (!subscription) {
      return res.status(404).json({
        status: 'error',
        message: 'اشتراک یافت نشد'
      });
    }

    res.status(200).json({
      status: 'success',
      message: 'وضعیت پرداخت با موفقیت به‌روزرسانی شد',
      data: {
        subscription
      }
    });
  } catch (error) {
    res.status(500).json({
      status: 'error',
      message: 'خطا در به‌روزرسانی وضعیت پرداخت'
    });
  }
});

// Get expiring subscriptions
router.get('/expiring/soon', async (req, res) => {
  try {
    const days = parseInt(req.query.days) || 7;
    const expiringDate = new Date();
    expiringDate.setDate(expiringDate.getDate() + days);

    const expiringSubscriptions = await Subscription.find({
      status: 'active',
      endDate: { $lte: expiringDate, $gte: new Date() }
    })
    .populate('member', 'firstName lastName membershipNumber phone')
    .sort('endDate');

    res.status(200).json({
      status: 'success',
      results: expiringSubscriptions.length,
      data: {
        subscriptions: expiringSubscriptions
      }
    });
  } catch (error) {
    res.status(500).json({
      status: 'error',
      message: 'خطا در دریافت اشتراک‌های رو به اتمام'
    });
  }
});

module.exports = router;