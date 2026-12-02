const express = require('express');
const settingsController = require('../controllers/settings.controller');
const { requireAuth } = require('../middleware/auth.middleware');

const router = express.Router();

router.get('/', requireAuth(), settingsController.getSettings);
router.put('/', requireAuth('admin'), settingsController.updateSettings);

module.exports = router;
