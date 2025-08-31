const express = require('express');
const Member = require('../models/Member');
const Class = require('../models/Class');
const Subscription = require('../models/Subscription');
const { protect } = require('../middleware/auth');
const moment = require('moment-jalaali');

const router = express.Router();

// Protect all routes
router.use(protect);

// Get dashboard overview statistics
router.get('/overview', async (req, res) => {
  try {
    // Get current date for calculations
    const now = new Date();
    const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
    const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

    // Total members
    const totalMembers = await Member.countDocuments();
    const totalMembersLastMonth = await Member.countDocuments({
      createdAt: { $lt: thirtyDaysAgo }
    });
    const memberGrowth = totalMembersLastMonth > 0 
      ? Math.round(((totalMembers - totalMembersLastMonth) / totalMembersLastMonth) * 100)
      : 0;

    // New registrations this week
    const newRegistrations = await Member.countDocuments({
      createdAt: { $gte: sevenDaysAgo }
    });
    const newRegistrationsLastWeek = await Member.countDocuments({
      createdAt: { 
        $gte: new Date(sevenDaysAgo.getTime() - 7 * 24 * 60 * 60 * 1000),
        $lt: sevenDaysAgo 
      }
    });
    const registrationGrowth = newRegistrationsLastWeek > 0 
      ? Math.round(((newRegistrations - newRegistrationsLastWeek) / newRegistrationsLastWeek) * 100)
      : 0;

    // Active subscriptions
    const activeSubscriptions = await Subscription.countDocuments({
      status: 'active'
    });
    const activeSubscriptionsLastMonth = await Subscription.countDocuments({
      status: 'active',
      createdAt: { $lt: thirtyDaysAgo }
    });
    const subscriptionGrowth = activeSubscriptionsLastMonth > 0 
      ? Math.round(((activeSubscriptions - activeSubscriptionsLastMonth) / activeSubscriptionsLastMonth) * 100)
      : 0;

    // Monthly revenue
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const startOfLastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const endOfLastMonth = new Date(now.getFullYear(), now.getMonth(), 0);

    const monthlyRevenue = await Subscription.aggregate([
      {
        $match: {
          paymentStatus: 'paid',
          createdAt: { $gte: startOfMonth }
        }
      },
      {
        $group: {
          _id: null,
          total: { $sum: '$finalAmount' }
        }
      }
    ]);

    const lastMonthRevenue = await Subscription.aggregate([
      {
        $match: {
          paymentStatus: 'paid',
          createdAt: { $gte: startOfLastMonth, $lte: endOfLastMonth }
        }
      },
      {
        $group: {
          _id: null,
          total: { $sum: '$finalAmount' }
        }
      }
    ]);

    const currentRevenue = monthlyRevenue[0]?.total || 0;
    const previousRevenue = lastMonthRevenue[0]?.total || 0;
    const revenueGrowth = previousRevenue > 0 
      ? Math.round(((currentRevenue - previousRevenue) / previousRevenue) * 100)
      : 0;

    res.status(200).json({
      status: 'success',
      data: {
        totalMembers,
        memberGrowth,
        newRegistrations,
        registrationGrowth,
        activeSubscriptions,
        subscriptionGrowth,
        monthlyRevenue: currentRevenue,
        revenueGrowth
      }
    });
  } catch (error) {
    res.status(500).json({
      status: 'error',
      message: 'خطا در دریافت آمار کلی داشبورد'
    });
  }
});

// Get member growth chart data
router.get('/member-growth', async (req, res) => {
  try {
    const months = parseInt(req.query.months) || 6;
    const startDate = new Date();
    startDate.setMonth(startDate.getMonth() - months);

    const memberGrowth = await Member.aggregate([
      {
        $match: {
          createdAt: { $gte: startDate }
        }
      },
      {
        $group: {
          _id: {
            year: { $year: '$createdAt' },
            month: { $month: '$createdAt' }
          },
          count: { $sum: 1 }
        }
      },
      {
        $sort: { '_id.year': 1, '_id.month': 1 }
      }
    ]);

    // Fill missing months with zero
    const result = [];
    for (let i = months - 1; i >= 0; i--) {
      const date = new Date();
      date.setMonth(date.getMonth() - i);
      const year = date.getFullYear();
      const month = date.getMonth() + 1;
      
      const existing = memberGrowth.find(item => 
        item._id.year === year && item._id.month === month
      );
      
      result.push({
        month: moment.jMonths()[month - 1],
        count: existing ? existing.count : 0,
        year,
        monthNumber: month
      });
    }

    res.status(200).json({
      status: 'success',
      data: {
        memberGrowth: result
      }
    });
  } catch (error) {
    res.status(500).json({
      status: 'error',
      message: 'خطا در دریافت نمودار رشد اعضا'
    });
  }
});

