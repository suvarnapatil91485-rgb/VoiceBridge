import { AppError } from './errorHandler.js';

const LANG_CODE_REGEX = /^[a-zA-Z]{2,3}(-[a-zA-Z0-9]{2,8})*$/;

export function validateTranslateRequest(req, res, next) {
  const { text, sourceLanguage, targetLanguage } = req.body ?? {};
  const errors = [];

  if (typeof text !== 'string' || text.trim().length === 0) {
    errors.push({ field: 'text', message: 'Text to translate must be a non-empty string.' });
  } else if (text.trim().length > 10000) {
    errors.push({
      field: 'text',
      message: 'Text to translate cannot exceed 10,000 characters per request.',
    });
  }

  if (typeof sourceLanguage !== 'string' || !LANG_CODE_REGEX.test(sourceLanguage.trim())) {
    errors.push({
      field: 'sourceLanguage',
      message: 'sourceLanguage must be a valid language code (e.g., en-US, hi-IN, kn-IN).',
    });
  }

  if (typeof targetLanguage !== 'string' || !LANG_CODE_REGEX.test(targetLanguage.trim())) {
    errors.push({
      field: 'targetLanguage',
      message: 'targetLanguage must be a valid language code (e.g., kn-IN, hi-IN, ml-IN).',
    });
  }

  if (errors.length > 0) {
    return next(new AppError(errors[0].message, 400, 'VALIDATION_ERROR', errors));
  }

  return next();
}
