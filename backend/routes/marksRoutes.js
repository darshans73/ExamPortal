/**
 * Marks & Results Routes
 */
const express = require('express');
const router = express.Router();
const marksController = require('../controllers/marksController');
const { authenticate, authorize } = require('../middleware/auth');

// ---- PUBLIC ROUTES (no auth required) ----
// Verify result via QR/UUID (public)
router.get('/results/verify/:uuid', marksController.verifyResult);

// ---- PROTECTED ROUTES ----
router.use(authenticate);

// ---- MARKS ----
// Get marks entry view for a schedule
router.get('/schedule/:scheduleId', authorize('admin', 'faculty'), marksController.getMarksEntry);
// Submit marks
router.post('/schedule/:scheduleId', authorize('admin', 'faculty'), marksController.submitMarks);
// Finalize marks (lock editing)
router.post('/schedule/:scheduleId/finalize', authorize('admin', 'faculty'), marksController.finalizeMarks);

// ---- RESULTS ----
// Calculate results for an exam
router.post('/results/calculate/:examId', authorize('admin'), marksController.calculateResults);
// Publish results
router.post('/results/publish/:examId', authorize('admin'), marksController.publishResults);
// Get all results for exam (admin/faculty)
router.get('/results/exam/:examId', authorize('admin', 'faculty'), marksController.getExamResults);
// Student: view own results
router.get('/results/my-results', authorize('student'), marksController.getMyResults);

module.exports = router;
