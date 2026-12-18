const prisma = require('../config/prisma');

const RECORD_INCLUDE = {
  consultation: {
    select: { id: true, scheduledAt: true, status: true, chatMode: true, chiefComplaint: true },
  },
  doctor: { select: { id: true, name: true, specialization: true, strNumber: true } },
  patient: { select: { id: true, name: true, gender: true, dateOfBirth: true } },
};

async function upsertByConsultation({
  consultationId,
  doctorId,
  patientId,
  subjective,
  objective,
  diagnosis,
  assessment,
  plan,
  notes,
}) {
  return prisma.medicalRecord.upsert({
    where: { consultationId },
    update: {
      subjective,
      objective,
      diagnosis,
      assessment,
      plan,
      notes,
    },
    create: {
      consultationId,
      doctorId,
      patientId,
      subjective,
      objective,
      diagnosis,
      assessment,
      plan,
      notes,
    },
    include: RECORD_INCLUDE,
  });
}

async function findById(id) {
  return prisma.medicalRecord.findUnique({
    where: { id },
    include: RECORD_INCLUDE,
  });
}

async function findByConsultationId(consultationId) {
  return prisma.medicalRecord.findUnique({
    where: { consultationId },
    include: RECORD_INCLUDE,
  });
}

async function listRecords({ doctorId, patientId } = {}) {
  const where = {};
  if (doctorId) where.doctorId = doctorId;
  if (patientId) where.patientId = patientId;

  return prisma.medicalRecord.findMany({
    where,
    include: RECORD_INCLUDE,
    orderBy: { createdAt: 'desc' },
  });
}

module.exports = {
  upsertByConsultation,
  findById,
  findByConsultationId,
  listRecords,
};
