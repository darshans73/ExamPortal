/**
 * Student Management Routes
 */
const express = require('express');
const router = express.Router();
const multer = require('multer');
const studentController = require('../controllers/studentController');
const { authenticate, authorize } = require('../middleware/auth');

// Memory storage for CSV uploads
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB
  fileFilter: (req, file, cb) => {
    if (file.mimetype === 'text/csv' || file.originalname.endsWith('.csv')) {
      cb(null, true);
    } else {
      cb(new Error('Only CSV files are allowed'), false);
    }
  },
});

router.use(authenticate);

// @route   GET /api/students/departments
// @desc    Get all departments
// @access  All authenticated
router.get('/departments', studentController.getDepartments);

// @route   GET /api/students/my-profile
// @desc    Student views own profile
// @access  Student
router.get('/my-profile', authorize('student'), studentController.getMyProfile);

// @route   GET /api/students
// @desc    Get all students
// @access  Admin, Faculty
router.get('/', authorize('admin', 'faculty'), studentController.getAllStudents);

// @route   GET /api/students/:id
// @desc    Get student by ID
// @access  Admin, Faculty
router.get('/:id', authorize('admin', 'faculty'), studentController.getStudentById);

// @route   POST /api/students
// @desc    Create student
// @access  Admin only
router.post('/', authorize('admin'), studentController.createStudent);

// @route   PUT /api/students/:id
// @desc    Update student
// @access  Admin only
router.put('/:id', authorize('admin'), studentController.updateStudent);

// @route   DELETE /api/students/:id
// @desc    Delete student
// @access  Admin only
router.delete('/:id', authorize('admin'), studentController.deleteStudent);

// @route   POST /api/students/bulk-upload
// @desc    Bulk upload students from CSV
// @access  Admin only
router.post('/bulk-upload', authorize('admin'), upload.single('file'), studentController.bulkUploadStudents);

module.exports = router;
