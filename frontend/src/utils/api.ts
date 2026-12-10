import type {
  CreateTranscriptPayload,
  HealthResponse,
  SttTranscriptionResult,
  TranscriptRecord,
  TranslationResult,
  UpdateTranscriptPayload,
} from '../types/voicebridge';

const RAW_BASE = (import.meta.env.VITE_API_BASE_URL as string | undefined) || 'https://voicebridge-backend-2h00.onrender.com';
const API_BASE = RAW_BASE.replace(/\/+$/, '');

function buildUrl(path: string): string {
  return `${API_BASE}${path}`;
}

export class ApiClientError extends Error {
  status: number;
  code: string;

  constructor(message: string, status = 500, code = 'API_ERROR') {
    super(message);
    this.name = 'ApiClientError';
    this.status = status;
    this.code = code;
  }
}

async function parseApiResponse<T>(response: Response): Promise<T> {
  let payload: Record<string, unknown> | null = null;
  try {
    payload = (await response.json()) as Record<string, unknown>;
  } catch {
    payload = null;
  }

  if (!response.ok) {
    const errObj = payload?.error as { message?: string; code?: string } | undefined;
    throw new ApiClientError(
      errObj?.message || `Request failed with status ${response.status}`,
      response.status,
      errObj?.code || 'HTTP_ERROR'
    );
  }

  return payload as T;
}

export async function checkBackendHealth(): Promise<HealthResponse> {
  try {
    const res = await fetch(buildUrl('/api/health'));
    let payload: HealthResponse | null = null;
    try {
      payload = (await res.json()) as HealthResponse;
    } catch {
      payload = null;
    }

    if (payload && typeof payload === 'object' && 'database' in payload) {
      return payload;
    }

    throw new ApiClientError('Unexpected health response from backend.', res.status, 'HEALTH_ERROR');
  } catch (error) {
    if (error instanceof ApiClientError) {
      throw error;
    }
    throw new ApiClientError(
      'Unable to reach the VoiceBridge backend server. Start the Express server on port 5000.',
      0,
      'NETWORK_ERROR'
    );
  }
}

export interface FetchTranscriptsParams {
  search?: string;
  language?: string;
  page?: number;
  limit?: number;
}

export interface FetchTranscriptsResult {
  success: boolean;
  data: TranscriptRecord[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export async function fetchTranscripts(
  params: FetchTranscriptsParams = {}
): Promise<FetchTranscriptsResult> {
  const query = new URLSearchParams();
  if (params.search?.trim()) query.set('search', params.search.trim());
  if (params.language && params.language !== 'all') query.set('language', params.language);
  if (params.page) query.set('page', String(params.page));
  if (params.limit) query.set('limit', String(params.limit));

  const qs = query.toString();
  try {
    const res = await fetch(buildUrl(`/api/transcripts${qs ? `?${qs}` : ''}`));
    return await parseApiResponse<FetchTranscriptsResult>(res);
  } catch (error) {
    if (error instanceof ApiClientError) throw error;
    throw new ApiClientError(
      'Cannot connect to the backend API to load transcript history.',
      0,
      'NETWORK_ERROR'
    );
  }
}

export async function createTranscript(
  payload: CreateTranscriptPayload
): Promise<TranscriptRecord> {
  try {
    const res = await fetch(buildUrl('/api/transcripts'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const parsed = await parseApiResponse<{ success: boolean; data: TranscriptRecord }>(res);
    return parsed.data;
  } catch (error) {
    if (error instanceof ApiClientError) throw error;
    throw new ApiClientError(
      'Cannot connect to the backend API to save this transcript.',
      0,
      'NETWORK_ERROR'
    );
  }
}

export async function updateTranscript(
  id: string,
  payload: UpdateTranscriptPayload
): Promise<TranscriptRecord> {
  try {
    const res = await fetch(buildUrl(`/api/transcripts/${encodeURIComponent(id)}`), {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const parsed = await parseApiResponse<{ success: boolean; data: TranscriptRecord }>(res);
    return parsed.data;
  } catch (error) {
    if (error instanceof ApiClientError) throw error;
    throw new ApiClientError(
      'Cannot connect to the backend API to update this transcript.',
      0,
      'NETWORK_ERROR'
    );
  }
}

export async function deleteTranscript(id: string): Promise<void> {
  try {
    const res = await fetch(buildUrl(`/api/transcripts/${encodeURIComponent(id)}`), {
      method: 'DELETE',
    });
    await parseApiResponse<{ success: boolean; message: string }>(res);
  } catch (error) {
    if (error instanceof ApiClientError) throw error;
    throw new ApiClientError(
      'Cannot connect to the backend API to delete this transcript.',
      0,
      'NETWORK_ERROR'
    );
  }
}

export interface TranslateTextPayload {
  text: string;
  sourceLanguage: string;
  targetLanguage: string;
}

export async function translateText(payload: TranslateTextPayload): Promise<TranslationResult> {
  try {
    const res = await fetch(buildUrl('/api/translate'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const parsed = await parseApiResponse<{ success: boolean; data: TranslationResult }>(res);
    return parsed.data;
  } catch (error) {
    if (error instanceof ApiClientError) throw error;
    throw new ApiClientError(
      'Translation service is unreachable. Make sure the VoiceBridge backend server is running.',
      0,
      'NETWORK_ERROR'
    );
  }
}

export interface TranscribeAudioPayload {
  file: File;
  language?: string;
}

export async function transcribeAudioFile(
  payload: TranscribeAudioPayload
): Promise<SttTranscriptionResult> {
  const formData = new FormData();
  formData.append('audio', payload.file);
  if (payload.language?.trim()) {
    formData.append('language', payload.language.trim());
  }

  try {
    const res = await fetch(buildUrl('/api/stt/transcribe'), {
      method: 'POST',
      body: formData,
    });
    const parsed = await parseApiResponse<{
      success: boolean;
      data: SttTranscriptionResult;
    }>(res);
    return parsed.data;
  } catch (error) {
    if (error instanceof ApiClientError) throw error;
    throw new ApiClientError(
      'Audio transcription service is unreachable. Make sure the VoiceBridge backend server is running.',
      0,
      'NETWORK_ERROR'
    );
  }
}
