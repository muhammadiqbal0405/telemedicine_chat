const express = require('express');
const { z } = require('zod');
const consultationController = require('../controllers/consultationController');
const { authenticateJWT, requireRole } = require('../middleware/authMiddleware');
const { validateBody } = require('../middleware/validateMiddleware');

const router = express.Router();

const bookConsultationSchema = z.object({
  scheduleId: z.string().uuid(),
  patientId: z.string().uuid().optional(),
  chiefComplaint: z.string().max(1000).optional().nullable(),
  chatMode: z.enum(['hybrid', 'websocket_only']).optional(),
  experimentId: z.string().uuid().optional().nullable(),
});

const directConsultationSchema = z.object({
  doctorId: z.string().uuid(),
  patientId: z.string().uuid(),
  chiefComplaint: z.string().max(1000).optional().nullable(),
  chatMode: z.enum(['hybrid', 'websocket_only']).optional(),
  experimentId: z.string().uuid().optional().nullable(),
});

const updateStatusSchema = z.object({
  status: z.enum(['scheduled', 'active', 'completed', 'cancelled']),
});

router.use(authenticateJWT);

router.get('/', consultationController.listConsultations);
router.post('/', requireRole('patient', 'admin'), validateBody(bookConsultationSchema), consultationController.bookConsultation);
router.post('/direct', requireRole('admin'), validateBody(directConsultationSchema), consultationController.createDirectConsultation);
router.get('/:id', consultationController.getConsultation);
router.patch('/:id/status', validateBody(updateStatusSchema), consultationController.updateStatus);

module.exports = router;
