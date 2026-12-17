const ApiError = require('../utils/ApiError');

/** validate({ body, query, params }) - zod schemas; parsed values replace the originals. */
module.exports = (schemas) => (req, _res, next) => {
  for (const part of ['params', 'query', 'body']) {
    if (!schemas[part]) continue;
    const r = schemas[part].safeParse(req[part] ?? {});
    if (!r.success) {
      const details = r.error.issues.map((i) => ({ field: i.path.join('.'), message: i.message }));
      return next(ApiError.badRequest(details[0] ? `${details[0].field ? details[0].field + ': ' : ''}${details[0].message}` : 'Invalid request', details));
    }
    if (part === 'query') Object.defineProperty(req, 'query', { value: r.data, writable: true, configurable: true });
    else req[part] = r.data;
  }
  next();
};
