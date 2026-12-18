const consultationRepository = require('../repositories/consultationRepository');
const medicalRecordRepository = require('../repositories/medicalRecordRepository');

async function upsertMedicalRecord(actor, consultationId, payload) {
  const consultation = await consultationRepository.findById(consultationId);
  if (!consultation) {
    const err = new Error('Konsultasi tidak ditemukan.');
    err.statusCode = 404;
    throw err;
  }

  if (actor.role !== 'admin' && consultation.doctorId !== actor.id) {
    const err = new Error('Hanya dokter yang menangani konsultasi ini yang dapat mengisi rekam medis.');
    err.statusCode = 403;
    throw err;
  }

  return medicalRecordRepository.upsertByConsultation({
    consultationId: consultation.id,
    doctorId: consultation.doctorId,
    patientId: consultation.patientId,
    subjective: payload.subjective || null,
    objective: payload.objective || null,
    diagnosis: payload.diagnosis,
    assessment: payload.assessment || null,
    plan: payload.plan || null,
    notes: payload.notes || null,
  });
}

async function listMedicalRecords(actor, filters = {}) {
  if (actor.role === 'doctor') {
    return medicalRecordRepository.listRecords({ doctorId: actor.id, ...filters });
  }
  if (actor.role === 'patient') {
    return medicalRecordRepository.listRecords({ patientId: actor.id });
  }
  return medicalRecordRepository.listRecords(filters);
}

async function getMedicalRecordByConsultation(actor, consultationId) {
  const record = await medicalRecordRepository.findByConsultationId(consultationId);
  if (!record) {
    const err = new Error('Rekam medis belum tersedia.');
    err.statusCode = 404;
    throw err;
  }

  if (
    actor.role !== 'admin' &&
    record.doctorId !== actor.id &&
    record.patientId !== actor.id
  ) {
    const err = new Error('Anda tidak memiliki akses ke rekam medis ini.');
    err.statusCode = 403;
    throw err;
  }

  return record;
}

module.exports = {
  upsertMedicalRecord,
  listMedicalRecords,
  getMedicalRecordByConsultation,
};
