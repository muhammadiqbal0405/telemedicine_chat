const prisma = require('../config/prisma');

async function createSchedule(data) {
  return prisma.doctorSchedule.create({
    data,
    include: {
      doctor: {
        select: { id: true, name: true, specialization: true },
      },
    },
  });
}

async function findById(id) {
  return prisma.doctorSchedule.findUnique({
    where: { id },
    include: {
      doctor: {
        select: { id: true, name: true, specialization: true, strNumber: true },
      },
      consultation: {
        select: { id: true, status: true, patientId: true },
      },
    },
  });
}

async function listSchedules({ doctorId, onlyAvailable, fromDate } = {}) {
  const where = {};
  if (doctorId) where.doctorId = doctorId;
  if (onlyAvailable) {
    where.isAvailable = true;
    where.isBooked = false;
  }
  if (fromDate) {
    where.scheduleDate = { gte: new Date(fromDate) };
  }

  return prisma.doctorSchedule.findMany({
    where,
    include: {
      doctor: {
        select: { id: true, name: true, specialization: true, strNumber: true },
      },
      consultation: {
        select: { id: true, status: true, patientId: true },
      },
    },
    orderBy: [{ scheduleDate: 'asc' }, { startTime: 'asc' }],
  });
}

async function updateSchedule(id, data) {
  return prisma.doctorSchedule.update({
    where: { id },
    data,
    include: {
      doctor: {
        select: { id: true, name: true, specialization: true },
      },
    },
  });
}

async function deleteSchedule(id) {
  return prisma.doctorSchedule.delete({ where: { id } });
}

module.exports = {
  createSchedule,
  findById,
  listSchedules,
  updateSchedule,
  deleteSchedule,
};
