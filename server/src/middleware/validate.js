import { AppError } from '../utils/AppError.js';

/**
 * Validates req[source] against a zod schema. On success the parsed
 * (trimmed, coerced, defaulted) value is stored on req.validated so
 * controllers never touch raw input.
 */
export const validate = (schema, source = 'body') => (req, _res, next) => {
  const result = schema.safeParse(req[source]);
  if (!result.success) {
    const details = result.error.issues.map((issue) => ({
      field: issue.path.join('.') || null,
      message: issue.message,
    }));
    return next(new AppError(400, 'Validation failed', details));
  }
  req.validated = { ...req.validated, [source]: result.data };
  next();
};
