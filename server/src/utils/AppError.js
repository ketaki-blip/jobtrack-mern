/**
 * Operational error with an HTTP status code.
 * Thrown anywhere in the request pipeline and turned into a JSON
 * response by the central error handler.
 */
export class AppError extends Error {
  constructor(statusCode, message, details) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.details = details;
  }
}
