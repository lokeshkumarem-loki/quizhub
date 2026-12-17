const { Schema, model } = require('mongoose');

const quizSchema = new Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 150 },
    description: { type: String, trim: true, maxlength: 2000, default: '' },
    category: { type: String, trim: true, maxlength: 60, default: 'General' },
    durationMinutes: { type: Number, default: 10, min: 1, max: 600 }, // legacy; real time is the sum of question times,
    startAt: { type: Date, default: null },
    endAt: { type: Date, default: null },
    maxAttempts: { type: Number, default: 1, min: 1, max: 100 },
    passingPercentage: { type: Number, default: 40, min: 0, max: 100 },
    status: { type: String, enum: ['draft', 'published', 'closed'], default: 'draft' },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true }
);
quizSchema.index({ status: 1, startAt: 1, endAt: 1 });

quizSchema.set('toJSON', {
  transform: (_d, ret) => { ret.id = String(ret._id); delete ret._id; delete ret.__v; return ret; },
});
module.exports = model('Quiz', quizSchema);
