/**
 * Authentication Controller
 * Handles login, register, logout, token refresh, OTP
 */
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { v4: uuidv4 } = require('uuid');
const { query } = require('../config/database');
const { sendSuccess, sendError, sanitizeUser } = require('../utils/helpers');
const { logAction } = require('../middleware/auditLog');

/**
 * Generate JWT access token
 */
const generateAccessToken = (user) => {
  return jwt.sign(
    { id: user.id, uuid: user.uuid, email: user.email, role: user.role },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '8h' }
  );
};

/**
 * Generate refresh token
 */
const generateRefreshToken = (userId) => {
  return jwt.sign(
    { id: userId, type: 'refresh' },
    process.env.JWT_REFRESH_SECRET || process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '7d' }
  );
};

/**
 * POST /api/auth/login
 * Authenticate user and return JWT tokens
 */
exports.login = async (req, res) => {
  const { email, password } = req.body;
  const ipAddress = req.ip || req.connection?.remoteAddress;
  const userAgent = req.headers['user-agent'];

  try {
    // Get user including sensitive fields for validation
    const [user] = await query(
      'SELECT * FROM users WHERE email = ?',
      [email.toLowerCase()]
    );

    if (!user) {
      await logAction({
        action: 'LOGIN_FAILED',
        resourceType: 'auth',
        details: { email, reason: 'User not found' },
        ipAddress, userAgent, status: 'failure',
      });
      return sendError(res, 'Invalid email or password.', 401);
    }

    // Check account lock
    if (user.locked_until && new Date(user.locked_until) > new Date()) {
      return sendError(res, `Account locked until ${user.locked_until}. Too many failed attempts.`, 423);
    }

    // Check if account is active
    if (!user.is_active) {
      return sendError(res, 'Account is deactivated. Contact administrator.', 403);
    }

    // Verify password
    const isPasswordValid = await bcrypt.compare(password, user.password);

    if (!isPasswordValid) {
      // Increment failed attempts
      const newAttempts = (user.failed_login_attempts || 0) + 1;
      let lockQuery = 'UPDATE users SET failed_login_attempts = ? WHERE id = ?';
      let lockParams = [newAttempts, user.id];
      
      // Lock after 5 attempts for 30 minutes
      if (newAttempts >= 5) {
        const lockUntil = new Date(Date.now() + 30 * 60 * 1000);
        lockQuery = 'UPDATE users SET failed_login_attempts = ?, locked_until = ? WHERE id = ?';
        lockParams = [newAttempts, lockUntil, user.id];
      }
      await query(lockQuery, lockParams);

      await logAction({
        userId: user.id, userEmail: email,
        action: 'LOGIN_FAILED', resourceType: 'auth',
        details: { reason: 'Invalid password', attempts: newAttempts },
        ipAddress, userAgent, status: 'failure',
      });
      
      return sendError(res, 'Invalid email or password.', 401);
    }

    // Reset failed attempts and update last login
    await query(
      'UPDATE users SET failed_login_attempts = 0, locked_until = NULL, last_login = CURRENT_TIMESTAMP WHERE id = ?',
      [user.id]
    );

    // Generate tokens
    const accessToken = generateAccessToken(user);
    const refreshToken = generateRefreshToken(user.id);

    // Store refresh token
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    await query(
      'INSERT INTO refresh_tokens (user_id, token, expires_at) VALUES (?, ?, ?)',
      [user.id, refreshToken, expiresAt]
    );

    await logAction({
      userId: user.id, userEmail: email,
      action: 'LOGIN_SUCCESS', resourceType: 'auth',
      details: { role: user.role },
      ipAddress, userAgent, status: 'success',
    });

    return sendSuccess(res, {
      accessToken,
      refreshToken,
      user: sanitizeUser(user),
      expiresIn: process.env.JWT_EXPIRES_IN || '8h',
    }, 'Login successful');

  } catch (error) {
    console.error('Login error:', error);
    return sendError(res, 'Login failed due to server error.', 500);
  }
};

/**
 * POST /api/auth/register
 * Register new user (Admin only via normal flow; public registration for demo)
 */
