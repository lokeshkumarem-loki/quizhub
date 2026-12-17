/**
 * Idempotent database initialisation: collections, indexes, admin account, sample quiz.
 * Safe to run repeatedly.   Usage: npm run setup-db
 */
const bcrypt = require('bcrypt');
const { config, validateConfig } = require('../src/config/env');
const { connectDatabase, disconnectDatabase } = require('../src/config/database');
const mongoose = require('mongoose');
const { User, Quiz, Question, QuizAttempt, AttemptAnswer, Result } = require('../src/models');
const { newOptionId } = require('../src/utils/helpers');

const SAMPLE_TITLE = 'Sample Quiz: General Knowledge';
const SAMPLE_QUESTIONS = [
  { q: 'What is the capital of France?', o: ['Berlin', 'Madrid', 'Paris', 'Rome'], c: 2, e: 'Paris has been the capital of France for centuries.' },
  { q: 'Which planet is known as the Red Planet?', o: ['Venus', 'Mars', 'Jupiter', 'Mercury'], c: 1, e: 'Iron oxide on its surface gives Mars a red colour.' },
  { q: 'What is 12 x 8?', o: ['86', '96', '108', '88'], c: 1, e: '12 x 8 = 96.' },
  { q: 'Which language runs natively in web browsers?', o: ['Python', 'Java', 'JavaScript', 'C#'], c: 2, e: 'Browsers ship a JavaScript engine.' },
  { q: 'What is the largest ocean on Earth?', o: ['Atlantic', 'Indian', 'Arctic', 'Pacific'], c: 3, e: 'The Pacific covers about a third of the planet.' },
];

(async () => {
  validateConfig({ needAdmin: true });
  console.log('Connecting to MongoDB Atlas...');
  await connectDatabase();
  console.log(`Connected. Database: ${config.dbName}`);

  const models = { User, Quiz, Question, QuizAttempt, AttemptAnswer, Result };
  const existing = new Set((await mongoose.connection.db.listCollections().toArray()).map((c) => c.name));
  for (const m of Object.values(models)) {
    if (!existing.has(m.collection.name)) { await m.createCollection(); console.log(`  + created collection ${m.collection.name}`); }
  }
  for (const [name, m] of Object.entries(models)) { await m.syncIndexes(); console.log(`  indexes ready: ${name}`); }

  let admin = await User.findOne({ username: config.adminUsername }).select('+passwordHash');
  if (!admin) {
    admin = await User.create({
      fullName: config.adminFullName, username: config.adminUsername, role: 'admin', isActive: true,
      passwordHash: await bcrypt.hash(config.adminPassword, 12),
    });
    console.log(`  + created admin "${admin.username}"`);
  } else console.log(`  admin "${admin.username}" already exists (password unchanged)`);

  let quiz = await Quiz.findOne({ title: SAMPLE_TITLE });
  if (!quiz) {
    quiz = await Quiz.create({
      title: SAMPLE_TITLE, description: 'A short sample quiz to try out the platform.', category: 'General',
      durationMinutes: 10, maxAttempts: 3, passingPercentage: 60, status: 'published', createdBy: admin._id,
    });
    await Question.insertMany(SAMPLE_QUESTIONS.map((s, i) => {
      const options = s.o.map((text) => ({ id: newOptionId(), text }));
      return { quizId: quiz._id, questionText: s.q, options, correctOptionId: options[s.c].id, marks: 2, durationSeconds: 30, explanation: s.e, position: i + 1 };
    }));
    console.log(`  + created sample quiz with ${SAMPLE_QUESTIONS.length} questions`);
  } else console.log('  sample quiz already exists');

  console.log('\nDatabase setup completed successfully.');
})()
  .catch((e) => { console.error('\nSetup failed:', e.message); process.exitCode = 1; })
  .finally(() => disconnectDatabase());
