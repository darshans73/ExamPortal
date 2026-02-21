/**
 * Input Validation Middleware
 * Uses express-validator for sanitization and validation
 */
const { body, param, query, validationResult } = require('express-validator');
const { sendError } = require('../utils/helpers');

/**
 * Handle validation errors
 */
const handleValidationErrors = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return sendError(res, 'Validation failed', 422, errors.array());
  }
  next();
};

/**
 * Auth validation rules
 */
const loginValidation = [
  body('email')
    .isEmail().normalizeEmail()
    .withMessage('Valid email is required'),
  body('password')
    .notEmpty()
    .withMessage('Password is required')
    .isLength({ min: 6 })
    .withMessage('Password must be at least 6 characters'),
  handleValidationErrors,
];

const registerValidation = [
  body('email')
    .isEmail().normalizeEmail()
    .withMessage('Valid email is required'),
  body('password')
    .isLength({ min: 8 })
    .withMessage('Password must be at least 8 characters')
    .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])/)
    .withMessage('Password must contain uppercase, lowercase, number and special character'),
  body('firstName')
    .trim().notEmpty().isLength({ max: 100 })
    .withMessage('First name is required (max 100 chars)'),
  body('lastName')
    .trim().notEmpty().isLength({ max: 100 })
    .withMessage('Last name is required (max 100 chars)'),
  body('role')
    .isIn(['admin', 'faculty', 'student'])
    .withMessage('Valid role is required'),
  handleValidationErrors,
];

/**
 * Student validation rules
 */
const studentValidation = [
  body('studentId')
    .trim().notEmpty()
    .withMessage('Student ID is required')
    .isAlphanumeric()
    .withMessage('Student ID must be alphanumeric'),
  body('departmentId')
    .isInt({ min: 1 })
    .withMessage('Valid department is required'),
  body('semester')
    .isInt({ min: 1, max: 12 })
    .withMessage('Semester must be between 1 and 12'),
  body('yearOfAdmission')
    .isInt({ min: 2000, max: 2099 })
    .withMessage('Valid year of admission is required'),
  handleValidationErrors,
];

/**
 * Marks validation rules
 */
const marksValidation = [
  body('marks')
    .isArray({ min: 1 })
    .withMessage('Marks array is required'),
  body('marks.*.studentId')
    .isInt({ min: 1 })
    .withMessage('Valid student ID is required'),
  body('marks.*.marksObtained')
    .isFloat({ min: 0 })
    .withMessage('Marks must be a non-negative number'),
  handleValidationErrors,
];

/**
 * Exam validation rules
 */
const examValidation = [
  body('title')
    .trim().notEmpty().isLength({ max: 255 })
    .withMessage('Exam title is required'),
  body('examType')
    .isIn(['internal', 'midterm', 'final', 'supplementary', 'practical'])
    .withMessage('Valid exam type is required'),
  body('departmentId')
    .isInt({ min: 1 })
    .withMessage('Valid department is required'),
  body('semester')
    .isInt({ min: 1, max: 12 })
    .withMessage('Valid semester is required'),
  body('academicYear')
    .matches(/^\d{4}-\d{2,4}$/)
    .withMessage('Academic year format: YYYY-YY or YYYY-YYYY'),
  body('startDate')
    .isISO8601()
    .withMessage('Valid start date is required'),
  body('endDate')
    .isISO8601()
    .withMessage('Valid end date is required'),
  handleValidationErrors,
];

/**
 * ID param validation
 */
const idParamValidation = [
  param('id')
    .isInt({ min: 1 })
    .withMessage('Valid ID parameter is required'),
  handleValidationErrors,
];

module.exports = {
  handleValidationErrors,
  loginValidation,
  registerValidation,
  studentValidation,
  marksValidation,
  examValidation,
  idParamValidation,
};
