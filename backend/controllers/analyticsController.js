/**
 * Analytics Dashboard Controller
 * Admin analytics: pass rates, department performance, top performers
 */
const { query } = require('../config/database');
const { sendSuccess, sendError } = require('../utils/helpers');

/**
 * GET /api/analytics/dashboard
 * Main admin dashboard stats
 */
exports.getDashboardStats = async (req, res) => {
  try {
    // Total counts
    const [{ totalStudents }] = await query('SELECT COUNT(*) as totalStudents FROM students WHERE is_active = TRUE');
    const [{ totalFaculty }] = await query("SELECT COUNT(*) as totalFaculty FROM users WHERE role = 'faculty' AND is_active = TRUE");
    const [{ totalExams }] = await query('SELECT COUNT(*) as totalExams FROM exams');
    const [{ totalSubjects }] = await query('SELECT COUNT(*) as totalSubjects FROM subjects WHERE is_active = TRUE');
    const [{ publishedResults }] = await query('SELECT COUNT(*) as publishedResults FROM results WHERE is_published = TRUE');

    // Pass/Fail statistics
    const passFailStats = await query(
      `SELECT status, COUNT(*) as count
       FROM results WHERE is_published = TRUE
       GROUP BY status`
    );

    const passCount = passFailStats.find(s => s.status === 'pass')?.count || 0;
    const failCount = passFailStats.find(s => s.status === 'fail')?.count || 0;
    const totalResults = passCount + failCount;
    const passPercentage = totalResults > 0 ? ((passCount / totalResults) * 100).toFixed(2) : 0;

    // Recent exams
    const recentExams = await query(
      `SELECT e.id, e.title, e.exam_type, e.status, e.start_date, e.end_date,
              d.name as department_name,
              COUNT(DISTINCT r.student_id) as result_count
       FROM exams e
       JOIN departments d ON e.department_id = d.id
       LEFT JOIN results r ON e.id = r.exam_id
       GROUP BY e.id
       ORDER BY e.created_at DESC
       LIMIT 5`
    );

    // Department performance
    const deptPerformance = await query(
      `SELECT d.name as department_name, d.code,
              COUNT(DISTINCT s.id) as total_students,
              ROUND(AVG(r.percentage), 2) as avg_percentage,
              COUNT(CASE WHEN r.status = 'pass' THEN 1 END) as passed,
              COUNT(CASE WHEN r.status = 'fail' THEN 1 END) as failed
       FROM departments d
       JOIN students s ON s.department_id = d.id
       LEFT JOIN results r ON r.student_id = s.id AND r.is_published = TRUE
       WHERE d.is_active = TRUE
       GROUP BY d.id
       ORDER BY avg_percentage DESC`
    );

    // Recent audit logs
    const recentActivity = await query(
      `SELECT al.action, al.resource_type, al.status, al.created_at,
              CONCAT(u.first_name, ' ', u.last_name) as user_name, al.user_email
       FROM audit_logs al
       LEFT JOIN users u ON al.user_id = u.id
       ORDER BY al.created_at DESC
       LIMIT 10`
    );

    // Monthly exam trend (last 6 months)
    const examTrend = await query(
      `SELECT DATE_FORMAT(created_at, '%Y-%m') as month,
              COUNT(*) as exam_count
       FROM exams
       WHERE created_at >= DATE_SUB(NOW(), INTERVAL 6 MONTH)
       GROUP BY month
       ORDER BY month ASC`
    );

    return sendSuccess(res, {
      overview: {
        totalStudents, totalFaculty, totalExams, totalSubjects,
        publishedResults, passPercentage,
      },
      passFailStats: { pass: passCount, fail: failCount, total: totalResults, passPercentage },
      recentExams,
      deptPerformance,
      recentActivity,
      examTrend,
    }, 'Dashboard data retrieved successfully');
  } catch (error) {
    console.error('Dashboard error:', error);
    return sendError(res, 'Failed to retrieve dashboard data.', 500);
  }
};

