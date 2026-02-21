/**
 * Student Management Controller
 * CRUD for students, CSV bulk upload, hall ticket management
 */
const { v4: uuidv4 } = require('uuid');
const bcrypt = require('bcryptjs');
const { parse } = require('csv-parse/sync');
const { query, transaction } = require('../config/database');
const { sendSuccess, sendError, sendPaginated, parsePagination, generateHallTicket } = require('../utils/helpers');
const { logAction } = require('../middleware/auditLog');
const { encrypt, decrypt, maskSensitiveData } = require('../utils/encryption');

/**
 * GET /api/students
 */
exports.getAllStudents = async (req, res) => {
  const { page, limit, offset } = parsePagination(req.query);
  const { department, semester, search, isActive } = req.query;

  try {
    let where = 'WHERE 1=1';
    const params = [];

    if (department) { where += ' AND s.department_id = ?'; params.push(department); }
    if (semester) { where += ' AND s.semester = ?'; params.push(semester); }
    if (isActive !== undefined) { where += ' AND s.is_active = ?'; params.push(isActive === 'true' ? 1 : 0); }
    if (search) {
      where += ' AND (u.first_name LIKE ? OR u.last_name LIKE ? OR s.student_id LIKE ? OR s.hall_ticket_number LIKE ? OR u.email LIKE ?)';
      const sp = `%${search}%`;
      params.push(sp, sp, sp, sp, sp);
    }

    const [{ total }] = await query(
      `SELECT COUNT(*) as total 
       FROM students s
       JOIN users u ON s.user_id = u.id
       JOIN departments d ON s.department_id = d.id
       ${where}`,
      params
    );

    const students = await query(
      `SELECT s.id, s.student_id, s.hall_ticket_number, s.semester, s.year_of_admission,
              s.date_of_birth, s.gender, s.blood_group, s.photo_url, s.cgpa, s.is_active,
              s.guardian_name, s.guardian_phone, s.address,
              u.id as user_id, u.email, u.first_name, u.last_name, u.phone,
              d.id as department_id, d.name as department_name, d.code as department_code,
              s.created_at, s.updated_at
       FROM students s
       JOIN users u ON s.user_id = u.id
       JOIN departments d ON s.department_id = d.id
       ${where}
       ORDER BY s.created_at DESC
       LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );

    return sendPaginated(res, students, total, page, limit, 'Students retrieved successfully');
  } catch (error) {
    console.error('Get students error:', error);
    return sendError(res, 'Failed to retrieve students.', 500);
  }
};

/**
 * GET /api/students/:id
 */
exports.getStudentById = async (req, res) => {
  try {
    const [student] = await query(
      `SELECT s.*, u.email, u.first_name, u.last_name, u.phone,
              d.name as department_name, d.code as department_code
       FROM students s
       JOIN users u ON s.user_id = u.id
       JOIN departments d ON s.department_id = d.id
       WHERE s.id = ?`,
      [req.params.id]
    );

    if (!student) return sendError(res, 'Student not found.', 404);

    // Mask sensitive data
    if (student.aadhaar_encrypted) {
      student.aadhaar_masked = maskSensitiveData(decrypt(student.aadhaar_encrypted));
      delete student.aadhaar_encrypted;
    }

    return sendSuccess(res, student, 'Student retrieved successfully');
  } catch (error) {
    return sendError(res, 'Failed to retrieve student.', 500);
  }
};

/**
 * GET /api/students/my-profile
 * For student to view own profile
 */
exports.getMyProfile = async (req, res) => {
  try {
    const [student] = await query(
      `SELECT s.*, u.email, u.first_name, u.last_name, u.phone,
              d.name as department_name, d.code as department_code
       FROM students s
       JOIN users u ON s.user_id = u.id
       JOIN departments d ON s.department_id = d.id
       WHERE u.id = ?`,
      [req.user.id]
    );

    if (!student) return sendError(res, 'Student profile not found.', 404);
    return sendSuccess(res, student, 'Profile retrieved successfully');
  } catch (error) {
    return sendError(res, 'Failed to retrieve profile.', 500);
  }
};

/**
 * POST /api/students
 * Create student record (Admin only)
 */
exports.createStudent = async (req, res) => {
  const {
    userId, studentId, departmentId, semester, yearOfAdmission,
    dateOfBirth, gender, address, guardianName, guardianPhone,
    bloodGroup, aadhaarNumber,
  } = req.body;

  try {
    // Check for duplicate student ID
    const [existing] = await query('SELECT id FROM students WHERE student_id = ?', [studentId]);
    if (existing) return sendError(res, 'Student ID already exists.', 409);

    // Check user exists
    const [user] = await query('SELECT id FROM users WHERE id = ? AND role = "student"', [userId]);
    if (!user) return sendError(res, 'Valid student user not found.', 404);

    // Get department count for hall ticket
    const [{ count }] = await query(
      'SELECT COUNT(*) as count FROM students WHERE department_id = ?',
      [departmentId]
    );

    const [dept] = await query('SELECT code FROM departments WHERE id = ?', [departmentId]);
    const hallTicket = generateHallTicket(dept.code, yearOfAdmission, count + 1);

    // Encrypt sensitive data
    const aadhaarEncrypted = aadhaarNumber ? encrypt(aadhaarNumber) : null;

    const result = await query(
      `INSERT INTO students (user_id, student_id, hall_ticket_number, department_id, semester,
        year_of_admission, date_of_birth, gender, address, guardian_name, guardian_phone,
        blood_group, aadhaar_encrypted)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [userId, studentId, hallTicket, departmentId, semester, yearOfAdmission,
       dateOfBirth || null, gender || null, address || null, guardianName || null,
       guardianPhone || null, bloodGroup || null, aadhaarEncrypted]
    );

    await logAction({
      userId: req.user.id, userEmail: req.user.email,
      action: 'STUDENT_CREATED', resourceType: 'student',
      resourceId: result.insertId, details: { studentId, hallTicket },
      ipAddress: req.ip, status: 'success',
    });

    const [student] = await query(
      `SELECT s.*, u.email, u.first_name, u.last_name, d.name as department_name
       FROM students s JOIN users u ON s.user_id = u.id JOIN departments d ON s.department_id = d.id
       WHERE s.id = ?`,
      [result.insertId]
    );

    return sendSuccess(res, student, 'Student created successfully.', 201);
  } catch (error) {
    console.error('Create student error:', error);
    return sendError(res, 'Failed to create student.', 500);
  }
};

