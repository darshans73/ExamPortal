/**
 * Audit Log Middleware
 * Tracks critical actions for security compliance
 */
const { query } = require('../config/database');

/**
 * Log an action to the audit trail
 * @param {Object} options - Log options
 */
const logAction = async ({
  userId = null,
  userEmail = null,
  action,
  resourceType,
  resourceId = null,
  details = {},
  ipAddress = null,
  userAgent = null,
  status = 'success',
}) => {
  try {
    await query(
      `INSERT INTO audit_logs (user_id, user_email, action, resource_type, resource_id, details, ip_address, user_agent, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        userId,
        userEmail,
        action,
        resourceType,
        resourceId ? String(resourceId) : null,
        JSON.stringify(details),
        ipAddress,
        userAgent,
        status,
      ]
    );
  } catch (error) {
    // Audit logging should never crash the application
    console.error('Failed to write audit log:', error.message);
  }
};

/**
 * Express middleware to auto-log requests
 * Attach to sensitive routes
 */
const auditMiddleware = (action, resourceType) => {
  return async (req, res, next) => {
    // Store original json method
    const originalJson = res.json.bind(res);
    
    // Override json method to capture response
    res.json = function(data) {
      // Log after response is sent
      const status = res.statusCode >= 400 ? 'failure' : 'success';
      
      logAction({
        userId: req.user?.id || null,
        userEmail: req.user?.email || null,
        action,
        resourceType,
        resourceId: req.params.id || req.body?.id || null,
        details: {
          method: req.method,
          path: req.path,
          query: req.query,
          bodyKeys: Object.keys(req.body || {}),
          statusCode: res.statusCode,
        },
        ipAddress: req.ip || req.connection?.remoteAddress,
        userAgent: req.headers['user-agent'],
        status,
      }).catch(console.error);
      
      return originalJson(data);
    };
    
    next();
  };
};

module.exports = { logAction, auditMiddleware };
