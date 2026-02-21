/**
 * Marks Entry & Results Controller
 * Faculty marks entry, validation, locking and result processing
 */
const QRCode = require('qrcode');
const { v4: uuidv4 } = require('uuid');
const { query, transaction } = require('../config/database');
const { sendSuccess, sendError, calculateGrade, parsePagination } = require('../utils/helpers');
const { logAction } = require('../middleware/auditLog');

/**
 * GET /api/marks/schedule/:scheduleId
 * Get all students available to enter marks for a schedule
 */
exports.getMarksEntry = async (req, res) => {
  const { scheduleId } = req.params;

  try {
    const [schedule] = await query(
      `SELECT es.*, sub.name as subject_name, sub.code as subject_code, 
              sub.max_marks as subject_max_marks, e.title as exam_title,
              e.department_id, e.semester
       FROM exam_schedules es
       JOIN subjects sub ON es.subject_id = sub.id
       JOIN exams e ON es.exam_id = e.id
       WHERE es.id = ?`,
      [scheduleId]
    );

    if (!schedule) return sendError(res, 'Exam schedule not found.', 404);

    // Check faculty authorization
    if (req.user.role === 'faculty' && schedule.faculty_id && schedule.faculty_id !== req.user.id) {
      return sendError(res, 'You are not assigned to this exam.', 403);
    }

    // Get students enrolled in this department/semester with their marks
    const students = await query(
      `SELECT s.id as student_db_id, s.student_id, s.hall_ticket_number, s.semester,
              u.first_name, u.last_name, u.email,
              m.id as marks_id, m.marks_obtained, m.is_absent, m.is_malpractice,
              m.remarks, m.is_finalized
       FROM students s
       JOIN users u ON s.user_id = u.id
       LEFT JOIN marks m ON m.student_id = s.id AND m.exam_schedule_id = ?
       WHERE s.department_id = ? AND s.semester = ? AND s.is_active = TRUE
       ORDER BY s.student_id`,
      [scheduleId, schedule.department_id, schedule.semester]
    );

    return sendSuccess(res, { schedule, students }, 'Marks entry data retrieved');
  } catch (error) {
    console.error('Get marks entry error:', error);
    return sendError(res, 'Failed to retrieve marks entry data.', 500);
  }
};

/**
 * POST /api/marks/schedule/:scheduleId
 * Submit marks for multiple students
 */
exports.submitMarks = async (req, res) => {
  const { scheduleId } = req.params;
  const { marks: marksData } = req.body;

  try {
    const [schedule] = await query(
      `SELECT es.*, sub.max_marks, sub.pass_marks
       FROM exam_schedules es
       JOIN subjects sub ON es.subject_id = sub.id
       WHERE es.id = ?`,
      [scheduleId]
    );

    if (!schedule) return sendError(res, 'Schedule not found.', 404);
    if (schedule.marks_locked) return sendError(res, 'Marks are locked for this schedule.', 400);

    // Faculty authorization check
    if (req.user.role === 'faculty' && schedule.faculty_id && schedule.faculty_id !== req.user.id) {
      return sendError(res, 'Unauthorized to enter marks for this schedule.', 403);
    }

    const maxMarks = schedule.max_marks;
    const errors = [];

    for (const entry of marksData) {
      // Validate marks range
      if (!entry.isAbsent && !entry.isMalpractice) {
        if (entry.marksObtained < 0 || entry.marksObtained > maxMarks) {
          errors.push(`Student ID ${entry.studentId}: Marks must be between 0 and ${maxMarks}`);
          continue;
        }
      }
    }

    if (errors.length > 0) {
      return sendError(res, 'Validation errors in marks entry', 422, errors);
    }

    // Upsert marks
    for (const entry of marksData) {
      const marksObtained = entry.isAbsent || entry.isMalpractice ? 0 : parseFloat(entry.marksObtained);
      
      await query(
        `INSERT INTO marks (exam_schedule_id, student_id, marks_obtained, is_absent, is_malpractice, remarks, entered_by)
         VALUES (?, ?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE
           marks_obtained = VALUES(marks_obtained),
           is_absent = VALUES(is_absent),
           is_malpractice = VALUES(is_malpractice),
           remarks = VALUES(remarks),
           entered_by = VALUES(entered_by),
           updated_at = CURRENT_TIMESTAMP`,
        [scheduleId, entry.studentId, marksObtained,
         entry.isAbsent ? 1 : 0, entry.isMalpractice ? 1 : 0,
         entry.remarks || null, req.user.id]
      );
    }

    await logAction({
      userId: req.user.id, userEmail: req.user.email,
      action: 'MARKS_SUBMITTED', resourceType: 'marks',
      resourceId: scheduleId,
      details: { scheduleId, count: marksData.length },
      ipAddress: req.ip, status: 'success',
    });

    return sendSuccess(res, null, `Marks saved for ${marksData.length} students.`);
  } catch (error) {
    console.error('Submit marks error:', error);
    return sendError(res, 'Failed to submit marks.', 500);
  }
};

