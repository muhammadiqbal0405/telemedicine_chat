const scheduleRepository = require('../repositories/scheduleRepository');

async function createSchedule(actor, payload) {
  const doctorId = actor.role === 'admin' && payload.doctorId ? payload.doctorId : actor.id;

  if (payload.startTime >= payload.endTime) {
    const err = new Error('Waktu mulai harus lebih awal dari waktu selesai.');
    err.statusCode = 400;
    throw err;
  }

  try {
    return await scheduleRepository.createSchedule({
      doctorId,
      scheduleDate: new Date(payload.scheduleDate),
      startTime: payload.startTime,
      endTime: payload.endTime,
      isAvailable: payload.isAvailable !== undefined ? Boolean(payload.isAvailable) : true,
      isBooked: false,
      notes: payload.notes || null,
    });
  } catch (err) {
    if (err.code === 'P2002') {
      const conflict = new Error('Slot jadwal untuk tanggal dan jam tersebut sudah ada.');
      conflict.statusCode = 409;
      throw conflict;
    }
    throw err;
  }
}

async function listSchedules(filters) {
  return scheduleRepository.listSchedules(filters);
}

async function updateSchedule(actor, scheduleId, payload) {
  const existing = await scheduleRepository.findById(scheduleId);
  if (!existing) {
    const err = new Error('Jadwal tidak ditemukan.');
    err.statusCode = 404;
    throw err;
  }

  if (actor.role !== 'admin' && existing.doctorId !== actor.id) {
    const err = new Error('Anda tidak memiliki akses ke jadwal ini.');
    err.statusCode = 403;
    throw err;
  }

  if (existing.isBooked && payload.isAvailable === true) {
    const err = new Error('Jadwal yang sudah dipesan tidak dapat dibuka kembali.');
    err.statusCode = 400;
    throw err;
  }

  const updateData = {};
  if (payload.scheduleDate !== undefined) updateData.scheduleDate = new Date(payload.scheduleDate);
  if (payload.startTime !== undefined) updateData.startTime = payload.startTime;
  if (payload.endTime !== undefined) updateData.endTime = payload.endTime;
  if (payload.isAvailable !== undefined && !existing.isBooked) {
    updateData.isAvailable = Boolean(payload.isAvailable);
  }
  if (payload.notes !== undefined) updateData.notes = payload.notes;

  return scheduleRepository.updateSchedule(scheduleId, updateData);
}

async function deleteSchedule(actor, scheduleId) {
  const existing = await scheduleRepository.findById(scheduleId);
  if (!existing) {
    const err = new Error('Jadwal tidak ditemukan.');
    err.statusCode = 404;
    throw err;
  }

  if (actor.role !== 'admin' && existing.doctorId !== actor.id) {
    const err = new Error('Anda tidak memiliki akses untuk menghapus jadwal ini.');
    err.statusCode = 403;
    throw err;
  }

  if (existing.isBooked) {
    const err = new Error('Jadwal yang sudah dipesan pasien tidak dapat dihapus.');
    err.statusCode = 409;
    throw err;
  }

  await scheduleRepository.deleteSchedule(scheduleId);
  return { deleted: true, id: scheduleId };
}

module.exports = {
  createSchedule,
  listSchedules,
  updateSchedule,
  deleteSchedule,
};