/**
 * PUT /api/students/:id
 */
exports.updateStudent = async (req, res) => {
  const { departmentId, semester, address, guardianName, guardianPhone, bloodGroup, isActive } = req.body;
  const studentDbId = req.params.id;

  try {
    const [student] = await query('SELECT id FROM students WHERE id = ?', [studentDbId]);
    if (!student) return sendError(res, 'Student not found.', 404);

    const updateFields = [];
    const params = [];

    if (departmentId !== undefined) { updateFields.push('department_id = ?'); params.push(departmentId); }
    if (semester !== undefined) { updateFields.push('semester = ?'); params.push(semester); }
    if (address !== undefined) { updateFields.push('address = ?'); params.push(address); }
    if (guardianName !== undefined) { updateFields.push('guardian_name = ?'); params.push(guardianName); }
    if (guardianPhone !== undefined) { updateFields.push('guardian_phone = ?'); params.push(guardianPhone); }
    if (bloodGroup !== undefined) { updateFields.push('blood_group = ?'); params.push(bloodGroup); }
    if (isActive !== undefined) { updateFields.push('is_active = ?'); params.push(isActive ? 1 : 0); }

    if (updateFields.length === 0) return sendError(res, 'No fields to update.', 400);

    params.push(studentDbId);
    await query(`UPDATE students SET ${updateFields.join(', ')} WHERE id = ?`, params);

    await logAction({
      userId: req.user.id, userEmail: req.user.email,
      action: 'STUDENT_UPDATED', resourceType: 'student',
      resourceId: studentDbId, ipAddress: req.ip, status: 'success',
    });

    const [updated] = await query(
      `SELECT s.*, u.email, u.first_name, u.last_name, d.name as department_name
       FROM students s JOIN users u ON s.user_id = u.id JOIN departments d ON s.department_id = d.id
       WHERE s.id = ?`,
      [studentDbId]
    );

    return sendSuccess(res, updated, 'Student updated successfully');
  } catch (error) {
    return sendError(res, 'Failed to update student.', 500);
  }
};

/**
 * DELETE /api/students/:id
 */
