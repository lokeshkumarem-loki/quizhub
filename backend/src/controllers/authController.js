const bcrypt = require('bcrypt');
const { config } = require('../config/env');
const { User } = require('../models');
const { signToken } = require('../middleware/auth');
const ApiError = require('../utils/ApiError');
const { ok, normalizeName } = require('../utils/helpers');

// Used to equalise timing when the account does not exist.
const DUMMY_HASH = bcrypt.hashSync('dummy-password', 10);

exports.adminLogin = async (req, res) => {
  const { password } = req.body;
  const username = req.body.username || config.adminUsername; // password-only sign-in uses the configured admin account
  const user = await User.findOne({ username, role: 'admin' }).select('+passwordHash');
  const valid = await bcrypt.compare(password, user?.passwordHash || DUMMY_HASH);
  if (!user || !valid || !user.isActive) throw ApiError.unauthorized('Invalid username or password');
  ok(res, { token: signToken(user), user });
};

/**
 * Casual identity verification: username + full name.
 * If a passwordHash is later stored for a user, a password is required too (future PIN/password support).
 */
exports.userLogin = async (req, res) => {
  const { username, fullName, password } = req.body;
  let user = await User.findOne({ username }).select('+fullNameNormalized +passwordHash');
  if (user && user.role !== 'user') throw ApiError.unauthorized('Username and full name do not match any user');
  if (!user) {
    // Self-registration: first sign-in with a new username records the user.
    if (!/^[a-z0-9._-]{3,30}$/.test(username)) throw ApiError.badRequest('Username must be 3-30 characters: letters, numbers, dot, dash or underscore');
    if (fullName.trim().length < 2) throw ApiError.badRequest('Please enter your full name');
    try { user = await User.create({ fullName: fullName.trim(), username, role: 'user', isActive: true }); }
    catch (e) { if (e.code === 11000) throw ApiError.unauthorized('Username and full name do not match any user'); throw e; }
    return ok(res, { token: signToken(user), user, registered: true }, null, 201);
  }
  const matches = user && user.fullNameNormalized === normalizeName(fullName);
  if (!matches) throw ApiError.unauthorized('This username is already taken by someone with a different name');
  if (user.passwordHash) {
    if (!password || !(await bcrypt.compare(password, user.passwordHash))) throw ApiError.unauthorized('Incorrect password');
  }
  if (!user.isActive) throw ApiError.forbidden('Your account is inactive. Please contact the administrator.');
  ok(res, { token: signToken(user), user });
};

// Tokens are stateless; the client discards its token. Endpoint exists for a uniform API.
exports.logout = (_req, res) => ok(res, { message: 'Logged out' });
exports.me = (req, res) => ok(res, { user: req.user });
