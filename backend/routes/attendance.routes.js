const express = require('express');
const attendanceController = require('../controllers/attendance.controller');
const { requireAuth } = require('../middleware/auth.middleware');

const router = express.Router();

router.get('/me', requireAuth(), attendanceController.getMyAttendance);
router.post('/', requireAuth(), attendanceController.markAttendance);

router.get('/stats', requireAuth('admin'), attendanceController.getStats);
router.get('/', requireAuth('admin'), attendanceController.listAllAttendance);

module.exports = router;
