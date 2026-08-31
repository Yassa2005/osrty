// Central error handler. Never leaks stack traces or internals to the client.
function errorHandler(err, req, res, next) { // eslint-disable-line no-unused-vars
  console.error('[error]', err);

  if (err.code === 11000) {
    return res.status(409).json({
      error: 'This record already exists (duplicate value).',
      errorAr: 'هذا السجل موجود بالفعل (قيمة مكررة).',
    });
  }

  if (err.name === 'ValidationError') {
    return res.status(400).json({
      error: 'Invalid input.',
      errorAr: 'بيانات غير صالحة.',
      details: Object.values(err.errors).map((e) => e.message),
    });
  }

  const status = err.status || 500;
  return res.status(status).json({
    error: err.publicMessage || 'Something went wrong. Please try again.',
    errorAr: err.publicMessageAr || 'حدث خطأ ما، برجاء المحاولة مرة أخرى.',
  });
}

function notFound(req, res) {
  res.status(404).json({ error: 'Not found.', errorAr: 'غير موجود.' });
}

module.exports = { errorHandler, notFound };
