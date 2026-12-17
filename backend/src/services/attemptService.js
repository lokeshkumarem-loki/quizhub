const mongoose = require('mongoose');
const { config } = require('../config/env');
const ApiError = require('../utils/ApiError');
const { fisherYates, round2 } = require('../utils/helpers');
const { Quiz, Question, QuizAttempt, AttemptAnswer, Result } = require('../models');
const { availabilityOf } = require('./quizService');

const toId = (v) => new mongoose.Types.ObjectId(String(v));

/** Starts (or resumes) an attempt. Randomised orders are generated once and persisted. */
async function startAttempt(user, quizId) {
  const quiz = await Quiz.findById(quizId).lean();
  if (!quiz) throw ApiError.notFound('Quiz not found');

  // Resume an unfinished attempt; finalize it first when its time has run out.
  const open = await QuizAttempt.findOne({ userId: user._id, quizId: quiz._id, status: 'in_progress' });
  if (open) {
    if (open.expiresAt > new Date()) return { attempt: open, resumed: true };
    await finalizeAttempt(open._id);
  }

  const availability = availabilityOf(quiz);
  if (availability !== 'open') throw ApiError.conflict(`This quiz is not available (${availability})`, 'QUIZ_UNAVAILABLE');

  const used = await QuizAttempt.countDocuments({ userId: user._id, quizId: quiz._id });
  if (used >= quiz.maxAttempts) throw ApiError.conflict('You have used all attempts for this quiz', 'ATTEMPT_LIMIT');

  const questions = await Question.find({ quizId: quiz._id }).lean();
  if (!questions.length) throw ApiError.conflict('This quiz has no questions yet', 'QUIZ_EMPTY');

  // Independent Fisher-Yates shuffles for this attempt only.
  const questionOrder = fisherYates(questions.map((q) => q._id));
  const optionOrder = {};
  for (const q of questions) optionOrder[String(q._id)] = fisherYates(q.options.map((o) => o.id));

  const startedAt = new Date();
  const totalSeconds = questions.reduce((s, q) => s + (q.durationSeconds || 60), 0); // quiz time = sum of question times
  let expiresAt = new Date(startedAt.getTime() + totalSeconds * 1000);
  if (quiz.endAt && quiz.endAt < expiresAt) expiresAt = quiz.endAt; // cannot run past the quiz window
  const totalMarks = round2(questions.reduce((s, q) => s + q.marks, 0));

  try {
    const attempt = await QuizAttempt.create({
      userId: user._id, quizId: quiz._id, questionOrder, optionOrder, startedAt, expiresAt, totalMarks, status: 'in_progress',
    });
    return { attempt, resumed: false };
  } catch (e) {
    if (e.code === 11000) { // concurrent start: return the attempt that won
      const existing = await QuizAttempt.findOne({ userId: user._id, quizId: quiz._id, status: 'in_progress' });
      if (existing) return { attempt: existing, resumed: true };
    }
    throw e;
  }
}

/** Builds the client view of an attempt (never includes correct answers). */
async function buildAttemptView(attemptDoc) {
  const attempt = attemptDoc.toObject ? attemptDoc.toObject({ flattenMaps: true }) : attemptDoc;
  const [quiz, questions, answers] = await Promise.all([
    Quiz.findById(attempt.quizId).lean(),
    Question.find({ _id: { $in: attempt.questionOrder } }).lean(),
    AttemptAnswer.find({ attemptId: attempt._id }).lean(),
  ]);
  const qMap = new Map(questions.map((q) => [String(q._id), q]));
  const selected = new Map(answers.map((a) => [String(a.questionId), a.selectedOptionId]));
  const flagged = new Set((attempt.flaggedQuestionIds || []).map(String));
  const optOrder = attempt.optionOrder || {};

  const list = attempt.questionOrder.map((qid) => {
    const q = qMap.get(String(qid));
    if (!q) return null;
    const byId = new Map(q.options.map((o) => [o.id, o]));
    return {
      id: String(q._id),
      text: q.questionText,
      marks: q.marks,
      options: (optOrder[String(q._id)] || []).map((id) => byId.get(id)).filter(Boolean).map((o) => ({ id: o.id, text: o.text })),
      selectedOptionId: selected.get(String(q._id)) || null,
      flagged: flagged.has(String(q._id)),
    };
  }).filter(Boolean);

  return {
    id: String(attempt._id),
    quizId: String(attempt.quizId),
    quizTitle: quiz ? quiz.title : '',
    durationMinutes: Math.round((new Date(attempt.expiresAt) - new Date(attempt.startedAt)) / 60000),
    status: attempt.status,
    startedAt: attempt.startedAt,
    expiresAt: attempt.expiresAt,
    serverTime: new Date(),
    totalMarks: attempt.totalMarks,
    questions: list,
  };
}

