const { Schema, model } = require('mongoose');

const answerSchema = new Schema(
  {
    attemptId: { type: Schema.Types.ObjectId, ref: 'QuizAttempt', required: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    quizId: { type: Schema.Types.ObjectId, ref: 'Quiz', required: true },
    questionId: { type: Schema.Types.ObjectId, ref: 'Question', required: true },
    selectedOptionId: { type: String, required: true },
    isCorrect: { type: Boolean, default: null },
    marksAwarded: { type: Number, default: null },
  },
  { timestamps: { createdAt: false, updatedAt: true }, collection: 'attemptAnswers' }
);
answerSchema.index({ attemptId: 1, questionId: 1 }, { unique: true });

module.exports = model('AttemptAnswer', answerSchema);
