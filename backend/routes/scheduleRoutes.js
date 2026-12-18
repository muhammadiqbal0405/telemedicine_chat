const express = require('express');
const { z } = require('zod');
const scheduleController = require('../controllers/scheduleController');
const { authenticateJWT, requireRole } = require('../middleware/authMiddleware');
const { validateBody } = require('../middleware/validateMiddleware');

const router = express.Router();

const createScheduleSchema = z.object({
  doctorId: z.string().uuid().optional(),
  scheduleDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Format tanggal harus YYYY-MM-DD'),
  startTime: z.string().regex(/^\d{2}:\d{2}$/, 'Format jam mulai harus HH:MM'),
  endTime: z.string().regex(/^\d{2}:\d{2}$/, 'Format jam selesai harus HH:MM'),
  isAvailable: z.boolean().optional().default(true),
  notes: z.string().max(300).optional().nullable(),
});

const updateScheduleSchema = z.object({
  scheduleDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  startTime: z.string().regex(/^\d{2}:\d{2}$/).optional(),
  endTime: z.string().regex(/^\d{2}:\d{2}$/).optional(),
  isAvailable: z.boolean().optional(),
  notes: z.string().max(300).optional().nullable(),
});

router.use(authenticateJWT);

router.get('/', scheduleController.listSchedules);
router.post('/', requireRole('doctor', 'admin'), validateBody(createScheduleSchema), scheduleController.createSchedule);
router.patch('/:id', requireRole('doctor', 'admin'), validateBody(updateScheduleSchema), scheduleController.updateSchedule);
router.delete('/:id', requireRole('doctor', 'admin'), scheduleController.deleteSchedule);

module.exports = router;
