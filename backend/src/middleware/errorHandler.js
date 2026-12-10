import { getSupabaseClient, isSupabaseConfigured } from '../config/supabase.js';

export class AppError extends Error {
  constructor(message, statusCode = 500, code = 'INTERNAL_ERROR', details = undefined) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }
}

/**
 * Ensures Supabase credentials are configured and client is ready before DB operations.
 */
export function requireDatabase(req, res, next) {
  if (!isSupabaseConfigured()) {
    return next(
      new AppError(
        'Supabase PostgreSQL is not configured. Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in backend/.env.',
        503,
        'DATABASE_UNAVAILABLE'
      )
    );
  }

  const client = getSupabaseClient();
  if (!client) {
    return next(
      new AppError(
        'Invalid SUPABASE_URL configuration. Verify backend/.env.',
        503,
        'DATABASE_INVALID_CONFIG'
      )
    );
  }

  req.supabase = client;
  return next();
}

/**
 * Translate PostgREST / PostgreSQL errors into structured AppErrors.
 */
export function mapSupabaseError(error, fallbackMessage = 'Database operation failed.') {
  const code = error?.code || '';
  const message = error?.message || fallbackMessage;

  if (code === '22P02') {
    return new AppError('Invalid UUID identifier format.', 400, 'INVALID_TRANSCRIPT_ID');
  }

  if (code === 'PGRST116') {
    return new AppError('Transcript not found.', 404, 'TRANSCRIPT_NOT_FOUND');
  }

  if (code === '42P01' || code === 'PGRST205') {
    return new AppError(
      'The `transcripts` table does not exist in Supabase yet. Run backend/supabase/schema.sql in your Supabase SQL Editor.',
      503,
      'DATABASE_SCHEMA_MISSING',
      { supabaseCode: code }
    );
  }

  if (code === '42501' || message.toLowerCase().includes('jwt') || message.toLowerCase().includes('api key')) {
    return new AppError(
      'Supabase authentication failed. Verify SUPABASE_SERVICE_ROLE_KEY in backend/.env.',
      503,
      'DATABASE_AUTH_ERROR'
    );
  }

  return new AppError(message, 502, 'DATABASE_ERROR', code ? { supabaseCode: code } : undefined);
}

/**
 * Catch-all handler for unknown API routes.
 */
export function notFoundHandler(req, res, next) {
  next(
    new AppError(
      `Route ${req.method} ${req.originalUrl} was not found.`,
      404,
      'ROUTE_NOT_FOUND'
    )
  );
}

/**
 * Central Express error handler returning structured JSON responses.
 */
export function errorHandler(err, req, res, _next) {
  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return res.status(400).json({
      success: false,
      error: {
        code: 'INVALID_JSON',
        message: 'Request body contains malformed JSON.',
      },
    });
  }
  const statusCode = err.statusCode || 500;
  const code = err.code || 'INTERNAL_SERVER_ERROR';

  if (statusCode >= 500) {
    console.error('[VoiceBridge API Error]', {
      method: req.method,
      path: req.originalUrl,
      code,
      message: err.message,
      stack: err.stack,
    });
  }
  const message =
    statusCode >= 500 && process.env.NODE_ENV === 'production'
      ? 'An unexpected server error occurred.'
      : err.message || 'An unexpected server error occurred.';

  return res.status(statusCode).json({
    success: false,
    error: {
      code,
      message,
      ...(err.details ? { details: err.details } : {}),
    },
  });
}
