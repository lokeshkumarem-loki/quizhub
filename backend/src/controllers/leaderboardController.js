const { Result } = require('../models');
const mongoose = require('mongoose');
const { ok } = require('../utils/helpers');

/**
 * Ranking: higher score first, then shorter completion time. Ties on both share the same rank
 * (1,1,3...) and are listed in a deterministic order (earlier submission, then id).
 * Each user is represented by their best attempt per quiz.
 */
exports.get = async (req, res) => {
  const limit = req.query.limit || 100;
  const match = req.query.quizId ? { quizId: new mongoose.Types.ObjectId(req.query.quizId) } : {};
  const order = { obtainedMarks: -1, completionTimeSeconds: 1, submittedAt: 1, _id: 1 };
  const rows = await Result.aggregate([
    { $match: match },
    { $sort: order },
    { $group: { _id: { userId: '$userId', quizId: '$quizId' }, doc: { $first: '$$ROOT' } } },
    { $replaceRoot: { newRoot: '$doc' } },
    { $sort: order },
    { $limit: 2000 },
    { $lookup: { from: 'users', localField: 'userId', foreignField: '_id', as: 'user' } },
    { $lookup: { from: 'quizzes', localField: 'quizId', foreignField: '_id', as: 'quiz' } },
    { $unwind: '$user' }, { $unwind: '$quiz' },
    { $match: { 'user.role': 'user' } },
  ]);
  let rank = 0, prev = null;
  const board = rows.map((r, i) => {
    if (!prev || prev.obtainedMarks !== r.obtainedMarks || prev.completionTimeSeconds !== r.completionTimeSeconds) rank = i + 1;
    prev = r;
    return {
      rank, userId: String(r.userId), fullName: r.user.fullName, username: r.user.username,
      quizId: String(r.quizId), quizTitle: r.quiz.title,
      obtainedMarks: r.obtainedMarks, totalMarks: r.totalMarks, percentage: r.percentage,
      completionTimeSeconds: r.completionTimeSeconds, submittedAt: r.submittedAt, isMe: String(r.userId) === String(req.user._id),
    };
  }).slice(0, limit);
  ok(res, { top3: board.filter((b) => b.rank <= 3).slice(0, 3), entries: board });
};