exports.deleteStudent = async (req, res) => {
  try {
    const [student] = await query('SELECT id, student_id FROM students WHERE id = ?', [req.params.id]);
    if (!student) return sendError(res, 'Student not found.', 404);

    await query('UPDATE students SET is_active = FALSE WHERE id = ?', [req.params.id]);

    await logAction({
      userId: req.user.id, userEmail: req.user.email,
      action: 'STUDENT_DELETED', resourceType: 'student',
      resourceId: req.params.id, details: { studentId: student.student_id },
      ipAddress: req.ip, status: 'success',
    });

    return sendSuccess(res, null, 'Student deactivated successfully.');
  } catch (error) {
    return sendError(res, 'Failed to delete student.', 500);
  }
};

/**
 * POST /api/students/bulk-upload
 * Bulk upload students from CSV
 */
exports.bulkUploadStudents = async (req, res) => {
  if (!req.file) return sendError(res, 'CSV file is required.', 400);

  try {
    const csvContent = req.file.buffer.toString('utf-8');
    
    let records;
    try {
      records = parse(csvContent, {
        columns: true,
        skip_empty_lines: true,
        trim: true,
      });
    } catch (parseError) {
      return sendError(res, 'Invalid CSV format.', 400);
    }

    if (records.length === 0) return sendError(res, 'CSV file is empty.', 400);
    if (records.length > 500) return sendError(res, 'Maximum 500 students per upload.', 400);

    const results = { success: 0, failed: 0, errors: [] };

    for (let i = 0; i < records.length; i++) {
      const row = records[i];
      const rowNum = i + 2; // Account for header row

      try {
        // Validate required fields
        if (!row.email || !row.first_name || !row.last_name || !row.student_id || !row.department_code || !row.semester) {
          results.failed++;
          results.errors.push({ row: rowNum, error: 'Missing required fields' });
          continue;
        }

        // Get department
        const [dept] = await query('SELECT id, code FROM departments WHERE code = ?', [row.department_code]);
        if (!dept) {
          results.failed++;
          results.errors.push({ row: rowNum, error: `Department code '${row.department_code}' not found` });
          continue;
        }

        await transaction(async (conn) => {
          // Create user account
          const hashedPwd = await bcrypt.hash('Welcome@123', 10);
          const userUuid = uuidv4();
          
          const [existingUser] = await query('SELECT id FROM users WHERE email = ?', [row.email.toLowerCase()]);
          
          let userId;
          if (existingUser) {
            userId = existingUser.id;
          } else {
            const [userResult] = await conn.execute(
              `INSERT INTO users (uuid, email, password, role, first_name, last_name, phone, is_email_verified)
               VALUES (?, ?, ?, 'student', ?, ?, ?, TRUE)`,
              [userUuid, row.email.toLowerCase(), hashedPwd, row.first_name, row.last_name, row.phone || null]
            );
            userId = userResult.insertId;
          }

          // Check duplicate student ID
          const [existingStudent] = await query('SELECT id FROM students WHERE student_id = ?', [row.student_id]);
          if (existingStudent) {
            throw new Error(`Student ID '${row.student_id}' already exists`);
          }

          // Generate hall ticket
          const year = row.year_of_admission || new Date().getFullYear();
          const [{ count }] = await query('SELECT COUNT(*) as count FROM students WHERE department_id = ?', [dept.id]);
          const hallTicket = row.hall_ticket || generateHallTicket(dept.code, year, count + 1);

          await conn.execute(
            `INSERT INTO students (user_id, student_id, hall_ticket_number, department_id, semester, year_of_admission, gender)
             VALUES (?, ?, ?, ?, ?, ?, ?)`,
            [userId, row.student_id, hallTicket, dept.id, parseInt(row.semester), parseInt(year), row.gender || null]
          );
        });

        results.success++;
      } catch (rowError) {
        results.failed++;
        results.errors.push({ row: rowNum, error: rowError.message });
      }
    }

    await logAction({
      userId: req.user.id, userEmail: req.user.email,
      action: 'BULK_UPLOAD_STUDENTS', resourceType: 'student',
      details: results, ipAddress: req.ip, status: 'success',
    });

    return sendSuccess(res, results, `Upload complete: ${results.success} succeeded, ${results.failed} failed.`);
  } catch (error) {
    console.error('Bulk upload error:', error);
    return sendError(res, 'Bulk upload failed.', 500);
  }
};

/**
 * GET /api/departments
 */
exports.getDepartments = async (req, res) => {
  try {
    const departments = await query('SELECT * FROM departments WHERE is_active = TRUE ORDER BY name');
    return sendSuccess(res, departments, 'Departments retrieved');
  } catch (error) {
    return sendError(res, 'Failed to retrieve departments.', 500);
  }
};
