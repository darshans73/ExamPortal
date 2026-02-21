-- ============================================================
-- SECURE EXAMINATION DATA MANAGEMENT PORTAL
-- Database Schema - MySQL
-- ============================================================

CREATE DATABASE IF NOT EXISTS exam_portal CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE exam_portal;

-- ============================================================
-- TABLE: users
-- Stores all system users (Admin, Faculty, Student)
-- ============================================================
CREATE TABLE IF NOT EXISTS users (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  uuid VARCHAR(36) NOT NULL UNIQUE,
  email VARCHAR(255) NOT NULL UNIQUE,
  password VARCHAR(255) NOT NULL,
  role ENUM('admin', 'faculty', 'student') NOT NULL DEFAULT 'student',
  first_name VARCHAR(100) NOT NULL,
  last_name VARCHAR(100) NOT NULL,
  phone VARCHAR(20),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  is_email_verified BOOLEAN NOT NULL DEFAULT FALSE,
  otp_code VARCHAR(6),
  otp_expires_at TIMESTAMP NULL,
  last_login TIMESTAMP NULL,
  password_changed_at TIMESTAMP NULL,
  failed_login_attempts INT UNSIGNED DEFAULT 0,
  locked_until TIMESTAMP NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  created_by INT UNSIGNED,
  FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL,
  INDEX idx_email (email),
  INDEX idx_role (role),
  INDEX idx_uuid (uuid),
  INDEX idx_is_active (is_active)
) ENGINE=InnoDB;

-- ============================================================
-- TABLE: departments
-- Academic departments/faculties
-- ============================================================
CREATE TABLE IF NOT EXISTS departments (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(150) NOT NULL UNIQUE,
  code VARCHAR(20) NOT NULL UNIQUE,
  description TEXT,
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_code (code)
) ENGINE=InnoDB;

-- ============================================================
-- TABLE: students
-- Extended student profile data
-- ============================================================
CREATE TABLE IF NOT EXISTS students (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id INT UNSIGNED NOT NULL UNIQUE,
  student_id VARCHAR(30) NOT NULL UNIQUE,
  hall_ticket_number VARCHAR(30) UNIQUE,
  department_id INT UNSIGNED NOT NULL,
  semester TINYINT UNSIGNED NOT NULL CHECK (semester BETWEEN 1 AND 12),
  year_of_admission YEAR NOT NULL,
  date_of_birth DATE,
  gender ENUM('male', 'female', 'other'),
  address TEXT,
  guardian_name VARCHAR(100),
  guardian_phone VARCHAR(20),
  -- Encrypted sensitive fields (stored as base64)
  aadhaar_encrypted VARCHAR(255),
  blood_group VARCHAR(5),
  photo_url VARCHAR(500),
  cgpa DECIMAL(4,2) DEFAULT 0.00,
  total_credits INT UNSIGNED DEFAULT 0,
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (department_id) REFERENCES departments(id),
  INDEX idx_student_id (student_id),
  INDEX idx_hall_ticket (hall_ticket_number),
  INDEX idx_department (department_id),
  INDEX idx_semester (semester)
) ENGINE=InnoDB;

-- ============================================================
-- TABLE: subjects
-- Courses/Subjects in the curriculum
-- ============================================================
CREATE TABLE IF NOT EXISTS subjects (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  code VARCHAR(20) NOT NULL UNIQUE,
  name VARCHAR(200) NOT NULL,
  department_id INT UNSIGNED NOT NULL,
  credits TINYINT UNSIGNED NOT NULL DEFAULT 3,
  max_marks SMALLINT UNSIGNED NOT NULL DEFAULT 100,
  pass_marks SMALLINT UNSIGNED NOT NULL DEFAULT 40,
  type ENUM('theory', 'practical', 'project') DEFAULT 'theory',
  semester TINYINT UNSIGNED NOT NULL,
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (department_id) REFERENCES departments(id),
  INDEX idx_code (code),
  INDEX idx_department (department_id),
  INDEX idx_semester (semester)
) ENGINE=InnoDB;