/**
 * GET /api/analytics/exam/:examId
 * Exam-specific analytics
 */
exports.getExamAnalytics = async (req, res) => {
  const { examId } = req.params;

  try {
    const [exam] = await query(
      `SELECT e.*, d.name as department_name
       FROM exams e JOIN departments d ON e.department_id = d.id
       WHERE e.id = ?`,
      [examId]
    );
    if (!exam) return sendError(res, 'Exam not found.', 404);

    // Overall stats
    const [overallStats] = await query(
      `SELECT 
        COUNT(*) as total_students,
        COUNT(CASE WHEN status = 'pass' THEN 1 END) as passed,
        COUNT(CASE WHEN status = 'fail' THEN 1 END) as failed,
        COUNT(CASE WHEN status = 'absent' THEN 1 END) as absent,
        ROUND(AVG(percentage), 2) as avg_percentage,
        ROUND(MAX(percentage), 2) as max_percentage,
        ROUND(MIN(percentage), 2) as min_percentage
       FROM results WHERE exam_id = ?`,
      [examId]
    );

    // Grade distribution
    const gradeDistribution = await query(
      `SELECT grade, COUNT(*) as count
       FROM results WHERE exam_id = ?
       GROUP BY grade ORDER BY grade`,
      [examId]
    );

    // Subject-wise performance
    const subjectPerformance = await query(
      `SELECT sub.name as subject_name, sub.code,
              COUNT(*) as total_students,
              ROUND(AVG(m.marks_obtained), 2) as avg_marks,
              MAX(m.marks_obtained) as max_marks_obtained,
              MIN(m.marks_obtained) as min_marks_obtained,
              es.max_marks,
              COUNT(CASE WHEN m.marks_obtained >= es.pass_marks AND m.is_absent = FALSE THEN 1 END) as passed,
              COUNT(CASE WHEN m.marks_obtained < es.pass_marks OR m.is_absent = TRUE THEN 1 END) as failed
       FROM marks m
       JOIN exam_schedules es ON m.exam_schedule_id = es.id
       JOIN subjects sub ON es.subject_id = sub.id
       WHERE es.exam_id = ? AND m.is_finalized = TRUE
       GROUP BY es.id
       ORDER BY avg_marks DESC`,
      [examId]
    );

    // Top 10 performers
    const topPerformers = await query(
      `SELECT r.percentage, r.grade, r.gpa,
              u.first_name, u.last_name,
              s.student_id, s.hall_ticket_number
       FROM results r
       JOIN students s ON r.student_id = s.id
       JOIN users u ON s.user_id = u.id
       WHERE r.exam_id = ? AND r.status = 'pass'
       ORDER BY r.percentage DESC
       LIMIT 10`,
      [examId]
    );

    // Failed students
    const failedStudents = await query(
      `SELECT r.percentage, r.grade,
              u.first_name, u.last_name,
              s.student_id, s.hall_ticket_number
       FROM results r
       JOIN students s ON r.student_id = s.id
       JOIN users u ON s.user_id = u.id
       WHERE r.exam_id = ? AND r.status = 'fail'
       ORDER BY r.percentage ASC`,
      [examId]
    );

    return sendSuccess(res, {
      exam,
      overallStats,
      gradeDistribution,
      subjectPerformance,
      topPerformers,
      failedStudents,
      passPercentage: overallStats.total_students > 0 
        ? ((overallStats.passed / overallStats.total_students) * 100).toFixed(2) 
        : 0,
    }, 'Exam analytics retrieved successfully');
  } catch (error) {
    console.error('Exam analytics error:', error);
    return sendError(res, 'Failed to retrieve exam analytics.', 500);
  }
};

/**
 * GET /api/analytics/department/:deptId
 * Department performance analytics
 */
