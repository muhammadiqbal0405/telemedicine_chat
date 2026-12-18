const express = require('express');
const { z } = require('zod');
const userController = require('../controllers/userController');
const { authenticateJWT, requireRole } = require('../middleware/authMiddleware');
const { validateBody } = require('../middleware/validateMiddleware');

const router = express.Router();

const createUserSchema = z.object({
  name: z.string().min(2).max(120),
  email: z.string().email(),
  password: z.string().min(8).max(128),
  role: z.enum(['admin', 'doctor', 'patient']),
  isActive: z.boolean().optional().default(true),
  specialization: z.string().max(120).optional().nullable(),
  strNumber: z.string().max(60).optional().nullable(),
  bio: z.string().max(500).optional().nullable(),
  phone: z.string().max(30).optional().nullable(),
  gender: z.enum(['male', 'female', 'other']).optional().nullable(),
  dateOfBirth: z.string().optional().nullable(),
});

const updateUserSchema = z.object({
  name: z.string().min(2).max(120).optional(),
  role: z.enum(['admin', 'doctor', 'patient']).optional(),
  isActive: z.boolean().optional(),
  specialization: z.string().max(120).optional().nullable(),
  strNumber: z.string().max(60).optional().nullable(),
  bio: z.string().max(500).optional().nullable(),
  phone: z.string().max(30).optional().nullable(),
  gender: z.enum(['male', 'female', 'other']).optional().nullable(),
  dateOfBirth: z.string().optional().nullable(),
  password: z.string().min(8).max(128).optional(),
});

const updateProfileSchema = z.object({
  name: z.string().min(2).max(120).optional(),
  phone: z.string().max(30).optional().nullable(),
  gender: z.enum(['male', 'female', 'other']).optional().nullable(),
  dateOfBirth: z.string().optional().nullable(),
  specialization: z.string().max(120).optional().nullable(),
  strNumber: z.string().max(60).optional().nullable(),
  bio: z.string().max(500).optional().nullable(),
});

router.use(authenticateJWT);

router.put('/profile/me', validateBody(updateProfileSchema), userController.updateProfile);
router.get('/doctor/patients', requireRole('doctor'), userController.listMyPatients);

router.get('/', requireRole('admin'), userController.listUsers);
router.post('/', requireRole('admin'), validateBody(createUserSchema), userController.createUser);
router.get('/:id', requireRole('admin'), userController.getUser);
router.patch('/:id', requireRole('admin'), validateBody(updateUserSchema), userController.updateUser);

module.exports = router;
