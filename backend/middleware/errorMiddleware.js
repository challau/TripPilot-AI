import { AppError } from '../utils/AppError.js';

export function notFound(_request, _response, next) {
  next(new AppError(404, 'NOT_FOUND', 'API route not found.'));
}

function publicError(error) {
  if (error instanceof AppError) return error;
  if (['MongoNotConnectedError', 'MongoServerSelectionError', 'MongooseServerSelectionError'].includes(error.name) ||
      (error.name === 'MongooseError' && error.message.includes('before initial connection'))) {
    return new AppError(503, 'DATABASE_UNAVAILABLE', 'TripPilot is reconnecting to its database. Try again shortly.');
  }

  switch (error.type) {
    case 'entity.parse.failed':
      return new AppError(400, 'INVALID_JSON', 'Request body must contain valid JSON.');
    case 'entity.too.large':
      return new AppError(413, 'PAYLOAD_TOO_LARGE', 'Request body exceeds the size limit.');
    case 'encoding.unsupported':
    case 'charset.unsupported':
      return new AppError(415, 'UNSUPPORTED_BODY_ENCODING', 'Request body encoding is unsupported.');
    default:
      console.error(`Unhandled API error (${error.name}).`);
      return new AppError(500, 'INTERNAL_ERROR', 'An unexpected error occurred.');
  }
}

export function errorMiddleware(error, _request, response, next) {
  if (response.headersSent) {
    next(error);
    return;
  }

  const { status, code, message } = publicError(error);

  response.status(status).json({
    success: false,
    error: { code, message },
  });
}
