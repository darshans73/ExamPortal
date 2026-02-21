/**
 * Response Helper Utilities
 * Standardized API response format
 */

/**
 * Send success response
 */
const sendSuccess = (res, data, message = 'Success', statusCode = 200) => {
  return res.status(statusCode).json({
    success: true,
    message,
    data,
    timestamp: new Date().toISOString(),
  });
};

/**
 * Send error response
 */
const sendError = (res, message = 'An error occurred', statusCode = 500, errors = null) => {
  const response = {
    success: false,
    message,
    timestamp: new Date().toISOString(),
  };
  if (errors) response.errors = errors;
  return res.status(statusCode).json(response);
};

/**
 * Send paginated response
 */
const sendPaginated = (res, data, total, page, limit, message = 'Success') => {
  return res.status(200).json({
    success: true,
    message,
    data,
    pagination: {
      total,
      page: parseInt(page),
      limit: parseInt(limit),
      totalPages: Math.ceil(total / limit),
      hasMore: page * limit < total,
    },
    timestamp: new Date().toISOString(),
  });
};

/**
 * Calculate grade from percentage (10-point scale)
 */
const calculateGrade = (percentage) => {
  if (percentage >= 90) return { grade: 'O', gradePoints: 10.0, status: 'pass' };
  if (percentage >= 80) return { grade: 'A+', gradePoints: 9.0, status: 'pass' };
  if (percentage >= 70) return { grade: 'A', gradePoints: 8.0, status: 'pass' };
  if (percentage >= 60) return { grade: 'B+', gradePoints: 7.0, status: 'pass' };
  if (percentage >= 50) return { grade: 'B', gradePoints: 6.0, status: 'pass' };
  if (percentage >= 40) return { grade: 'C', gradePoints: 5.0, status: 'pass' };
  return { grade: 'F', gradePoints: 0.0, status: 'fail' };
};

/**
 * Generate hall ticket number
 */
const generateHallTicket = (deptCode, year, sequence) => {
  return `HT${year}${deptCode}${String(sequence).padStart(4, '0')}`;
};

/**
 * Sanitize user object for response (remove password)
 */
const sanitizeUser = (user) => {
  const { password, otp_code, otp_expires_at, ...safeUser } = user;
  return safeUser;
};

/**
 * Parse pagination params
 */
const parsePagination = (query) => {
  const page = Math.max(1, parseInt(query.page) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(query.limit) || 10));
  const offset = (page - 1) * limit;
  return { page, limit, offset };
};

module.exports = {
  sendSuccess,
  sendError,
  sendPaginated,
  calculateGrade,
  generateHallTicket,
  sanitizeUser,
  parsePagination,
};
