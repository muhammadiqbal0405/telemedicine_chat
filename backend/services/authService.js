const crypto = require('crypto');
const argon2 = require('argon2');
const jwt = require('jsonwebtoken');
const { v4: uuidv4 } = require('uuid');
const config = require('../config/env');
const userRepository = require('../repositories/userRepository');
const tokenRepository = require('../repositories/tokenRepository');

function hashToken(rawToken) {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

function parseDurationToMs(durationStr) {
  const match = String(durationStr || '7d').match(/^(\d+)([smhd])$/);
  if (!match) return 7 * 24 * 60 * 60 * 1000;
  const amount = Number(match[1]);
  const unit = match[2];
  const multipliers = {
    s: 1000,
    m: 60 * 1000,
    h: 60 * 60 * 1000,
    d: 24 * 60 * 60 * 1000,
  };
  return amount * multipliers[unit];
}

async function hashPassword(password) {
  return argon2.hash(password, {
    type: argon2.argon2id,
    memoryCost: 65536,
    timeCost: 3,
    parallelism: 1,
  });
}

async function verifyPassword(hash, password) {
  return argon2.verify(hash, password);
}

function generateAccessToken(user) {
  return jwt.sign(
    {
      sub: user.id,
      role: user.role,
      email: user.email,
      name: user.name,
      type: 'access',
    },
    config.jwtAccessSecret,
    { expiresIn: config.jwtAccessExpiresIn }
  );
}

function generateRefreshToken(user, deviceId = null) {
  return jwt.sign(
    {
      sub: user.id,
      jti: uuidv4(),
      deviceId,
      type: 'refresh',
    },
    config.jwtRefreshSecret,
    { expiresIn: config.jwtRefreshExpiresIn }
  );
}

function sanitizeUser(user) {
  if (!user) return null;
  const { passwordHash, ...rest } = user;
  return rest;
}

async function issueTokenPair(user, deviceId = null) {
  const accessToken = generateAccessToken(user);
  const refreshToken = generateRefreshToken(user, deviceId);
  const tokenHash = hashToken(refreshToken);
  const expiresAt = new Date(Date.now() + parseDurationToMs(config.jwtRefreshExpiresIn));

  await tokenRepository.createRefreshToken({
    userId: user.id,
    tokenHash,
    deviceId,
    expiresAt,
  });

  return { accessToken, refreshToken };
}

async function register({ name, email, password, role = 'patient', phone, gender, dateOfBirth, specialization, strNumber, bio }) {
  const normalizedEmail = email.toLowerCase().trim();
  const existing = await userRepository.findByEmail(normalizedEmail);
  if (existing) {
    const err = new Error('Email sudah terdaftar.');
    err.statusCode = 409;
    throw err;
  }

  // Public self-registration is restricted to patient or doctor (never admin)
  const safeRole = role === 'doctor' ? 'doctor' : 'patient';
  const passwordHash = await hashPassword(password);

  const createdUser = await userRepository.createUser({
    name: name.trim(),
    email: normalizedEmail,
    passwordHash,
    role: safeRole,
    isActive: true,
    phone: phone || null,
    gender: gender || null,
    dateOfBirth: dateOfBirth ? new Date(dateOfBirth) : null,
    specialization: safeRole === 'doctor' ? specialization || 'Dokter Umum' : null,
    strNumber: safeRole === 'doctor' ? strNumber || null : null,
    bio: safeRole === 'doctor' ? bio || null : null,
  });

  const tokens = await issueTokenPair(createdUser);
  return { user: createdUser, ...tokens };
}

async function login({ email, password, deviceId = null }) {
  const normalizedEmail = email.toLowerCase().trim();
  const user = await userRepository.findByEmail(normalizedEmail);

  if (!user) {
    const err = new Error('Email atau kata sandi salah.');
    err.statusCode = 401;
    throw err;
  }

  if (!user.isActive) {
    const err = new Error('Akun dinonaktifkan oleh administrator.');
    err.statusCode = 403;
    throw err;
  }

  const valid = await verifyPassword(user.passwordHash, password);
  if (!valid) {
    const err = new Error('Email atau kata sandi salah.');
    err.statusCode = 401;
    throw err;
  }

  const tokens = await issueTokenPair(user, deviceId);
  return { user: sanitizeUser(user), ...tokens };
}

async function refreshSession(rawRefreshToken) {
  if (!rawRefreshToken) {
    const err = new Error('Refresh token tidak ditemukan.');
    err.statusCode = 401;
    throw err;
  }

  let payload;
  try {
    payload = jwt.verify(rawRefreshToken, config.jwtRefreshSecret);
  } catch {
    const err = new Error('Refresh token tidak valid atau kedaluwarsa.');
    err.statusCode = 401;
    throw err;
  }

  if (payload.type !== 'refresh') {
    const err = new Error('Tipe token tidak valid.');
    err.statusCode = 401;
    throw err;
  }

  const oldHash = hashToken(rawRefreshToken);
  const stored = await tokenRepository.findByTokenHash(oldHash);

  if (!stored) {
    const err = new Error('Refresh token tidak dikenali.');
    err.statusCode = 401;
    throw err;
  }

  if (stored.revokedAt) {
    // Reuse detection: revoke all refresh tokens for this user
    await tokenRepository.revokeAllForUser(stored.userId);
    const err = new Error('Refresh token telah dicabut. Silakan login ulang.');
    err.statusCode = 401;
    throw err;
  }

  if (new Date(stored.expiresAt) <= new Date()) {
    const err = new Error('Refresh token telah kedaluwarsa.');
    err.statusCode = 401;
    throw err;
  }

  if (!stored.user || !stored.user.isActive) {
    const err = new Error('Akun pengguna tidak aktif.');
    err.statusCode = 403;
    throw err;
  }

  const accessToken = generateAccessToken(stored.user);
  const newRefreshToken = generateRefreshToken(stored.user, stored.deviceId || payload.deviceId || null);
  const newHash = hashToken(newRefreshToken);
  const expiresAt = new Date(Date.now() + parseDurationToMs(config.jwtRefreshExpiresIn));

  const rotated = await tokenRepository.rotateRefreshToken(oldHash, {
    userId: stored.userId,
    tokenHash: newHash,
    deviceId: stored.deviceId || payload.deviceId || null,
    expiresAt,
  });

  if (!rotated) {
    const err = new Error('Gagal merotasi refresh token.');
    err.statusCode = 401;
    throw err;
  }

  return {
    user: sanitizeUser(stored.user),
    accessToken,
    refreshToken: newRefreshToken,
  };
}

async function logout(rawRefreshToken, userId = null) {
  if (rawRefreshToken) {
    await tokenRepository.revokeByTokenHash(hashToken(rawRefreshToken));
  } else if (userId) {
    await tokenRepository.revokeAllForUser(userId);
  }
}

async function getCurrentUser(userId) {
  const user = await userRepository.findById(userId);
  if (!user) {
    const err = new Error('Pengguna tidak ditemukan.');
    err.statusCode = 404;
    throw err;
  }
  return user;
}

module.exports = {
  hashPassword,
  verifyPassword,
  register,
  login,
  refreshSession,
  logout,
  getCurrentUser,
};
