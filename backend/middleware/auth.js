/**
 * Authentication Middleware
 * JWT verification and user session management
 */
const jwt = require('jsonwebtoken');
const { query } = require('../config/database');
const { sendError } = require('../utils/helpers');

/**
 * Verify JWT token and attach user to request
 */
const authenticate = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return sendError(res, 'Access denied. No token provided.', 401);
    }

    const token = authHeader.split(' ')[1];
    
    if (!token) {
      return sendError(res, 'Access denied. Invalid token format.', 401);
    }

    // Verify token
    let decoded;
    try {
      decoded = jwt.verify(token, process.env.JWT_SECRET);
    } catch (jwtError) {
      if (jwtError.name === 'TokenExpiredError') {
        return sendError(res, 'Token has expired. Please login again.', 401);
      }
      return sendError(res, 'Invalid token. Please login again.', 401);
    }

    // Check if user still exists and is active
    const [user] = await query(
      'SELECT id, uuid, email, role, first_name, last_name, is_active, password_changed_at FROM users WHERE id = ? AND is_active = TRUE',
      [decoded.id]
    );

    if (!user) {
      return sendError(res, 'User not found or account deactivated.', 401);
    }

    // Check if password changed after token issued
    if (user.password_changed_at) {
      const passwordChangedTime = new Date(user.password_changed_at).getTime() / 1000;
      if (decoded.iat < passwordChangedTime) {
        return sendError(res, 'Password recently changed. Please login again.', 401);
      }
    }

    // Attach user to request
    req.user = {
      id: user.id,
      uuid: user.uuid,
      email: user.email,
      role: user.role,
      firstName: user.first_name,
      lastName: user.last_name,
    };

    next();
  } catch (error) {
    console.error('Auth middleware error:', error);
    return sendError(res, 'Authentication failed.', 500);
  }
};

/**
 * Check if user has required role(s)
 * @param  {...string} roles - Allowed roles
 */
const authorize = (...roles) => {
  return (req, res, next) => {
    if (!req.user) {
      return sendError(res, 'Authentication required.', 401);
    }

    if (!roles.includes(req.user.role)) {
      return sendError(
        res,
        `Access denied. Required role(s): ${roles.join(', ')}. Your role: ${req.user.role}`,
        403
      );
    }

    next();
  };
};

/**
 * Optional auth - doesn't fail if no token, but attaches user if valid
 */
const optionalAuth = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return next();
    }
    
    const token = authHeader.split(' ')[1];
    if (!token) return next();

    try {
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      const [user] = await query(
        'SELECT id, uuid, email, role, first_name, last_name FROM users WHERE id = ? AND is_active = TRUE',
        [decoded.id]
      );
      if (user) req.user = user;
    } catch (e) {
      // Ignore invalid token for optional auth
    }
    
    next();
  } catch (error) {
    next();
  }
};

module.exports = { authenticate, authorize, optionalAuth };
