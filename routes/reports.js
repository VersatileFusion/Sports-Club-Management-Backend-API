const express = require('express');
const Member = require('../models/Member');
const Class = require('../models/Class');
const Subscription = require('../models/Subscription');
const { protect, restrictTo } = require('../middleware/auth');
const moment = require('moment-jalaali');

const router = express.Router();

// Protect all routes
router.use(protect);

// Generate comprehensive financial report
router.get('/financial', async (req, res) => {
  try {
    const { startDate, endDate, groupBy = 'month' } = req.query;
    
    let dateFilter = {};
    if (startDate || endDate) {
      dateFilter.createdAt = {};
      if (startDate) dateFilter.createdAt.$gte = new Date(startDate);
      if (endDate) dateFilter.createdAt.$lte = new Date(endDate);
    } else {
      // Default to current year
      const startOfYear = new Date(new Date().getFullYear(), 0, 1);
      dateFilter.createdAt = { $gte: startOfYear };
    }

    // Revenue by payment status
    const revenueByStatus = await Subscription.aggregate([
      { $match: dateFilter },
      {
        $group: {
          _id: '$paymentStatus',
          totalAmount: { $sum: '$finalAmount' },
          count: { $sum: 1 }
        }
      }
    ]);

    // Revenue by subscription plan
    const revenueByPlan = await Subscription.aggregate([
      { $match: { ...dateFilter, paymentStatus: 'paid' } },
      {
        $group: {
          _id: '$plan.displayName',
          totalRevenue: { $sum: '$finalAmount' },
          count: { $sum: 1 },
          averageRevenue: { $avg: '$finalAmount' }
        }
      },
      { $sort: { totalRevenue: -1 } }
    ]);

    // Monthly/Weekly revenue trend
    let groupStage;
    if (groupBy === 'week') {
      groupStage = {
        _id: {
          year: { $year: '$createdAt' },
          week: { $week: '$createdAt' }
        }
      };
    } else {
      groupStage = {
        _id: {
          year: { $year: '$createdAt' },
          month: { $month: '$createdAt' }
        }
      };
    }

    const revenueTrend = await Subscription.aggregate([
      { $match: { ...dateFilter, paymentStatus: 'paid' } },
      {
        $group: {
          ...groupStage,
          revenue: { $sum: '$finalAmount' },
          count: { $sum: 1 },
          averageRevenue: { $avg: '$finalAmount' }
        }
      },
      { $sort: { '_id.year': 1, '_id.month': 1, '_id.week': 1 } }
    ]);

    // Discount analysis
    const discountAnalysis = await Subscription.aggregate([
      { $match: dateFilter },
      {
        $group: {
          _id: null,
          totalDiscountAmount: { $sum: '$discount.amount' },
          totalDiscountPercentage: { $avg: '$discount.percentage' },
          subscriptionsWithDiscount: {
            $sum: {
              $cond: [
                { $gt: [{ $add: ['$discount.amount', '$discount.percentage'] }, 0] },
                1,
                0
              ]
            }
          },
          totalSubscriptions: { $sum: 1 }
        }
      }
    ]);

    // Outstanding payments
    const outstandingPayments = await Subscription.find({
      paymentStatus: 'pending',
      status: 'active'
    })
    .populate('member', 'firstName lastName membershipNumber phone')
    .select('finalAmount endDate plan');

    res.status(200).json({
      status: 'success',
      data: {
        summary: {
          dateRange: { startDate, endDate },
          groupBy
        },
        revenueByStatus,
        revenueByPlan,
        revenueTrend,
        discountAnalysis: discountAnalysis[0] || {},
        outstandingPayments: {
          subscriptions: outstandingPayments,
          totalAmount: outstandingPayments.reduce((sum, sub) => sum + sub.finalAmount, 0),
          count: outstandingPayments.length
        }
      }
    });
  } catch (error) {
    res.status(500).json({
      status: 'error',
      message: 'خطا در تولید گزارش مالی',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
});

// Generate membership report
router.get('/membership', async (req, res) => {
  try {
    const { startDate, endDate, status, gender } = req.query;
    
    let filter = {};
    if (startDate || endDate) {
      filter.joinDate = {};
      if (startDate) filter.joinDate.$gte = new Date(startDate);
      if (endDate) filter.joinDate.$lte = new Date(endDate);
    }
    if (status) filter.status = status;
    if (gender) filter.gender = gender;

    // Member statistics
    const memberStats = await Member.aggregate([
      { $match: filter },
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
          maleMembers: {
            $sum: { $cond: [{ $eq: ['$gender', 'male'] }, 1, 0] }
          },
          femaleMembers: {
            $sum: { $cond: [{ $eq: ['$gender', 'female'] }, 1, 0] }
          }
        }
      }
    ]);

    // Age distribution
    const ageDistribution = await Member.aggregate([
      { $match: filter },
      {
        $project: {
          age: {
            $floor: {
              $divide: [
                { $subtract: [new Date(), '$birthDate'] },
                365.25 * 24 * 60 * 60 * 1000
              ]
            }
          }
        }
      },
      {
        $group: {
          _id: {
            $switch: {
              branches: [
                { case: { $lt: ['$age', 18] }, then: 'زیر 18' },
                { case: { $lt: ['$age', 25] }, then: '18-24' },
                { case: { $lt: ['$age', 35] }, then: '25-34' },
                { case: { $lt: ['$age', 45] }, then: '35-44' },
                { case: { $lt: ['$age', 55] }, then: '45-54' }
              ],
              default: '55+'
            }
          },
          count: { $sum: 1 }
        }
      },
      { $sort: { _id: 1 } }
    ]);

    // Monthly registration trend
    const registrationTrend = await Member.aggregate([
      { $match: filter },
      {
        $group: {
          _id: {
            year: { $year: '$joinDate' },
            month: { $month: '$joinDate' }
          },
          newMembers: { $sum: 1 }
        }
      },
      { $sort: { '_id.year': 1, '_id.month': 1 } }
    ]);

    // Members with active subscriptions
    const membersWithSubscriptions = await Member.find(filter)
      .populate('subscription', 'status endDate plan')
      .select('firstName lastName membershipNumber joinDate status subscription')
      .limit(100);

    res.status(200).json({
      status: 'success',
      data: {
        summary: {
          filters: { startDate, endDate, status, gender }
        },
        memberStats: memberStats[0] || {},
        ageDistribution,
        registrationTrend,
        membersWithSubscriptions
      }
    });
  } catch (error) {
    res.status(500).json({
      status: 'error',
      message: 'خطا در تولید گزارش عضویت'
    });
  }
});

// Generate class attendance report
router.get('/attendance', async (req, res) => {
  try {
    const { classId, startDate, endDate, instructorName } = req.query;
    
    let filter = { status: 'active' };
    if (classId) filter._id = classId;
    if (instructorName) filter.instructor = new RegExp(instructorName, 'i');

    const classes = await Class.find(filter)
      .populate('enrolledMembers.member', 'firstName lastName membershipNumber');

    const attendanceReport = [];

    for (const classItem of classes) {
      let sessionsFilter = {};
      if (startDate || endDate) {
        sessionsFilter.date = {};
        if (startDate) sessionsFilter.date.$gte = new Date(startDate);
        if (endDate) sessionsFilter.date.$lte = new Date(endDate);
      }

      const filteredSessions = classItem.sessions.filter(session => {
        if (!startDate && !endDate) return true;
        const sessionDate = new Date(session.date);
        if (startDate && sessionDate < new Date(startDate)) return false;
        if (endDate && sessionDate > new Date(endDate)) return false;
        return true;
      });

      // Calculate attendance statistics for each member
      const memberAttendance = classItem.enrolledMembers.map(enrollment => {
        const member = enrollment.member;
        const totalSessions = filteredSessions.length;
        const attendedSessions = filteredSessions.filter(session =>
          session.attendance.some(att =>
            att.member.toString() === member._id.toString() && att.present
          )
        ).length;

        return {
          member: {
            id: member._id,
            name: `${member.firstName} ${member.lastName}`,
            membershipNumber: member.membershipNumber
          },
          totalSessions,
          attendedSessions,
          attendanceRate: totalSessions > 0 ? Math.round((attendedSessions / totalSessions) * 100) : 0,
          enrollmentDate: enrollment.enrollmentDate
        };
      });

      // Calculate class statistics
      const classStats = {
        totalSessions: filteredSessions.length,
        averageAttendance: filteredSessions.length > 0 
          ? Math.round(filteredSessions.reduce((sum, session) => 
              sum + session.attendance.filter(att => att.present).length, 0
            ) / filteredSessions.length)
          : 0,
        totalEnrolledMembers: classItem.enrolledMembers.length,
        averageAttendanceRate: memberAttendance.length > 0
          ? Math.round(memberAttendance.reduce((sum, member) => sum + member.attendanceRate, 0) / memberAttendance.length)
          : 0
      };

      attendanceReport.push({
        class: {
          id: classItem._id,
          name: classItem.name,
          instructor: classItem.instructor,
          capacity: classItem.capacity,
          schedule: classItem.scheduleDisplay
        },
        stats: classStats,
        memberAttendance,
        recentSessions: filteredSessions.slice(-10).map(session => ({
          date: session.date,
          attendanceCount: session.attendance.filter(att => att.present).length,
          totalEnrolled: session.attendance.length
        }))
      });
    }

    res.status(200).json({
      status: 'success',
      data: {
        summary: {
          filters: { classId, startDate, endDate, instructorName },
          totalClasses: attendanceReport.length
        },
        attendanceReport
      }
    });
  } catch (error) {
    res.status(500).json({
      status: 'error',
      message: 'خطا در تولید گزارش حضور و غیاب'
    });
  }
});

// Generate subscription analytics report
router.get('/subscription-analytics', async (req, res) => {
  try {
    const { period = '12months' } = req.query;
    
    let startDate;
    if (period === '12months') {
      startDate = new Date();
      startDate.setMonth(startDate.getMonth() - 12);
    } else if (period === '6months') {
      startDate = new Date();
      startDate.setMonth(startDate.getMonth() - 6);
    } else if (period === 'year') {
      startDate = new Date(new Date().getFullYear(), 0, 1);
    }

    // Subscription lifecycle analysis
    const lifecycleAnalysis = await Subscription.aggregate([
      { $match: { createdAt: { $gte: startDate } } },
      {
        $group: {
          _id: '$status',
          count: { $sum: 1 },
          totalRevenue: {
            $sum: {
              $cond: [{ $eq: ['$paymentStatus', 'paid'] }, '$finalAmount', 0]
            }
          },
          averageDuration: {
            $avg: {
              $divide: [
                { $subtract: ['$endDate', '$startDate'] },
                24 * 60 * 60 * 1000
              ]
            }
          }
        }
      }
    ]);

    // Renewal analysis
    const renewalAnalysis = await Subscription.aggregate([
      {
        $match: {
          renewalHistory: { $exists: true, $ne: [] }
        }
      },
      {
        $project: {
          renewalCount: { $size: '$renewalHistory' },
          member: 1,
          plan: 1
        }
      },
      {
        $group: {
          _id: null,
          totalRenewals: { $sum: '$renewalCount' },
          membersWithRenewals: { $sum: 1 },
          averageRenewalsPerMember: { $avg: '$renewalCount' }
        }
      }
    ]);

    // Churn analysis (cancelled/expired subscriptions)
    const churnAnalysis = await Subscription.aggregate([
      {
        $match: {
          createdAt: { $gte: startDate },
          status: { $in: ['cancelled', 'expired'] }
        }
      },
      {
        $group: {
          _id: {
            year: { $year: '$endDate' },
            month: { $month: '$endDate' }
          },
          churnedSubscriptions: { $sum: 1 },
          lostRevenue: { $sum: '$finalAmount' }
        }
      },
      { $sort: { '_id.year': 1, '_id.month': 1 } }
    ]);

    // Plan performance comparison
    const planPerformance = await Subscription.aggregate([
      { $match: { createdAt: { $gte: startDate } } },
      {
        $group: {
          _id: '$plan.name',
          displayName: { $first: '$plan.displayName' },
          totalSubscriptions: { $sum: 1 },
          activeSubscriptions: {
            $sum: { $cond: [{ $eq: ['$status', 'active'] }, 1, 0] }
          },
          totalRevenue: {
            $sum: { $cond: [{ $eq: ['$paymentStatus', 'paid'] }, '$finalAmount', 0] }
          },
          averageRevenue: {
            $avg: { $cond: [{ $eq: ['$paymentStatus', 'paid'] }, '$finalAmount', null] }
          },
          churnRate: {
            $avg: {
              $cond: [
                { $in: ['$status', ['cancelled', 'expired']] },
                1,
                0
              ]
            }
          }
        }
      },
      { $sort: { totalRevenue: -1 } }
    ]);

    res.status(200).json({
      status: 'success',
      data: {
        summary: {
          period,
          startDate,
          endDate: new Date()
        },
        lifecycleAnalysis,
        renewalAnalysis: renewalAnalysis[0] || {},
        churnAnalysis,
        planPerformance
      }
    });
  } catch (error) {
    res.status(500).json({
      status: 'error',
      message: 'خطا در تولید گزارش تحلیل اشتراک‌ها'
    });
  }
});

// Export data to CSV format (simplified)
router.get('/export/:type', restrictTo('admin', 'manager'), async (req, res) => {
  try {
    const { type } = req.params;
    const { startDate, endDate } = req.query;

    let data = [];
    let filename = '';
    let headers = [];

    switch (type) {
      case 'members':
        const members = await Member.find({
          ...(startDate && { joinDate: { $gte: new Date(startDate) } }),
          ...(endDate && { joinDate: { $lte: new Date(endDate) } })
        }).populate('subscription', 'plan status endDate');

        headers = ['شماره عضویت', 'نام', 'نام خانوادگی', 'تلفن', 'وضعیت', 'تاریخ عضویت'];
        data = members.map(member => [
          member.membershipNumber,
          member.firstName,
          member.lastName,
          member.phone,
          member.status,
          moment(member.joinDate).format('jYYYY/jMM/jDD')
        ]);
        filename = `members_${Date.now()}.csv`;
        break;

      case 'subscriptions':
        const subscriptions = await Subscription.find({
          ...(startDate && { createdAt: { $gte: new Date(startDate) } }),
          ...(endDate && { createdAt: { $lte: new Date(endDate) } })
        }).populate('member', 'firstName lastName membershipNumber');

        headers = ['شماره فاکتور', 'عضو', 'طرح', 'مبلغ', 'وضعیت پرداخت', 'تاریخ شروع', 'تاریخ پایان'];
        data = subscriptions.map(sub => [
          sub.invoiceNumber,
          `${sub.member.firstName} ${sub.member.lastName}`,
          sub.plan.displayName,
          sub.finalAmount,
          sub.paymentStatus,
          moment(sub.startDate).format('jYYYY/jMM/jDD'),
          moment(sub.endDate).format('jYYYY/jMM/jDD')
        ]);
        filename = `subscriptions_${Date.now()}.csv`;
        break;

      default:
        return res.status(400).json({
          status: 'error',
          message: 'نوع گزارش نامعتبر است'
        });
    }

    // Convert to CSV format
    const csvContent = [
      headers.join(','),
      ...data.map(row => row.map(cell => `"${cell}"`).join(','))
    ].join('\n');

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send('\ufeff' + csvContent); // BOM for proper UTF-8 handling

  } catch (error) {
    res.status(500).json({
      status: 'error',
      message: 'خطا در خروجی گرفتن از گزارش'
    });
  }
});

module.exports = router;