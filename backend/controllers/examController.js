/**
 * Examination Management Controller
 * Create, manage exams and schedules
 */
const { v4: uuidv4 } = require('uuid');
const { query } = require('../config/database');
const { sendSuccess, sendError, sendPaginated, parsePagination } = require('../utils/helpers');
const { logAction } = require('../middleware/auditLog');

/**
 * GET /api/exams
 */
exports.getAllExams = async (req, res) => {
  const { page, limit, offset } = parsePagination(req.query);
  const { department, semester, status, academicYear } = req.query;

  try {
    let where = 'WHERE 1=1';
    const params = [];

    if (department) { where += ' AND e.department_id = ?'; params.push(department); }
    if (semester) { where += ' AND e.semester = ?'; params.push(semester); }
    if (status) { where += ' AND e.status = ?'; params.push(status); }
    if (academicYear) { where += ' AND e.academic_year = ?'; params.push(academicYear); }

    // Faculty can only see their department's exams
    if (req.user.role === 'faculty') {
      where += ' AND (e.created_by = ? OR EXISTS (SELECT 1 FROM exam_schedules es WHERE es.exam_id = e.id AND es.faculty_id = ?))';
      params.push(req.user.id, req.user.id);
    }

    const [{ total }] = await query(`SELECT COUNT(*) as total FROM exams e ${where}`, params);

    const exams = await query(
      `SELECT e.*, d.name as department_name, d.code as department_code,
              CONCAT(u.first_name, ' ', u.last_name) as created_by_name,
              COUNT(DISTINCT es.id) as total_subjects,
              COUNT(DISTINCT r.student_id) as total_students
       FROM exams e
       JOIN departments d ON e.department_id = d.id
       JOIN users u ON e.created_by = u.id
       LEFT JOIN exam_schedules es ON e.id = es.exam_id
       LEFT JOIN results r ON e.id = r.exam_id
       ${where}
       GROUP BY e.id
       ORDER BY e.created_at DESC
       LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );

    return sendPaginated(res, exams, total, page, limit, 'Exams retrieved successfully');
  } catch (error) {
    console.error('Get exams error:', error);
    return sendError(res, 'Failed to retrieve exams.', 500);
  }
};

/**
 * GET /api/exams/:id
 */
exports.getExamById = async (req, res) => {
  try {
    const [exam] = await query(
      `SELECT e.*, d.name as department_name, 
              CONCAT(u.first_name, ' ', u.last_name) as created_by_name
       FROM exams e
       JOIN departments d ON e.department_id = d.id
       JOIN users u ON e.created_by = u.id
       WHERE e.id = ?`,
      [req.params.id]
    );

    if (!exam) return sendError(res, 'Exam not found.', 404);

    // Get exam schedules
    const schedules = await query(
      `SELECT es.*, sub.code as subject_code, sub.name as subject_name, sub.credits,
              CONCAT(u.first_name, ' ', u.last_name) as faculty_name
       FROM exam_schedules es
       JOIN subjects sub ON es.subject_id = sub.id
       LEFT JOIN users u ON es.faculty_id = u.id
       WHERE es.exam_id = ?
       ORDER BY es.exam_date, es.start_time`,
      [req.params.id]
    );

    exam.schedules = schedules;

    return sendSuccess(res, exam, 'Exam retrieved successfully');
  } catch (error) {
    return sendError(res, 'Failed to retrieve exam.', 500);
  }
};

/**
 * POST /api/exams
 */
exports.createExam = async (req, res) => {
  const { title, examType, departmentId, semester, academicYear, startDate, endDate, description } = req.body;

  try {
    const examUuid = uuidv4();

    const result = await query(
      `INSERT INTO exams (uuid, title, exam_type, department_id, semester, academic_year, 
        start_date, end_date, description, status, created_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'draft', ?)`,
      [examUuid, title, examType, departmentId, semester, academicYear, startDate, endDate,
       description || null, req.user.id]
    );

    await logAction({
      userId: req.user.id, userEmail: req.user.email,
      action: 'EXAM_CREATED', resourceType: 'exam',
      resourceId: result.insertId, details: { title, examType, academicYear },
      ipAddress: req.ip, status: 'success',
    });

    const [exam] = await query(
      `SELECT e.*, d.name as department_name FROM exams e 
       JOIN departments d ON e.department_id = d.id WHERE e.id = ?`,
      [result.insertId]
    );

    return sendSuccess(res, exam, 'Exam created successfully.', 201);
  } catch (error) {
    return sendError(res, 'Failed to create exam.', 500);
  }
};

/**
 * PUT /api/exams/:id
 */
exports.updateExam = async (req, res) => {
  const { title, status, startDate, endDate, description } = req.body;

  try {
    const [exam] = await query('SELECT id, status FROM exams WHERE id = ?', [req.params.id]);
    if (!exam) return sendError(res, 'Exam not found.', 404);

    if (exam.status === 'completed' && req.user.role !== 'admin') {
      return sendError(res, 'Completed exams can only be modified by admin.', 403);
    }

    const updateFields = [];
    const params = [];

    if (title !== undefined) { updateFields.push('title = ?'); params.push(title); }
    if (status !== undefined) { updateFields.push('status = ?'); params.push(status); }
    if (startDate !== undefined) { updateFields.push('start_date = ?'); params.push(startDate); }
    if (endDate !== undefined) { updateFields.push('end_date = ?'); params.push(endDate); }
    if (description !== undefined) { updateFields.push('description = ?'); params.push(description); }

    if (updateFields.length === 0) return sendError(res, 'No fields to update.', 400);

    params.push(req.params.id);
    await query(`UPDATE exams SET ${updateFields.join(', ')} WHERE id = ?`, params);

    await logAction({
      userId: req.user.id, userEmail: req.user.email,
      action: 'EXAM_UPDATED', resourceType: 'exam',
      resourceId: req.params.id, details: { updatedFields: Object.keys(req.body) },
      ipAddress: req.ip, status: 'success',
    });

    return sendSuccess(res, null, 'Exam updated successfully');
  } catch (error) {
    return sendError(res, 'Failed to update exam.', 500);
  }
};

/**
 * DELETE /api/exams/:id
 */
exports.deleteExam = async (req, res) => {
  try {
    const [exam] = await query('SELECT id, status FROM exams WHERE id = ?', [req.params.id]);
    if (!exam) return sendError(res, 'Exam not found.', 404);

    if (exam.status === 'completed') {
      return sendError(res, 'Cannot delete a completed exam.', 400);
    }

    await query('UPDATE exams SET status = "cancelled" WHERE id = ?', [req.params.id]);

    await logAction({
      userId: req.user.id, userEmail: req.user.email,
      action: 'EXAM_DELETED', resourceType: 'exam',
      resourceId: req.params.id, ipAddress: req.ip, status: 'success',
    });

    return sendSuccess(res, null, 'Exam cancelled successfully.');
  } catch (error) {
    return sendError(res, 'Failed to delete exam.', 500);
  }
};

/**
 * POST /api/exams/:id/schedules
 * Add subject schedule to exam
 */
exports.addExamSchedule = async (req, res) => {
  const { subjectId, examDate, startTime, endTime, room, maxMarks, passMarks, facultyId } = req.body;
  const examId = req.params.id;

  try {
    const [exam] = await query('SELECT id FROM exams WHERE id = ?', [examId]);
    if (!exam) return sendError(res, 'Exam not found.', 404);

    const [existing] = await query(
      'SELECT id FROM exam_schedules WHERE exam_id = ? AND subject_id = ?',
      [examId, subjectId]
    );
    if (existing) return sendError(res, 'Subject already scheduled for this exam.', 409);

    // Get subject defaults
    const [subject] = await query('SELECT max_marks, pass_marks FROM subjects WHERE id = ?', [subjectId]);

    const result = await query(
      `INSERT INTO exam_schedules (exam_id, subject_id, exam_date, start_time, end_time, room, max_marks, pass_marks, faculty_id)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [examId, subjectId, examDate, startTime, endTime, room || null,
       maxMarks || subject?.max_marks || 100,
       passMarks || subject?.pass_marks || 40,
       facultyId || null]
    );

    const [schedule] = await query(
      `SELECT es.*, sub.name as subject_name, sub.code as subject_code
       FROM exam_schedules es JOIN subjects sub ON es.subject_id = sub.id
       WHERE es.id = ?`,
      [result.insertId]
    );

    return sendSuccess(res, schedule, 'Schedule added successfully.', 201);
  } catch (error) {
    console.error('Add schedule error:', error);
    return sendError(res, 'Failed to add schedule.', 500);
  }
};

