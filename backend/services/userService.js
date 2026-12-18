const userRepository = require('../repositories/userRepository');
const authService = require('./authService');

async function listUsers(filters) {
  return userRepository.listUsers(filters);
}

async function listDoctors({ search, onlyActive = true } = {}) {
  return userRepository.listUsers({
    role: 'doctor',
    isActive: onlyActive ? true : undefined,
    search,
  });
}

async function getUserById(id) {
  const user = await userRepository.findById(id);
  if (!user) {
    const err = new Error('Pengguna tidak ditemukan.');
    err.statusCode = 404;
    throw err;
  }
  return user;
}

async function createUserByAdmin(payload) {
  const existing = await userRepository.findByEmail(payload.email);
  if (existing) {
    const err = new Error('Email sudah digunakan.');
    err.statusCode = 409;
    throw err;
  }

  const passwordHash = await authService.hashPassword(payload.password);

  return userRepository.createUser({
    name: payload.name.trim(),
    email: payload.email.toLowerCase().trim(),
    passwordHash,
    role: payload.role,
    isActive: payload.isActive !== undefined ? Boolean(payload.isActive) : true,
    specialization: payload.specialization || null,
    strNumber: payload.strNumber || null,
    bio: payload.bio || null,
    phone: payload.phone || null,
    gender: payload.gender || null,
    dateOfBirth: payload.dateOfBirth ? new Date(payload.dateOfBirth) : null,
  });
}

async function updateUserByAdmin(id, payload) {
  await getUserById(id);
  const updateData = {};
  const allowedFields = ['name', 'role', 'isActive', 'specialization', 'strNumber', 'bio', 'phone', 'gender'];
  for (const field of allowedFields) {
    if (payload[field] !== undefined) {
      updateData[field] = payload[field];
    }
  }
  if (payload.dateOfBirth !== undefined) {
    updateData.dateOfBirth = payload.dateOfBirth ? new Date(payload.dateOfBirth) : null;
  }
  if (payload.password) {
    updateData.passwordHash = await authService.hashPassword(payload.password);
  }
  return userRepository.updateUser(id, updateData);
}

async function updateOwnProfile(userId, role, payload) {
  await getUserById(userId);
  const updateData = {};
  const allowedFields =
    role === 'doctor'
      ? ['name', 'phone', 'gender', 'specialization', 'strNumber', 'bio']
      : ['name', 'phone', 'gender'];

  for (const field of allowedFields) {
    if (payload[field] !== undefined) {
      updateData[field] = payload[field];
    }
  }
  if (payload.dateOfBirth !== undefined) {
    updateData.dateOfBirth = payload.dateOfBirth ? new Date(payload.dateOfBirth) : null;
  }
  return userRepository.updateUser(userId, updateData);
}

async function listPatientsForDoctor(doctorId) {
  return userRepository.listPatientsForDoctor(doctorId);
}

module.exports = {
  listUsers,
  listDoctors,
  getUserById,
  createUserByAdmin,
  updateUserByAdmin,
  updateOwnProfile,
  listPatientsForDoctor,
};
