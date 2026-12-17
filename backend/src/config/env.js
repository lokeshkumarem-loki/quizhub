require('dotenv').config();

const env = process.env.NODE_ENV || 'development';
const list = (v) => (v || '').split(',').map((s) => s.trim()).filter(Boolean);

const config = {
  env,
  isProd: env === 'production',
  isTest: env === 'test',
  port: Number(process.env.PORT) || 5000,
  mongoUri: process.env.MONGODB_URI,
  dbName: process.env.MONGODB_DB_NAME || 'quiz_management',
  jwtSecret: process.env.JWT_SECRET,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '1d',
  frontendUrls: list(process.env.FRONTEND_URL),
  adminUsername: (process.env.ADMIN_USERNAME || 'admin').toLowerCase(),
  adminPassword: process.env.ADMIN_PASSWORD,
  adminFullName: process.env.ADMIN_FULL_NAME || 'Administrator',
  serveFrontend: process.env.SERVE_FRONTEND ? process.env.SERVE_FRONTEND === 'true' : env !== 'production',
  // Seconds of tolerance after expiry for the client's automatic submit request.
  submitGraceSeconds: 5,
  // Tab switches / focus losses allowed before the quiz is submitted automatically.
  maxViolations: Number(process.env.MAX_VIOLATIONS) || 3,
};

/** Throws when required configuration is missing or unsafe. */
function validateConfig({ needAdmin = false } = {}) {
  const errors = [];
  if (!config.mongoUri || config.mongoUri.includes('your_mongodb')) errors.push('MONGODB_URI is not set');
  if (!config.jwtSecret || config.jwtSecret.startsWith('replace_with')) errors.push('JWT_SECRET is not set');
  if (config.isProd && config.jwtSecret && config.jwtSecret.length < 32) errors.push('JWT_SECRET must be at least 32 characters in production');
  if (config.isProd && config.frontendUrls.length === 0) errors.push('FRONTEND_URL must be set in production (CORS)');
  if (needAdmin) {
    if (!config.adminPassword || config.adminPassword.length < 8) errors.push('ADMIN_PASSWORD must be at least 8 characters');
    if (config.isProd && config.adminPassword === 'change_this_password') errors.push('ADMIN_PASSWORD must be changed in production');
  }
  if (errors.length) throw new Error('Invalid configuration:\n - ' + errors.join('\n - '));
}

module.exports = { config, validateConfig };
