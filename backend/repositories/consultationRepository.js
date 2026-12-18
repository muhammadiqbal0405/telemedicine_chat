const prisma = require('../config/prisma');

const CONSULTATION_INCLUDE = {
  doctor: {
    select: { id: true, name: true, email: true, specialization: true, strNumber: true },
  },
  patient: {
    select: { id: true, name: true, email: true, gender: true, dateOfBirth: true },
  },
  schedule: true,
  experiment: {
    select: { id: true, name: true, chatMode: true, scenarioType: true, isDemo: true, status: true },
  },
  conversation: {
    select: { id: true, chatMode: true, lastSequence: true, createdAt: true },
  },
  medicalRecord: true,
};

async function bookConsultationTransaction({
  scheduleId,
  patientId,
  chiefComplaint,
  chatMode,
  experimentId,
}) {
  return prisma.$transaction(async (tx) => {
    const schedule = await tx.doctorSchedule.findUnique({
      where: { id: scheduleId },
      include: { doctor: true },
    });

    if (!schedule) {
      const err = new Error('Jadwal dokter tidak ditemukan.');
      err.statusCode = 404;
      throw err;
    }

    if (!schedule.doctor || !schedule.doctor.isActive || schedule.doctor.role !== 'doctor') {
      const err = new Error('Dokter tidak aktif atau tidak valid.');
      err.statusCode = 400;
      throw err;
    }

    // Atomic conditional update prevents race conditions when two patients book the same slot
    const lockResult = await tx.doctorSchedule.updateMany({
      where: {
        id: scheduleId,
        isAvailable: true,
        isBooked: false,
      },
      data: {
        isBooked: true,
        isAvailable: false,
      },
    });

    if (lockResult.count === 0) {
      const err = new Error('Slot jadwal sudah dipesan oleh pasien lain atau tidak tersedia.');
      err.statusCode = 409;
      throw err;
    }

    const dateStr = schedule.scheduleDate.toISOString().split('T')[0];
    const scheduledAt = new Date(`${dateStr}T${schedule.startTime}:00.000Z`);

    const consultation = await tx.consultation.create({
      data: {
        doctorId: schedule.doctorId,
        patientId,
        scheduleId: schedule.id,
        experimentId: experimentId || null,
        chatMode,
        status: 'active',
        chiefComplaint: chiefComplaint || null,
        scheduledAt,
        startedAt: new Date(),
      },
    });

    const conversation = await tx.conversation.create({
      data: {
        consultationId: consultation.id,
        doctorId: schedule.doctorId,
        patientId,
        experimentId: experimentId || null,
        chatMode,
        lastSequence: 0,
      },
    });

    return tx.consultation.findUnique({
      where: { id: consultation.id },
      include: CONSULTATION_INCLUDE,
    });
  });
}

async function createDirectConsultation({
  doctorId,
  patientId,
  chiefComplaint,
  chatMode,
  experimentId,
  status = 'active',
}) {
  return prisma.$transaction(async (tx) => {
    const consultation = await tx.consultation.create({
      data: {
        doctorId,
        patientId,
        experimentId: experimentId || null,
        chatMode,
        status,
        chiefComplaint: chiefComplaint || null,
        scheduledAt: new Date(),
        startedAt: status === 'active' ? new Date() : null,
      },
    });

    await tx.conversation.create({
      data: {
        consultationId: consultation.id,
        doctorId,
        patientId,
        experimentId: experimentId || null,
        chatMode,
        lastSequence: 0,
      },
    });

    return tx.consultation.findUnique({
      where: { id: consultation.id },
      include: CONSULTATION_INCLUDE,
    });
  });
}

async function findById(id) {
  return prisma.consultation.findUnique({
    where: { id },
    include: CONSULTATION_INCLUDE,
  });
}

async function listConsultations({ doctorId, patientId, status, chatMode, experimentId } = {}) {
  const where = {};
  if (doctorId) where.doctorId = doctorId;
  if (patientId) where.patientId = patientId;
  if (status) where.status = status;
  if (chatMode) where.chatMode = chatMode;
  if (experimentId) where.experimentId = experimentId;

  return prisma.consultation.findMany({
    where,
    include: CONSULTATION_INCLUDE,
    orderBy: { createdAt: 'desc' },
  });
}

async function updateStatus(id, status) {
  const data = { status };
  if (status === 'active') data.startedAt = new Date();
  if (status === 'completed' || status === 'cancelled') data.endedAt = new Date();

  return prisma.consultation.update({
    where: { id },
    data,
    include: CONSULTATION_INCLUDE,
  });
}

module.exports = {
  bookConsultationTransaction,
  createDirectConsultation,
  findById,
  listConsultations,
  updateStatus,
};
