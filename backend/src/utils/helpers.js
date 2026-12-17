const crypto = require('crypto');
const mongoose = require('mongoose');

const asyncHandler = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
const ok = (res, data, meta, status = 200) => res.status(status).json({ success: true, data, ...(meta ? { meta } : {}) });

/** Unbiased Fisher-Yates shuffle (uses crypto randomness). Returns a new array. */
function fisherYates(input) {
  const a = input.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = crypto.randomInt(i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const round2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;
const newOptionId = () => new mongoose.Types.ObjectId().toString();
const normalizeName = (s) => String(s || '').trim().replace(/\s+/g, ' ').toLowerCase();
const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function paginate(query) {
  const page = Math.max(1, Number(query.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(query.limit) || 20));
  return { page, limit, skip: (page - 1) * limit };
}

/** Neutralise spreadsheet formula injection and quote CSV cells. */
function csvCell(v) {
  let s = v === null || v === undefined ? '' : v instanceof Date ? v.toISOString() : String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
  return `"${s.replace(/"/g, '""')}"`;
}

module.exports = { asyncHandler, ok, fisherYates, round2, newOptionId, normalizeName, escapeRegex, paginate, csvCell };
