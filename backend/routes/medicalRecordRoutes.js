const express = require('express');
const { z } = require('zod');
const medicalRecordController = require('../controllers/medicalRecordController');
const { authenticateJWT, requireRole } = require('../middleware/authMiddleware');
const { validateBody } = require('../middleware/validateMiddleware');

const router = express.Router();

const upsertRecordSchema = z.object({
  subjective: z.string().max(3000).optional().nullable(),
  objective: z.string().max(3000).optional().nullable(),
  diagnosis: z.string().min(2).max(1000),
  assessment: z.string().max(3000).optional().nullable(),
  plan: z.string().max(3000).optional().nullable(),
  notes: z.string().max(3000).optional().nullable(),
});

router.use(authenticateJWT);

router.get('/', medicalRecordController.listRecords);
router.get('/consultation/:consultationId', medicalRecordController.getByConsultation);
router.put(
  '/consultation/:consultationId',
  requireRole('doctor', 'admin'),
  validateBody(upsertRecordSchema),
  medicalRecordController.upsertByConsultation
);

module.exports = router;
