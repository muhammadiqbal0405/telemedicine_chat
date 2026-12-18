const express = require('express');
const authRoutes = require('./authRoutes');
const userRoutes = require('./userRoutes');
const doctorRoutes = require('./doctorRoutes');
const scheduleRoutes = require('./scheduleRoutes');
const consultationRoutes = require('./consultationRoutes');
const conversationRoutes = require('./conversationRoutes');
const medicalRecordRoutes = require('./medicalRecordRoutes');
const experimentRoutes = require('./experimentRoutes');
const systemRoutes = require('./systemRoutes');

const router = express.Router();

router.use('/auth', authRoutes);
router.use('/users', userRoutes);
router.use('/doctors', doctorRoutes);
router.use('/schedules', scheduleRoutes);
router.use('/consultations', consultationRoutes);
router.use('/conversations', conversationRoutes);
router.use('/medical-records', medicalRecordRoutes);
router.use('/experiments', experimentRoutes);
router.use('/', systemRoutes);

module.exports = router;
