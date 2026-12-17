process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_secret_test_secret_test_secret_123';
process.env.MONGODB_URI = 'mongodb://placeholder';
process.env.FRONTEND_URL = 'http://localhost:5500';
process.env.SERVE_FRONTEND = 'false';

const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const bcrypt = require('bcrypt');
const { MongoMemoryServer } = require('mongodb-memory-server');
const { connectDatabase, disconnectDatabase } = require('../src/config/database');
const { createApp } = require('../src/app');
const { User, Quiz, QuizAttempt, AttemptAnswer, Result } = require('../src/models');

let mongod, server, base, adminToken;
const api = async (method, path, { token, body } = {}) => {
  const res = await fetch(base + path, {
    method, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let json; try { json = JSON.parse(text); } catch { json = text; }
  return { status: res.status, body: json, data: json?.data };
};

before(async () => {
  mongod = await MongoMemoryServer.create();
  await connectDatabase(mongod.getUri(), 'quiz_test');
  await Promise.all([User, Quiz, QuizAttempt, AttemptAnswer, Result].map((m) => m.init()));
  await User.create({ fullName: 'Admin', username: 'admin', role: 'admin', passwordHash: await bcrypt.hash('AdminPass123', 4) });
  server = createApp().listen(0);
  base = `http://127.0.0.1:${server.address().port}/api`;
});
after(async () => { server?.close(); await disconnectDatabase(); await mongod?.stop(); });

const QUESTIONS = Array.from({ length: 8 }, (_, i) => ({
  questionText: `Question ${i + 1}?`, options: ['A', 'B', 'C', 'D'].map((t) => ({ text: `${t}${i}` })), correctIndex: i % 4, marks: 2, durationSeconds: 30, explanation: `why ${i}`,
}));
let quiz, users = {}, correctByText = {};

test('admin login, auth guard and role isolation', async () => {
  assert.equal((await api('POST', '/auth/admin/login', { body: { username: 'admin', password: 'wrong' } })).status, 401);
  const r = await api('POST', '/auth/admin/login', { body: { username: 'admin', password: 'AdminPass123' } });
  assert.equal(r.status, 200); adminToken = r.data.token;
  assert.equal(r.data.user.passwordHash, undefined);
  assert.equal((await api('GET', '/users')).status, 401);
});

test('admin creates users (unique usernames) and a quiz with questions', async () => {
  for (const [k, name] of [['user1', 'Alice Smith'], ['user2', 'Bob Jones']]) {
    const r = await api('POST', '/users', { token: adminToken, body: { fullName: name, username: k } });
    assert.equal(r.status, 201); users[k] = r.data;
  }
  assert.equal((await api('POST', '/users', { token: adminToken, body: { fullName: 'Dup', username: 'USER1' } })).status, 409);
  assert.equal((await api('GET', '/users?search=ali&status=active', { token: adminToken })).data.length, 1);

  const q = await api('POST', '/quizzes', { token: adminToken, body: { title: 'T', description: 'd' } });
  assert.equal(q.status, 201); quiz = q.data;
  assert.equal((await api('PATCH', `/quizzes/${quiz.id}/status`, { token: adminToken, body: { status: 'published' } })).status, 409); // no questions
  for (const qu of QUESTIONS) assert.equal((await api('POST', `/quizzes/${quiz.id}/questions`, { token: adminToken, body: qu })).status, 201);
  const list = (await api('GET', `/quizzes/${quiz.id}/questions`, { token: adminToken })).data;
  assert.equal(list.length, 8);
  for (const x of list) correctByText[x.questionText] = x.options.find((o) => o.id === x.correctOptionId).id;
  const pub = (await api('PATCH', `/quizzes/${quiz.id}/status`, { token: adminToken, body: { status: 'published' } })).data;
  assert.equal(pub.totalMarks, 16); assert.equal(pub.totalSeconds, 240);
  await Quiz.updateOne({ _id: quiz.id }, { maxAttempts: 2, passingPercentage: 50 });
});

test('user login: auto-registers new users, identity check, no admin access', async () => {
  const reg = await api('POST', '/auth/user/login', { body: { username: 'newbie', fullName: 'New Person' } });
  assert.equal(reg.status, 201); assert.equal(reg.data.registered, true);
  assert.equal((await api('POST', '/auth/user/login', { body: { username: 'newbie', fullName: 'new  person' } })).status, 200);
  assert.equal((await api('POST', '/auth/user/login', { body: { username: 'admin', fullName: 'Admin' } })).status, 401);
  await User.deleteOne({ username: 'newbie' });
  assert.equal((await api('POST', '/auth/user/login', { body: { username: 'user1', fullName: 'Someone Else' } })).status, 401);
  const ok = await api('POST', '/auth/user/login', { body: { username: 'USER1', fullName: '  alice   SMITH ' } });
  assert.equal(ok.status, 200); users.user1.token = ok.data.token;
  users.user2.token = (await api('POST', '/auth/user/login', { body: { username: 'user2', fullName: 'Bob Jones' } })).data.token;
  assert.equal((await api('GET', '/users', { token: users.user1.token })).status, 403);
  assert.equal((await api('GET', `/quizzes/${quiz.id}/questions`, { token: users.user1.token })).status, 403);
  assert.equal((await api('POST', '/auth/admin/login', { body: { username: 'user1', password: 'x' } })).status, 401);
});

let a1, a2;
test('each attempt gets its own persisted random order; no correct answers leak', async () => {
  const s1 = await api('POST', '/attempts/start', { token: users.user1.token, body: { quizId: quiz.id } });
  assert.equal(s1.status, 201); a1 = s1.data;
  assert.ok(!JSON.stringify(a1).includes('correctOptionId'));
  assert.equal(a1.questions.length, 8);

  // Refresh = same attempt, same order, no reshuffle.
  const again = await api('POST', '/attempts/start', { token: users.user1.token, body: { quizId: quiz.id } });
  assert.equal(again.data.id, a1.id);
  const fetched = (await api('GET', `/attempts/${a1.id}`, { token: users.user1.token })).data;
  assert.deepEqual(fetched.questions.map((q) => [q.id, q.options.map((o) => o.id)]), a1.questions.map((q) => [q.id, q.options.map((o) => o.id)]));

  // Orders are stored in MongoDB.
  const doc = await QuizAttempt.findById(a1.id).lean();
  assert.equal(doc.questionOrder.length, 8);
  assert.equal(doc.expiresAt - doc.startedAt, 240000); // 8 questions x 30s
  assert.equal(doc.optionOrder[String(doc.questionOrder[0])].length, 4);

  // Another user: across several fresh attempts at least one differs (probabilistic but ~certain).
  a2 = (await api('POST', '/attempts/start', { token: users.user2.token, body: { quizId: quiz.id } })).data;
  const sig = (a) => a.questions.map((q) => q.id + q.options.map((o) => o.id).join('')).join('|');
  assert.notEqual(sig(a1), sig(a2));
});

test('answers: validated, stable ids, can be changed and cleared', async () => {
  const q = a1.questions[0];
  const bad = await api('POST', `/attempts/${a1.id}/answers`, { token: users.user1.token, body: { questionId: q.id, selectedOptionId: 'nope' } });
  assert.equal(bad.status, 400);
  assert.equal((await api('POST', `/attempts/${a1.id}/answers`, { token: users.user2.token, body: { questionId: q.id, selectedOptionId: q.options[0].id } })).status, 404); // not owner
  assert.equal((await api('POST', `/attempts/${a1.id}/answers`, { token: users.user1.token, body: { questionId: q.id, selectedOptionId: q.options[1].id, flagged: true } })).status, 200);
  const view = (await api('GET', `/attempts/${a1.id}`, { token: users.user1.token })).data;
  assert.equal(view.questions[0].selectedOptionId, q.options[1].id);
  assert.equal(view.questions[0].flagged, true);
  assert.equal(await AttemptAnswer.countDocuments({ attemptId: a1.id }), 1);
  // Question-locking once attempts exist.
  assert.equal((await api('DELETE', `/questions/${q.id}`, { token: adminToken })).status, 409);
});

test('submit: server scores, idempotent, blocks further answers', async () => {
  // Answer: first 5 correct, 1 wrong, rest blank.
  for (let i = 0; i < 6; i++) {
    const q = a1.questions[i];
    const right = correctByText[q.text];
    const wrong = q.options.find((o) => o.id !== right).id;
    await api('POST', `/attempts/${a1.id}/answers`, { token: users.user1.token, body: { questionId: q.id, selectedOptionId: i < 5 ? right : wrong } });
  }
  const sub = await api('POST', `/attempts/${a1.id}/submit`, { token: users.user1.token });
  assert.equal(sub.status, 200);
  const r = sub.data.result;
  assert.equal(r.obtainedMarks, 10); assert.equal(r.totalMarks, 16); assert.equal(r.percentage, 62.5);
  assert.equal(r.correctCount, 5); assert.equal(r.incorrectCount, 1); assert.equal(r.unansweredCount, 2);
  assert.equal(r.status, 'passed');
  const again = await api('POST', `/attempts/${a1.id}/submit`, { token: users.user1.token });
  assert.equal(again.data.alreadySubmitted, true);
  assert.equal(await Result.countDocuments({ attemptId: a1.id }), 1);
  const late = await api('POST', `/attempts/${a1.id}/answers`, { token: users.user1.token, body: { questionId: a1.questions[7].id, selectedOptionId: a1.questions[7].options[0].id } });
  assert.equal(late.status, 409);
});

test('focus violations are recorded and the third auto-submits', async () => {
  const s = (await api('POST', '/attempts/start', { token: users.user1.token, body: { quizId: quiz.id } })).data;
  assert.equal(s.questions.length, 8);
  const v1 = await api('POST', `/attempts/${s.id}/violations`, { token: users.user1.token, body: { type: 'tab_switch' } });
  assert.deepEqual([v1.data.count, v1.data.submitted], [1, false]);
  await api('POST', `/attempts/${s.id}/violations`, { token: users.user1.token, body: { type: 'window_blur' } });
  const v3 = await api('POST', `/attempts/${s.id}/violations`, { token: users.user1.token, body: { type: 'tab_switch' } });
  assert.equal(v3.data.submitted, true);
  assert.equal((await Result.findOne({ attemptId: s.id })).violationCount, 3);
  assert.equal((await api('POST', `/attempts/${s.id}/violations`, { token: users.user2.token, body: { type: 'tab_switch' } })).status, 404);
  await QuizAttempt.deleteOne({ _id: s.id }); await Result.deleteOne({ attemptId: s.id });
});

test('timer: expired attempt is auto-finalised on the server and rejects answers', async () => {
  await QuizAttempt.updateOne({ _id: a2.id }, { $set: { expiresAt: new Date(Date.now() - 60000), startedAt: new Date(Date.now() - 360000) } });
  const q = a2.questions[0];
  const r = await api('POST', `/attempts/${a2.id}/answers`, { token: users.user2.token, body: { questionId: q.id, selectedOptionId: q.options[0].id } });
  assert.equal(r.status, 409);
  const doc = await QuizAttempt.findById(a2.id).lean();
  assert.equal(doc.status, 'expired');
  assert.equal(doc.completionTimeSeconds, 300);
  assert.equal(await Result.countDocuments({ attemptId: a2.id }), 1);
});

test('attempt limit and quiz availability are enforced', async () => {
  assert.equal((await api('POST', '/attempts/start', { token: users.user1.token, body: { quizId: quiz.id } })).status, 201); // 2nd of 2
  const a = (await api('GET', '/quizzes', { token: users.user1.token })).data[0];
  assert.equal(a.attemptsUsed, 2);
  await QuizAttempt.updateMany({ userId: users.user1.id, status: 'in_progress' }, { $set: { status: 'submitted' } });
  assert.equal((await api('POST', '/attempts/start', { token: users.user1.token, body: { quizId: quiz.id } })).body.error.code, 'ATTEMPT_LIMIT');
  await api('PATCH', `/quizzes/${quiz.id}/status`, { token: adminToken, body: { status: 'closed' } });
  assert.equal((await api('GET', '/quizzes', { token: users.user2.token })).data.length, 0);
  assert.equal((await api('POST', '/attempts/start', { token: users.user2.token, body: { quizId: quiz.id } })).body.error.code, 'QUIZ_UNAVAILABLE');
});

test('results, review, CSV export, leaderboard, dashboards', async () => {
  const mine = await api('GET', '/results', { token: users.user1.token });
  assert.equal(mine.data.length, 1);
  const detail = await api('GET', `/results/${mine.data[0].id}`, { token: users.user1.token });
  assert.equal(detail.data.review.length, 8);
  assert.ok(detail.data.review[0].correctOptionId);
  assert.equal((await api('GET', `/results/${mine.data[0].id}`, { token: users.user2.token })).status, 404);

  const all = await api('GET', `/results?quizId=${quiz.id}`, { token: adminToken });
  assert.equal(all.data.length, 2);
  assert.equal((await api('GET', '/results/export', { token: users.user1.token })).status, 403);
  const csv = await api('GET', '/results/export', { token: adminToken });
  assert.equal(csv.status, 200); assert.match(csv.body, /Alice Smith/);

  const lb = (await api('GET', `/leaderboard?quizId=${quiz.id}`, { token: users.user2.token })).data;
  assert.equal(lb.entries[0].username, 'user1'); assert.equal(lb.entries[0].rank, 1);
  assert.equal(lb.entries[1].rank, 2);

  const ad = (await api('GET', '/dashboard/admin', { token: adminToken })).data;
  assert.equal(ad.totalUsers, 2); assert.equal(ad.recentActivity.length, 2);
  const ud = (await api('GET', '/dashboard/user', { token: users.user1.token })).data;
  assert.equal(ud.stats.attempts, 1);
  assert.equal((await api('GET', `/users/${users.user1.id}/results`, { token: users.user2.token })).status, 403);
  assert.equal((await api('GET', `/users/${users.user1.id}/results`, { token: adminToken })).data.results.length, 1);
});

test('user lifecycle: deactivate blocks access; delete blocked when history exists', async () => {
  await api('PUT', `/users/${users.user2.id}`, { token: adminToken, body: { isActive: false } });
  assert.equal((await api('GET', '/auth/me', { token: users.user2.token })).status, 401);
  assert.equal((await api('POST', '/auth/user/login', { body: { username: 'user2', fullName: 'Bob Jones' } })).status, 403);
  assert.equal((await api('DELETE', `/users/${users.user2.id}`, { token: adminToken })).status, 409);
});
