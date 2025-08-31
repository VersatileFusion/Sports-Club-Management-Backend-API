const express = require('express');
const Class = require('../models/Class');
const Member = require('../models/Member');
const { protect, restrictTo } = require('../middleware/auth');
const { classCreation, mongoId, pagination, search, handleValidationErrors } = require('../middleware/validation');

const router = express.Router();

// Protect all routes after this middleware
router.use(protect);

// Get all classes with filtering, sorting, and pagination
router.get('/', pagination, search, handleValidationErrors, async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const skip = (page - 1) * limit;

    // Build query
    let query = {};

    // Type filter
    if (req.query.type) {
      query.type = req.query.type;
    }

    // Status filter
    if (req.query.status) {
      query.status = req.query.status;
    }

    // Instructor filter
    if (req.query.instructor) {
      query.instructor = new RegExp(req.query.instructor, 'i');
    }

    // Day of week filter
    if (req.query.dayOfWeek) {
      query['schedule.dayOfWeek'] = req.query.dayOfWeek;
    }

    // Level filter
    if (req.query.level) {
      query.level = req.query.level;
    }

    // Search functionality
    if (req.query.search) {
      query.$text = { $search: req.query.search };
    }

    // Available spots filter
    if (req.query.availableOnly === 'true') {
      query.$expr = { $lt: ['$currentEnrollment', '$capacity'] };
    }

    // Sort options
    let sortBy = 'name'; // default: alphabetical
    if (req.query.sortBy) {
      const sortField = req.query.sortBy;
      const sortOrder = req.query.sortOrder === 'desc' ? '-' : '';
      sortBy = sortOrder + sortField;
    }

    // Execute query
    const classes = await Class.find(query)
      .populate('enrolledMembers.member', 'firstName lastName membershipNumber')
      .sort(sortBy)
      .skip(skip)
      .limit(limit);

    // Get total count for pagination
    const total = await Class.countDocuments(query);

    res.status(200).json({
      status: 'success',
      results: classes.length,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit)
      },
      data: {
        classes
      }
    });
  } catch (error) {
    res.status(500).json({
      status: 'error',
      message: 'خطا در دریافت لیست کلاس‌ها',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
});

// Get class statistics
router.get('/stats', async (req, res) => {
  try {
    const stats = await Class.aggregate([
      {
        $group: {
          _id: null,
          totalClasses: { $sum: 1 },
          activeClasses: {
            $sum: { $cond: [{ $eq: ['$status', 'active'] }, 1, 0] }
          },
          fullClasses: {
            $sum: { $cond: [{ $eq: ['$status', 'full'] }, 1, 0] }
          },
          totalCapacity: { $sum: '$capacity' },
          totalEnrollment: { $sum: '$currentEnrollment' },
          averageCapacity: { $avg: '$capacity' },
          averageEnrollment: { $avg: '$currentEnrollment' }
        }
      }
    ]);

    // Get classes by type
    const classByType = await Class.aggregate([
      {
        $group: {
          _id: '$type',
          count: { $sum: 1 },
          totalEnrollment: { $sum: '$currentEnrollment' },
          averageOccupancy: { 
            $avg: { 
              $multiply: [
                { $divide: ['$currentEnrollment', '$capacity'] }, 
                100
              ]
            }
          }
        }
      }
    ]);

    // Get popular time slots
    const timeSlots = await Class.aggregate([
      { $unwind: '$schedule.dayOfWeek' },
      {
        $group: {
          _id: {
            day: '$schedule.dayOfWeek',
            time: '$schedule.startTime'
          },
          count: { $sum: 1 },
          totalEnrollment: { $sum: '$currentEnrollment' }
        }
      },
      { $sort: { totalEnrollment: -1 } },
      { $limit: 10 }
    ]);

    res.status(200).json({
      status: 'success',
      data: {
        stats: stats[0] || {
          totalClasses: 0,
          activeClasses: 0,
          fullClasses: 0,
          totalCapacity: 0,
          totalEnrollment: 0,
          averageCapacity: 0,
          averageEnrollment: 0
        },
        classByType,
        popularTimeSlots: timeSlots
      }
    });
  } catch (error) {
    res.status(500).json({
      status: 'error',
      message: 'خطا در دریافت آمار کلاس‌ها'
    });
  }
});

// Get schedule for a specific day or week
router.get('/schedule', async (req, res) => {
  try {
    let query = { status: 'active' };
    
    if (req.query.day) {
      query['schedule.dayOfWeek'] = req.query.day;
    }

    const classes = await Class.find(query)
      .select('name instructor schedule capacity currentEnrollment level type')
      .sort('schedule.startTime');

    // Group by day if getting weekly schedule
    let schedule;
    if (!req.query.day) {
      schedule = {
        saturday: [],
        sunday: [],
        monday: [],
        tuesday: [],
        wednesday: [],
        thursday: [],
        friday: []
      };

      classes.forEach(classItem => {
        classItem.schedule.dayOfWeek.forEach(day => {
          schedule[day].push({
            ...classItem.toObject(),
            availableSpots: classItem.availableSpots,
            occupancyPercentage: classItem.occupancyPercentage
          });
        });
      });

      // Sort each day's classes by start time
      Object.keys(schedule).forEach(day => {
        schedule[day].sort((a, b) => 
          a.schedule.startTime.localeCompare(b.schedule.startTime)
        );
      });
    } else {
      schedule = classes.map(classItem => ({
        ...classItem.toObject(),
        availableSpots: classItem.availableSpots,
        occupancyPercentage: classItem.occupancyPercentage
      }));
    }

    res.status(200).json({
      status: 'success',
      data: {
        schedule
      }
    });
  } catch (error) {
    res.status(500).json({
      status: 'error',
      message: 'خطا در دریافت برنامه کلاس‌ها'
    });
  }
});

// Get single class
router.get('/:id', mongoId, handleValidationErrors, async (req, res) => {
  try {
    const classItem = await Class.findById(req.params.id)
      .populate('enrolledMembers.member', 'firstName lastName membershipNumber phone');

    if (!classItem) {
      return res.status(404).json({
        status: 'error',
        message: 'کلاس یافت نشد'
      });
    }

    res.status(200).json({
      status: 'success',
      data: {
        class: classItem
      }
    });
  } catch (error) {
    res.status(500).json({
      status: 'error',
      message: 'خطا در دریافت اطلاعات کلاس'
    });
  }
});

// Create new class
router.post('/', classCreation, handleValidationErrors, async (req, res) => {
  try {
    const newClass = await Class.create(req.body);

    res.status(201).json({
      status: 'success',
      message: 'کلاس جدید با موفقیت ایجاد شد',
      data: {
        class: newClass
      }
    });
  } catch (error) {
    res.status(500).json({
      status: 'error',
      message: 'خطا در ایجاد کلاس جدید',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
});

// Update class
router.patch('/:id', mongoId, handleValidationErrors, async (req, res) => {
  try {
    // Don't allow updating certain fields directly
    const restrictedFields = ['currentEnrollment', 'enrolledMembers'];
    restrictedFields.forEach(field => delete req.body[field]);

    const classItem = await Class.findByIdAndUpdate(req.params.id, req.body, {
      new: true,
      runValidators: true
    });

    if (!classItem) {
      return res.status(404).json({
        status: 'error',
        message: 'کلاس یافت نشد'
      });
    }

    res.status(200).json({
      status: 'success',
      message: 'اطلاعات کلاس با موفقیت به‌روزرسانی شد',
      data: {
        class: classItem
      }
    });
  } catch (error) {
    res.status(500).json({
      status: 'error',
      message: 'خطا در به‌روزرسانی اطلاعات کلاس',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
});

// Delete class (only admins and managers)
router.delete('/:id', restrictTo('admin', 'manager'), mongoId, handleValidationErrors, async (req, res) => {
  try {
    const classItem = await Class.findById(req.params.id);

    if (!classItem) {
      return res.status(404).json({
        status: 'error',
        message: 'کلاس یافت نشد'
      });
    }

    // Check if class has enrolled members
    if (classItem.currentEnrollment > 0) {
      return res.status(400).json({
        status: 'error',
        message: 'نمی‌توان کلاسی با اعضای ثبت‌نام شده را حذف کرد'
      });
    }

    await Class.findByIdAndDelete(req.params.id);

    res.status(204).json({
      status: 'success',
      message: 'کلاس با موفقیت حذف شد'
    });
  } catch (error) {
    res.status(500).json({
      status: 'error',
      message: 'خطا در حذف کلاس'
    });
  }
});

// Enroll member in class
router.post('/:id/enroll', mongoId, handleValidationErrors, async (req, res) => {
  try {
    const { memberId } = req.body;

    if (!memberId) {
      return res.status(400).json({
        status: 'error',
        message: 'شناسه عضو الزامی است'
      });
    }

    const classItem = await Class.findById(req.params.id);
    const member = await Member.findById(memberId);

    if (!classItem || !member) {
      return res.status(404).json({
        status: 'error',
        message: 'کلاس یا عضو یافت نشد'
      });
    }

    // Check if member is already enrolled
    const isAlreadyEnrolled = classItem.enrolledMembers.some(
      enrollment => enrollment.member.toString() === memberId
    );

    if (isAlreadyEnrolled) {
      return res.status(400).json({
        status: 'error',
        message: 'عضو قبلاً در این کلاس ثبت‌نام کرده است'
      });
    }

    // Check class capacity
    if (classItem.currentEnrollment >= classItem.capacity) {
      return res.status(400).json({
        status: 'error',
        message: 'ظرفیت کلاس تکمیل است'
      });
    }

    // Enroll member
    classItem.enrolledMembers.push({
      member: memberId,
      enrollmentDate: new Date(),
      status: 'active'
    });
    classItem.currentEnrollment += 1;
    await classItem.save();

    // Update member's registered classes
    if (!member.registeredClasses.includes(req.params.id)) {
      member.registeredClasses.push(req.params.id);
      await member.save();
    }

    res.status(200).json({
      status: 'success',
      message: 'عضو با موفقیت در کلاس ثبت‌نام شد',
      data: {
        enrollment: {
          class: classItem.name,
          member: member.fullName,
          enrollmentDate: new Date()
        }
      }
    });
  } catch (error) {
    res.status(500).json({
      status: 'error',
      message: 'خطا در ثبت‌نام عضو در کلاس'
    });
  }
});

// Remove member from class
router.post('/:id/unenroll', mongoId, handleValidationErrors, async (req, res) => {
  try {
    const { memberId } = req.body;

    if (!memberId) {
      return res.status(400).json({
        status: 'error',
        message: 'شناسه عضو الزامی است'
      });
    }

    const classItem = await Class.findById(req.params.id);
    const member = await Member.findById(memberId);

    if (!classItem || !member) {
      return res.status(404).json({
        status: 'error',
        message: 'کلاس یا عضو یافت نشد'
      });
    }

    // Remove member from class
    classItem.enrolledMembers = classItem.enrolledMembers.filter(
      enrollment => enrollment.member.toString() !== memberId
    );
    classItem.currentEnrollment = Math.max(0, classItem.currentEnrollment - 1);
    await classItem.save();

    // Update member's registered classes
    member.registeredClasses = member.registeredClasses.filter(
      classId => classId.toString() !== req.params.id
    );
    await member.save();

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

// Record attendance for a class session
router.post('/:id/attendance', mongoId, handleValidationErrors, async (req, res) => {
  try {
    const { date, attendance } = req.body;

    if (!date || !attendance || !Array.isArray(attendance)) {
      return res.status(400).json({
        status: 'error',
        message: 'تاریخ و لیست حضور و غیاب الزامی است'
      });
    }

    const classItem = await Class.findById(req.params.id);

    if (!classItem) {
      return res.status(404).json({
        status: 'error',
        message: 'کلاس یافت نشد'
      });
    }

    // Create or update session
    const sessionDate = new Date(date);
    let session = classItem.sessions.find(s => 
      s.date.toDateString() === sessionDate.toDateString()
    );

    if (session) {
      session.attendance = attendance;
    } else {
      session = {
        date: sessionDate,
        attendance,
        notes: req.body.notes || ''
      };
      classItem.sessions.push(session);
    }

    await classItem.save();

    res.status(200).json({
      status: 'success',
      message: 'حضور و غیاب با موفقیت ثبت شد',
      data: {
        session
      }
    });
  } catch (error) {
    res.status(500).json({
      status: 'error',
      message: 'خطا در ثبت حضور و غیاب'
    });
  }
});

// Get attendance report for a class
router.get('/:id/attendance-report', mongoId, handleValidationErrors, async (req, res) => {
  try {
    const classItem = await Class.findById(req.params.id)
      .populate('enrolledMembers.member', 'firstName lastName membershipNumber');

    if (!classItem) {
      return res.status(404).json({
        status: 'error',
        message: 'کلاس یافت نشد'
      });
    }

    // Calculate attendance statistics
    const attendanceStats = classItem.enrolledMembers.map(enrollment => {
      const member = enrollment.member;
      const totalSessions = classItem.sessions.length;
      const attendedSessions = classItem.sessions.filter(session =>
        session.attendance.some(att => 
          att.member.toString() === member._id.toString() && att.present
        )
      ).length;

      return {
        member: {
          id: member._id,
          name: member.firstName + ' ' + member.lastName,
          membershipNumber: member.membershipNumber
        },
        totalSessions,
        attendedSessions,
        attendanceRate: totalSessions > 0 ? Math.round((attendedSessions / totalSessions) * 100) : 0
      };
    });

    res.status(200).json({
      status: 'success',
      data: {
        class: {
          id: classItem._id,
          name: classItem.name,
          instructor: classItem.instructor
        },
        totalSessions: classItem.sessions.length,
        attendanceStats
      }
    });
  } catch (error) {
    res.status(500).json({
      status: 'error',
      message: 'خطا در دریافت گزارش حضور و غیاب'
    });
  }
});

module.exports = router;