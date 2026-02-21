/**
 * Examination & Marks Routes
 */
const express = require('express');
const router = express.Router();
const examController = require('../controllers/examController');
const marksController = require('../controllers/marksController');
const { authenticate, authorize } = require('../middleware/auth');

router.use(authenticate);

// ---- SUBJECTS ----
router.get('/subjects', examController.getSubjects);
router.post('/subjects', authorize('admin'), examController.createSubject);

// ---- EXAMS ----
router.get('/', examController.getAllExams);
router.get('/:id', examController.getExamById);
router.post('/', authorize('admin', 'faculty'), examController.createExam);
router.put('/:id', authorize('admin', 'faculty'), examController.updateExam);
router.delete('/:id', authorize('admin'), examController.deleteExam);

// ---- EXAM SCHEDULES ----
router.post('/:id/schedules', authorize('admin', 'faculty'), examController.addExamSchedule);

module.exports = router;