// Get revenue breakdown
router.get('/revenue-breakdown', async (req, res) => {
  try {
    const revenueByPlan = await Subscription.aggregate([
      {
        $match: {
          paymentStatus: 'paid'
        }
      },
      {
        $group: {
          _id: '$plan.displayName',
          revenue: { $sum: '$finalAmount' },
          count: { $sum: 1 }
        }
      },
      {
        $sort: { revenue: -1 }
      }
    ]);

    // Calculate percentages
    const totalRevenue = revenueByPlan.reduce((sum, item) => sum + item.revenue, 0);
    const revenueWithPercentage = revenueByPlan.map(item => ({
      ...item,
      percentage: totalRevenue > 0 ? Math.round((item.revenue / totalRevenue) * 100) : 0
    }));

    res.status(200).json({
      status: 'success',
      data: {
        revenueBreakdown: revenueWithPercentage,
        totalRevenue
      }
    });
  } catch (error) {
    res.status(500).json({
      status: 'error',
      message: 'خطا در دریافت تفکیک درآمد'
    });
  }
});

// Get monthly revenue chart
router.get('/monthly-revenue', async (req, res) => {
  try {
    const months = parseInt(req.query.months) || 6;
    const startDate = new Date();
    startDate.setMonth(startDate.getMonth() - months);

    const monthlyRevenue = await Subscription.aggregate([
      {
        $match: {
          paymentStatus: 'paid',
          createdAt: { $gte: startDate }
        }
      },
      {
        $group: {
          _id: {
            year: { $year: '$createdAt' },
            month: { $month: '$createdAt' }
          },
          revenue: { $sum: '$finalAmount' },
          count: { $sum: 1 }
        }
      },
      {
        $sort: { '_id.year': 1, '_id.month': 1 }
      }
    ]);

    // Fill missing months with zero
    const result = [];
    for (let i = months - 1; i >= 0; i--) {
      const date = new Date();
      date.setMonth(date.getMonth() - i);
      const year = date.getFullYear();
      const month = date.getMonth() + 1;
      
      const existing = monthlyRevenue.find(item => 
        item._id.year === year && item._id.month === month
      );
      
      result.push({
        month: moment.jMonths()[month - 1],
        revenue: existing ? existing.revenue : 0,
        count: existing ? existing.count : 0,
        year,
        monthNumber: month
      });
    }

    res.status(200).json({
      status: 'success',
      data: {
        monthlyRevenue: result
      }
    });
  } catch (error) {
    res.status(500).json({
      status: 'error',
      message: 'خطا در دریافت نمودار درآمد ماهانه'
    });
  }
});

// Get recent activities
router.get('/recent-activities', async (req, res) => {
  try {
    const limit = parseInt(req.query.limit) || 10;

    // Get recent member registrations
    const recentMembers = await Member.find()
      .sort('-createdAt')
      .limit(limit)
      .select('firstName lastName createdAt membershipNumber');

    // Get recent subscriptions
    const recentSubscriptions = await Subscription.find()
      .populate('member', 'firstName lastName membershipNumber')
      .sort('-createdAt')
      .limit(limit)
      .select('plan createdAt finalAmount paymentStatus');

    // Combine and sort activities
    const activities = [];

    recentMembers.forEach(member => {
      activities.push({
        type: 'member_registration',
        description: `ثبت‌نام عضو جدید: ${member.firstName} ${member.lastName}`,
        date: member.createdAt,
        details: {
          membershipNumber: member.membershipNumber
        }
      });
    });

    recentSubscriptions.forEach(subscription => {
      activities.push({
        type: 'subscription_created',
        description: `اشتراک جدید: ${subscription.member.firstName} ${subscription.member.lastName} - ${subscription.plan.displayName}`,
        date: subscription.createdAt,
        details: {
          amount: subscription.finalAmount,
          paymentStatus: subscription.paymentStatus
        }
      });
    });

    // Sort by date and limit
    activities.sort((a, b) => new Date(b.date) - new Date(a.date));
    const limitedActivities = activities.slice(0, limit);

    res.status(200).json({
      status: 'success',
      data: {
        activities: limitedActivities
      }
    });
  } catch (error) {
    res.status(500).json({
      status: 'error',
      message: 'خطا در دریافت فعالیت‌های اخیر'
    });
  }
});

