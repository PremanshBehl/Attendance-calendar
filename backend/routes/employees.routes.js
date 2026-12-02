const express = require('express');
const employeesController = require('../controllers/employees.controller');
const { requireAuth } = require('../middleware/auth.middleware');

const router = express.Router();

router.use(requireAuth('admin'));

router.get('/', employeesController.listEmployees);
router.post('/', employeesController.createEmployee);
router.delete('/:id', employeesController.deleteEmployee);
router.put('/:id/password', employeesController.resetEmployeePassword);

module.exports = router;

