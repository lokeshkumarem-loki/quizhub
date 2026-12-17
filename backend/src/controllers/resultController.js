const { Result, QuizAttempt, Question, AttemptAnswer, Quiz, User } = require('../models');
const ApiError = require('../utils/ApiError');
const { ok, paginate, csvCell } = require('../utils/helpers');

const shape = (r) => ({
  id: String(r._id), attemptId: String(r.attemptId),
  user: r.userId && r.userId._id ? { id: String(r.userId._id), fullName: r.userId.fullName, username: r.userId.username } : { id: String(r.userId) },
  quiz: r.quizId && r.quizId._id ? { id: String(r.quizId._id), title: r.quizId.title, category: r.quizId.category } : { id: String(r.quizId) },
  obtainedMarks: r.obtainedMarks, totalMarks: r.totalMarks, percentage: r.percentage,
  correctCount: r.correctCount, incorrectCount: r.incorrectCount, unansweredCount: r.unansweredCount,
  completionTimeSeconds: r.completionTimeSeconds, violationCount: r.violationCount || 0, status: r.status, submittedAt: r.submittedAt,
});

function scopedFilter(req) {
  const f = {};
  if (req.query.quizId) f.quizId = req.query.quizId;
  if (req.user.role === 'admin') { if (req.query.userId) f.userId = req.query.userId; }
  else f.userId = req.user._id; // users only ever see their own results
  return f;
}

const populated = (q) => q.populate('userId', 'fullName username').populate('quizId', 'title category');

exports.list = async (req, res) => {
  const { page, limit, skip } = paginate(req.query);
  const filter = scopedFilter(req);
  const [rows, total] = await Promise.all([
    populated(Result.find(filter).sort({ submittedAt: -1 }).skip(skip).limit(limit).lean()),
    Result.countDocuments(filter),
  ]);
  ok(res, rows.map(shape), { page, limit, total, pages: Math.ceil(total / limit) });
};

exports.exportCsv = async (req, res) => {
  const rows = await populated(Result.find(scopedFilter(req)).sort({ submittedAt: -1 }).limit(50000).lean());
  const head = ['User', 'Username', 'Quiz', 'Obtained Marks', 'Total Marks', 'Percentage', 'Correct', 'Incorrect', 'Unanswered', 'Completion Time (s)', 'Focus Violations', 'Status', 'Submitted At'];
  const lines = [head.map(csvCell).join(',')];
  for (const r of rows.map(shape)) {
    lines.push([r.user.fullName, r.user.username, r.quiz.title, r.obtainedMarks, r.totalMarks, r.percentage, r.correctCount, r.incorrectCount, r.unansweredCount, r.completionTimeSeconds, r.violationCount, r.status, r.submittedAt].map(csvCell).join(','));
  }
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="quiz-results.csv"');
  res.send('\uFEFF' + lines.join('\r\n'));
};

/** Result with a per-question review. Correct answers are revealed only after submission. */
exports.get = async (req, res) => {
  const result = await populated(Result.findById(req.params.id).lean());
  if (!result) throw ApiError.notFound('Result not found');
  const ownerId = result.userId._id || result.userId;
  if (req.user.role !== 'admin' && String(ownerId) !== String(req.user._id)) throw ApiError.notFound('Result not found');

  const attempt = await QuizAttempt.findById(result.attemptId).lean();
  const [questions, answers, quiz] = await Promise.all([
    Question.find({ _id: { $in: attempt.questionOrder } }).lean(),
    AttemptAnswer.find({ attemptId: attempt._id }).lean(),
    Quiz.findById(attempt.quizId).select('passingPercentage').lean(),
  ]);
  const qMap = new Map(questions.map((q) => [String(q._id), q]));
  const aMap = new Map(answers.map((a) => [String(a.questionId), a]));
  const order = attempt.optionOrder instanceof Map ? Object.fromEntries(attempt.optionOrder) : attempt.optionOrder || {};

  const review = attempt.questionOrder.map((qid) => {
    const q = qMap.get(String(qid));
    if (!q) return null;
    const byId = new Map(q.options.map((o) => [o.id, o]));
    const a = aMap.get(String(qid));
    return {
      id: String(q._id), text: q.questionText, marks: q.marks, explanation: q.explanation,
      options: (order[String(qid)] || []).map((id) => byId.get(id)).filter(Boolean).map((o) => ({ id: o.id, text: o.text })),
      selectedOptionId: a ? a.selectedOptionId : null, correctOptionId: q.correctOptionId,
      isCorrect: a ? !!a.isCorrect : false, marksAwarded: a ? a.marksAwarded || 0 : 0,
    };
  }).filter(Boolean);
  ok(res, { ...shape(result), passingPercentage: quiz ? quiz.passingPercentage : null, attemptStatus: attempt.status, startedAt: attempt.startedAt, review });
};

exports.forUser = async (req, res) => {
  if (req.user.role !== 'admin' && String(req.user._id) !== req.params.id) throw ApiError.forbidden();
  const user = await User.findById(req.params.id);
  if (!user) throw ApiError.notFound('User not found');
  const rows = await populated(Result.find({ userId: user._id }).sort({ submittedAt: -1 }).limit(500).lean());
  ok(res, { user, results: rows.map(shape) });
};
