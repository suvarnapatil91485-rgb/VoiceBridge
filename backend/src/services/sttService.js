import path from 'node:path';
import { AppError } from '../middleware/errorHandler.js';

const SUPPORTED_STT_PROVIDERS = new Set(['groq', 'openai', 'deepgram', 'huggingface']);

const DEFAULT_MODELS = {
  groq: 'whisper-large-v3-turbo',
  openai: 'whisper-1',
  deepgram: 'nova-2',
  huggingface: 'openai/whisper-large-v3',
};

const DEFAULT_URLS = {
  groq: 'https://api.groq.com/openai/v1/audio/transcriptions',
  openai: 'https://api.openai.com/v1/audio/transcriptions',
  deepgram: 'https://api.deepgram.com/v1/listen',
  huggingface: 'https://router.huggingface.co/hf-inference/models/openai/whisper-large-v3',
};

export function normalizeSttLanguage(code) {
  if (typeof code !== 'string') return '';
  const trimmed = code.trim();
  if (!trimmed || trimmed.toLowerCase() === 'auto') return '';
  const [base] = trimmed.split('-');
  return base.toLowerCase();
}

function resolveProviderAndKey() {
  let provider = (process.env.STT_PROVIDER || '').trim().toLowerCase();
  const explicitKey = (process.env.STT_API_KEY || '').trim();

  if (!provider) {
    if (process.env.GROQ_API_KEY?.trim()) provider = 'groq';
    else if (process.env.OPENAI_API_KEY?.trim()) provider = 'openai';
    else if (process.env.DEEPGRAM_API_KEY?.trim()) provider = 'deepgram';
    else if (process.env.HF_TOKEN?.trim() || process.env.HUGGINGFACE_API_KEY?.trim()) {
      provider = 'huggingface';
    }
  }

  let apiKey = explicitKey;
  if (!apiKey) {
    if (provider === 'groq') apiKey = (process.env.GROQ_API_KEY || '').trim();
    else if (provider === 'openai') apiKey = (process.env.OPENAI_API_KEY || '').trim();
    else if (provider === 'deepgram') apiKey = (process.env.DEEPGRAM_API_KEY || '').trim();
    else if (provider === 'huggingface') {
      apiKey = (process.env.HF_TOKEN || process.env.HUGGINGFACE_API_KEY || '').trim();
    }
  }

  return { provider, apiKey };
}

export function getSttConfigStatus() {
  const { provider, apiKey } = resolveProviderAndKey();
  const supported = Boolean(provider && SUPPORTED_STT_PROVIDERS.has(provider));
  const configured = supported && Boolean(apiKey);
  const model =
    (process.env.STT_MODEL || '').trim() || (supported ? DEFAULT_MODELS[provider] : '');

  return {
    provider: provider || 'unconfigured',
    configured,
    hasApiKey: Boolean(apiKey),
    model: model || null,
    maxFileSizeMb: 25,
  };
}

function sanitizeFilename(originalName, mimeType) {
  const base = path.basename(originalName || 'recording').replace(/[^a-zA-Z0-9._-]/g, '_');
  if (path.extname(base)) return base;

  const cleanMime = (mimeType || '').split(';')[0].trim().toLowerCase();
  const extMap = {
    'audio/webm': '.webm',
    'video/webm': '.webm',
    'audio/ogg': '.ogg',
    'application/ogg': '.ogg',
    'audio/wav': '.wav',
    'audio/x-wav': '.wav',
    'audio/wave': '.wav',
    'audio/mpeg': '.mp3',
    'audio/mp3': '.mp3',
    'audio/mp4': '.m4a',
    'audio/m4a': '.m4a',
    'audio/x-m4a': '.m4a',
    'video/mp4': '.mp4',
    'audio/flac': '.flac',
  };
  return `${base}${extMap[cleanMime] || '.webm'}`;
}

async function fetchWithSttTimeout(url, options) {
  try {
    const response = await fetch(url, {
      ...options,
      signal: AbortSignal.timeout(60000),
    });

    const textBody = await response.text();
    let jsonBody = null;
    try {
      jsonBody = textBody ? JSON.parse(textBody) : null;
    } catch {
      jsonBody = null;
    }

    return { response, jsonBody, textBody };
  } catch (error) {
    if (error.name === 'TimeoutError' || error.name === 'AbortError') {
      throw new AppError(
        'Audio transcription timed out. Try a shorter audio clip or retry in a moment.',
        504,
        'STT_TIMEOUT'
      );
    }
    throw new AppError(
      'Unable to reach the backend speech-to-text provider. Check internet connectivity.',
      503,
      'STT_SERVICE_UNAVAILABLE'
    );
  }
}

function mapProviderFailure(status, body, fallbackText, providerName) {
  const providerMessage =
    body?.error?.message ||
    body?.err_msg ||
    body?.error ||
    body?.message ||
    (fallbackText && fallbackText.length < 300 ? fallbackText : '') ||
    `${providerName} returned HTTP ${status}.`;

  if (status === 401 || status === 403) {
    return new AppError(
      `Speech-to-Text authentication failed for ${providerName}. Check STT_API_KEY on the server.`,
      502,
      'STT_AUTH_ERROR'
    );
  }
  if (status === 413) {
    return new AppError('Audio file exceeds the provider size limit (25 MB).', 413, 'FILE_TOO_LARGE');
  }
  if (status === 429) {
    return new AppError(
      `Speech-to-Text rate limit exceeded on ${providerName}. Please wait a moment and try again.`,
      429,
      'STT_RATE_LIMITED'
    );
  }
  if (status === 400 || status === 415 || status === 422) {
    return new AppError(String(providerMessage), 400, 'STT_UNSUPPORTED_AUDIO');
  }

  return new AppError(String(providerMessage), 502, 'STT_PROVIDER_ERROR');
}