/**
 * GET /api/subjects
 */
exports.getSubjects = async (req, res) => {
  const { department, semester } = req.query;

  try {
    let where = 'WHERE s.is_active = TRUE';
    const params = [];

    if (department) { where += ' AND s.department_id = ?'; params.push(department); }
    if (semester) { where += ' AND s.semester = ?'; params.push(semester); }

    const subjects = await query(
      `SELECT s.*, d.name as department_name, d.code as department_code
       FROM subjects s JOIN departments d ON s.department_id = d.id
       ${where} ORDER BY s.semester, s.name`,
      params
    );

    return sendSuccess(res, subjects, 'Subjects retrieved successfully');
  } catch (error) {
    return sendError(res, 'Failed to retrieve subjects.', 500);
  }
};

/**
 * POST /api/subjects
 */
exports.createSubject = async (req, res) => {
  const { code, name, departmentId, credits, maxMarks, passMarks, type, semester } = req.body;

  try {
    const [existing] = await query('SELECT id FROM subjects WHERE code = ?', [code]);
    if (existing) return sendError(res, 'Subject code already exists.', 409);

    const result = await query(
      `INSERT INTO subjects (code, name, department_id, credits, max_marks, pass_marks, type, semester)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [code, name, departmentId, credits || 3, maxMarks || 100, passMarks || 40, type || 'theory', semester]
    );

    const [subject] = await query(
      `SELECT s.*, d.name as department_name FROM subjects s 
       JOIN departments d ON s.department_id = d.id WHERE s.id = ?`,
      [result.insertId]
    );

    return sendSuccess(res, subject, 'Subject created successfully.', 201);
  } catch (error) {
    return sendError(res, 'Failed to create subject.', 500);
  }
};
