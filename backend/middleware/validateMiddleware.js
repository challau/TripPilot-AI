import { AppError } from '../utils/AppError.js';

export function validated(schema, value) {
  const result = schema.safeParse(value);
  if (result.success) return result.data;

  const issue = result.error.issues[0];
  const field = issue.path.join('.');
  throw new AppError(400, 'VALIDATION_ERROR', [field, issue.message].filter(Boolean).join(' — '));
}

export function validateBody(schema) {
  return (request, _response, next) => {
    request.validated = validated(schema, request.body);
    next();
  };
}
