function notFoundHandler(req, res) {
  res.status(404).json({
    success: false,
    message: `Endpoint ${req.method} ${req.originalUrl} tidak ditemukan.`,
  });
}

function errorHandler(err, req, res, _next) {
  const statusCode = err.statusCode || 500;
  const message =
    statusCode === 500 && process.env.NODE_ENV === 'production'
      ? 'Terjadi kesalahan internal server.'
      : err.message || 'Terjadi kesalahan pada server.';

  if (statusCode >= 500) {
    console.error(
      JSON.stringify({
        level: 'error',
        path: req.originalUrl,
        method: req.method,
        statusCode,
        message: err.message,
      })
    );
  }

  res.status(statusCode).json({
    success: false,
    message,
    code: err.code || undefined,
  });
}

module.exports = {
  notFoundHandler,
  errorHandler,
};
