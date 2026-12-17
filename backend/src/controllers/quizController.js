const { Quiz, Question, QuizAttempt, AttemptAnswer, Result } = require('../models');
const ApiError = require('../utils/ApiError');
const { ok, paginate, escapeRegex } = require('../utils/helpers');
const { quizTotals, availabilityOf, availableFilter } = require('../services/quizService');

const decorate = (quiz, totals, extra = {}) => ({
  ...quiz.toJSON ? quiz.toJSON() : quiz,
  ...totals(quiz._id),
  availability: availabilityOf(quiz),
  ...extra,
});

exports.list = async (req, res) => {
  const { search, status } = req.query;
  const { page, limit, skip } = paginate(req.query);
  const isAdmin = req.user.role === 'admin';
  const filter = isAdmin ? {} : availableFilter();
  if (isAdmin && status) filter.status = status;
  if (search) { const rx = new RegExp(escapeRegex(search), 'i'); filter.$or = [{ title: rx }, { category: rx }]; }

  const [quizzes, total] = await Promise.all([
    Quiz.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
    Quiz.countDocuments(filter),
  ]);
  const ids = quizzes.map((q) => q._id);
  const totals = await quizTotals(ids);
  let perQuiz = () => ({});
  if (!isAdmin) {
    const attempts = await QuizAttempt.find({ userId: req.user._id, quizId: { $in: ids } }).select('quizId status').lean();
    perQuiz = (id) => {
      const mine = attempts.filter((a) => String(a.quizId) === String(id));
      const open = mine.find((a) => a.status === 'in_progress');
      return { attemptsUsed: mine.length, inProgressAttemptId: open ? String(open._id) : null };
    };
  }
  const items = quizzes.map((q) => {
    const extra = perQuiz(q._id);
    return decorate(q, totals, isAdmin ? {} : { ...extra, canStart: !!extra.inProgressAttemptId || extra.attemptsUsed < q.maxAttempts });
  }).filter((q) => isAdmin || q.questionCount > 0);
  ok(res, items, { page, limit, total, pages: Math.ceil(total / limit) });
};

exports.get = async (req, res) => {
  const quiz = await Quiz.findById(req.params.id);
  if (!quiz) throw ApiError.notFound('Quiz not found');
  const isAdmin = req.user.role === 'admin';
  if (!isAdmin && availabilityOf(quiz) !== 'open') throw ApiError.notFound('Quiz not found');
  const totals = await quizTotals([quiz._id]);
  const extra = isAdmin ? { attemptCount: await QuizAttempt.countDocuments({ quizId: quiz._id }) } : {};
  ok(res, decorate(quiz, totals, extra));
};

exports.create = async (req, res) => {
  const quiz = await Quiz.create({ ...req.body, createdBy: req.user._id, status: 'draft' });
  ok(res, decorate(quiz, await quizTotals([quiz._id])), null, 201);
};

exports.update = async (req, res) => {
  const quiz = await Quiz.findById(req.params.id);
  if (!quiz) throw ApiError.notFound('Quiz not found');
  Object.assign(quiz, req.body);
  if (quiz.startAt && quiz.endAt && quiz.endAt <= quiz.startAt) throw ApiError.badRequest('End must be after start');
  await quiz.save();
  ok(res, decorate(quiz, await quizTotals([quiz._id])));
};

exports.setStatus = async (req, res) => {
  const quiz = await Quiz.findById(req.params.id);
  if (!quiz) throw ApiError.notFound('Quiz not found');
  const { status } = req.body;
  if (status === 'published') {
    const count = await Question.countDocuments({ quizId: quiz._id });
    if (!count) throw ApiError.conflict('Add at least one question before publishing', 'QUIZ_EMPTY');
  }
  quiz.status = status;
  await quiz.save();
  ok(res, decorate(quiz, await quizTotals([quiz._id])));
};

exports.remove = async (req, res) => {
  const quiz = await Quiz.findById(req.params.id);
  if (!quiz) throw ApiError.notFound('Quiz not found');
  await Promise.all([
    Question.deleteMany({ quizId: quiz._id }),
    AttemptAnswer.deleteMany({ quizId: quiz._id }),
    QuizAttempt.deleteMany({ quizId: quiz._id }),
    Result.deleteMany({ quizId: quiz._id }),
  ]);
  await quiz.deleteOne();
  ok(res, { deleted: true });
};
