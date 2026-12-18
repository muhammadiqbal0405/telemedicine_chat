const express = require('express');
const { z } = require('zod');
const systemController = require('../controllers/systemController');
const { authenticateJWT, requireRole } = require('../middleware/authMiddleware');
const { validateBody } = require('../middleware/validateMiddleware');

const router = express.Router();

const updateSettingsSchema = z.object({
  defaultChatMode: z.enum(['hybrid', 'websocket_only']),
});

router.get('/health', systemController.healthCheck);
router.get('/system/settings', authenticateJWT, systemController.getSystemSettings);
router.put(
  '/system/settings',
  authenticateJWT,
  requireRole('admin'),
  validateBody(updateSettingsSchema),
  systemController.updateSystemSettings
);

module.exports = router;
