const config = require('../config/env');
const consultationRepository = require('../repositories/consultationRepository');
const experimentRepository = require('../repositories/experimentRepository');

async function resolveChatModeAndExperiment({ chatMode, experimentId }) {
  let resolvedMode = chatMode || config.getDefaultChatMode();
  let resolvedExperimentId = experimentId || null;

  if (resolvedExperimentId) {
    const exp = await experimentRepository.findById(resolvedExperimentId);
    if (!exp) {
      const err = new Error('Eksperimen tidak ditemukan.');
      err.statusCode = 404;
      throw err;
    }
    // Mode is locked to the experiment's configured chatMode
    resolvedMode = exp.chatMode;
  }

  return { resolvedMode, resolvedExperimentId };
}

async function bookConsultation(actor, { scheduleId, patientId, chiefComplaint, chatMode, experimentId }) {
  const targetPatientId = actor.role === 'admin' && patientId ? patientId : actor.id;
  const { resolvedMode, resolvedExperimentId } = await resolveChatModeAndExperiment({
    chatMode,
    experimentId,
  });

  return consultationRepository.bookConsultationTransaction({
    scheduleId,
    patientId: targetPatientId,
    chiefComplaint,
    chatMode: resolvedMode,
    experimentId: resolvedExperimentId,
  });
}

async function createDirectConsultation({ doctorId, patientId, chiefComplaint, chatMode, experimentId }) {
  const { resolvedMode, resolvedExperimentId } = await resolveChatModeAndExperiment({
    chatMode,
    experimentId,
  });

  return consultationRepository.createDirectConsultation({
    doctorId,
    patientId,
    chiefComplaint,
    chatMode: resolvedMode,
    experimentId: resolvedExperimentId,
    status: 'active',
  });
}

async function listConsultations(actor, filters = {}) {
  const query = { ...filters };
  if (actor.role === 'doctor') {
    query.doctorId = actor.id;
  } else if (actor.role === 'patient') {
    query.patientId = actor.id;
  }
  return consultationRepository.listConsultations(query);
}

async function getConsultationById(actor, id) {
  const consultation = await consultationRepository.findById(id);
  if (!consultation) {
    const err = new Error('Konsultasi tidak ditemukan.');
    err.statusCode = 404;
    throw err;
  }

  if (
    actor.role !== 'admin' &&
    consultation.doctorId !== actor.id &&
    consultation.patientId !== actor.id
  ) {
    const err = new Error('Anda tidak memiliki akses ke konsultasi ini.');
    err.statusCode = 403;
    throw err;
  }

  return consultation;
}

async function updateConsultationStatus(actor, id, status) {
  const consultation = await getConsultationById(actor, id);

  if (actor.role === 'patient' && status !== 'cancelled') {
    const err = new Error('Pasien hanya dapat membatalkan konsultasi.');
    err.statusCode = 403;
    throw err;
  }

  if (consultation.status === 'completed' && status !== 'completed') {
    const err = new Error('Konsultasi yang sudah selesai tidak dapat diubah statusnya.');
    err.statusCode = 400;
    throw err;
  }

  return consultationRepository.updateStatus(id, status);
}

module.exports = {
  bookConsultation,
  createDirectConsultation,
  listConsultations,
  getConsultationById,
  updateConsultationStatus,
};