// Get class occupancy stats
router.get('/class-occupancy', async (req, res) => {
  try {
    const classOccupancy = await Class.aggregate([
      {
        $match: {
          status: 'active'
        }
      },
      {
        $project: {
          name: 1,
          instructor: 1,
          capacity: 1,
          currentEnrollment: 1,
          occupancyPercentage: {
            $multiply: [
              { $divide: ['$currentEnrollment', '$capacity'] },
              100
            ]
          }
        }
      },
      {
        $sort: { occupancyPercentage: -1 }
      }
    ]);

    res.status(200).json({
      status: 'success',
      data: {
        classOccupancy
      }
    });
  } catch (error) {
    res.status(500).json({
      status: 'error',
      message: 'خطا در دریافت آمار اشغال کلاس‌ها'
    });
  }
});

// Get expiring subscriptions alert
router.get('/alerts/expiring-subscriptions', async (req, res) => {
  try {
    const days = parseInt(req.query.days) || 7;
    const alertDate = new Date();
    alertDate.setDate(alertDate.getDate() + days);

    const expiringSubscriptions = await Subscription.find({
      status: 'active',
      endDate: { $lte: alertDate, $gte: new Date() }
    })
    .populate('member', 'firstName lastName membershipNumber phone')
    .sort('endDate')
    .limit(20);

    res.status(200).json({
      status: 'success',
      data: {
        expiringSubscriptions,
        count: expiringSubscriptions.length
      }
    });
  } catch (error) {
    res.status(500).json({
      status: 'error',
      message: 'خطا در دریافت هشدار اشتراک‌های رو به اتمام'
    });
  }
});

// Get member demographics
router.get('/demographics', async (req, res) => {
  try {
    // Gender distribution
    const genderStats = await Member.aggregate([
      {
        $group: {
          _id: '$gender',
          count: { $sum: 1 }
        }
      }
    ]);

    // Age distribution
    const ageStats = await Member.aggregate([
      {
        $project: {
          age: {
            $divide: [
              { $subtract: [new Date(), '$birthDate'] },
              365.25 * 24 * 60 * 60 * 1000
            ]
          }
        }
      },
      {
        $project: {
          ageGroup: {
            $switch: {
              branches: [
                { case: { $lt: ['$age', 18] }, then: 'زیر 18 سال' },
                { case: { $lt: ['$age', 25] }, then: '18-25 سال' },
                { case: { $lt: ['$age', 35] }, then: '25-35 سال' },
                { case: { $lt: ['$age', 45] }, then: '35-45 سال' },
                { case: { $lt: ['$age', 55] }, then: '45-55 سال' }
              ],
              default: 'بالای 55 سال'
            }
          }
        }
      },
      {
        $group: {
          _id: '$ageGroup',
          count: { $sum: 1 }
        }
      }
    ]);

    // Status distribution
    const statusStats = await Member.aggregate([
      {
        $group: {
          _id: '$status',
          count: { $sum: 1 }
        }
      }
    ]);

    res.status(200).json({
      status: 'success',
      data: {
        gender: genderStats,
        age: ageStats,
        memberStatus: statusStats
      }
    });
  } catch (error) {
    res.status(500).json({
      status: 'error',
      message: 'خطا در دریافت آمار جمعیت‌شناختی'
    });
  }
});

module.exports = router;