exports.register = async (req, res) => {
  const { email, password, firstName, lastName, role = 'student', phone } = req.body;
  const ipAddress = req.ip || req.connection?.remoteAddress;

  try {
    // Check if email exists
    const [existing] = await query('SELECT id FROM users WHERE email = ?', [email.toLowerCase()]);
    if (existing) {
      return sendError(res, 'Email already registered.', 409);
    }

    // Hash password
    const hashedPassword = await bcrypt.hash(password, 12);
    const userUuid = uuidv4();

    // Create user
    const result = await query(
      `INSERT INTO users (uuid, email, password, role, first_name, last_name, phone, created_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [userUuid, email.toLowerCase(), hashedPassword, role, firstName, lastName, phone || null,
       req.user?.id || null]
    );

    const userId = result.insertId;

    // Generate OTP for email verification
    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    const otpExpiry = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes
    
    await query(
      'UPDATE users SET otp_code = ?, otp_expires_at = ? WHERE id = ?',
      [otp, otpExpiry, userId]
    );

    await logAction({
      userId, userEmail: email,
      action: 'USER_REGISTERED', resourceType: 'user',
      resourceId: userId,
      details: { role, registeredBy: req.user?.id || 'self' },
      ipAddress, status: 'success',
    });

    // Get created user
    const [newUser] = await query('SELECT * FROM users WHERE id = ?', [userId]);

    return sendSuccess(res, {
      user: sanitizeUser(newUser),
      otpCode: process.env.NODE_ENV === 'development' ? otp : undefined, // Only in dev
    }, 'Registration successful. Please verify your email.', 201);

  } catch (error) {
    console.error('Register error:', error);
    return sendError(res, 'Registration failed.', 500);
  }
};

/**
 * POST /api/auth/verify-otp
 */
exports.verifyOtp = async (req, res) => {
  const { email, otp } = req.body;

  try {
    const [user] = await query(
      'SELECT id, otp_code, otp_expires_at FROM users WHERE email = ?',
      [email.toLowerCase()]
    );

    if (!user) return sendError(res, 'User not found.', 404);

    if (!user.otp_code || user.otp_code !== otp) {
      return sendError(res, 'Invalid OTP.', 400);
    }

    if (new Date(user.otp_expires_at) < new Date()) {
      return sendError(res, 'OTP has expired. Request a new one.', 400);
    }

    await query(
      'UPDATE users SET is_email_verified = TRUE, otp_code = NULL, otp_expires_at = NULL WHERE id = ?',
      [user.id]
    );

    return sendSuccess(res, null, 'Email verified successfully.');
  } catch (error) {
    return sendError(res, 'OTP verification failed.', 500);
  }
};

/**
 * POST /api/auth/refresh
 * Refresh access token using refresh token
 */
exports.refreshToken = async (req, res) => {
  const { refreshToken } = req.body;

  if (!refreshToken) {
    return sendError(res, 'Refresh token required.', 400);
  }

  try {
    // Verify refresh token
    let decoded;
    try {
      decoded = jwt.verify(
        refreshToken,
        process.env.JWT_REFRESH_SECRET || process.env.JWT_SECRET
      );
    } catch (e) {
      return sendError(res, 'Invalid or expired refresh token.', 401);
    }

    // Check token in DB
    const [storedToken] = await query(
      'SELECT * FROM refresh_tokens WHERE token = ? AND user_id = ? AND is_revoked = FALSE AND expires_at > NOW()',
      [refreshToken, decoded.id]
    );

    if (!storedToken) {
      return sendError(res, 'Invalid or expired refresh token.', 401);
    }

    // Get user
    const [user] = await query(
      'SELECT id, uuid, email, role, first_name, last_name FROM users WHERE id = ? AND is_active = TRUE',
      [decoded.id]
    );

    if (!user) return sendError(res, 'User not found.', 401);

    // Generate new access token
    const newAccessToken = generateAccessToken(user);

    return sendSuccess(res, { accessToken: newAccessToken }, 'Token refreshed successfully');
  } catch (error) {
    return sendError(res, 'Token refresh failed.', 500);
  }
};

/**
 * POST /api/auth/logout
 * Revoke refresh token
 */
exports.logout = async (req, res) => {
  const { refreshToken } = req.body;

  try {
    if (refreshToken) {
      await query(
        'UPDATE refresh_tokens SET is_revoked = TRUE WHERE token = ? AND user_id = ?',
        [refreshToken, req.user?.id]
      );
    }

    await logAction({
      userId: req.user?.id, userEmail: req.user?.email,
      action: 'LOGOUT', resourceType: 'auth',
      ipAddress: req.ip, status: 'success',
    });

    return sendSuccess(res, null, 'Logged out successfully.');
  } catch (error) {
    return sendError(res, 'Logout failed.', 500);
  }
};

/**
 * GET /api/auth/me
 * Get current user profile
 */
exports.getProfile = async (req, res) => {
  try {
    const [user] = await query(
      `SELECT u.*, 
        CASE WHEN u.role = 'student' THEN s.student_id END as student_identifier,
        CASE WHEN u.role = 'student' THEN d.name END as department_name
       FROM users u
       LEFT JOIN students s ON u.id = s.user_id
       LEFT JOIN departments d ON s.department_id = d.id
       WHERE u.id = ?`,
      [req.user.id]
    );

    return sendSuccess(res, sanitizeUser(user), 'Profile retrieved successfully');
  } catch (error) {
    return sendError(res, 'Failed to retrieve profile.', 500);
  }
};

/**
 * PUT /api/auth/change-password
 */
exports.changePassword = async (req, res) => {
  const { currentPassword, newPassword } = req.body;

  try {
    const [user] = await query('SELECT password FROM users WHERE id = ?', [req.user.id]);

    const isValid = await bcrypt.compare(currentPassword, user.password);
    if (!isValid) return sendError(res, 'Current password is incorrect.', 400);

    const hashed = await bcrypt.hash(newPassword, 12);
    await query(
      'UPDATE users SET password = ?, password_changed_at = CURRENT_TIMESTAMP WHERE id = ?',
      [hashed, req.user.id]
    );

    await logAction({
      userId: req.user.id, userEmail: req.user.email,
      action: 'PASSWORD_CHANGED', resourceType: 'user',
      resourceId: req.user.id, status: 'success',
    });

    return sendSuccess(res, null, 'Password changed successfully.');
  } catch (error) {
    return sendError(res, 'Failed to change password.', 500);
  }
};