-- ============================================================
-- TABLE: exams
-- Examination schedules
-- ============================================================
CREATE TABLE IF NOT EXISTS exams (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  uuid VARCHAR(36) NOT NULL UNIQUE,
  title VARCHAR(255) NOT NULL,
  exam_type ENUM('internal', 'midterm', 'final', 'supplementary', 'practical') NOT NULL,
  department_id INT UNSIGNED NOT NULL,
  semester TINYINT UNSIGNED NOT NULL,
  academic_year VARCHAR(10) NOT NULL,
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  status ENUM('draft', 'scheduled', 'ongoing', 'completed', 'cancelled') DEFAULT 'draft',
  description TEXT,
  created_by INT UNSIGNED NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (department_id) REFERENCES departments(id),
  FOREIGN KEY (created_by) REFERENCES users(id),
  INDEX idx_uuid (uuid),
  INDEX idx_status (status),
  INDEX idx_department_semester (department_id, semester),
  INDEX idx_academic_year (academic_year)
) ENGINE=InnoDB;

-- ============================================================
-- TABLE: exam_schedules
-- Individual exam slots per subject
-- ============================================================
CREATE TABLE IF NOT EXISTS exam_schedules (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  exam_id INT UNSIGNED NOT NULL,
  subject_id INT UNSIGNED NOT NULL,
  exam_date DATE NOT NULL,
  start_time TIME NOT NULL,
  end_time TIME NOT NULL,
  room VARCHAR(50),
  max_marks SMALLINT UNSIGNED NOT NULL DEFAULT 100,
  pass_marks SMALLINT UNSIGNED NOT NULL DEFAULT 40,
  faculty_id INT UNSIGNED,
  status ENUM('scheduled','ongoing','completed','cancelled') DEFAULT 'scheduled',
  marks_locked BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (exam_id) REFERENCES exams(id) ON DELETE CASCADE,
  FOREIGN KEY (subject_id) REFERENCES subjects(id),
  FOREIGN KEY (faculty_id) REFERENCES users(id),
  UNIQUE KEY unique_exam_subject (exam_id, subject_id),
  INDEX idx_exam_date (exam_date),
  INDEX idx_faculty (faculty_id)
) ENGINE=InnoDB;

-- ============================================================
-- TABLE: marks
-- Student marks per subject per exam
-- ============================================================
CREATE TABLE IF NOT EXISTS marks (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  exam_schedule_id INT UNSIGNED NOT NULL,
  student_id INT UNSIGNED NOT NULL,
  marks_obtained DECIMAL(6,2) NOT NULL DEFAULT 0,
  is_absent BOOLEAN DEFAULT FALSE,
  is_malpractice BOOLEAN DEFAULT FALSE,
  remarks TEXT,
  entered_by INT UNSIGNED NOT NULL,
  is_finalized BOOLEAN DEFAULT FALSE,
  finalized_at TIMESTAMP NULL,
  finalized_by INT UNSIGNED,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (exam_schedule_id) REFERENCES exam_schedules(id) ON DELETE CASCADE,
  FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE,
  FOREIGN KEY (entered_by) REFERENCES users(id),
  FOREIGN KEY (finalized_by) REFERENCES users(id),
  UNIQUE KEY unique_student_schedule (exam_schedule_id, student_id),
  INDEX idx_student (student_id),
  INDEX idx_exam_schedule (exam_schedule_id),
  INDEX idx_is_finalized (is_finalized)
) ENGINE=InnoDB;