/**
 * POST /api/marks/schedule/:scheduleId/finalize
 * Finalize marks - locks editing
 */
exports.finalizeMarks = async (req, res) => {
  const { scheduleId } = req.params;

  try {
    const [schedule] = await query(
      'SELECT id, marks_locked, faculty_id FROM exam_schedules WHERE id = ?',
      [scheduleId]
    );

    if (!schedule) return sendError(res, 'Schedule not found.', 404);
    if (schedule.marks_locked) return sendError(res, 'Marks are already finalized.', 400);

    // Check all active students have marks
    const [{ unEntered }] = await query(
      `SELECT COUNT(*) as unEntered
       FROM students s
       LEFT JOIN marks m ON m.student_id = s.id AND m.exam_schedule_id = ?
       JOIN exams e ON e.id = (SELECT exam_id FROM exam_schedules WHERE id = ?)
       WHERE s.department_id = e.department_id AND s.semester = e.semester
         AND s.is_active = TRUE AND m.id IS NULL`,
      [scheduleId, scheduleId]
    );

    if (unEntered > 0) {
      return sendError(res, `${unEntered} students still have missing marks. Please enter all marks before finalizing.`, 400);
    }

    // Finalize all marks
    await query(
      `UPDATE marks SET is_finalized = TRUE, finalized_at = CURRENT_TIMESTAMP, finalized_by = ?
       WHERE exam_schedule_id = ?`,
      [req.user.id, scheduleId]
    );

    // Lock the schedule
    await query('UPDATE exam_schedules SET marks_locked = TRUE WHERE id = ?', [scheduleId]);

    await logAction({
      userId: req.user.id, userEmail: req.user.email,
      action: 'MARKS_FINALIZED', resourceType: 'marks',
      resourceId: scheduleId, ipAddress: req.ip, status: 'success',
    });

    return sendSuccess(res, null, 'Marks finalized and locked successfully.');
  } catch (error) {
    return sendError(res, 'Failed to finalize marks.', 500);
  }
};

/**
 * POST /api/results/calculate/:examId
 * Calculate results for an exam (Admin only)
 */
