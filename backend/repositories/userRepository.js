const prisma = require('../config/prisma');

const PUBLIC_USER_SELECT = {
  id: true,
  name: true,
  email: true,
  role: true,
  isActive: true,
  specialization: true,
  strNumber: true,
  bio: true,
  phone: true,
  gender: true,
  dateOfBirth: true,
  createdAt: true,
  updatedAt: true,
};

async function findByEmail(email) {
  return prisma.user.findUnique({ where: { email: email.toLowerCase().trim() } });
}

async function findById(id) {
  return prisma.user.findUnique({
    where: { id },
    select: PUBLIC_USER_SELECT,
  });
}

async function createUser(data) {
  return prisma.user.create({
    data: {
      ...data,
      email: data.email.toLowerCase().trim(),
    },
    select: PUBLIC_USER_SELECT,
  });
}

async function updateUser(id, data) {
  return prisma.user.update({
    where: { id },
    data,
    select: PUBLIC_USER_SELECT,
  });
}

async function listUsers({ role, isActive, search } = {}) {
  const where = {};
  if (role) where.role = role;
  if (typeof isActive === 'boolean') where.isActive = isActive;
  if (search) {
    where.OR = [
      { name: { contains: search, mode: 'insensitive' } },
      { email: { contains: search, mode: 'insensitive' } },
      { specialization: { contains: search, mode: 'insensitive' } },
    ];
  }

  return prisma.user.findMany({
    where,
    select: PUBLIC_USER_SELECT,
    orderBy: { createdAt: 'desc' },
  });
}

async function listPatientsForDoctor(doctorId) {
  return prisma.user.findMany({
    where: {
      role: 'patient',
      patientConsultations: {
        some: { doctorId },
      },
    },
    select: {
      ...PUBLIC_USER_SELECT,
      patientConsultations: {
        where: { doctorId },
        orderBy: { scheduledAt: 'desc' },
        take: 1,
        select: { id: true, status: true, scheduledAt: true, chatMode: true },
      },
    },
    orderBy: { name: 'asc' },
  });
}

module.exports = {
  PUBLIC_USER_SELECT,
  findByEmail,
  findById,
  createUser,
  updateUser,
  listUsers,
  listPatientsForDoctor,
};
