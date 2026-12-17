const { User, Quiz, Result, QuizAttempt } = require('../models');
const { ok } = require('../utils/helpers');
const { availableFilter, quizTotals } = require('../services/quizService');

exports.admin = async (_req, res) => {
  const [totalUsers, activeUsers, totalQuizzes, publishedQuizzes, totalAttempts, avg, recent] = await Promise.all([
    User.countDocuments({ role: 'user' }),
    User.countDocuments({ role: 'user', isActive: true }),
    Quiz.countDocuments(),
    Quiz.countDocuments({ status: 'published' }),
    QuizAttempt.countDocuments(),
    Result.aggregate([{ $group: { _id: null, avgPercentage: { $avg: '$percentage' }, passed: { $sum: { $cond: [{ $eq: ['$status', 'passed'] }, 1, 0] } }, n: { $sum: 1 } } }]),
    Result.find().sort({ submittedAt: -1 }).limit(8).populate('userId', 'fullName username').populate('quizId', 'title').lean(),
  ]);
  const a = avg[0] || { avgPercentage: 0, passed: 0, n: 0 };
  ok(res, {
    totalUsers, activeUsers, totalQuizzes, publishedQuizzes, totalAttempts,
    completedAttempts: a.n,
    averagePercentage: Math.round((a.avgPercentage || 0) * 100) / 100,
    passRate: a.n ? Math.round((a.passed / a.n) * 100) : 0,
    recentActivity: recent.map((r) => ({
      id: String(r._id), user: r.userId?.fullName || 'Deleted user', quiz: r.quizId?.title || 'Deleted quiz',
      obtainedMarks: r.obtainedMarks, totalMarks: r.totalMarks, percentage: r.percentage, status: r.status, submittedAt: r.submittedAt,
    })),
  });
};

exports.user = async (req, res) => {
  const uid = req.user._id;
  const [available, attempts, results, recent] = await Promise.all([
    Quiz.find(availableFilter()).sort({ createdAt: -1 }).lean(),
    QuizAttempt.find({ userId: uid }).select('quizId status').lean(),
    Result.find({ userId: uid }).select('quizId percentage status').lean(),
    Result.find({ userId: uid }).sort({ submittedAt: -1 }).limit(5).populate('quizId', 'title').lean(),
  ]);
  const totals = await quizTotals(available.map((q) => q._id));
  const finishedQuizIds = new Set(results.map((r) => String(r.quizId)));
  const quizzes = available.map((q) => {
    const mine = attempts.filter((x) => String(x.quizId) === String(q._id));
    const open = mine.find((x) => x.status === 'in_progress');
    return { id: String(q._id), title: q.title, description: q.description, category: q.category,
      startAt: q.startAt, endAt: q.endAt, maxAttempts: q.maxAttempts, ...totals(q._id),
      attemptsUsed: mine.length, inProgressAttemptId: open ? String(open._id) : null,
      canStart: !!open || mine.length < q.maxAttempts, completed: finishedQuizIds.has(String(q._id)) };
  }).filter((q) => q.questionCount > 0);

  const pct = results.map((r) => r.percentage);
  ok(res, {
    user: req.user,
    availableQuizzes: quizzes,
    counts: {
      available: quizzes.length,
      completed: finishedQuizIds.size,
      pending: quizzes.filter((q) => !q.completed).length,
    },
    stats: {
      attempts: results.length,
      averagePercentage: pct.length ? Math.round((pct.reduce((s, v) => s + v, 0) / pct.length) * 100) / 100 : 0,
      bestPercentage: pct.length ? Math.max(...pct) : 0,
      passed: results.filter((r) => r.status === 'passed').length,
    },
    recentResults: recent.map((r) => ({ id: String(r._id), quizTitle: r.quizId?.title || 'Deleted quiz', obtainedMarks: r.obtainedMarks, totalMarks: r.totalMarks, percentage: r.percentage, status: r.status, submittedAt: r.submittedAt })),
  });
};
