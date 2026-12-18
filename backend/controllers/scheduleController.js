const scheduleService = require('../services/scheduleService');

async function listSchedules(req, res, next) {
  try {
    const { doctorId, onlyAvailable, fromDate } = req.query;
    const effectiveDoctorId =
      req.user.role === 'doctor' && !doctorId ? req.user.id : doctorId || undefined;

    const schedules = await scheduleService.listSchedules({
      doctorId: effectiveDoctorId,
      onlyAvailable: onlyAvailable === 'true',
      fromDate: fromDate || undefined,
    });
    res.json({ success: true, data: schedules });
  } catch (err) {
    next(err);
  }
}

async function createSchedule(req, res, next) {
  try {
    const schedule = await scheduleService.createSchedule(req.user, req.body);
    res.status(201).json({
      success: true,
      message: 'Jadwal dokter berhasil dibuat.',
      data: schedule,
    });
  } catch (err) {
    next(err);
  }
}

async function updateSchedule(req, res, next) {
  try {
    const schedule = await scheduleService.updateSchedule(req.user, req.params.id, req.body);
    res.json({
      success: true,
      message: 'Jadwal dokter berhasil diperbarui.',
      data: schedule,
    });
  } catch (err) {
    next(err);
  }
}

async function deleteSchedule(req, res, next) {
  try {
    const result = await scheduleService.deleteSchedule(req.user, req.params.id);
    res.json({
      success: true,
      message: 'Jadwal dokter berhasil dihapus.',
      data: result,
    });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  listSchedules,
  createSchedule,
  updateSchedule,
  deleteSchedule,
};
