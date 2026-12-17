const { Schema, model } = require('mongoose');

const optionSchema = new Schema(
  { id: { type: String, required: true }, text: { type: String, required: true, trim: true, maxlength: 500 } },
  { _id: false }
);

const questionSchema = new Schema(
  {
    quizId: { type: Schema.Types.ObjectId, ref: 'Quiz', required: true },
    questionText: { type: String, required: true, trim: true, maxlength: 2000 },
    options: {
      type: [optionSchema],
      validate: [(v) => v.length >= 2 && v.length <= 10, 'A question needs between 2 and 10 options'],
    },
    correctOptionId: { type: String, required: true },
    durationSeconds: { type: Number, required: true, min: 5, max: 3600, default: 60 },
    marks: { type: Number, required: true, min: 0.25, max: 1000, default: 1 },
    explanation: { type: String, trim: true, maxlength: 2000, default: '' },
    position: { type: Number, required: true, default: 0 },
  },
  { timestamps: true }
);
questionSchema.index({ quizId: 1, position: 1 });
questionSchema.pre('validate', function () {
  if (!this.options.some((o) => o.id === this.correctOptionId)) this.invalidate('correctOptionId', 'Correct option must be one of the options');
});

questionSchema.set('toJSON', {
  transform: (_d, ret) => { ret.id = String(ret._id); delete ret._id; delete ret.__v; return ret; },
});
module.exports = model('Question', questionSchema);
