import { AppError } from '../middleware/errorHandler.js';

const SUPPORTED_PROVIDERS = new Set(['google', 'azure', 'libretranslate', 'mymemory']);

/**
 * Normalize a BCP-47 tag (e.g., 'kn-IN', 'zh-CN') to the translation API code.
 */
export function normalizeTranslationLang(code) {
  if (typeof code !== 'string') return '';
  const trimmed = code.trim();
  if (!trimmed) return '';

  const lower = trimmed.toLowerCase();
  if (lower.startsWith('zh-cn') || lower === 'zh-hans') return 'zh-CN';
  if (lower.startsWith('zh-tw') || lower === 'zh-hant') return 'zh-TW';

  const [base] = trimmed.split('-');
  return base.toLowerCase();
}

export function getTranslationConfigStatus() {
  const provider = (process.env.TRANSLATION_PROVIDER || '').trim().toLowerCase();
  const hasApiKey = Boolean(process.env.TRANSLATION_API_KEY?.trim());
  const hasApiUrl = Boolean(process.env.TRANSLATION_API_URL?.trim());

  let configured = false;
  if (provider === 'google' || provider === 'azure') {
    configured = hasApiKey;
  } else if (provider === 'libretranslate') {
    configured = hasApiUrl;
  } else if (provider === 'mymemory') {
    configured = true;
  }

  return {
    provider: provider || 'unconfigured',
    configured,
    hasApiKey,
  };
}

async function fetchJsonWithTimeout(url, options = {}) {
  try {
    const response = await fetch(url, {
      ...options,
      signal: AbortSignal.timeout(10000),
    });

    let body = null;
    try {
      body = await response.json();
    } catch {
      body = null;
    }

    return { response, body };
  } catch (error) {
    if (error.name === 'TimeoutError' || error.name === 'AbortError') {
      throw new AppError(
        'Translation service timed out. Please try again in a moment.',
        504,
        'TRANSLATION_TIMEOUT'
      );
    }
    throw new AppError(
      'Unable to reach the external translation service. Check network connectivity and service configuration.',
      503,
      'TRANSLATION_SERVICE_UNAVAILABLE'
    );
  }
}

async function translateWithGoogle({ text, source, target }) {
  const apiKey = process.env.TRANSLATION_API_KEY?.trim();
  if (!apiKey) {
    throw new AppError(
      'Google Cloud Translation requires TRANSLATION_API_KEY in backend/.env.',
      503,
      'TRANSLATION_NOT_CONFIGURED'
    );
  }

  const baseUrl =
    process.env.TRANSLATION_API_URL?.trim() ||
    'https://translation.googleapis.com/language/translate/v2';
  const url = `${baseUrl}${baseUrl.includes('?') ? '&' : '?'}key=${encodeURIComponent(apiKey)}`;

  const { response, body } = await fetchJsonWithTimeout(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      q: text,
      source,
      target,
      format: 'text',
    }),
  });

  if (!response.ok) {
    const apiMsg = body?.error?.message || `Google Translation API returned ${response.status}`;
    const status = response.status === 400 ? 400 : 502;
    throw new AppError(apiMsg, status, 'TRANSLATION_PROVIDER_ERROR');
  }

  const translatedText = body?.data?.translations?.[0]?.translatedText;
  if (typeof translatedText !== 'string') {
    throw new AppError(
      'Unexpected response format from Google Translation API.',
      502,
      'TRANSLATION_INVALID_RESPONSE'
    );
  }

  return {
    translatedText,
    provider: 'google',
  };
}

async function translateWithAzure({ text, source, target }) {
  const apiKey = process.env.TRANSLATION_API_KEY?.trim();
  if (!apiKey) {
    throw new AppError(
      'Azure Translator requires TRANSLATION_API_KEY in backend/.env.',
      503,
      'TRANSLATION_NOT_CONFIGURED'
    );
  }

  const baseUrl =
    process.env.TRANSLATION_API_URL?.trim() ||
    'https://api.cognitive.microsofttranslator.com/translate';
  const params = new URLSearchParams({
    'api-version': '3.0',
    from: source,
    to: target,
  });

  const headers = {
    'Content-Type': 'application/json',
    'Ocp-Apim-Subscription-Key': apiKey,
  };
  if (process.env.TRANSLATION_API_REGION?.trim()) {
    headers['Ocp-Apim-Subscription-Region'] = process.env.TRANSLATION_API_REGION.trim();
  }

  const { response, body } = await fetchJsonWithTimeout(`${baseUrl}?${params.toString()}`, {
    method: 'POST',
    headers,
    body: JSON.stringify([{ text }]),
  });

  if (!response.ok) {
    const apiMsg = body?.error?.message || `Azure Translator returned ${response.status}`;
    const status = response.status === 400 ? 400 : 502;
    throw new AppError(apiMsg, status, 'TRANSLATION_PROVIDER_ERROR');
  }

  const translatedText = body?.[0]?.translations?.[0]?.text;
  if (typeof translatedText !== 'string') {
    throw new AppError(
      'Unexpected response format from Azure Translator.',
      502,
      'TRANSLATION_INVALID_RESPONSE'
    );
  }

  return {
    translatedText,
    provider: 'azure',
  };
}

