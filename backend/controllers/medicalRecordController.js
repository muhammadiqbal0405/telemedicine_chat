const medicalRecordService = require('../services/medicalRecordService');

async function listRecords(req, res, next) {
  try {
    const { doctorId, patientId } = req.query;
    const records = await medicalRecordService.listMedicalRecords(req.user, {
      doctorId: doctorId || undefined,
      patientId: patientId || undefined,
    });
    res.json({ success: true, data: records });
  } catch (err) {
    next(err);
  }
}

async function getByConsultation(req, res, next) {
  try {
    const record = await medicalRecordService.getMedicalRecordByConsultation(
      req.user,
      req.params.consultationId
    );
    res.json({ success: true, data: record });
  } catch (err) {
    next(err);
  }
}

async function upsertByConsultation(req, res, next) {
  try {
    const record = await medicalRecordService.upsertMedicalRecord(
      req.user,
      req.params.consultationId,
      req.body
    );
    res.status(200).json({
      success: true,
      message: 'Rekam medis berhasil disimpan.',
      data: record,
    });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  listRecords,
  getByConsultation,
  upsertByConsultation,
};
