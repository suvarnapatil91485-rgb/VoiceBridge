import path from 'node:path';
import multer from 'multer';
import { AppError } from './errorHandler.js';

export const MAX_AUDIO_FILE_BYTES = 25 * 1024 * 1024;

const ALLOWED_EXTENSIONS = new Set([
  '.mp3',
  '.wav',
  '.m4a',
  '.ogg',
  '.oga',
  '.opus',
  '.webm',
  '.flac',
  '.mp4',
  '.mpeg',
  '.mpga',
  '.aac',
]);

const ALLOWED_MIME_TYPES = new Set([
  'audio/mpeg',
  'audio/mp3',
  'audio/wav',
  'audio/x-wav',
  'audio/wave',
  'audio/vnd.wave',
  'audio/mp4',
  'audio/m4a',
  'audio/x-m4a',
  'audio/aac',
  'audio/ogg',
  'audio/opus',
  'audio/webm',
  'audio/flac',
  'audio/x-flac',
  'video/webm',
  'video/mp4',
  'application/ogg',
]);

const LANGUAGE_REGEX = /^(auto|[a-zA-Z]{2,3}(-[a-zA-Z0-9]{2,8})*)$/;

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_AUDIO_FILE_BYTES,
    files: 1,
  },
});

export function handleAudioUpload(req, res, next) {
  upload.single('audio')(req, res, (err) => {
    if (!err) return next();

    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        return next(
          new AppError(
            'Audio file is too large. Maximum supported size is 25 MB.',
            413,
            'FILE_TOO_LARGE'
          )
        );
      }
      return next(new AppError(`Upload error: ${err.message}`, 400, 'INVALID_AUDIO_UPLOAD'));
    }

    return next(err);
  });
}

export function validateSttRequest(req, res, next) {
  if (!req.file) {
    return next(
      new AppError(
        'No audio file was provided. Upload an audio file using field name "audio".',
        400,
        'MISSING_AUDIO_FILE'
      )
    );
  }

  if (!req.file.buffer || req.file.size === 0) {
    return next(
      new AppError('The uploaded audio file is empty.', 400, 'EMPTY_AUDIO_FILE')
    );
  }

  const ext = path.extname(req.file.originalname || '').toLowerCase();
  const baseMime = (req.file.mimetype || '').split(';')[0].trim().toLowerCase();

  const mimeAllowed =
    ALLOWED_MIME_TYPES.has(baseMime) ||
    baseMime.startsWith('audio/') ||
    (baseMime === 'application/octet-stream' && ALLOWED_EXTENSIONS.has(ext));
  const extAllowed = !ext || ALLOWED_EXTENSIONS.has(ext);

  if (!mimeAllowed || !extAllowed) {
    return next(
      new AppError(
        'Unsupported audio format. Please upload MP3, WAV, M4A, OGG, WebM, FLAC, or MP4 audio.',
        400,
        'UNSUPPORTED_AUDIO_FORMAT'
      )
    );
  }

  const rawLang = req.body?.language;
  if (rawLang !== undefined && rawLang !== '') {
    if (typeof rawLang !== 'string' || !LANGUAGE_REGEX.test(rawLang.trim())) {
      return next(
        new AppError(
          'language must be a valid BCP-47 tag (e.g., en-US, hi-IN, kn-IN) or "auto".',
          400,
          'VALIDATION_ERROR'
        )
      );
    }
  }

  return next();
}
