const router = require('express').Router();
const { asyncHandler: h } = require('../utils/helpers');
const { authenticate, requireAdmin } = require('../middleware/auth');
const validate = require('../middleware/validate');
const s = require('../validators/schemas');
const auth = require('../controllers/authController');
const users = require('../controllers/userController');
const quizzes = require('../controllers/quizController');
const questions = require('../controllers/questionController');
const attempts = require('../controllers/attemptController');
const results = require('../controllers/resultController');
const leaderboard = require('../controllers/leaderboardController');
const dashboard = require('../controllers/dashboardController');
const { loginLimiter } = require('../middleware/rateLimit');

router.get('/health', (_req, res) => res.json({ success: true, data: { status: 'ok' } }));

// Authentication
router.post('/auth/admin/login', loginLimiter, validate({ body: s.adminLogin }), h(auth.adminLogin));
router.post('/auth/user/login', loginLimiter, validate({ body: s.userLogin }), h(auth.userLogin));
router.post('/auth/logout', authenticate, auth.logout);
router.get('/auth/me', authenticate, auth.me);

// Everything below requires a signed-in, active user
router.use(authenticate);

router.get('/dashboard/admin', requireAdmin, h(dashboard.admin));
router.get('/dashboard/user', h(dashboard.user));

// Users
router.get('/users', requireAdmin, validate({ query: s.userList }), h(users.list));
router.post('/users', requireAdmin, validate({ body: s.userCreate }), h(users.create));
router.get('/users/:id/results', validate({ params: s.idParams }), h(results.forUser));
router.get('/users/:id', validate({ params: s.idParams }), h(users.get));
router.put('/users/:id', requireAdmin, validate({ params: s.idParams, body: s.userUpdate }), h(users.update));
router.delete('/users/:id', requireAdmin, validate({ params: s.idParams }), h(users.remove));

// Quizzes
router.get('/quizzes', validate({ query: s.quizList }), h(quizzes.list));
router.post('/quizzes', requireAdmin, validate({ body: s.quizCreate }), h(quizzes.create));
router.get('/quizzes/:id', validate({ params: s.idParams }), h(quizzes.get));
router.put('/quizzes/:id', requireAdmin, validate({ params: s.idParams, body: s.quizUpdate }), h(quizzes.update));
router.delete('/quizzes/:id', requireAdmin, validate({ params: s.idParams }), h(quizzes.remove));
router.patch('/quizzes/:id/status', requireAdmin, validate({ params: s.idParams, body: s.quizStatus }), h(quizzes.setStatus));

// Questions (admin only: they contain the correct answers)
router.get('/quizzes/:id/questions', requireAdmin, validate({ params: s.idParams }), h(questions.list));
router.post('/quizzes/:id/questions', requireAdmin, validate({ params: s.idParams, body: s.questionBody }), h(questions.create));
router.patch('/quizzes/:id/questions/reorder', requireAdmin, validate({ params: s.idParams, body: s.reorder }), h(questions.reorder));
router.put('/questions/:id', requireAdmin, validate({ params: s.idParams, body: s.questionBody }), h(questions.update));
router.delete('/questions/:id', requireAdmin, validate({ params: s.idParams }), h(questions.remove));

// Attempts
router.post('/attempts/start', validate({ body: s.startAttempt }), h(attempts.start));
router.get('/attempts/:id', validate({ params: s.idParams }), h(attempts.get));
router.post('/attempts/:id/answers', validate({ params: s.idParams, body: s.saveAnswer }), h(attempts.saveAnswer));
router.post('/attempts/:id/violations', validate({ params: s.idParams, body: s.violation }), h(attempts.violation));
router.post('/attempts/:id/submit', validate({ params: s.idParams }), h(attempts.submit));

// Results & leaderboard
router.get('/results', validate({ query: s.resultList }), h(results.list));
router.get('/results/export', requireAdmin, validate({ query: s.resultList }), h(results.exportCsv));
router.get('/results/:id', validate({ params: s.idParams }), h(results.get));
router.get('/leaderboard', validate({ query: s.leaderboardQuery }), h(leaderboard.get));

module.exports = router;
