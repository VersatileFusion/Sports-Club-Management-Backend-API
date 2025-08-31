const { body, validationResult, param, query } = require('express-validator');

// Validation error handler
const handleValidationErrors = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    const errorMessages = errors.array().map(error => ({
      field: error.path,
      message: error.msg,
      value: error.value
    }));
    
    return res.status(400).json({
      status: 'error',
      message: 'داده‌های ورودی نامعتبر است',
      errors: errorMessages
    });
  }
  next();
};

// Common validation rules
const validationRules = {
  // User validations
  userRegistration: [
    body('firstName')
      .trim()
      .notEmpty()
      .withMessage('نام الزامی است')
      .isLength({ min: 2, max: 50 })
      .withMessage('نام باید بین 2 تا 50 کاراکتر باشد'),
    
    body('lastName')
      .trim()
      .notEmpty()
      .withMessage('نام خانوادگی الزامی است')
      .isLength({ min: 2, max: 50 })
      .withMessage('نام خانوادگی باید بین 2 تا 50 کاراکتر باشد'),
    
    body('email')
      .isEmail()
      .withMessage('ایمیل معتبری وارد کنید')
      .normalizeEmail(),
    
    body('phone')
      .matches(/^09\d{9}$/)
      .withMessage('شماره تلفن باید با 09 شروع شده و 11 رقم باشد'),
    
    body('password')
      .isLength({ min: 6 })
      .withMessage('رمز عبور باید حداقل 6 کاراکتر باشد'),
    
    body('role')
      .optional()
      .isIn(['admin', 'manager', 'staff'])
      .withMessage('نقش نامعتبر است')
  ],

  userLogin: [
    body('email')
      .isEmail()
      .withMessage('ایمیل معتبری وارد کنید')
      .normalizeEmail(),
    
    body('password')
      .notEmpty()
      .withMessage('رمز عبور الزامی است')
  ],

  // Member validations
  memberCreation: [
    body('firstName')
      .trim()
      .notEmpty()
      .withMessage('نام الزامی است')
      .isLength({ min: 2, max: 50 })
      .withMessage('نام باید بین 2 تا 50 کاراکتر باشد'),
    
    body('lastName')
      .trim()
      .notEmpty()
      .withMessage('نام خانوادگی الزامی است')
      .isLength({ min: 2, max: 50 })
      .withMessage('نام خانوادگی باید بین 2 تا 50 کاراکتر باشد'),
    
    body('nationalId')
      .matches(/^\d{10}$/)
      .withMessage('کد ملی باید 10 رقم باشد'),
    
    body('phone')
      .matches(/^09\d{9}$/)
      .withMessage('شماره تلفن باید با 09 شروع شده و 11 رقم باشد'),
    
    body('email')
      .optional()
      .isEmail()
      .withMessage('ایمیل معتبری وارد کنید')
      .normalizeEmail(),
    
    body('birthDate')
      .isDate()
      .withMessage('تاریخ تولد نامعتبر است'),
    
    body('gender')
      .isIn(['male', 'female'])
      .withMessage('جنسیت باید مرد یا زن باشد'),
    
    body('emergencyContact.name')
      .trim()
      .notEmpty()
      .withMessage('نام تماس اضطراری الزامی است'),
    
    body('emergencyContact.phone')
      .matches(/^09\d{9}$/)
      .withMessage('شماره تماس اضطراری باید با 09 شروع شده و 11 رقم باشد'),
    
    body('emergencyContact.relationship')
      .trim()
      .notEmpty()
      .withMessage('نسبت تماس اضطراری الزامی است')
  ],

  // Class validations
  classCreation: [
    body('name')
      .trim()
      .notEmpty()
      .withMessage('نام کلاس الزامی است')
      .isLength({ min: 2, max: 100 })
      .withMessage('نام کلاس باید بین 2 تا 100 کاراکتر باشد'),
    
    body('type')
      .isIn(['bodybuilding', 'cardio', 'yoga', 'pilates', 'crossfit', 'martial_arts', 'swimming', 'group_fitness', 'personal_training'])
      .withMessage('نوع کلاس نامعتبر است'),
    
    body('instructor')
      .trim()
      .notEmpty()
      .withMessage('نام مربی الزامی است'),
    
    body('capacity')
      .isInt({ min: 1, max: 100 })
      .withMessage('ظرفیت باید بین 1 تا 100 نفر باشد'),
    
    body('schedule.dayOfWeek')
      .isArray()
      .withMessage('روزهای هفته باید آرایه باشد'),
    
    body('schedule.dayOfWeek.*')
      .isIn(['saturday', 'sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday'])
      .withMessage('روز هفته نامعتبر است'),
    
    body('schedule.startTime')
      .matches(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/)
      .withMessage('فرمت زمان شروع نامعتبر است (HH:MM)'),
    
    body('schedule.endTime')
      .matches(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/)
      .withMessage('فرمت زمان پایان نامعتبر است (HH:MM)'),
    
    body('schedule.duration')
      .isInt({ min: 15, max: 180 })
      .withMessage('مدت کلاس باید بین 15 تا 180 دقیقه باشد')
  ],

  // Subscription validations
  subscriptionCreation: [
    body('member')
      .isMongoId()
      .withMessage('شناسه عضو نامعتبر است'),
    
    body('plan.name')
      .isIn(['daily', 'weekly', 'monthly', 'quarterly', 'semi_annual', 'annual'])
      .withMessage('نوع طرح نامعتبر است'),
    
    body('plan.price')
      .isFloat({ min: 0 })
      .withMessage('قیمت باید عدد مثبت باشد'),
    
    body('amount')
      .isFloat({ min: 0 })
      .withMessage('مبلغ باید عدد مثبت باشد'),
    
    body('paymentMethod')
      .optional()
      .isIn(['cash', 'card', 'bank_transfer', 'online'])
      .withMessage('روش پرداخت نامعتبر است')
  ],

  // Common ID validation
  mongoId: [
    param('id')
      .isMongoId()
      .withMessage('شناسه نامعتبر است')
  ],

  // Pagination validation
  pagination: [
    query('page')
      .optional()
      .isInt({ min: 1 })
      .withMessage('شماره صفحه باید عدد مثبت باشد'),
    
    query('limit')
      .optional()
      .isInt({ min: 1, max: 100 })
      .withMessage('تعداد رکورد باید بین 1 تا 100 باشد')
  ],

  // Search validation
  search: [
    query('search')
      .optional()
      .trim()
      .isLength({ min: 1, max: 100 })
      .withMessage('جستجو باید بین 1 تا 100 کاراکتر باشد')
  ]
};

module.exports = {
  handleValidationErrors,
  ...validationRules
};