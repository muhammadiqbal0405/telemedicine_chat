const consultationService = require('../services/consultationService');

async function bookConsultation(req, res, next) {
  try {
    const consultation = await consultationService.bookConsultation(req.user, req.body);
    res.status(201).json({
      success: true,
      message: 'Konsultasi berhasil dipesan dan ruang chat telah dibuat.',
      data: consultation,
    });
  } catch (err) {
    next(err);
  }
}

async function createDirectConsultation(req, res, next) {
  try {
    const consultation = await consultationService.createDirectConsultation(req.body);
    res.status(201).json({
      success: true,
      message: 'Konsultasi langsung berhasil dibuat.',
      data: consultation,
    });
  } catch (err) {
    next(err);
  }
}

async function listConsultations(req, res, next) {
  try {
    const { status, chatMode, experimentId } = req.query;
    const consultations = await consultationService.listConsultations(req.user, {
      status: status || undefined,
      chatMode: chatMode || undefined,
      experimentId: experimentId || undefined,
    });
    res.json({ success: true, data: consultations });
  } catch (err) {
    next(err);
  }
}

async function getConsultation(req, res, next) {
  try {
    const consultation = await consultationService.getConsultationById(req.user, req.params.id);
    res.json({ success: true, data: consultation });
  } catch (err) {
    next(err);
  }
}

async function updateStatus(req, res, next) {
  try {
    const consultation = await consultationService.updateConsultationStatus(
      req.user,
      req.params.id,
      req.body.status
    );
    res.json({
      success: true,
      message: 'Status konsultasi berhasil diperbarui.',
      data: consultation,
    });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  bookConsultation,
  createDirectConsultation,
  listConsultations,
  getConsultation,
  updateStatus,
};
