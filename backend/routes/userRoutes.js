/**
 * User Management Routes
 */
const express = require('express');
const router = express.Router();
const userController = require('../controllers/userController');
const { authenticate, authorize } = require('../middleware/auth');
const { auditMiddleware } = require('../middleware/auditLog');
const { registerValidation } = require('../middleware/validators');

// All routes require authentication
router.use(authenticate);

// @route   GET /api/users
// @desc    Get all users
// @access  Admin only
router.get('/', authorize('admin'), userController.getAllUsers);

// @route   GET /api/users/audit-logs
// @desc    Get audit logs
// @access  Admin only
router.get('/audit-logs', authorize('admin'), userController.getAuditLogs);

// @route   GET /api/users/:id
// @desc    Get user by ID
// @access  Admin only
router.get('/:id', authorize('admin'), userController.getUserById);

// @route   POST /api/users
// @desc    Create user
// @access  Admin only
router.post('/', authorize('admin'), registerValidation, auditMiddleware('USER_CREATED', 'user'), userController.createUser);

// @route   PUT /api/users/:id
// @desc    Update user
// @access  Admin only
router.put('/:id', authorize('admin'), auditMiddleware('USER_UPDATED', 'user'), userController.updateUser);

// @route   DELETE /api/users/:id
// @desc    Delete user
// @access  Admin only
router.delete('/:id', authorize('admin'), userController.deleteUser);

// @route   PUT /api/users/:id/toggle-status
// @desc    Toggle user active status
// @access  Admin only
router.put('/:id/toggle-status', authorize('admin'), userController.toggleUserStatus);

// @route   PUT /api/users/:id/reset-password
// @desc    Reset user password (by admin)
// @access  Admin only
router.put('/:id/reset-password', authorize('admin'), userController.resetUserPassword);

module.exports = router;
