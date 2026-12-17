const ApiError = require('../utils/ApiError');
const { config } = require('../config/env');

const notFound = (req, _res, next) => next(ApiError.notFound(`Route not found: ${req.method} ${req.originalUrl}`));

// eslint-disable-next-line no-unused-vars
const errorHandler = (err, _req, res, _next) => {
  let status = err.status || 500, code = err.code || 'INTERNAL_ERROR', message = err.message, details = err.details;
  if (err.type === 'entity.parse.failed') { status = 400; code = 'BAD_REQUEST'; message = 'Malformed JSON body'; }
  else if (err.type === 'entity.too.large') { status = 413; code = 'PAYLOAD_TOO_LARGE'; message = 'Request body too large'; }
  else if (err.name === 'ValidationError' && err.errors) { status = 400; code = 'VALIDATION_ERROR'; message = Object.values(err.errors)[0].message; }
  else if (err.name === 'CastError') { status = 400; code = 'BAD_REQUEST'; message = 'Invalid identifier'; }
  else if (err.code === 11000) { status = 409; code = 'DUPLICATE'; message = 'A record with the same unique value already exists'; }
  else if (!err.status) { status = 500; }
  if (status >= 500) {
    if (!config.isTest) console.error(err);
    if (config.isProd) message = 'Something went wrong on the server';
  }
  res.status(status).json({ success: false, error: { code, message, ...(details ? { details } : {}) } });
};
module.exports = { notFound, errorHandler };
