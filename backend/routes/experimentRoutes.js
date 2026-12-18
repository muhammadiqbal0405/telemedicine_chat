const express = require('express');
const { z } = require('zod');
const experimentController = require('../controllers/experimentController');
const { authenticateJWT, requireRole } = require('../middleware/authMiddleware');
const { validateBody } = require('../middleware/validateMiddleware');

const router = express.Router();

const createExperimentSchema = z.object({
  name: z.string().min(2).max(160),
  description: z.string().max(1000).optional().nullable(),
  chatMode: z.enum(['hybrid', 'websocket_only']),
  scenarioType: z.string().min(2).max(100).optional().default('manual_consultation'),
  disruptionType: z.string().max(100).optional().nullable(),
  isDemo: z.boolean().optional().default(false),
  config: z.record(z.any()).optional(),
});

const disruptionSchema = z.object({
  disruptionType: z.string().max(100).optional(),
  conversationId: z.string().uuid().optional().nullable(),
  eventType: z.enum(['connection_disconnected', 'server_restarted']).optional(),
});

const createLogSchema = z.object({
  experimentId: z.string().uuid().optional().nullable(),
  conversationId: z.string().uuid().optional().nullable(),
  messageId: z.string().max(120).optional().nullable(),
  sequenceNumber: z.number().int().optional().nullable(),
  eventType: z.string().min(2).max(80),
  chatMode: z.enum(['hybrid', 'websocket_only']),
  metadata: z.record(z.any()).optional(),
});

router.use(authenticateJWT);

// Allow authenticated users/simulator to record client-side research log events
router.post('/logs', validateBody(createLogSchema), experimentController.createLog);

// Research dashboard, experiment management, metrics, and exports (Admin only)
router.get('/metrics', requireRole('admin'), experimentController.getMetrics);
router.get('/logs', requireRole('admin'), experimentController.listLogs);
router.get('/', requireRole('admin'), experimentController.listExperiments);
router.post('/', requireRole('admin'), validateBody(createExperimentSchema), experimentController.createExperiment);
router.get('/:id', requireRole('admin'), experimentController.getExperimentDetail);
router.get('/:id/export', requireRole('admin'), experimentController.exportExperimentJson);
router.post('/:id/start', requireRole('admin'), experimentController.startExperiment);
router.post('/:id/disruption', requireRole('admin'), validateBody(disruptionSchema), experimentController.markDisruption);
router.post('/:id/complete', requireRole('admin'), experimentController.completeExperiment);

module.exports = router;
