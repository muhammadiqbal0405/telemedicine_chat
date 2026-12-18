const userService = require('../services/userService');

async function listUsers(req, res, next) {
  try {
    const { role, isActive, search } = req.query;
    const users = await userService.listUsers({
      role: role || undefined,
      isActive: isActive === 'true' ? true : isActive === 'false' ? false : undefined,
      search: search || undefined,
    });
    res.json({ success: true, data: users });
  } catch (err) {
    next(err);
  }
}

async function getUser(req, res, next) {
  try {
    const user = await userService.getUserById(req.params.id);
    res.json({ success: true, data: user });
  } catch (err) {
    next(err);
  }
}

async function createUser(req, res, next) {
  try {
    const user = await userService.createUserByAdmin(req.body);
    res.status(201).json({
      success: true,
      message: 'Pengguna berhasil dibuat.',
      data: user,
    });
  } catch (err) {
    next(err);
  }
}

async function updateUser(req, res, next) {
  try {
    const user = await userService.updateUserByAdmin(req.params.id, req.body);
    res.json({
      success: true,
      message: 'Data pengguna berhasil diperbarui.',
      data: user,
    });
  } catch (err) {
    next(err);
  }
}

async function updateProfile(req, res, next) {
  try {
    const user = await userService.updateOwnProfile(req.user.id, req.user.role, req.body);
    res.json({
      success: true,
      message: 'Profil berhasil diperbarui.',
      data: user,
    });
  } catch (err) {
    next(err);
  }
}

async function listMyPatients(req, res, next) {
  try {
    const patients = await userService.listPatientsForDoctor(req.user.id);
    res.json({ success: true, data: patients });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  listUsers,
  getUser,
  createUser,
  updateUser,
  updateProfile,
  listMyPatients,
};
