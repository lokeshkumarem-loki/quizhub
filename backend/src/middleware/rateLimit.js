const { rateLimit } = require('express-rate-limit');
const { config } = require('../config/env');

const make = (windowMs, limit, message) =>
  rateLimit({
    windowMs, limit, standardHeaders: true, legacyHeaders: false,
    skip: () => config.isTest,
    handler: (_req, res) => res.status(429).json({ success: false, error: { code: 'RATE_LIMITED', message } }),
  });

module.exports = {
  apiLimiter: make(15 * 60 * 1000, 1000, 'Too many requests. Please slow down.'),
  loginLimiter: make(15 * 60 * 1000, 30, 'Too many login attempts. Try again in a few minutes.'),
};
