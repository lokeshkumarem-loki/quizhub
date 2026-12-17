const svc = require('../services/attemptService');
const { ok } = require('../utils/helpers');

exports.start = async (req, res) => {
  const { attempt, resumed } = await svc.startAttempt(req.user, req.body.quizId);
  ok(res, { ...(await svc.buildAttemptView(attempt)), resumed }, null, resumed ? 200 : 201);
};

exports.get = async (req, res) => {
  const attempt = await svc.loadOwnedAttempt(req.user, req.params.id);
  const view = await svc.buildAttemptView(attempt);
  if (attempt.status !== 'in_progress') {
    const result = await svc.ensureResult(attempt);
    view.resultId = String(result._id);
  }
  ok(res, view);
};

exports.saveAnswer = async (req, res) => {
  const attempt = await svc.loadOwnedAttempt(req.user, req.params.id);
  await svc.saveAnswer(attempt, req.body);
  ok(res, { saved: true, serverTime: new Date() });
};

exports.violation = async (req, res) => {
  const attempt = await svc.loadOwnedAttempt(req.user, req.params.id);
  if (attempt.status !== 'in_progress') {
    const result = await svc.ensureResult(attempt);
    return ok(res, { count: attempt.violationCount || 0, max: require('../config/env').config.maxViolations, submitted: true, resultId: String(result._id) });
  }
  ok(res, await svc.recordViolation(attempt, req.body.type));
};

exports.submit = async (req, res) => {
  const attempt = await svc.loadOwnedAttempt(req.user, req.params.id);
  const { result, alreadySubmitted } = await svc.finalizeAttempt(attempt._id);
  ok(res, { resultId: String(result._id), alreadySubmitted, result });
};
