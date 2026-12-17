const { Schema, model } = require('mongoose');

const attemptSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    quizId: { type: Schema.Types.ObjectId, ref: 'Quiz', required: true },
    // Randomised order, generated once at start and never re-shuffled.
    questionOrder: [{ type: Schema.Types.ObjectId }],
    optionOrder: { type: Map, of: [String] },
    flaggedQuestionIds: [{ type: Schema.Types.ObjectId }],
    violationCount: { type: Number, default: 0 },
    violations: { type: [new Schema({ type: String, at: Date }, { _id: false })], default: [] },
    startedAt: { type: Date, required: true },
    expiresAt: { type: Date, required: true },
    submittedAt: { type: Date, default: null },
    // in_progress -> submitted (by user) | expired (time ran out)
    status: { type: String, enum: ['in_progress', 'submitted', 'expired'], default: 'in_progress' },
    totalMarks: { type: Number, required: true },
    obtainedMarks: { type: Number, default: null },
    percentage: { type: Number, default: null },
    correctCount: { type: Number, default: null },
    incorrectCount: { type: Number, default: null },
    unansweredCount: { type: Number, default: null },
    completionTimeSeconds: { type: Number, default: null },
    passed: { type: Boolean, default: null },
  },
  { timestamps: true, collection: 'quizAttempts' }
);
attemptSchema.index({ userId: 1, quizId: 1 });
// Guarantees at most one in-progress attempt per user and quiz, even under concurrent requests.
attemptSchema.index({ userId: 1, quizId: 1 }, { unique: true, partialFilterExpression: { status: 'in_progress' }, name: 'one_in_progress_per_user_quiz' });
attemptSchema.index({ status: 1, expiresAt: 1 });

module.exports = model('QuizAttempt', attemptSchema);