-- ============================================================
-- TABLE: results
-- Processed results per exam per student
-- ============================================================
CREATE TABLE IF NOT EXISTS results (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  uuid VARCHAR(36) NOT NULL UNIQUE,
  exam_id INT UNSIGNED NOT NULL,
  student_id INT UNSIGNED NOT NULL,
  total_marks_obtained DECIMAL(8,2) NOT NULL DEFAULT 0,
  total_max_marks DECIMAL(8,2) NOT NULL DEFAULT 0,
  percentage DECIMAL(5,2) NOT NULL DEFAULT 0,
  grade VARCHAR(5),
  grade_points DECIMAL(4,2) DEFAULT 0,
  gpa DECIMAL(4,2) DEFAULT 0,
  cgpa DECIMAL(4,2) DEFAULT 0,
  status ENUM('pass','fail','absent','malpractice') NOT NULL DEFAULT 'fail',
  is_published BOOLEAN DEFAULT FALSE,
  published_at TIMESTAMP NULL,
  published_by INT UNSIGNED,
  qr_code TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (exam_id) REFERENCES exams(id) ON DELETE CASCADE,
  FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE,
  FOREIGN KEY (published_by) REFERENCES users(id),
  UNIQUE KEY unique_student_exam (exam_id, student_id),
  INDEX idx_uuid (uuid),
  INDEX idx_student (student_id),
  INDEX idx_exam (exam_id),
  INDEX idx_status (status),
  INDEX idx_is_published (is_published)
) ENGINE=InnoDB;

-- ============================================================
-- TABLE: audit_logs
-- Security audit trail for critical actions
-- ============================================================
CREATE TABLE IF NOT EXISTS audit_logs (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id INT UNSIGNED,
  user_email VARCHAR(255),
  action VARCHAR(100) NOT NULL,
  resource_type VARCHAR(50) NOT NULL,
  resource_id VARCHAR(50),
  details JSON,
  ip_address VARCHAR(45),
  user_agent TEXT,
  status ENUM('success','failure','warning') DEFAULT 'success',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL,
  INDEX idx_user (user_id),
  INDEX idx_action (action),
  INDEX idx_resource (resource_type, resource_id),
  INDEX idx_created_at (created_at),
  INDEX idx_status (status)
) ENGINE=InnoDB;

-- ============================================================
-- TABLE: refresh_tokens
-- JWT refresh token management
-- ============================================================
CREATE TABLE IF NOT EXISTS refresh_tokens (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id INT UNSIGNED NOT NULL,
  token VARCHAR(500) NOT NULL UNIQUE,
  expires_at TIMESTAMP NOT NULL,
  is_revoked BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_user (user_id),
  INDEX idx_token (token(255)),
  INDEX idx_expires (expires_at)
) ENGINE=InnoDB;