exports.calculateResults = async (req, res) => {
  const { examId } = req.params;

  try {
    const [exam] = await query('SELECT id, title, status FROM exams WHERE id = ?', [examId]);
    if (!exam) return sendError(res, 'Exam not found.', 404);

    // Check all schedules are finalized
    const [{ unfinalized }] = await query(
      `SELECT COUNT(*) as unfinalized
       FROM exam_schedules
       WHERE exam_id = ? AND marks_locked = FALSE AND status != 'cancelled'`,
      [examId]
    );

    if (unfinalized > 0) {
      return sendError(res, `${unfinalized} subjects still have unfinalized marks.`, 400);
    }

    // Get unique students with finalized marks for this exam
    const students = await query(
      `SELECT DISTINCT m.student_id
       FROM marks m
       JOIN exam_schedules es ON m.exam_schedule_id = es.id
       WHERE es.exam_id = ? AND m.is_finalized = TRUE`,
      [examId]
    );

    let processed = 0;

    for (const { student_id } of students) {
      // Calculate totals per student
      const marksSummary = await query(
        `SELECT 
          SUM(CASE WHEN m.is_absent = FALSE AND m.is_malpractice = FALSE THEN m.marks_obtained ELSE 0 END) as total_obtained,
          SUM(es.max_marks) as total_max,
          MAX(CASE WHEN m.is_absent = TRUE THEN 1 ELSE 0 END) as has_absent,
          MAX(CASE WHEN m.is_malpractice = TRUE THEN 1 ELSE 0 END) as has_malpractice
         FROM marks m
         JOIN exam_schedules es ON m.exam_schedule_id = es.id
         WHERE es.exam_id = ? AND m.student_id = ? AND m.is_finalized = TRUE`,
        [examId, student_id]
      );

      const { total_obtained, total_max, has_absent, has_malpractice } = marksSummary[0];
      const percentage = total_max > 0 ? (total_obtained / total_max) * 100 : 0;
      const { grade, gradePoints, status } = calculateGrade(percentage);

      let finalStatus = status;
      if (has_malpractice) finalStatus = 'malpractice';
      else if (has_absent) finalStatus = 'absent';

      const resultUuid = uuidv4();

      await query(
        `INSERT INTO results (uuid, exam_id, student_id, total_marks_obtained, total_max_marks, 
          percentage, grade, grade_points, gpa, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE
           total_marks_obtained = VALUES(total_marks_obtained),
           total_max_marks = VALUES(total_max_marks),
           percentage = VALUES(percentage),
           grade = VALUES(grade),
           grade_points = VALUES(grade_points),
           gpa = VALUES(gpa),
           status = VALUES(status),
           updated_at = CURRENT_TIMESTAMP`,
        [resultUuid, examId, student_id, total_obtained, total_max,
         percentage.toFixed(2), grade, gradePoints, gradePoints, finalStatus]
      );

      processed++;
    }

    // Update exam status
    await query("UPDATE exams SET status = 'completed' WHERE id = ?", [examId]);

    await logAction({
      userId: req.user.id, userEmail: req.user.email,
      action: 'RESULTS_CALCULATED', resourceType: 'result',
      resourceId: examId, details: { examId, studentsProcessed: processed },
      ipAddress: req.ip, status: 'success',
    });

    return sendSuccess(res, { studentsProcessed: processed }, `Results calculated for ${processed} students.`);
  } catch (error) {
    console.error('Calculate results error:', error);
    return sendError(res, 'Failed to calculate results.', 500);
  }
};

/**
 * POST /api/results/publish/:examId
 * Publish results (Admin only)
 */
exports.publishResults = async (req, res) => {
  const { examId } = req.params;

  try {
    const [exam] = await query('SELECT id, title FROM exams WHERE id = ?', [examId]);
    if (!exam) return sendError(res, 'Exam not found.', 404);

    // Generate QR codes for each result
    const results = await query(
      'SELECT id, uuid, student_id FROM results WHERE exam_id = ? AND is_published = FALSE',
      [examId]
    );

    for (const result of results) {
      const qrData = JSON.stringify({
        resultId: result.uuid,
        examId: examId,
        studentId: result.student_id,
        verifyUrl: `${process.env.FRONTEND_URL}/verify/${result.uuid}`,
      });
      
      const qrCode = await QRCode.toDataURL(qrData);
      
      await query(
        'UPDATE results SET qr_code = ? WHERE id = ?',
        [qrCode, result.id]
      );
    }

    // Publish all results
    await query(
      'UPDATE results SET is_published = TRUE, published_at = CURRENT_TIMESTAMP, published_by = ? WHERE exam_id = ?',
      [req.user.id, examId]
    );

    await logAction({
      userId: req.user.id, userEmail: req.user.email,
      action: 'RESULTS_PUBLISHED', resourceType: 'result',
      resourceId: examId, details: { examId, count: results.length },
      ipAddress: req.ip, status: 'success',
    });

    return sendSuccess(res, { publishedCount: results.length }, `Results published for ${results.length} students.`);
  } catch (error) {
    return sendError(res, 'Failed to publish results.', 500);
  }
};

