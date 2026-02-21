/**
 * User Management Controller
 * Admin functions for managing users (CRUD, role assignment, activation)
 */
const bcrypt = require('bcryptjs');
const { v4: uuidv4 } = require('uuid');
const { query } = require('../config/database');
const { sendSuccess, sendError, sendPaginated, sanitizeUser, parsePagination } = require('../utils/helpers');
const { logAction } = require('../middleware/auditLog');

/**
 * GET /api/users
 * List all users with filtering and pagination (Admin only)
 */
exports.getAllUsers = async (req, res) => {
  const { page, limit, offset } = parsePagination(req.query);
  const { role, search, isActive } = req.query;

  try {
    let whereClause = 'WHERE 1=1';
    const params = [];

    if (role) {
      whereClause += ' AND u.role = ?';
      params.push(role);
    }
    if (isActive !== undefined) {
      whereClause += ' AND u.is_active = ?';
      params.push(isActive === 'true' ? 1 : 0);
    }
    if (search) {
      whereClause += ' AND (u.email LIKE ? OR u.first_name LIKE ? OR u.last_name LIKE ?)';
      const searchParam = `%${search}%`;
      params.push(searchParam, searchParam, searchParam);
    }

    const countResult = await query(
      `SELECT COUNT(*) as total FROM users u ${whereClause}`,
      params
    );
    const total = countResult[0].total;

    const users = await query(
      `SELECT u.id, u.uuid, u.email, u.role, u.first_name, u.last_name, u.phone,
              u.is_active, u.is_email_verified, u.last_login, u.created_at,
              CONCAT(cb.first_name, ' ', cb.last_name) as created_by_name
       FROM users u
       LEFT JOIN users cb ON u.created_by = cb.id
       ${whereClause}
       ORDER BY u.created_at DESC
       LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );

    return sendPaginated(res, users, total, page, limit, 'Users retrieved successfully');
  } catch (error) {
    console.error('Get users error:', error);
    return sendError(res, 'Failed to retrieve users.', 500);
  }
};

/**
 * GET /api/users/:id
 */
exports.getUserById = async (req, res) => {
  try {
    const [user] = await query(
      `SELECT u.id, u.uuid, u.email, u.role, u.first_name, u.last_name, u.phone,
              u.is_active, u.is_email_verified, u.last_login, u.created_at,
              s.student_id, s.hall_ticket_number, s.semester, s.cgpa,
              d.name as department_name, d.code as department_code
       FROM users u
       LEFT JOIN students s ON u.id = s.user_id
       LEFT JOIN departments d ON s.department_id = d.id
       WHERE u.id = ?`,
      [req.params.id]
    );

    if (!user) return sendError(res, 'User not found.', 404);
    return sendSuccess(res, user, 'User retrieved successfully');
  } catch (error) {
    return sendError(res, 'Failed to retrieve user.', 500);
  }
};

/**
 * POST /api/users
 * Create new user (Admin only)
 */
exports.createUser = async (req, res) => {
  const { email, password, firstName, lastName, role, phone } = req.body;

  try {
    const [existing] = await query('SELECT id FROM users WHERE email = ?', [email.toLowerCase()]);
    if (existing) return sendError(res, 'Email already registered.', 409);

    const hashedPassword = await bcrypt.hash(password || 'Welcome@123', 12);
    const userUuid = uuidv4();

    const result = await query(
      `INSERT INTO users (uuid, email, password, role, first_name, last_name, phone, is_email_verified, created_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, TRUE, ?)`,
      [userUuid, email.toLowerCase(), hashedPassword, role, firstName, lastName, phone || null, req.user.id]
    );

    await logAction({
      userId: req.user.id, userEmail: req.user.email,
      action: 'USER_CREATED', resourceType: 'user',
      resourceId: result.insertId,
      details: { newUserEmail: email, role },
      ipAddress: req.ip, status: 'success',
    });

    const [newUser] = await query('SELECT * FROM users WHERE id = ?', [result.insertId]);
    return sendSuccess(res, sanitizeUser(newUser), 'User created successfully.', 201);
  } catch (error) {
    console.error('Create user error:', error);
    return sendError(res, 'Failed to create user.', 500);
  }
};

/**
 * PUT /api/users/:id
 * Update user (Admin only)
 */
exports.updateUser = async (req, res) => {
  const { firstName, lastName, phone, role, isActive } = req.body;
  const userId = req.params.id;

  try {
    const [user] = await query('SELECT id FROM users WHERE id = ?', [userId]);
    if (!user) return sendError(res, 'User not found.', 404);

    // Prevent admin from deactivating themselves
    if (parseInt(userId) === req.user.id && isActive === false) {
      return sendError(res, 'You cannot deactivate your own account.', 400);
    }

    const updateFields = [];
    const params = [];

    if (firstName !== undefined) { updateFields.push('first_name = ?'); params.push(firstName); }
    if (lastName !== undefined) { updateFields.push('last_name = ?'); params.push(lastName); }
    if (phone !== undefined) { updateFields.push('phone = ?'); params.push(phone); }
    if (role !== undefined) { updateFields.push('role = ?'); params.push(role); }
    if (isActive !== undefined) { updateFields.push('is_active = ?'); params.push(isActive ? 1 : 0); }

    if (updateFields.length === 0) return sendError(res, 'No fields to update.', 400);

    params.push(userId);
    await query(`UPDATE users SET ${updateFields.join(', ')} WHERE id = ?`, params);

    await logAction({
      userId: req.user.id, userEmail: req.user.email,
      action: 'USER_UPDATED', resourceType: 'user',
      resourceId: userId, details: { updatedFields: Object.keys(req.body) },
      ipAddress: req.ip, status: 'success',
    });

    const [updated] = await query('SELECT * FROM users WHERE id = ?', [userId]);
    return sendSuccess(res, sanitizeUser(updated), 'User updated successfully');
  } catch (error) {
    return sendError(res, 'Failed to update user.', 500);
  }
};

/**
 * DELETE /api/users/:id
 * Delete user (Admin only) - soft delete via deactivation
 */
exports.deleteUser = async (req, res) => {
  const userId = req.params.id;

  try {
    if (parseInt(userId) === req.user.id) {
      return sendError(res, 'You cannot delete your own account.', 400);
    }

    const [user] = await query('SELECT id, email FROM users WHERE id = ?', [userId]);
    if (!user) return sendError(res, 'User not found.', 404);

    // Soft delete
    await query('UPDATE users SET is_active = FALSE WHERE id = ?', [userId]);

    await logAction({
      userId: req.user.id, userEmail: req.user.email,
      action: 'USER_DELETED', resourceType: 'user',
      resourceId: userId, details: { deletedEmail: user.email },
      ipAddress: req.ip, status: 'success',
    });

    return sendSuccess(res, null, 'User deactivated successfully.');
  } catch (error) {
    return sendError(res, 'Failed to delete user.', 500);
  }
};

/**
 * PUT /api/users/:id/toggle-status
 */
exports.toggleUserStatus = async (req, res) => {
  try {
    const [user] = await query('SELECT id, is_active FROM users WHERE id = ?', [req.params.id]);
    if (!user) return sendError(res, 'User not found.', 404);

    const newStatus = !user.is_active;
    await query('UPDATE users SET is_active = ? WHERE id = ?', [newStatus, req.params.id]);

    await logAction({
      userId: req.user.id, userEmail: req.user.email,
      action: newStatus ? 'USER_ACTIVATED' : 'USER_DEACTIVATED',
      resourceType: 'user', resourceId: req.params.id,
      ipAddress: req.ip, status: 'success',
    });

    return sendSuccess(res, { isActive: newStatus }, `User ${newStatus ? 'activated' : 'deactivated'} successfully`);
  } catch (error) {
    return sendError(res, 'Failed to toggle user status.', 500);
  }
};

/**
 * PUT /api/users/:id/reset-password
 * Admin resets another user's password
 */
exports.resetUserPassword = async (req, res) => {
  const { newPassword } = req.body;

  try {
    const [user] = await query('SELECT id FROM users WHERE id = ?', [req.params.id]);
    if (!user) return sendError(res, 'User not found.', 404);

    const hashed = await bcrypt.hash(newPassword || 'Welcome@123', 12);
    await query(
      'UPDATE users SET password = ?, password_changed_at = CURRENT_TIMESTAMP WHERE id = ?',
      [hashed, req.params.id]
    );

    await logAction({
      userId: req.user.id, userEmail: req.user.email,
      action: 'PASSWORD_RESET_BY_ADMIN', resourceType: 'user',
      resourceId: req.params.id, ipAddress: req.ip, status: 'success',
    });

    return sendSuccess(res, null, 'Password reset successfully.');
  } catch (error) {
    return sendError(res, 'Failed to reset password.', 500);
  }
};

/**
 * GET /api/users/audit-logs
 * Get audit logs (Admin only)
 */
exports.getAuditLogs = async (req, res) => {
  const { page, limit, offset } = parsePagination(req.query);
  const { action, userId, status, startDate, endDate } = req.query;

  try {
    let where = 'WHERE 1=1';
    const params = [];

    if (action) { where += ' AND al.action = ?'; params.push(action); }
    if (userId) { where += ' AND al.user_id = ?'; params.push(userId); }
    if (status) { where += ' AND al.status = ?'; params.push(status); }
    if (startDate) { where += ' AND al.created_at >= ?'; params.push(startDate); }
    if (endDate) { where += ' AND al.created_at <= ?'; params.push(endDate); }

    const [{ total }] = await query(`SELECT COUNT(*) as total FROM audit_logs al ${where}`, params);

    const logs = await query(
      `SELECT al.*, CONCAT(u.first_name, ' ', u.last_name) as user_name
       FROM audit_logs al
       LEFT JOIN users u ON al.user_id = u.id
       ${where}
       ORDER BY al.created_at DESC
       LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );

    return sendPaginated(res, logs, total, page, limit, 'Audit logs retrieved');
  } catch (error) {
    return sendError(res, 'Failed to retrieve audit logs.', 500);
  }
};