exports.getDepartmentAnalytics = async (req, res) => {
  const { deptId } = req.params;

  try {
    const [dept] = await query('SELECT * FROM departments WHERE id = ?', [deptId]);
    if (!dept) return sendError(res, 'Department not found.', 404);

    // Student distribution by semester
    const semesterDistribution = await query(
      `SELECT semester, COUNT(*) as count
       FROM students WHERE department_id = ? AND is_active = TRUE
       GROUP BY semester ORDER BY semester`,
      [deptId]
    );

    // Performance by semester
    const semesterPerformance = await query(
      `SELECT e.semester,
              ROUND(AVG(r.percentage), 2) as avg_percentage,
              COUNT(CASE WHEN r.status = 'pass' THEN 1 END) as passed,
              COUNT(CASE WHEN r.status = 'fail' THEN 1 END) as failed
       FROM results r
       JOIN exams e ON r.exam_id = e.id
       JOIN students s ON r.student_id = s.id
       WHERE s.department_id = ? AND r.is_published = TRUE
       GROUP BY e.semester ORDER BY e.semester`,
      [deptId]
    );

    // Top students in department
    const topStudents = await query(
      `SELECT u.first_name, u.last_name, s.student_id, 
              ROUND(AVG(r.percentage), 2) as avg_percentage,
              s.cgpa
       FROM students s
       JOIN users u ON s.user_id = u.id
       JOIN results r ON r.student_id = s.id
       WHERE s.department_id = ? AND r.is_published = TRUE
       GROUP BY s.id
       ORDER BY avg_percentage DESC
       LIMIT 5`,
      [deptId]
    );

    return sendSuccess(res, {
      department: dept,
      semesterDistribution,
      semesterPerformance,
      topStudents,
    }, 'Department analytics retrieved');
  } catch (error) {
    return sendError(res, 'Failed to retrieve department analytics.', 500);
  }
};

/**
 * GET /api/analytics/student/:studentId
 * Student performance analytics
 */
exports.getStudentAnalytics = async (req, res) => {
  const { studentId } = req.params;

  try {
    // Auth check - students can only view own data
    if (req.user.role === 'student') {
      const [student] = await query('SELECT id FROM students WHERE user_id = ?', [req.user.id]);
      if (!student || student.id !== parseInt(studentId)) {
        return sendError(res, 'Access denied.', 403);
      }
    }

    const [student] = await query(
      `SELECT s.*, u.first_name, u.last_name, u.email, d.name as department_name
       FROM students s JOIN users u ON s.user_id = u.id JOIN departments d ON s.department_id = d.id
       WHERE s.id = ?`,
      [studentId]
    );
    if (!student) return sendError(res, 'Student not found.', 404);

    // Performance across exams
    const examPerformance = await query(
      `SELECT e.title, e.exam_type, e.academic_year, e.semester,
              r.percentage, r.grade, r.gpa, r.status
       FROM results r
       JOIN exams e ON r.exam_id = e.id
       WHERE r.student_id = ? AND r.is_published = TRUE
       ORDER BY e.start_date DESC`,
      [studentId]
    );

    // Subject-wise average
    const subjectAverage = await query(
      `SELECT sub.name as subject_name, sub.code,
              ROUND(AVG(m.marks_obtained), 2) as avg_marks,
              ROUND(AVG((m.marks_obtained / es.max_marks) * 100), 2) as avg_percentage,
              COUNT(*) as attempt_count
       FROM marks m
       JOIN exam_schedules es ON m.exam_schedule_id = es.id
       JOIN subjects sub ON es.subject_id = sub.id
       WHERE m.student_id = ? AND m.is_finalized = TRUE AND m.is_absent = FALSE
       GROUP BY sub.id
       ORDER BY avg_percentage DESC`,
      [studentId]
    );

    return sendSuccess(res, {
      student,
      examPerformance,
      subjectAverage,
      cgpa: student.cgpa,
    }, 'Student analytics retrieved');
  } catch (error) {
    return sendError(res, 'Failed to retrieve student analytics.', 500);
  }
};
