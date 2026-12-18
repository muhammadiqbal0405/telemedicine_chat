const authService = require('../services/authService');
const config = require('../config/env');

const REFRESH_COOKIE_NAME = 'telemed_refresh_token';

function getCookieOptions(req) {
  const isSecure = config.nodeEnv === 'production' || req.secure || req.headers['x-forwarded-proto'] === 'https';
  return {
    httpOnly: true,
    secure: isSecure,
    sameSite: 'lax',
    path: '/api/v1/auth',
    maxAge: 7 * 24 * 60 * 60 * 1000,
  };
}

async function register(req, res, next) {
  try {
    const result = await authService.register(req.body);
    res.cookie(REFRESH_COOKIE_NAME, result.refreshToken, getCookieOptions(req));
    const responseData = {
      user: result.user,
      accessToken: result.accessToken,
    };
    if (req.headers['x-client-type'] === 'simulator') {
      responseData.refreshToken = result.refreshToken;
    }
    res.status(201).json({
      success: true,
      message: 'Registrasi berhasil.',
      data: responseData,
    });
  } catch (err) {
    next(err);
  }
}

async function login(req, res, next) {
  try {
    const result = await authService.login(req.body);
    res.cookie(REFRESH_COOKIE_NAME, result.refreshToken, getCookieOptions(req));
    const responseData = {
      user: result.user,
      accessToken: result.accessToken,
    };
    if (req.headers['x-client-type'] === 'simulator') {
      responseData.refreshToken = result.refreshToken;
    }
    res.json({
      success: true,
      message: 'Login berhasil.',
      data: responseData,
    });
  } catch (err) {
    next(err);
  }
}

async function refresh(req, res, next) {
  try {
    const rawRefreshToken =
      req.cookies?.[REFRESH_COOKIE_NAME] || req.body?.refreshToken || null;
    const result = await authService.refreshSession(rawRefreshToken);
    res.cookie(REFRESH_COOKIE_NAME, result.refreshToken, getCookieOptions(req));
    const responseData = {
      user: result.user,
      accessToken: result.accessToken,
    };
    if (req.headers['x-client-type'] === 'simulator') {
      responseData.refreshToken = result.refreshToken;
    }
    res.json({
      success: true,
      message: 'Token berhasil diperbarui.',
      data: responseData,
    });
  } catch (err) {
    next(err);
  }
}

async function logout(req, res, next) {
  try {
    const rawRefreshToken =
      req.cookies?.[REFRESH_COOKIE_NAME] || req.body?.refreshToken || null;
    await authService.logout(rawRefreshToken, req.user?.id || null);
    res.clearCookie(REFRESH_COOKIE_NAME, { path: '/api/v1/auth' });
    res.json({
      success: true,
      message: 'Logout berhasil. Refresh token telah dicabut.',
    });
  } catch (err) {
    next(err);
  }
}

async function me(req, res, next) {
  try {
    const user = await authService.getCurrentUser(req.user.id);
    res.json({
      success: true,
      data: user,
    });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  register,
  login,
  refresh,
  logout,
  me,
};
