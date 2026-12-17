const { Schema, model } = require('mongoose');

const resultSchema = new Schema({
  attemptId: { type: Schema.Types.ObjectId, ref: 'QuizAttempt', required: true, unique: true },
  userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  quizId: { type: Schema.Types.ObjectId, ref: 'Quiz', required: true },
  obtainedMarks: { type: Number, required: true },
  totalMarks: { type: Number, required: true },
  percentage: { type: Number, required: true },
  correctCount: { type: Number, default: 0 },
  incorrectCount: { type: Number, default: 0 },
  unansweredCount: { type: Number, default: 0 },
  completionTimeSeconds: { type: Number, required: true },
  violationCount: { type: Number, default: 0 },
  status: { type: String, enum: ['passed', 'failed'], required: true },
  submittedAt: { type: Date, required: true },
});
resultSchema.index({ quizId: 1, obtainedMarks: -1, completionTimeSeconds: 1 });
resultSchema.index({ userId: 1, submittedAt: -1 });

resultSchema.set('toJSON', {
  transform: (_d, ret) => { ret.id = String(ret._id); delete ret._id; delete ret.__v; return ret; },
});
module.exports = model('Result', resultSchema);
