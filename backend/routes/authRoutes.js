const express = require('express');
const { z } = require('zod');
const authController = require('../controllers/authController');
const { authenticateJWT } = require('../middleware/authMiddleware');
const { validateBody } = require('../middleware/validateMiddleware');

const router = express.Router();

const registerSchema = z.object({
  name: z.string().min(2).max(120),
  email: z.string().email(),
  password: z.string().min(8).max(128),
  role: z.enum(['patient', 'doctor']).optional().default('patient'),
  phone: z.string().max(30).optional().nullable(),
  gender: z.enum(['male', 'female', 'other']).optional().nullable(),
  dateOfBirth: z.string().optional().nullable(),
  specialization: z.string().max(120).optional().nullable(),
  strNumber: z.string().max(60).optional().nullable(),
  bio: z.string().max(500).optional().nullable(),
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
  deviceId: z.string().max(120).optional().nullable(),
});

router.post('/register', validateBody(registerSchema), authController.register);
router.post('/login', validateBody(loginSchema), authController.login);
router.post('/refresh', authController.refresh);
router.post('/logout', authController.logout);
router.get('/me', authenticateJWT, authController.me);

module.exports = router;