/**
 * GET /api/results/exam/:examId
 * Get all results for an exam
 */
exports.getExamResults = async (req, res) => {
  const { examId } = req.params;
  const { page, limit, offset } = parsePagination(req.query);

  try {
    const [exam] = await query('SELECT id, title, status FROM exams WHERE id = ?', [examId]);
    if (!exam) return sendError(res, 'Exam not found.', 404);

    const [{ total }] = await query(
      'SELECT COUNT(*) as total FROM results WHERE exam_id = ?',
      [examId]
    );

    const results = await query(
      `SELECT r.*, 
              u.first_name, u.last_name, u.email,
              s.student_id, s.hall_ticket_number, s.semester,
              d.name as department_name
       FROM results r
       JOIN students s ON r.student_id = s.id
       JOIN users u ON s.user_id = u.id
       JOIN departments d ON s.department_id = d.id
       WHERE r.exam_id = ?
       ORDER BY r.percentage DESC
       LIMIT ? OFFSET ?`,
      [examId, limit, offset]
    );

    // Add rank
    const rankedResults = results.map((r, index) => ({
      ...r,
      rank: offset + index + 1,
      qr_code: undefined, // Don't send QR in list view
    }));

    return sendSuccess(res, { exam, results: rankedResults, total }, 'Results retrieved successfully');
  } catch (error) {
    return sendError(res, 'Failed to retrieve results.', 500);
  }
};

/**
 * GET /api/results/student/my-results
 * Student views own results
 */
exports.getMyResults = async (req, res) => {
  try {
    // Get student profile
    const [student] = await query('SELECT id FROM students WHERE user_id = ?', [req.user.id]);
    if (!student) return sendError(res, 'Student profile not found.', 404);

    const results = await query(
      `SELECT r.*, e.title as exam_title, e.exam_type, e.academic_year, e.semester,
              d.name as department_name
       FROM results r
       JOIN exams e ON r.exam_id = e.id
       JOIN departments d ON e.department_id = d.id
       WHERE r.student_id = ? AND r.is_published = TRUE
       ORDER BY r.created_at DESC`,
      [student.id]
    );

    // Get subject-wise marks for each result
    for (const result of results) {
      const subjectMarks = await query(
        `SELECT sub.code, sub.name as subject_name, sub.credits, sub.type,
                m.marks_obtained, es.max_marks, es.pass_marks,
                m.is_absent, m.is_malpractice,
                ROUND((m.marks_obtained / es.max_marks) * 100, 2) as percentage
         FROM marks m
         JOIN exam_schedules es ON m.exam_schedule_id = es.id
         JOIN subjects sub ON es.subject_id = sub.id
         WHERE es.exam_id = ? AND m.student_id = ? AND m.is_finalized = TRUE`,
        [result.exam_id, student.id]
      );
      result.subject_marks = subjectMarks;
    }

    return sendSuccess(res, results, 'Results retrieved successfully');
  } catch (error) {
    return sendError(res, 'Failed to retrieve results.', 500);
  }
};

/**
 * GET /api/results/:uuid/verify
 * Verify result via QR code UUID (public)
 */
exports.verifyResult = async (req, res) => {
  try {
    const [result] = await query(
      `SELECT r.*, e.title as exam_title, e.exam_type, e.academic_year,
              u.first_name, u.last_name,
              s.student_id, s.hall_ticket_number,
              d.name as department_name
       FROM results r
       JOIN exams e ON r.exam_id = e.id
       JOIN students s ON r.student_id = s.id
       JOIN users u ON s.user_id = u.id
       JOIN departments d ON s.department_id = d.id
       WHERE r.uuid = ? AND r.is_published = TRUE`,
      [req.params.uuid]
    );

    if (!result) return sendError(res, 'Result not found or not published.', 404);

    // Remove QR code from verification response
    const { qr_code, ...safeResult } = result;

    return sendSuccess(res, { ...safeResult, verified: true }, 'Result verified successfully');
  } catch (error) {
    return sendError(res, 'Verification failed.', 500);
  }
};
