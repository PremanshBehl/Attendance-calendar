const express = require('express');
const holidaysController = require('../controllers/holidays.controller');
const { requireAuth } = require('../middleware/auth.middleware');

const router = express.Router();

router.get('/', requireAuth(), holidaysController.listHolidays);
router.post('/', requireAuth('admin'), holidaysController.createHoliday);
router.delete('/:id', requireAuth('admin'), holidaysController.deleteHoliday);

module.exports = router;
