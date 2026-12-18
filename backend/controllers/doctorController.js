const userService = require('../services/userService');
const scheduleService = require('../services/scheduleService');

async function listDoctors(req, res, next) {
  try {
    const { search, includeInactive } = req.query;
    const onlyActive = !(req.user?.role === 'admin' && includeInactive === 'true');
    const doctors = await userService.listDoctors({ search, onlyActive });
    res.json({ success: true, data: doctors });
  } catch (err) {
    next(err);
  }
}

async function getDoctorDetail(req, res, next) {
  try {
    const doctor = await userService.getUserById(req.params.id);
    if (doctor.role !== 'doctor') {
      return res.status(404).json({ success: false, message: 'Dokter tidak ditemukan.' });
    }
    const schedules = await scheduleService.listSchedules({
      doctorId: doctor.id,
      onlyAvailable: req.user?.role === 'patient',
    });
    res.json({
      success: true,
      data: {
        ...doctor,
        schedules,
      },
    });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  listDoctors,
  getDoctorDetail,
};