-- ============================================================
-- STORED PROCEDURE: Calculate Results
-- ============================================================
DELIMITER //
CREATE PROCEDURE IF NOT EXISTS calculate_results(IN p_exam_id INT UNSIGNED)
BEGIN
  DECLARE done INT DEFAULT FALSE;
  DECLARE v_student_id INT UNSIGNED;
  DECLARE v_total_obtained DECIMAL(8,2);
  DECLARE v_total_max DECIMAL(8,2);
  DECLARE v_percentage DECIMAL(5,2);
  DECLARE v_grade VARCHAR(5);
  DECLARE v_grade_points DECIMAL(4,2);
  DECLARE v_status VARCHAR(20);
  DECLARE v_uuid VARCHAR(36);
  
  DECLARE student_cursor CURSOR FOR
    SELECT DISTINCT m.student_id
    FROM marks m
    JOIN exam_schedules es ON m.exam_schedule_id = es.id
    WHERE es.exam_id = p_exam_id AND m.is_finalized = TRUE;
    
  DECLARE CONTINUE HANDLER FOR NOT FOUND SET done = TRUE;
  
  OPEN student_cursor;
  
  read_loop: LOOP
    FETCH student_cursor INTO v_student_id;
    IF done THEN LEAVE read_loop; END IF;
    
    -- Calculate totals
    SELECT 
      SUM(m.marks_obtained), 
      SUM(es.max_marks)
    INTO v_total_obtained, v_total_max
    FROM marks m
    JOIN exam_schedules es ON m.exam_schedule_id = es.id
    WHERE es.exam_id = p_exam_id 
      AND m.student_id = v_student_id
      AND m.is_finalized = TRUE
      AND m.is_absent = FALSE;
    
    SET v_percentage = IF(v_total_max > 0, (v_total_obtained / v_total_max) * 100, 0);
    
    -- Grade calculation (10-point scale)
    CASE
      WHEN v_percentage >= 90 THEN SET v_grade = 'O', v_grade_points = 10.0;
      WHEN v_percentage >= 80 THEN SET v_grade = 'A+', v_grade_points = 9.0;
      WHEN v_percentage >= 70 THEN SET v_grade = 'A', v_grade_points = 8.0;
      WHEN v_percentage >= 60 THEN SET v_grade = 'B+', v_grade_points = 7.0;
      WHEN v_percentage >= 50 THEN SET v_grade = 'B', v_grade_points = 6.0;
      WHEN v_percentage >= 40 THEN SET v_grade = 'C', v_grade_points = 5.0;
      ELSE SET v_grade = 'F', v_grade_points = 0.0;
    END CASE;
    
    SET v_status = IF(v_percentage >= 40, 'pass', 'fail');
    SET v_uuid = UUID();
    
    INSERT INTO results (uuid, exam_id, student_id, total_marks_obtained, total_max_marks, 
                         percentage, grade, grade_points, gpa, status)
    VALUES (v_uuid, p_exam_id, v_student_id, v_total_obtained, v_total_max, 
            v_percentage, v_grade, v_grade_points, v_grade_points, v_status)
    ON DUPLICATE KEY UPDATE
      total_marks_obtained = v_total_obtained,
      total_max_marks = v_total_max,
      percentage = v_percentage,
      grade = v_grade,
      grade_points = v_grade_points,
      gpa = v_grade_points,
      status = v_status,
      updated_at = CURRENT_TIMESTAMP;
      
  END LOOP;
  
  CLOSE student_cursor;
END //
DELIMITER ;

-- ============================================================
-- SAMPLE DATA: Departments
-- ============================================================
INSERT IGNORE INTO departments (name, code, description) VALUES
('Computer Science & Engineering', 'CSE', 'Department of Computer Science and Engineering'),
('Electronics & Communication Engineering', 'ECE', 'Department of Electronics and Communication'),
('Mechanical Engineering', 'MECH', 'Department of Mechanical Engineering'),
('Civil Engineering', 'CIVIL', 'Department of Civil Engineering'),
('Information Technology', 'IT', 'Department of Information Technology'),
('Business Administration', 'MBA', 'Department of Business Administration');

-- ============================================================
-- SAMPLE DATA: Subjects
-- ============================================================
INSERT IGNORE INTO subjects (code, name, department_id, credits, max_marks, pass_marks, type, semester) VALUES
('CSE101', 'Programming Fundamentals', 1, 4, 100, 40, 'theory', 1),
('CSE102', 'Digital Logic & Design', 1, 3, 100, 40, 'theory', 1),
('CSE201', 'Data Structures', 1, 4, 100, 40, 'theory', 2),
('CSE202', 'Database Management Systems', 1, 4, 100, 40, 'theory', 3),
('CSE301', 'Operating Systems', 1, 4, 100, 40, 'theory', 4),
('CSE302', 'Computer Networks', 1, 3, 100, 40, 'theory', 5),
('CSE401', 'Machine Learning', 1, 3, 100, 40, 'theory', 6),
('CSE-P101', 'Programming Lab', 1, 2, 50, 20, 'practical', 1),
('ECE101', 'Circuit Theory', 2, 4, 100, 40, 'theory', 1),
('ECE201', 'Electronic Devices', 2, 4, 100, 40, 'theory', 2),
('MECH101', 'Engineering Mechanics', 3, 4, 100, 40, 'theory', 1),
('IT101', 'Web Technologies', 5, 4, 100, 40, 'theory', 1);

-- ============================================================
-- NOTE: Admin user is created via the seed script
-- ============================================================
