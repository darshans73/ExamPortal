/**
 * Analytics Routes
 */
const express = require('express');
const router = express.Router();
const analyticsController = require('../controllers/analyticsController');
const { authenticate, authorize } = require('../middleware/auth');

router.use(authenticate);

// @route   GET /api/analytics/dashboard
// @access  Admin only
router.get('/dashboard', authorize('admin'), analyticsController.getDashboardStats);

// @route   GET /api/analytics/exam/:examId
// @access  Admin, Faculty
router.get('/exam/:examId', authorize('admin', 'faculty'), analyticsController.getExamAnalytics);

// @route   GET /api/analytics/department/:deptId
// @access  Admin, Faculty
router.get('/department/:deptId', authorize('admin', 'faculty'), analyticsController.getDepartmentAnalytics);

// @route   GET /api/analytics/student/:studentId
// @access  Admin, Faculty, Student (own only)
router.get('/student/:studentId', authorize('admin', 'faculty', 'student'), analyticsController.getStudentAnalytics);

module.exports = router;
