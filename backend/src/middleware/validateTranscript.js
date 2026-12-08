import { AppError } from './errorHandler.js';

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const LANGUAGE_TAG_REGEX = /^[a-zA-Z]{2,3}(-[a-zA-Z0-9]{2,8})*$/;
const ALLOWED_SOURCES = new Set(['speech-to-text', 'text-to-speech']);

function validateSharedFields(body, { isUpdate = false } = {}) {
  const errors = [];
  const {
    original_text,
    translated_text,
    input_language,
    output_language,
    session_id,
    session_title,
    source,
    duration_seconds,
    user_agent,
  } = body ?? {};

  if (!isUpdate || original_text !== undefined) {
    if (typeof original_text !== 'string' || original_text.trim().length === 0) {
      errors.push({
        field: 'original_text',
        message: 'original_text must be a non-empty string.',
      });
    } else if (original_text.trim().length > 50000) {
      errors.push({
        field: 'original_text',
        message: 'original_text cannot exceed 50,000 characters.',
      });
    }
  }

  if (translated_text !== undefined) {
    if (typeof translated_text !== 'string') {
      errors.push({
        field: 'translated_text',
        message: 'translated_text must be a string.',
      });
    } else if (translated_text.trim().length > 50000) {
      errors.push({
        field: 'translated_text',
        message: 'translated_text cannot exceed 50,000 characters.',
      });
    }
  }

  if (input_language !== undefined) {
    if (typeof input_language !== 'string' || !LANGUAGE_TAG_REGEX.test(input_language.trim())) {
      errors.push({
        field: 'input_language',
        message: 'input_language must be a valid BCP-47 language tag (e.g., en-US, hi-IN, kn-IN).',
      });
    }
  }

  if (
    output_language !== undefined &&
    output_language !== '' &&
    (typeof output_language !== 'string' || !LANGUAGE_TAG_REGEX.test(output_language.trim()))
  ) {
    errors.push({
      field: 'output_language',
      message: 'output_language must be a valid BCP-47 language tag.',
    });
  }

  if (session_id !== undefined) {
    if (typeof session_id !== 'string' || session_id.trim().length > 120) {
      errors.push({
        field: 'session_id',
        message: 'session_id must be a string of at most 120 characters.',
      });
    }
  }

  if (session_title !== undefined) {
    if (typeof session_title !== 'string' || session_title.trim().length > 160) {
      errors.push({
        field: 'session_title',
        message: 'session_title must be a string of at most 160 characters.',
      });
    }
  }

  if (source !== undefined) {
    if (typeof source !== 'string' || !ALLOWED_SOURCES.has(source.trim())) {
      errors.push({
        field: 'source',
        message: 'source must be either "speech-to-text" or "text-to-speech".',
      });
    }
  }

  if (duration_seconds !== undefined) {
    const num = Number(duration_seconds);
    if (!Number.isFinite(num) || num < 0 || num > 86400) {
      errors.push({
        field: 'duration_seconds',
        message: 'duration_seconds must be a number between 0 and 86400.',
      });
    }
  }

  if (user_agent !== undefined) {
    if (typeof user_agent !== 'string' || user_agent.length > 500) {
      errors.push({
        field: 'user_agent',
        message: 'user_agent must be a string of at most 500 characters.',
      });
    }
  }

  return errors;
}

export function validateTranscriptId(req, res, next) {
  const { id } = req.params;
  if (!UUID_REGEX.test(id)) {
    return next(
      new AppError('Invalid transcript ID format.', 400, 'INVALID_TRANSCRIPT_ID', [
        { field: 'id', message: 'Must be a valid UUID.' },
      ])
    );
  }
  return next();
}

export function validateCreateTranscript(req, res, next) {
  const errors = validateSharedFields(req.body, { isUpdate: false });
  if (errors.length > 0) {
    return next(new AppError(errors[0].message, 400, 'VALIDATION_ERROR', errors));
  }
  return next();
}

export function validateUpdateTranscript(req, res, next) {
  const {
    original_text,
    translated_text,
    input_language,
    output_language,
    session_title,
    source,
    duration_seconds,
  } = req.body ?? {};

  const hasUpdatableField =
    original_text !== undefined ||
    translated_text !== undefined ||
    input_language !== undefined ||
    output_language !== undefined ||
    session_title !== undefined ||
    source !== undefined ||
    duration_seconds !== undefined;

  if (!hasUpdatableField) {
    return next(
      new AppError(
        'Provide at least one field to update (original_text, translated_text, input_language, output_language, or session_title).',
        400,
        'EMPTY_UPDATE_PAYLOAD'
      )
    );
  }

  const errors = validateSharedFields(req.body, { isUpdate: true });
  if (errors.length > 0) {
    return next(new AppError(errors[0].message, 400, 'VALIDATION_ERROR', errors));
  }
  return next();
}
