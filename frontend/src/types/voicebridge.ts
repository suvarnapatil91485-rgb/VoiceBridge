export type NavTab = 'dashboard' | 'stt' | 'tts' | 'history' | 'about';

export type SttEngineMode = 'browser' | 'cloud';

export type FontSizeLevel = 'normal' | 'large' | 'xlarge';

export type ThemeMode = 'light' | 'dark';

export interface SpeechLanguageOption {
  code: string;
  translateCode: string;
  label: string;
  nativeLabel: string;
  region: string;
}

export interface TranslationResult {
  translatedText: string;
  sourceLanguage: string;
  targetLanguage: string;
  provider: string;
  wasTranslated: boolean;
}

export interface TranscriptRecord {
  id: string;
  original_text: string;
  translated_text: string;
  input_language: string;
  output_language: string;
  session_id: string;
  session_title: string;
  source: 'speech-to-text' | 'text-to-speech';
  duration_seconds: number;
  user_agent: string;
  created_at: string;
  updated_at: string;
  wordCount: number;
  characterCount: number;
}

export interface CreateTranscriptPayload {
  original_text: string;
  translated_text?: string;
  input_language: string;
  output_language?: string;
  session_id?: string;
  session_title?: string;
  source?: 'speech-to-text' | 'text-to-speech';
  duration_seconds?: number;
  user_agent?: string;
}

export interface UpdateTranscriptPayload {
  original_text?: string;
  translated_text?: string;
  input_language?: string;
  output_language?: string;
  session_title?: string;
  source?: 'speech-to-text' | 'text-to-speech';
  duration_seconds?: number;
}

export interface SttTranscriptionResult {
  text: string;
  language: string;
  provider: string;
  model: string;
  fileName: string;
}

export interface HealthResponse {
  success: boolean;
  service: string;
  timestamp: string;
  database: {
    provider: string;
    configured: boolean;
    isConnected: boolean;
    status: string;
    message?: string;
    code?: string | null;
  };
  translation?: {
    provider: string;
    configured: boolean;
    hasApiKey: boolean;
  };
  stt?: {
    provider: string;
    configured: boolean;
    hasApiKey: boolean;
    model: string | null;
    maxFileSizeMb: number;
  };
}

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info' | 'warning';
  title: string;
  description?: string;
}

// Browser Web Speech API type definitions
export interface SpeechRecognitionAlternative {
  readonly transcript: string;
  readonly confidence: number;
}

export interface SpeechRecognitionResult {
  readonly isFinal: boolean;
  readonly length: number;
  item(index: number): SpeechRecognitionAlternative;
  [index: number]: SpeechRecognitionAlternative;
}

export interface SpeechRecognitionResultList {
  readonly length: number;
  item(index: number): SpeechRecognitionResult;
  [index: number]: SpeechRecognitionResult;
}

export interface SpeechRecognitionEvent extends Event {
  readonly resultIndex: number;
  readonly results: SpeechRecognitionResultList;
}

export interface SpeechRecognitionErrorEvent extends Event {
  readonly error: string;
  readonly message: string;
}

export interface SpeechRecognitionInstance extends EventTarget {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  maxAlternatives: number;
  onstart: ((this: SpeechRecognitionInstance, ev: Event) => unknown) | null;
  onend: ((this: SpeechRecognitionInstance, ev: Event) => unknown) | null;
  onerror: ((this: SpeechRecognitionInstance, ev: SpeechRecognitionErrorEvent) => unknown) | null;
  onresult: ((this: SpeechRecognitionInstance, ev: SpeechRecognitionEvent) => unknown) | null;
  onsoundstart: ((this: SpeechRecognitionInstance, ev: Event) => unknown) | null;
  onsoundend: ((this: SpeechRecognitionInstance, ev: Event) => unknown) | null;
  onspeechstart: ((this: SpeechRecognitionInstance, ev: Event) => unknown) | null;
  onspeechend: ((this: SpeechRecognitionInstance, ev: Event) => unknown) | null;
  start(): void;
  stop(): void;
  abort(): void;
}

export interface SpeechRecognitionConstructor {
  new (): SpeechRecognitionInstance;
}

declare global {
  interface Window {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  }
}