/** Saves (or clears) an answer and/or the review flag. Validated against the stored attempt. */
async function saveAnswer(attempt, { questionId, selectedOptionId, flagged }) {
  if (attempt.status !== 'in_progress') throw ApiError.conflict('This attempt is already submitted', 'ATTEMPT_CLOSED');
  const graceMs = config.submitGraceSeconds * 1000;
  if (Date.now() > attempt.expiresAt.getTime() + graceMs) {
    await finalizeAttempt(attempt._id);
    throw ApiError.conflict('Time is up. Your attempt was submitted automatically.', 'ATTEMPT_EXPIRED');
  }
  if (!attempt.questionOrder.some((q) => String(q) === questionId)) throw ApiError.badRequest('Question is not part of this attempt');

  if (selectedOptionId !== undefined) {
    if (selectedOptionId === null) {
      await AttemptAnswer.deleteOne({ attemptId: attempt._id, questionId });
    } else {
      const q = await Question.findById(questionId).select('options').lean();
      if (!q || !q.options.some((o) => o.id === selectedOptionId)) throw ApiError.badRequest('Invalid option for this question');
      await AttemptAnswer.updateOne(
        { attemptId: attempt._id, questionId },
        { $set: { selectedOptionId, userId: attempt.userId, quizId: attempt.quizId, isCorrect: null, marksAwarded: null } },
        { upsert: true }
      );
    }
  }
  if (flagged !== undefined) {
    await QuizAttempt.updateOne({ _id: attempt._id, status: 'in_progress' }, flagged ? { $addToSet: { flaggedQuestionIds: toId(questionId) } } : { $pull: { flaggedQuestionIds: toId(questionId) } });
  }
}

/**
 * Scores and closes an attempt on the server. Idempotent and race-safe:
 * only the request that flips in_progress -> submitted/expired performs grading.
 */