async function transcribeWithOpenAiCompatible({
  provider,
  apiKey,
  buffer,
  mimeType,
  fileName,
  language,
}) {
  const url = (process.env.STT_API_URL || '').trim() || DEFAULT_URLS[provider];
  const model = (process.env.STT_MODEL || '').trim() || DEFAULT_MODELS[provider];
  const safeName = sanitizeFilename(fileName, mimeType);
  const cleanMime = (mimeType || 'audio/webm').split(';')[0].trim() || 'audio/webm';

  const formData = new FormData();
  const blob = new Blob([buffer], { type: cleanMime });
  formData.append('file', blob, safeName);
  formData.append('model', model);
  formData.append('response_format', 'json');
  if (language) {
    formData.append('language', language);
  }

  const { response, jsonBody, textBody } = await fetchWithSttTimeout(url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
    },
    body: formData,
  });

  if (!response.ok) {
    throw mapProviderFailure(response.status, jsonBody, textBody, provider);
  }

  if (typeof jsonBody?.text !== 'string') {
    throw new AppError(
      `Unexpected response format from ${provider} transcription API.`,
      502,
      'STT_INVALID_RESPONSE'
    );
  }

  return {
    text: jsonBody.text.trim(),
    language: language || 'auto',
    provider,
    model,
    fileName: safeName,
  };
}

async function transcribeWithDeepgram({ apiKey, buffer, mimeType, fileName, language }) {
  const baseUrl = (process.env.STT_API_URL || '').trim() || DEFAULT_URLS.deepgram;
  const model = (process.env.STT_MODEL || '').trim() || DEFAULT_MODELS.deepgram;
  const cleanMime = (mimeType || 'audio/webm').split(';')[0].trim() || 'audio/webm';

  const params = new URLSearchParams({
    model,
    smart_format: 'true',
    punctuate: 'true',
  });
  if (language) {
    params.set('language', language);
  } else {
    params.set('detect_language', 'true');
  }

  const { response, jsonBody, textBody } = await fetchWithSttTimeout(
    `${baseUrl}?${params.toString()}`,
    {
      method: 'POST',
      headers: {
        Authorization: `Token ${apiKey}`,
        'Content-Type': cleanMime,
      },
      body: buffer,
    }
  );

  if (!response.ok) {
    throw mapProviderFailure(response.status, jsonBody, textBody, 'deepgram');
  }

  const transcript =
    jsonBody?.results?.channels?.[0]?.alternatives?.[0]?.transcript;
  if (typeof transcript !== 'string') {
    throw new AppError(
      'Unexpected response format from Deepgram API.',
      502,
      'STT_INVALID_RESPONSE'
    );
  }

  return {
    text: transcript.trim(),
    language: language || 'auto',
    provider: 'deepgram',
    model,
    fileName: sanitizeFilename(fileName, mimeType),
  };
}

async function transcribeWithHuggingFace({ apiKey, buffer, mimeType, fileName, language }) {
  const url = (process.env.STT_API_URL || '').trim() || DEFAULT_URLS.huggingface;
  const model = (process.env.STT_MODEL || '').trim() || DEFAULT_MODELS.huggingface;
  const cleanMime = (mimeType || 'audio/webm').split(';')[0].trim() || 'audio/webm';

  const { response, jsonBody, textBody } = await fetchWithSttTimeout(url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': cleanMime,
    },
    body: buffer,
  });

  if (!response.ok) {
    throw mapProviderFailure(response.status, jsonBody, textBody, 'huggingface');
  }

  if (typeof jsonBody?.text !== 'string') {
    throw new AppError(
      'Unexpected response format from Hugging Face inference API.',
      502,
      'STT_INVALID_RESPONSE'
    );
  }

  return {
    text: jsonBody.text.trim(),
    language: language || 'auto',
    provider: 'huggingface',
    model,
    fileName: sanitizeFilename(fileName, mimeType),
  };
}

/**
 * Transcribe an audio buffer via the configured backend Speech-to-Text provider.
 */
export async function transcribeAudioBuffer({
  buffer,
  mimeType,
  fileName,
  language = '',
}) {
  const { provider, apiKey } = resolveProviderAndKey();

  if (!provider || !SUPPORTED_STT_PROVIDERS.has(provider)) {
    throw new AppError(
      'Backend Speech-to-Text is not configured. Set STT_PROVIDER (groq, openai, deepgram, or huggingface) and STT_API_KEY in backend environment variables.',
      503,
      'STT_NOT_CONFIGURED'
    );
  }

  if (!apiKey) {
    throw new AppError(
      `Speech-to-Text provider "${provider}" requires STT_API_KEY in backend environment variables.`,
      503,
      'STT_NOT_CONFIGURED'
    );
  }

  const normalizedLang = normalizeSttLanguage(language);

  switch (provider) {
    case 'groq':
    case 'openai':
      return transcribeWithOpenAiCompatible({
        provider,
        apiKey,
        buffer,
        mimeType,
        fileName,
        language: normalizedLang,
      });
    case 'deepgram':
      return transcribeWithDeepgram({
        apiKey,
        buffer,
        mimeType,
        fileName,
        language: normalizedLang,
      });
    case 'huggingface':
      return transcribeWithHuggingFace({
        apiKey,
        buffer,
        mimeType,
        fileName,
        language: normalizedLang,
      });
    default:
      throw new AppError('Unsupported STT provider.', 503, 'STT_NOT_CONFIGURED');
  }
}
