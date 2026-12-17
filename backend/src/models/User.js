const { Schema, model } = require('mongoose');
const { normalizeName } = require('../utils/helpers');

const userSchema = new Schema(
  {
    fullName: { type: String, required: true, trim: true, minlength: 2, maxlength: 100 },
    fullNameNormalized: { type: String, select: false },
    username: { type: String, required: true, unique: true, lowercase: true, trim: true, minlength: 3, maxlength: 30, match: /^[a-z0-9._-]+$/ },
    // Optional: reserved for future password/PIN authentication of quiz users.
    passwordHash: { type: String, select: false },
    role: { type: String, enum: ['admin', 'user'], default: 'user', required: true },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

userSchema.pre('validate', function () {
  if (this.fullName) this.fullNameNormalized = normalizeName(this.fullName);
});
userSchema.index({ role: 1, isActive: 1 });

userSchema.set('toJSON', {
  transform: (_doc, ret) => {
    ret.id = String(ret._id);
    delete ret._id; delete ret.__v; delete ret.passwordHash; delete ret.fullNameNormalized;
    return ret;
  },
});

module.exports = model('User', userSchema);
