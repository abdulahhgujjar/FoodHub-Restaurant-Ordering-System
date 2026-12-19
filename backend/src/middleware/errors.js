import { AppError, NotFoundError } from '../errors.js';

export function notFound() {
  throw new NotFoundError();
}

// Turns any error into { message } JSON. Unexpected errors are logged on the
// server but their details are never sent to the browser.
// Express recognises error handlers by their four parameters.
export function errorHandler(err, req, res, _next) {
  const { status, message } = describe(err);
  if (status === 500) console.error(err);
  res.status(status).json({ message });
}

function describe(err) {
  if (err instanceof AppError) return { status: err.status, message: err.message };
  if (err.name === 'CastError') return { status: 400, message: 'Invalid id' };
  if (err.code === 11000) return { status: 409, message: 'That already exists' };
  if (err.type === 'entity.parse.failed') return { status: 400, message: 'Invalid JSON' };
  if (err.type === 'entity.too.large') return { status: 413, message: 'Request is too large' };
  return { status: 500, message: 'Something went wrong on the server' };
}
