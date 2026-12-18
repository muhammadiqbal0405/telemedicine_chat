const prisma = require('../config/prisma');

async function findById(id) {
  return prisma.conversation.findUnique({
    where: { id },
    include: {
      consultation: {
        select: {
          id: true,
          status: true,
          chiefComplaint: true,
          scheduledAt: true,
          chatMode: true,
          experimentId: true,
        },
      },
      doctor: {
        select: { id: true, name: true, email: true, specialization: true },
      },
      patient: {
        select: { id: true, name: true, email: true },
      },
      experiment: {
        select: { id: true, name: true, chatMode: true, scenarioType: true, isDemo: true },
      },
    },
  });
}

async function listForUser(user) {
  const where =
    user.role === 'admin'
      ? {}
      : user.role === 'doctor'
      ? { doctorId: user.id }
      : { patientId: user.id };

  return prisma.conversation.findMany({
    where,
    include: {
      consultation: {
        select: { id: true, status: true, chiefComplaint: true, scheduledAt: true, chatMode: true },
      },
      doctor: { select: { id: true, name: true, specialization: true } },
      patient: { select: { id: true, name: true } },
      messages: {
        orderBy: { sequenceNumber: 'desc' },
        take: 1,
      },
    },
    orderBy: { updatedAt: 'desc' },
  });
}

module.exports = {
  findById,
  listForUser,
};
