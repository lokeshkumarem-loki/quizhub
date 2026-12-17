const { Question, QuizAttempt } = require('../models');

/** Derived: question count and total marks for each quiz id. */
async function quizTotals(quizIds) {
  const rows = await Question.aggregate([
    { $match: { quizId: { $in: quizIds } } },
    { $group: { _id: '$quizId', questionCount: { $sum: 1 }, totalMarks: { $sum: '$marks' }, totalSeconds: { $sum: { $ifNull: ['$durationSeconds', 60] } } } },
  ]);
  const map = new Map(rows.map((r) => [String(r._id), r]));
  return (id) => {
    const r = map.get(String(id));
    const totalSeconds = r ? r.totalSeconds : 0;
    return { questionCount: r ? r.questionCount : 0, totalMarks: r ? Math.round(r.totalMarks * 100) / 100 : 0, totalSeconds, durationMinutes: Math.ceil(totalSeconds / 60) };
  };
}

function availabilityOf(quiz, now = new Date()) {
  if (quiz.status === 'draft') return 'draft';
  if (quiz.status === 'closed') return 'closed';
  if (quiz.startAt && now < quiz.startAt) return 'upcoming';
  if (quiz.endAt && now > quiz.endAt) return 'ended';
  return 'open';
}

/** Mongo filter for published quizzes that can be taken right now. */
function availableFilter(now = new Date()) {
  return {
    status: 'published',
    $and: [
      { $or: [{ startAt: null }, { startAt: { $lte: now } }] },
      { $or: [{ endAt: null }, { endAt: { $gte: now } }] },
    ],
  };
}

async function hasAttempts(quizId) {
  return !!(await QuizAttempt.exists({ quizId }));
}

module.exports = { quizTotals, availabilityOf, availableFilter, hasAttempts };
