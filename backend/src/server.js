const { config, validateConfig } = require('./config/env');
const { connectDatabase } = require('./config/database');
const { createApp } = require('./app');
const { User, Quiz, Question, QuizAttempt, AttemptAnswer, Result } = require('./models');

(async () => {
  validateConfig();
  await connectDatabase();
  console.log(`Connected to MongoDB database "${config.dbName}"`);
  // Make sure indexes exist (cheap no-op when they already do).
  await Promise.all([User, Quiz, Question, QuizAttempt, AttemptAnswer, Result].map((m) => m.init()));
  const app = createApp();
  const server = app.listen(config.port, () => console.log(`Quiz API listening on :${config.port} (${config.env})`));
  const stop = () => server.close(() => process.exit(0));
  process.on('SIGTERM', stop); process.on('SIGINT', stop);
})().catch((e) => { console.error(e.message); process.exit(1); });
