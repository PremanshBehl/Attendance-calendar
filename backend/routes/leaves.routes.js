const express = require('express');
const leavesController = require('../controllers/leaves.controller');
const { requireAuth } = require('../middleware/auth.middleware');

const router = express.Router();

router.get('/me', requireAuth(), leavesController.listMyLeaves);
router.post('/', requireAuth(), leavesController.createLeave);

router.get('/', requireAuth('admin'), leavesController.listAllLeaves);
router.put('/:id/review', requireAuth('admin'), leavesController.reviewLeave);

module.exports = router;

