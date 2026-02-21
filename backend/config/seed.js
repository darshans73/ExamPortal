/**
 * Database Seeder Script
 * Run: node config/seed.js
 * Creates admin user and sample data for testing
 */
require('dotenv').config();
const bcrypt = require('bcryptjs');
const { v4: uuidv4 } = require('uuid');
const { query, testConnection } = require('./database');

const seedDatabase = async () => {
  console.log('🌱 Starting database seed...');
  await testConnection();

  try {
    // Create Admin User
    const adminPassword = await bcrypt.hash(process.env.ADMIN_PASSWORD || 'Admin@123456', 12);
    const adminUuid = uuidv4();
    
    await query(`
      INSERT IGNORE INTO users (uuid, email, password, role, first_name, last_name, is_email_verified, is_active)
      VALUES (?, ?, ?, 'admin', 'System', 'Administrator', TRUE, TRUE)
    `, [adminUuid, process.env.ADMIN_EMAIL || 'admin@examportal.com', adminPassword]);
    
    console.log('✅ Admin user created: admin@examportal.com / Admin@123456');

    // Create Faculty User
    const facultyPassword = await bcrypt.hash('Faculty@123', 12);
    const facultyUuid = uuidv4();
    await query(`
      INSERT IGNORE INTO users (uuid, email, password, role, first_name, last_name, is_email_verified, is_active)
      VALUES (?, ?, ?, 'faculty', 'Dr. Sarah', 'Johnson', TRUE, TRUE)
    `, [facultyUuid, 'faculty@examportal.com', facultyPassword]);
    
    // Get admin ID
    const [admin] = await query(`SELECT id FROM users WHERE email = ?`, ['admin@examportal.com']);

    // Create Faculty User 2
    const faculty2Uuid = uuidv4();
    await query(`
      INSERT IGNORE INTO users (uuid, email, password, role, first_name, last_name, is_email_verified, is_active)
      VALUES (?, ?, ?, 'faculty', 'Prof. Michael', 'Chen', TRUE, TRUE)
    `, [faculty2Uuid, 'faculty2@examportal.com', facultyPassword]);
    
    console.log('✅ Faculty users created');

    // Create Student Users
    const studentPassword = await bcrypt.hash('Student@123', 12);
    const studentData = [
      { uuid: uuidv4(), email: 'alice@examportal.com', first: 'Alice', last: 'Williams' },
      { uuid: uuidv4(), email: 'bob@examportal.com', first: 'Bob', last: 'Martinez' },
      { uuid: uuidv4(), email: 'carol@examportal.com', first: 'Carol', last: 'Davis' },
      { uuid: uuidv4(), email: 'david@examportal.com', first: 'David', last: 'Wilson' },
      { uuid: uuidv4(), email: 'emma@examportal.com', first: 'Emma', last: 'Brown' },
    ];

    for (const s of studentData) {
      await query(`
        INSERT IGNORE INTO users (uuid, email, password, role, first_name, last_name, is_email_verified, is_active)
        VALUES (?, ?, ?, 'student', ?, ?, TRUE, TRUE)
      `, [s.uuid, s.email, studentPassword, s.first, s.last]);
    }
    
    console.log('✅ Student users created');

    // Get department IDs
    const [cseDept] = await query(`SELECT id FROM departments WHERE code = 'CSE'`);
    const [eceDept] = await query(`SELECT id FROM departments WHERE code = 'ECE'`);

    // Get all student user IDs
    const students = await query(`SELECT id FROM users WHERE role = 'student' ORDER BY id`);

    // Create Student records
    const studentRecords = [
      { user_id: students[0].id, student_id: 'STU2024001', hall: 'HT24CSE001', dept: cseDept.id, sem: 3 },
      { user_id: students[1].id, student_id: 'STU2024002', hall: 'HT24CSE002', dept: cseDept.id, sem: 3 },
      { user_id: students[2].id, student_id: 'STU2024003', hall: 'HT24CSE003', dept: cseDept.id, sem: 3 },
      { user_id: students[3].id, student_id: 'STU2024004', hall: 'HT24ECE001', dept: eceDept.id, sem: 2 },
      { user_id: students[4].id, student_id: 'STU2024005', hall: 'HT24ECE002', dept: eceDept.id, sem: 2 },
    ];

    for (const sr of studentRecords) {
      await query(`
        INSERT IGNORE INTO students (user_id, student_id, hall_ticket_number, department_id, semester, year_of_admission)
        VALUES (?, ?, ?, ?, ?, 2024)
      `, [sr.user_id, sr.student_id, sr.hall, sr.dept, sr.sem]);
    }
    
    console.log('✅ Student records created');

    // Create Sample Exam
    const examUuid = uuidv4();
    await query(`
      INSERT IGNORE INTO exams (uuid, title, exam_type, department_id, semester, academic_year, start_date, end_date, status, created_by)
      VALUES (?, 'Mid Semester Examination 2024', 'midterm', ?, 3, '2024-25', '2024-10-15', '2024-10-25', 'completed', ?)
    `, [examUuid, cseDept.id, admin.id]);
    
    console.log('✅ Sample exam created');
    console.log('\n🎉 Database seeded successfully!');
    console.log('\n📋 Test Credentials:');
    console.log('   Admin:   admin@examportal.com  / Admin@123456');
    console.log('   Faculty: faculty@examportal.com / Faculty@123');
    console.log('   Student: alice@examportal.com  / Student@123');
    
    process.exit(0);
  } catch (error) {
    console.error('❌ Seed error:', error.message);
    process.exit(1);
  }
};

seedDatabase();
