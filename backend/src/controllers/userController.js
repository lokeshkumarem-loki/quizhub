const { User, QuizAttempt, AttemptAnswer, Result } = require('../models');
const ApiError = require('../utils/ApiError');
const { ok, paginate, escapeRegex } = require('../utils/helpers');

exports.list = async (req, res) => {
  const { search, status } = req.query;
  const { page, limit, skip } = paginate(req.query);
  const filter = { role: 'user' };
  if (status) filter.isActive = status === 'active';
  if (search) { const rx = new RegExp(escapeRegex(search), 'i'); filter.$or = [{ fullName: rx }, { username: rx }]; }
  const [items, total] = await Promise.all([
    User.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
    User.countDocuments(filter),
  ]);
  ok(res, items, { page, limit, total, pages: Math.ceil(total / limit) });
};

exports.create = async (req, res) => {
  const { fullName, username, isActive } = req.body;
  if (await User.exists({ username })) throw ApiError.conflict('Username is already taken', 'USERNAME_TAKEN');
  const user = await User.create({ fullName, username, isActive: isActive ?? true, role: 'user' }); // role is never client-chosen
  ok(res, user, null, 201);
};

async function findManagedUser(id) {
  const user = await User.findById(id);
  if (!user) throw ApiError.notFound('User not found');
  return user;
}

exports.get = async (req, res) => {
  const isSelf = String(req.user._id) === req.params.id;
  if (req.user.role !== 'admin' && !isSelf) throw ApiError.forbidden();
  ok(res, await findManagedUser(req.params.id));
};

exports.update = async (req, res) => {
  const user = await findManagedUser(req.params.id);
  if (user.role === 'admin') throw ApiError.forbidden('Administrator accounts cannot be edited here');
  const { username } = req.body;
  if (username && username !== user.username && (await User.exists({ username }))) throw ApiError.conflict('Username is already taken', 'USERNAME_TAKEN');
  Object.assign(user, req.body);
  await user.save();
  ok(res, user);
};

exports.remove = async (req, res) => {
  const user = await findManagedUser(req.params.id);
  if (user.role === 'admin') throw ApiError.forbidden('Administrator accounts cannot be deleted');
  if (await QuizAttempt.exists({ userId: user._id })) {
    throw ApiError.conflict('This user has quiz history. Deactivate the user instead of deleting.', 'USER_HAS_HISTORY');
  }
  await user.deleteOne();
  ok(res, { deleted: true });
};
