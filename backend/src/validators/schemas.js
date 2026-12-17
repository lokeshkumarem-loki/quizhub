const { z } = require('zod');

const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid id');
const idParams = z.object({ id: objectId });
const optionalDate = z.preprocess((v) => (v === '' || v === undefined ? null : v), z.coerce.date().nullable());
const text = (min, max) => z.string().trim().min(min).max(max);

const username = z.string().trim().toLowerCase().min(3).max(30).regex(/^[a-z0-9._-]+$/, 'Use letters, numbers, dot, dash or underscore');
const fullName = text(2, 100);

const adminLogin = z.object({ username: z.string().trim().toLowerCase().min(1).max(60).optional(), password: z.string().min(1).max(200) });
const userLogin = z.object({ username: z.string().trim().toLowerCase().min(1).max(60), fullName: z.string().trim().min(1).max(100), password: z.string().max(200).optional() });

const userCreate = z.object({ fullName, username, isActive: z.boolean().optional() });
const userUpdate = z.object({ fullName: fullName.optional(), username: username.optional(), isActive: z.boolean().optional() }).refine((o) => Object.keys(o).length > 0, 'Nothing to update');
const userList = z.object({
  search: z.string().trim().max(60).optional(),
  status: z.enum(['active', 'inactive']).optional(),
  page: z.coerce.number().int().min(1).optional(), limit: z.coerce.number().int().min(1).max(100).optional(),
});

const quizBase = z.object({
  title: text(1, 150),
  description: z.string().trim().max(2000).default(''),
  category: z.string().trim().max(60).default('General'),
  durationMinutes: z.coerce.number().int().min(1).max(600).default(10),
  startAt: optionalDate.default(null),
  endAt: optionalDate.default(null),
  maxAttempts: z.coerce.number().int().min(1).max(100).default(1),
  passingPercentage: z.coerce.number().min(0).max(100).default(40),
});
const dateOrder = (o) => !o.startAt || !o.endAt || o.endAt > o.startAt;
const quizCreate = quizBase.refine(dateOrder, { message: 'End must be after start', path: ['endAt'] });
const quizUpdate = quizBase.partial().refine(dateOrder, { message: 'End must be after start', path: ['endAt'] });
const quizStatus = z.object({ status: z.enum(['draft', 'published', 'closed']) });
const quizList = z.object({
  search: z.string().trim().max(100).optional(),
  status: z.enum(['draft', 'published', 'closed']).optional(),
  page: z.coerce.number().int().min(1).optional(), limit: z.coerce.number().int().min(1).max(100).optional(),
});

const questionBody = z.object({
  questionText: text(1, 2000),
  options: z.array(z.object({ id: z.string().max(40).optional(), text: text(1, 500) })).min(2).max(10),
  correctIndex: z.coerce.number().int().min(0),
  marks: z.coerce.number().min(0.25).max(1000).default(1),
  durationSeconds: z.coerce.number().int().min(5).max(3600).default(60),
  explanation: z.string().trim().max(2000).default(''),
}).refine((q) => q.correctIndex < q.options.length, { message: 'Select the correct option', path: ['correctIndex'] });
const reorder = z.object({ order: z.array(objectId).min(1).max(1000) });

const startAttempt = z.object({ quizId: objectId });
const saveAnswer = z.object({
  questionId: objectId,
  selectedOptionId: z.string().max(40).nullable().optional(),
  flagged: z.boolean().optional(),
}).refine((b) => b.selectedOptionId !== undefined || b.flagged !== undefined, 'Nothing to save');

const violation = z.object({ type: z.enum(['tab_switch', 'window_blur', 'screenshot_key']) });
const resultList = z.object({
  quizId: objectId.optional(), userId: objectId.optional(),
  page: z.coerce.number().int().min(1).optional(), limit: z.coerce.number().int().min(1).max(100).optional(),
});
const leaderboardQuery = z.object({ quizId: objectId.optional(), limit: z.coerce.number().int().min(1).max(500).optional() });

module.exports = {
  idParams, adminLogin, userLogin, userCreate, userUpdate, userList, quizCreate, quizUpdate, quizStatus, quizList,
  questionBody, reorder, startAttempt, saveAnswer, violation, resultList, leaderboardQuery,
};
