const express = require('express');
const doctorController = require('../controllers/doctorController');
const { authenticateJWT } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(authenticateJWT);

router.get('/', doctorController.listDoctors);
router.get('/:id', doctorController.getDoctorDetail);

module.exports = router;