async function finalizeAttempt(attemptId) {
  const attempt = await QuizAttempt.findById(attemptId).lean();
  if (!attempt) throw ApiError.notFound('Attempt not found');
  if (attempt.status !== 'in_progress') return { result: await ensureResult(attempt), alreadySubmitted: true };

  const [questions, answers] = await Promise.all([
    Question.find({ _id: { $in: attempt.questionOrder } }).lean(),
    AttemptAnswer.find({ attemptId }).lean(),
  ]);
  const qMap = new Map(questions.map((q) => [String(q._id), q]));
  const graded = []; let obtained = 0, correct = 0, incorrect = 0;
  for (const a of answers) {
    const q = qMap.get(String(a.questionId));
    if (!q) continue;
    const isCorrect = q.correctOptionId === a.selectedOptionId;
    const marksAwarded = isCorrect ? q.marks : 0;
    if (isCorrect) { correct++; obtained += q.marks; } else incorrect++;
    graded.push({ id: a._id, isCorrect, marksAwarded });
  }
  const unanswered = attempt.questionOrder.length - correct - incorrect;
  const now = new Date();
  const end = now < attempt.expiresAt ? now : attempt.expiresAt;
  const percentage = attempt.totalMarks > 0 ? round2((obtained / attempt.totalMarks) * 100) : 0;
  const quiz = await Quiz.findById(attempt.quizId).select('passingPercentage').lean();

  const claimed = await QuizAttempt.findOneAndUpdate(
    { _id: attemptId, status: 'in_progress' },
    {
      $set: {
        status: now > attempt.expiresAt ? 'expired' : 'submitted',
        submittedAt: now,
        obtainedMarks: round2(obtained), percentage,
        correctCount: correct, incorrectCount: incorrect, unansweredCount: Math.max(0, unanswered),
        completionTimeSeconds: Math.max(0, Math.round((end - attempt.startedAt) / 1000)),
        passed: percentage >= (quiz ? quiz.passingPercentage : 0),
      },
    },
    { new: true }
  ).lean();
  if (!claimed) return { result: await ensureResult(await QuizAttempt.findById(attemptId).lean()), alreadySubmitted: true };

  if (graded.length) {
    await AttemptAnswer.bulkWrite(graded.map((g) => ({ updateOne: { filter: { _id: g.id }, update: { $set: { isCorrect: g.isCorrect, marksAwarded: g.marksAwarded } } } })));
  }
  return { result: await ensureResult(claimed), alreadySubmitted: false };
}

/** Creates the results document from a finished attempt if it does not exist yet. */
async function ensureResult(attempt) {
  const existing = await Result.findOne({ attemptId: attempt._id });
  if (existing) return existing;
  try {
    return await Result.create({
      attemptId: attempt._id, userId: attempt.userId, quizId: attempt.quizId,
      obtainedMarks: attempt.obtainedMarks, totalMarks: attempt.totalMarks, percentage: attempt.percentage,
      correctCount: attempt.correctCount, incorrectCount: attempt.incorrectCount, unansweredCount: attempt.unansweredCount,
      completionTimeSeconds: attempt.completionTimeSeconds, violationCount: attempt.violationCount || 0, status: attempt.passed ? 'passed' : 'failed', submittedAt: attempt.submittedAt,
    });
  } catch (e) {
    if (e.code === 11000) return Result.findOne({ attemptId: attempt._id });
    throw e;
  }
}

/** Records a focus-loss / tab-switch event. Reaching the limit submits the attempt automatically (server-enforced). */
async function recordViolation(attempt, type) {
  const max = config.maxViolations;
  const updated = await QuizAttempt.findOneAndUpdate(
    { _id: attempt._id, status: 'in_progress' },
    { $push: { violations: { $each: [{ type, at: new Date() }], $slice: -50 } }, $inc: { violationCount: 1 } },
    { new: true }
  );
  if (!updated) throw ApiError.conflict('This attempt is already submitted', 'ATTEMPT_CLOSED');
  if (updated.violationCount >= max) {
    const { result } = await finalizeAttempt(updated._id);
    return { count: updated.violationCount, max, submitted: true, resultId: String(result._id) };
  }
  return { count: updated.violationCount, max, submitted: false };
}

/** Loads an attempt owned by the user (admins may read any), lazily closing it when expired. */
async function loadOwnedAttempt(user, id, { allowAdmin = false } = {}) {
  const attempt = await QuizAttempt.findById(id);
  if (!attempt) throw ApiError.notFound('Attempt not found');
  const owner = String(attempt.userId) === String(user._id);
  if (!owner && !(allowAdmin && user.role === 'admin')) throw ApiError.notFound('Attempt not found');
  if (attempt.status === 'in_progress' && Date.now() > attempt.expiresAt.getTime() + config.submitGraceSeconds * 1000) {
    await finalizeAttempt(attempt._id);
    return QuizAttempt.findById(id);
  }
  return attempt;
}

module.exports = { recordViolation, startAttempt, buildAttemptView, saveAnswer, finalizeAttempt, ensureResult, loadOwnedAttempt };
