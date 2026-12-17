const { Quiz, Question } = require('../models');
const ApiError = require('../utils/ApiError');
const { ok, newOptionId } = require('../utils/helpers');
const { hasAttempts } = require('../services/quizService');

async function assertEditable(quizId) {
  if (await hasAttempts(quizId)) {
    throw ApiError.conflict('This quiz already has attempts, so its questions can no longer be changed.', 'QUIZ_LOCKED');
  }
}

/** Keeps existing option ids (stable), assigns new ids to new options, resolves the correct option. */
function buildOptions(body, existing = []) {
  const known = new Set(existing.map((o) => o.id));
  const seen = new Set();
  const options = body.options.map((o) => {
    let id = o.id && known.has(o.id) && !seen.has(o.id) ? o.id : newOptionId();
    seen.add(id);
    return { id, text: o.text };
  });
  return { options, correctOptionId: options[body.correctIndex].id };
}

exports.list = async (req, res) => {
  if (!(await Quiz.exists({ _id: req.params.id }))) throw ApiError.notFound('Quiz not found');
  ok(res, await Question.find({ quizId: req.params.id }).sort({ position: 1, createdAt: 1 }));
};

exports.create = async (req, res) => {
  const quiz = await Quiz.findById(req.params.id).select('_id');
  if (!quiz) throw ApiError.notFound('Quiz not found');
  await assertEditable(quiz._id);
  const last = await Question.findOne({ quizId: quiz._id }).sort({ position: -1 }).select('position').lean();
  const q = await Question.create({
    quizId: quiz._id, questionText: req.body.questionText, marks: req.body.marks, durationSeconds: req.body.durationSeconds, explanation: req.body.explanation,
    position: last ? last.position + 1 : 1, ...buildOptions(req.body),
  });
  ok(res, q, null, 201);
};

exports.update = async (req, res) => {
  const q = await Question.findById(req.params.id);
  if (!q) throw ApiError.notFound('Question not found');
  await assertEditable(q.quizId);
  Object.assign(q, { questionText: req.body.questionText, marks: req.body.marks, durationSeconds: req.body.durationSeconds, explanation: req.body.explanation, ...buildOptions(req.body, q.options) });
  await q.save();
  ok(res, q);
};

exports.remove = async (req, res) => {
  const q = await Question.findById(req.params.id);
  if (!q) throw ApiError.notFound('Question not found');
  await assertEditable(q.quizId);
  await q.deleteOne();
  const rest = await Question.find({ quizId: q.quizId }).sort({ position: 1 }).select('_id');
  await Question.bulkWrite(rest.map((r, i) => ({ updateOne: { filter: { _id: r._id }, update: { $set: { position: i + 1 } } } })));
  ok(res, { deleted: true });
};

exports.reorder = async (req, res) => {
  const existing = await Question.find({ quizId: req.params.id }).select('_id').lean();
  const ids = req.body.order;
  if (ids.length !== existing.length || new Set(ids).size !== ids.length || !existing.every((e) => ids.includes(String(e._id)))) {
    throw ApiError.badRequest('Order must list every question of the quiz exactly once');
  }
  await Question.bulkWrite(ids.map((id, i) => ({ updateOne: { filter: { _id: id }, update: { $set: { position: i + 1 } } } })));
  ok(res, await Question.find({ quizId: req.params.id }).sort({ position: 1 }));
};
