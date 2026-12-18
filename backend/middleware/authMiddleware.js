const jwt = require('jsonwebtoken');
const config = require('../config/env');
const prisma = require('../config/prisma');

async function authenticateJWT(req, res, next) {
  try {
    // Never accept auth token from URL query string
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({
        success: false,
        message: 'Akses ditolak. Token autentikasi tidak ditemukan.',
      });
    }

    const token = authHeader.slice(7).trim();
    if (!token) {
      return res.status(401).json({
        success: false,
        message: 'Token autentikasi kosong.',
      });
    }

    let payload;
    try {
      payload = jwt.verify(token, config.jwtAccessSecret);
    } catch {
      return res.status(401).json({
        success: false,
        message: 'Token akses tidak valid atau telah kedaluwarsa.',
      });
    }

    if (payload.type !== 'access' || !payload.sub) {
      return res.status(401).json({
        success: false,
        message: 'Tipe token tidak valid.',
      });
    }

    const user = await prisma.user.findUnique({
      where: { id: payload.sub },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        isActive: true,
      },
    });

    if (!user || !user.isActive) {
      return res.status(403).json({
        success: false,
        message: 'Akun pengguna tidak ditemukan atau dinonaktifkan.',
      });
    }

    req.user = user;
    return next();
  } catch (err) {
    return next(err);
  }
}

function requireRole(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Autentikasi diperlukan.',
      });
    }

    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: `Akses ditolak. Peran '${req.user.role}' tidak memiliki izin untuk aksi ini.`,
      });
    }

    return next();
  };
}

module.exports = {
  authenticateJWT,
  requireRole,
};