async function translateWithLibreTranslate({ text, source, target }) {
  const apiUrl = process.env.TRANSLATION_API_URL?.trim();
  if (!apiUrl) {
    throw new AppError(
      'LibreTranslate requires TRANSLATION_API_URL in backend/.env.',
      503,
      'TRANSLATION_NOT_CONFIGURED'
    );
  }

  const payload = {
    q: text,
    source,
    target,
    format: 'text',
  };
  if (process.env.TRANSLATION_API_KEY?.trim()) {
    payload.api_key = process.env.TRANSLATION_API_KEY.trim();
  }

  const { response, body } = await fetchJsonWithTimeout(apiUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    const apiMsg = body?.error || `LibreTranslate returned ${response.status}`;
    const status = response.status === 400 ? 400 : 502;
    throw new AppError(apiMsg, status, 'TRANSLATION_PROVIDER_ERROR');
  }

  if (typeof body?.translatedText !== 'string') {
    throw new AppError(
      'Unexpected response format from LibreTranslate.',
      502,
      'TRANSLATION_INVALID_RESPONSE'
    );
  }

  return {
    translatedText: body.translatedText,
    provider: 'libretranslate',
  };
}

async function translateWithMyMemory({ text, source, target }) {
  const baseUrl =
    process.env.TRANSLATION_API_URL?.trim() || 'https://api.mymemory.translated.net/get';

  // MyMemory accepts up to ~500 UTF-8 bytes per GET request reliably; chunk by UTF-8 byte length.
  const chunks = splitTextIntoChunks(text, 450);
  const translatedChunks = [];

  for (const chunk of chunks) {
    const params = new URLSearchParams({
      q: chunk,
      langpair: `${source}|${target}`,
    });
    if (process.env.TRANSLATION_API_KEY?.trim()) {
      params.set('key', process.env.TRANSLATION_API_KEY.trim());
    }
    if (process.env.TRANSLATION_EMAIL?.trim()) {
      params.set('de', process.env.TRANSLATION_EMAIL.trim());
    }

    const { response, body } = await fetchJsonWithTimeout(`${baseUrl}?${params.toString()}`);

    if (!response.ok) {
      const status = response.status === 429 ? 429 : 502;
      throw new AppError(
        body?.responseDetails || `Translation service returned HTTP ${response.status}.`,
        status,
        'TRANSLATION_PROVIDER_ERROR'
      );
    }

    const apiStatus = Number(body?.responseStatus);
    if (apiStatus && apiStatus !== 200) {
      const details = body?.responseDetails || 'Translation failed for the selected language pair.';
      const lower = String(details).toLowerCase();
      const httpStatus = lower.includes('invalid language')
        ? 400
        : apiStatus === 429 || lower.includes('limit')
          ? 429
          : 502;
      throw new AppError(details, httpStatus, 'TRANSLATION_PROVIDER_ERROR');
    }

    const translatedPart = body?.responseData?.translatedText;
    if (typeof translatedPart !== 'string') {
      throw new AppError(
        'Unexpected response from MyMemory translation service.',
        502,
        'TRANSLATION_INVALID_RESPONSE'
      );
    }

    translatedChunks.push(translatedPart);
  }

  return {
    translatedText: translatedChunks.join(' '),
    provider: 'mymemory',
  };
}

export function splitTextIntoChunks(text, maxBytes) {
  if (Buffer.byteLength(text, 'utf8') <= maxBytes) return [text];

  const words = text.split(/\s+/).filter(Boolean);
  const chunks = [];
  let current = '';

  const pushOversizedWord = (word) => {
    let piece = '';
    for (const ch of word) {
      const next = piece + ch;
      if (Buffer.byteLength(next, 'utf8') <= maxBytes) {
        piece = next;
      } else {
        if (piece) chunks.push(piece);
        piece = ch;
      }
    }
    if (piece) current = piece;
  };

  for (const word of words) {
    if (!current) {
      if (Buffer.byteLength(word, 'utf8') <= maxBytes) {
        current = word;
      } else {
        pushOversizedWord(word);
      }
      continue;
    }

    const candidate = `${current} ${word}`;
    if (Buffer.byteLength(candidate, 'utf8') <= maxBytes) {
      current = candidate;
    } else {
      chunks.push(current);
      current = '';
      if (Buffer.byteLength(word, 'utf8') <= maxBytes) {
        current = word;
      } else {
        pushOversizedWord(word);
      }
    }
  }
  if (current) chunks.push(current);
  return chunks;
}

/**
 * Translate text using the configured backend translation provider.
 */
export async function translateText({ text, sourceLanguage, targetLanguage }) {
  const source = normalizeTranslationLang(sourceLanguage);
  const target = normalizeTranslationLang(targetLanguage);

  if (!source || !target) {
    throw new AppError(
      'Both sourceLanguage and targetLanguage are required.',
      400,
      'INVALID_TRANSLATION_LANGUAGES'
    );
  }

  if (source === target) {
    return {
      translatedText: text,
      sourceLanguage: source,
      targetLanguage: target,
      provider: 'same-language',
      wasTranslated: false,
    };
  }

  const provider = (process.env.TRANSLATION_PROVIDER || '').trim().toLowerCase();

  if (!provider || !SUPPORTED_PROVIDERS.has(provider)) {
    throw new AppError(
      'Translation service is not configured. Set TRANSLATION_PROVIDER (google, azure, libretranslate, or mymemory) and required credentials in backend/.env.',
      503,
      'TRANSLATION_NOT_CONFIGURED'
    );
  }

  let result;
  switch (provider) {
    case 'google':
      result = await translateWithGoogle({ text, source, target });
      break;
    case 'azure':
      result = await translateWithAzure({ text, source, target });
      break;
    case 'libretranslate':
      result = await translateWithLibreTranslate({ text, source, target });
      break;
    case 'mymemory':
      result = await translateWithMyMemory({ text, source, target });
      break;
    default:
      throw new AppError('Unsupported translation provider.', 503, 'TRANSLATION_NOT_CONFIGURED');
  }

  return {
    translatedText: result.translatedText,
    sourceLanguage: source,
    targetLanguage: target,
    provider: result.provider,
    wasTranslated: true,
  };
}
