import {
  AlertTriangle,
  ArrowLeftRight,
  Check,
  Clock,
  Cloud,
  Copy,
  Download,
  FileAudio,
  Globe,
  Languages,
  Loader2,
  Mic,
  MicOff,
  RefreshCw,
  Save,
  Sparkles,
  Trash2,
  Upload,
  Volume2,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import {
  SPEECH_LANGUAGES,
  getLanguageLabel,
  getTranslateCode,
  isSameBaseLanguage,
} from '../constants/languages';
import type { HealthResponse, SttEngineMode } from '../types/voicebridge';
import { downloadTranscriptTxt, formatDuration, getTextCounts } from '../utils/session';
import { WaveformVisualizer } from './WaveformVisualizer';

interface SpeechToTextViewProps {
  transcript: string;
  onChangeTranscript: (next: string) => void;
  language: string;
  onChangeLanguage: (lang: string) => void;
  outputLanguage: string;
  onChangeOutputLanguage: (lang: string) => void;
  translatedText: string;
  isTranslating: boolean;
  translationError: string | null;
  translationProvider: string | null;
  autoTranslate: boolean;
  onToggleAutoTranslate: () => void;
  onTranslateNow: () => void;
  onClearTranslationError: () => void;
  onClearAll: () => void;
  sttMode: SttEngineMode;
  onChangeSttMode: (mode: SttEngineMode) => void;
  sttBackendStatus?: HealthResponse['stt'];
  isSupported: boolean;
  isListening: boolean;
  isTranscribingAudio: boolean;
  interimTranscript: string;
  errorMessage: string | null;
  shouldSuggestFallback: boolean;
  audioLevels: number[];
  durationSeconds: number;
  onStartListening: () => void;
  onStopListening: () => void;
  onCancelCloudRecording?: () => void;
  onClearError: () => void;
  onTranscribeAudioFile: (
    file: File,
    audioLanguage: string,
    insertMode: 'append' | 'replace'
  ) => Promise<boolean>;
  isUploadingAudio: boolean;
  audioUploadError: string | null;
  onClearAudioUploadError: () => void;
  onSendToTts: (text: string, preferredLang?: string) => void;
  onSaveToBackend: (sessionTitle: string, durationSeconds: number) => Promise<boolean>;
  isSaving: boolean;
  fontSizeClass: string;
  onNotify: (type: 'success' | 'error' | 'info' | 'warning', title: string, description?: string) => void;
}

const MAX_UPLOAD_BYTES = 25 * 1024 * 1024;
const ACCEPTED_AUDIO_EXTENSIONS = ['.mp3', '.wav', '.m4a', '.ogg', '.oga', '.opus', '.webm', '.flac', '.mp4', '.mpeg', '.mpga', '.aac'];

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function isSupportedAudioFile(file: File): boolean {
  const name = file.name.toLowerCase();
  const hasAudioExt = ACCEPTED_AUDIO_EXTENSIONS.some((ext) => name.endsWith(ext));
  const mime = (file.type || '').toLowerCase();
  const hasAudioMime =
    mime.startsWith('audio/') || mime === 'video/webm' || mime === 'video/mp4' || mime === 'application/ogg';
  return hasAudioMime || hasAudioExt;
}

export function SpeechToTextView({
  transcript,
  onChangeTranscript,
  language,
  onChangeLanguage,
  outputLanguage,
  onChangeOutputLanguage,
  translatedText,
  isTranslating,
  translationError,
  translationProvider,
  autoTranslate,
  onToggleAutoTranslate,
  onTranslateNow,
  onClearTranslationError,
  onClearAll,
  sttMode,
  onChangeSttMode,
  sttBackendStatus,
  isSupported,
  isListening,
  isTranscribingAudio,
  interimTranscript,
  errorMessage,
  shouldSuggestFallback,
  audioLevels,
  durationSeconds,
  onStartListening,
  onStopListening,
  onCancelCloudRecording,
  onClearError,
  onTranscribeAudioFile,
  isUploadingAudio,
  audioUploadError,
  onClearAudioUploadError,
  onSendToTts,
  onSaveToBackend,
  isSaving,
  fontSizeClass,
  onNotify,
}: SpeechToTextViewProps) {
  const [sessionTitle, setSessionTitle] = useState('Live Conversation');
  const [copiedSource, setCopiedSource] = useState(false);
  const [copiedTarget, setCopiedTarget] = useState(false);

  // Audio upload state
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [uploadLanguageMode, setUploadLanguageMode] = useState<'match' | 'auto'>('match');
  const [insertMode, setInsertMode] = useState<'append' | 'replace'>('append');
  const [isDraggingFile, setIsDraggingFile] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!selectedFile) {
      setPreviewUrl(null);
      return undefined;
    }
    const url = URL.createObjectURL(selectedFile);
    setPreviewUrl(url);
    return () => {
      URL.revokeObjectURL(url);
    };
  }, [selectedFile]);

  const needsTranslation = !isSameBaseLanguage(language, outputLanguage);
  const sourceCounts = getTextCounts(transcript);
  const targetCounts = getTextCounts(translatedText);

  const handleSelectAudioFile = (file: File | null) => {
    onClearAudioUploadError();
    if (!file) {
      setSelectedFile(null);
      return;
    }

    if (!isSupportedAudioFile(file)) {
      onNotify(
        'error',
        'Unsupported audio format',
        'Choose an MP3, WAV, M4A, OGG, WebM, FLAC, or MP4 audio file.'
      );
      return;
    }

    if (file.size === 0) {
      onNotify('error', 'Empty audio file', 'The selected file contains 0 bytes.');
      return;
    }

    if (file.size > MAX_UPLOAD_BYTES) {
      onNotify('error', 'File too large', 'Maximum audio file size is 25 MB.');
      return;
    }

    setSelectedFile(file);
  };

  const handleTranscribeUpload = async () => {
    if (!selectedFile) {
      onNotify('warning', 'No audio selected', 'Choose an audio file first.');
      return;
    }
    const targetLang = uploadLanguageMode === 'auto' ? 'auto' : language;
    await onTranscribeAudioFile(selectedFile, targetLang, insertMode);
  };

  const handleCopy = async (content: string, which: 'source' | 'target') => {
    if (!content.trim()) {
      onNotify('warning', 'Nothing to copy', 'Capture or translate some text first.');
      return;
    }
    try {
      await navigator.clipboard.writeText(content);
      if (which === 'source') {
        setCopiedSource(true);
        window.setTimeout(() => setCopiedSource(false), 1800);
        onNotify('success', 'Original transcription copied');
      } else {
        setCopiedTarget(true);
        window.setTimeout(() => setCopiedTarget(false), 1800);
        onNotify('success', 'Translated text copied');
      }
    } catch {
      onNotify('error', 'Clipboard unavailable', 'Please copy the text manually.');
    }
  };

  const handleDownloadOriginal = () => {
    if (!transcript.trim()) {
      onNotify('warning', 'Nothing to download', 'Add some transcript text first.');
      return;
    }
    downloadTranscriptTxt(transcript, `voicebridge-${getTranslateCode(language)}`);
    onNotify('success', 'Original transcript downloaded (.txt)');
  };

  const handleDownloadTranslated = () => {
    if (!translatedText.trim()) {
      onNotify('warning', 'No translation to download', 'Translate text first.');
      return;
    }
    downloadTranscriptTxt(
      translatedText,
      `voicebridge-translated-${getTranslateCode(outputLanguage)}`
    );
    onNotify('success', 'Translated text downloaded (.txt)');
  };

  const handleDownloadBilingual = () => {
    if (!transcript.trim()) {
      onNotify('warning', 'Nothing to download', 'Add some transcript text first.');
      return;
    }
    const content = [
      `VoiceBridge Bilingual Transcript`,
      `Generated: ${new Date().toLocaleString()}`,
      `Input Language: ${getLanguageLabel(language)}`,
      `Output Language: ${getLanguageLabel(outputLanguage)}`,
      '',
      '--- Original Transcription ---',
      transcript.trim(),
      '',
      ...(translatedText.trim()
        ? ['--- Translated Output ---', translatedText.trim()]
        : []),
    ].join('\n');
    downloadTranscriptTxt(content, 'voicebridge-bilingual');
    onNotify('success', 'Bilingual transcript downloaded (.txt)');
  };

  const handleSwapLanguages = () => {
    const prevInput = language;
    onChangeLanguage(outputLanguage);
    onChangeOutputLanguage(prevInput);
  };

  const handleSave = async () => {
    if (!transcript.trim()) {
      onNotify('warning', 'Transcript is empty', 'Capture or type text before saving to history.');
      return;
    }
    await onSaveToBackend(sessionTitle.trim() || 'Live Conversation', durationSeconds);
  };

  return (
    <div className="space-y-6">
      {/* Unsupported browser warning */}
      {!isSupported && sttMode === 'browser' && (
        <div
          role="alert"
          className="hc-surface flex flex-col justify-between gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-amber-950 dark:border-amber-700 dark:bg-amber-950/60 dark:text-amber-100 sm:flex-row sm:items-center"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400" />
            <div>
              <h2 className="text-sm font-bold">Browser Web Speech Unavailable</h2>
              <p className="mt-1 text-sm opacity-90">
                Your browser does not implement <code>SpeechRecognition</code>. Switch to{' '}
                <strong>Cloud Mic Fallback</strong> or upload a recorded audio file below.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onChangeSttMode('cloud')}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-amber-700 px-3.5 py-2 text-xs font-bold text-white hover:bg-amber-800"
          >
            <Cloud className="h-3.5 w-3.5" aria-hidden="true" />
            Use Cloud Mic Fallback
          </button>
        </div>
      )}

      {/* Microphone permission / recognition error */}
      {errorMessage && (
        <div
          role="alert"
          className="hc-surface flex flex-col justify-between gap-3 rounded-2xl border border-rose-300 bg-rose-50 p-4 text-rose-950 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-100 sm:flex-row sm:items-start"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600 dark:text-rose-400" />
            <div>
              <h2 className="text-sm font-bold">Microphone / Speech Error</h2>
              <p className="mt-0.5 text-sm opacity-95">{errorMessage}</p>
            </div>
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            {shouldSuggestFallback && sttMode === 'browser' && (
              <button
                type="button"
                onClick={() => {
                  onClearError();
                  onChangeSttMode('cloud');
                }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-brand-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-brand-700"
              >
                <Cloud className="h-3.5 w-3.5" aria-hidden="true" />
                Switch to Cloud Mic
              </button>
            )}
            <button
              type="button"
              onClick={onClearError}
              className="rounded-lg px-2.5 py-1.5 text-xs font-semibold hover:bg-rose-200/60 dark:hover:bg-rose-900"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {/* Mic Controls + Language Pair + Waveform Card */}
      <section className="hc-surface rounded-3xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        {/* Recognition Engine Switcher */}
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4 dark:border-slate-800">
          <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Speech recognition mode">
            <button
              type="button"
              onClick={() => onChangeSttMode('browser')}
              aria-pressed={sttMode === 'browser'}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                sttMode === 'browser'
                  ? 'bg-brand-600 text-white shadow-xs'
                  : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
              }`}
            >
              <Mic className="h-3.5 w-3.5" aria-hidden="true" />
              Live Browser Speech
            </button>

            <button
              type="button"
              onClick={() => onChangeSttMode('cloud')}
              aria-pressed={sttMode === 'cloud'}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                sttMode === 'cloud'
                  ? 'bg-accent-600 text-white shadow-xs'
                  : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
              }`}
            >
              <Cloud className="h-3.5 w-3.5" aria-hidden="true" />
              Cloud Mic Fallback
            </button>
          </div>

          <span className="text-xs text-slate-500 dark:text-slate-400 hc-muted">
            {sttMode === 'browser'
              ? 'Real-time streaming captions via browser Web Speech API'
              : sttBackendStatus?.configured
                ? `Cloud STT ready (${sttBackendStatus.provider})`
                : 'Cloud STT requires STT_PROVIDER & STT_API_KEY on backend'}
          </span>
        </div>

        <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          {/* Mic Button + Animated Status */}
          <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center">
            <div className="relative flex items-center justify-center">
              {isListening && (
                <span
                  aria-hidden="true"
                  className="animate-pulse-ring absolute inset-0 rounded-full bg-rose-500/30"
                />
              )}
              <button
                type="button"
                onClick={isListening ? onStopListening : onStartListening}
                disabled={(!isSupported && !isListening) || isTranscribingAudio}
                aria-label={
                  isListening
                    ? sttMode === 'cloud'
                      ? 'Stop recording and transcribe'
                      : 'Stop microphone listening'
                    : 'Start microphone listening'
                }
                className={`relative z-10 inline-flex h-16 w-16 items-center justify-center rounded-full text-white shadow-lg transition focus-visible:ring-4 ${
                  isListening
                    ? 'bg-rose-600 hover:bg-rose-700 shadow-rose-600/30'
                    : 'bg-gradient-to-br from-brand-600 to-accent-600 hover:from-brand-700 hover:to-accent-700 shadow-brand-600/25 disabled:cursor-not-allowed disabled:opacity-50'
                }`}
              >
                {isTranscribingAudio ? (
                  <Loader2 className="h-7 w-7 animate-spin" />
                ) : isListening ? (
                  <MicOff className="h-7 w-7" />
                ) : (
                  <Mic className="h-7 w-7" />
                )}
              </button>
            </div>

            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span
                  role="status"
                  aria-live="polite"
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold ${
                    isTranscribingAudio
                      ? 'bg-accent-100 text-accent-800 dark:bg-accent-950 dark:text-accent-200'
                      : isListening
                        ? 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-200'
                        : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                  }`}
                >
                  <span
                    className={`h-2 w-2 rounded-full ${
                      isTranscribingAudio
                        ? 'animate-ping bg-accent-500'
                        : isListening
                          ? 'animate-pulse bg-rose-500'
                          : 'bg-slate-400'
                    }`}
                  />
                  {isTranscribingAudio
                    ? 'Transcribing Audio...'
                    : isListening
                      ? sttMode === 'cloud'
                        ? 'Recording Audio'
                        : 'Listening Live'
                      : 'Microphone Idle'}
                </span>

                <span className="inline-flex items-center gap-1 rounded-full bg-brand-50 px-3 py-1 text-xs font-semibold text-brand-700 dark:bg-brand-950 dark:text-brand-300">
                  <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                  {formatDuration(durationSeconds)}
                </span>

                {needsTranslation && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-accent-50 px-3 py-1 text-xs font-semibold text-accent-700 dark:bg-accent-950/70 dark:text-accent-300">
                    <Languages className="h-3.5 w-3.5" aria-hidden="true" />
                    {getTranslateCode(language).toUpperCase()} →{' '}
                    {getTranslateCode(outputLanguage).toUpperCase()}
                  </span>
                )}
              </div>

              <h1 className="mt-2 font-display text-xl font-bold text-slate-900 dark:text-white">
                Multilingual Speech Recognition & Translation
              </h1>
              <p className="text-sm text-slate-500 dark:text-slate-400 hc-muted">
                {isTranscribingAudio
                  ? 'Sending recorded audio to backend transcription service...'
                  : isListening
                    ? sttMode === 'cloud'
                      ? `Recording in ${getLanguageLabel(language)}. Click "Stop & Transcribe" when finished.`
                      : `Listening in ${getLanguageLabel(language)}${needsTranslation ? ` and translating to ${getLanguageLabel(outputLanguage)}` : ''}.`
                    : sttMode === 'cloud'
                      ? 'Record clear audio in any browser and click Stop & Transcribe.'
                      : 'Choose your spoken language and desired output language, then click Start.'}
              </p>
            </div>
          </div>

          {/* Start / Stop explicit buttons */}
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={onStartListening}
              disabled={isListening || !isSupported || isTranscribingAudio}
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-brand-700 disabled:cursor-not-allowed disabled:opacity-50 sm:flex-initial"
            >
              <Mic className="h-4 w-4" aria-hidden="true" />
              {sttMode === 'cloud' ? 'Record' : 'Start'}
            </button>
            <button
              type="button"
              onClick={onStopListening}
              disabled={!isListening}
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-5 py-2.5 text-sm font-semibold text-rose-700 transition hover:bg-rose-100 disabled:cursor-not-allowed disabled:opacity-50 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-200 dark:hover:bg-rose-900/70 sm:flex-initial"
            >
              <MicOff className="h-4 w-4" aria-hidden="true" />
              {sttMode === 'cloud' ? 'Stop & Transcribe' : 'Stop'}
            </button>
            {sttMode === 'cloud' && isListening && onCancelCloudRecording && (
              <button
                type="button"
                onClick={onCancelCloudRecording}
                className="inline-flex items-center justify-center gap-1 rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" aria-hidden="true" />
                Cancel
              </button>
            )}
          </div>
        </div>

        {/* Input & Output Language Selectors */}
        <div className="mt-5 grid gap-3 border-t border-slate-100 pt-5 dark:border-slate-800 md:grid-cols-[1fr_auto_1fr] md:items-end">
          <div>
            <label
              htmlFor="stt-input-language"
              className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300 hc-muted"
            >
              <Globe className="h-3.5 w-3.5 text-brand-600 dark:text-brand-400" aria-hidden="true" />
              Spoken / Input Language
            </label>
            <select
              id="stt-input-language"
              value={language}
              onChange={(e) => onChangeLanguage(e.target.value)}
              className="hc-surface w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-medium text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            >
              {SPEECH_LANGUAGES.map((lang) => (
                <option key={lang.code} value={lang.code}>
                  {lang.label} — {lang.nativeLabel}
                </option>
              ))}
            </select>
          </div>

          <div className="flex justify-center">
            <button
              type="button"
              onClick={handleSwapLanguages}
              title="Swap input and output languages"
              aria-label="Swap spoken and output languages"
              className="hc-surface inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-600 transition hover:border-brand-300 hover:bg-brand-50 hover:text-brand-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
            >
              <ArrowLeftRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div>
            <label
              htmlFor="stt-output-language"
              className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300 hc-muted"
            >
              <Languages
                className="h-3.5 w-3.5 text-accent-600 dark:text-accent-400"
                aria-hidden="true"
              />
              Desired Output Text Language
            </label>
            <select
              id="stt-output-language"
              value={outputLanguage}
              onChange={(e) => onChangeOutputLanguage(e.target.value)}
              className="hc-surface w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-medium text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            >
              {SPEECH_LANGUAGES.map((lang) => (
                <option key={lang.code} value={lang.code}>
                  {lang.label} — {lang.nativeLabel}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Translation Mode Controls */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-slate-50 px-4 py-2.5 text-xs dark:bg-slate-950/60">
          {needsTranslation ? (
            <>
              <div className="flex items-center gap-3">
                <label className="inline-flex cursor-pointer items-center gap-2 font-semibold text-slate-700 dark:text-slate-200">
                  <input
                    type="checkbox"
                    checked={autoTranslate}
                    onChange={onToggleAutoTranslate}
                    className="h-4 w-4 rounded accent-accent-600"
                  />
                  Auto-translate speech & edits
                </label>
                {translationProvider && (
                  <span className="rounded-full bg-accent-100 px-2.5 py-0.5 font-semibold text-accent-800 dark:bg-accent-950 dark:text-accent-200">
                    Provider: {translationProvider}
                  </span>
                )}
              </div>

              <button
                type="button"
                onClick={onTranslateNow}
                disabled={isTranslating || !transcript.trim()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-accent-600 px-3.5 py-1.5 font-semibold text-white transition hover:bg-accent-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isTranslating ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                {isTranslating ? 'Translating...' : 'Translate Now'}
              </button>
            </>
          ) : (
            <p className="font-medium text-slate-600 dark:text-slate-300 hc-muted">
              Output language matches your spoken language. Select a different output language above
              to enable live translation.
            </p>
          )}
        </div>

        {/* Waveform indicator */}
        <div className="mt-5">
          <WaveformVisualizer
            levels={audioLevels}
            isActive={isListening}
            label={isListening ? 'Active speech audio waveform' : 'Idle audio waveform'}
          />
        </div>
      </section>

      {/* Upload Recorded Audio File -> Text */}
      <section
        aria-labelledby="audio-upload-heading"
        className="hc-surface rounded-3xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2
              id="audio-upload-heading"
              className="flex items-center gap-2 font-display text-lg font-bold text-slate-900 dark:text-white"
            >
              <FileAudio className="h-5 w-5 text-brand-600 dark:text-brand-400" aria-hidden="true" />
              Upload Recorded Audio File
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 hc-muted">
              Convert pre-recorded audio (MP3, WAV, M4A, OGG, WebM, FLAC, MP4 — max 25 MB) into
              editable, translatable text.
            </p>
          </div>
          <span className="self-start rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
            {sttBackendStatus?.configured
              ? `STT: ${sttBackendStatus.provider}`
              : 'Requires Backend STT Key'}
          </span>
        </div>

        {audioUploadError && (
          <div
            role="alert"
            className="mt-4 flex items-start justify-between gap-3 rounded-2xl border border-rose-300 bg-rose-50 p-3.5 text-xs text-rose-950 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-100"
          >
            <div className="flex items-start gap-2">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
              <p>{audioUploadError}</p>
            </div>
            <button
              type="button"
              onClick={onClearAudioUploadError}
              className="rounded-lg px-2 py-1 font-semibold hover:bg-rose-200/60 dark:hover:bg-rose-900"
            >
              Dismiss
            </button>
          </div>
        )}

        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDraggingFile(true);
          }}
          onDragLeave={() => setIsDraggingFile(false)}
          onDrop={(e) => {
            e.preventDefault();
            setIsDraggingFile(false);
            const dropped = e.dataTransfer.files?.[0] || null;
            handleSelectAudioFile(dropped);
          }}
          className={`mt-4 flex flex-col items-center justify-between gap-4 rounded-2xl border-2 border-dashed p-5 transition sm:flex-row ${
            isDraggingFile
              ? 'border-brand-500 bg-brand-50/70 dark:bg-brand-950/40'
              : 'border-slate-300 bg-slate-50/70 dark:border-slate-700 dark:bg-slate-950/50'
          }`}
        >
          <input
            ref={fileInputRef}
            id="audio-file-upload-input"
            type="file"
            accept="audio/*,.mp3,.wav,.m4a,.ogg,.webm,.flac,.mp4"
            onChange={(e) => handleSelectAudioFile(e.target.files?.[0] || null)}
            className="sr-only"
          />

          <div className="flex items-center gap-3 text-center sm:text-left">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-brand-100 text-brand-700 dark:bg-brand-950 dark:text-brand-300">
              <Upload className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              {selectedFile ? (
                <>
                  <p className="text-sm font-semibold text-slate-900 dark:text-white">
                    {selectedFile.name}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {formatBytes(selectedFile.size)} • Ready to transcribe
                  </p>
                </>
              ) : (
                <>
                  <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                    Drag & drop an audio file here, or choose from device
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Supports MP3, WAV, M4A, OGG, WebM, FLAC, and MP4 audio
                  </p>
                </>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={isUploadingAudio}
              className="hc-surface inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <Upload className="h-3.5 w-3.5" aria-hidden="true" />
              {selectedFile ? 'Change File' : 'Choose Audio File'}
            </button>

            {selectedFile && (
              <button
                type="button"
                onClick={() => {
                  setSelectedFile(null);
                  onClearAudioUploadError();
                  if (fileInputRef.current) fileInputRef.current.value = '';
                }}
                disabled={isUploadingAudio}
                aria-label="Remove selected audio file"
                className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 disabled:opacity-50 dark:border-slate-700 dark:text-slate-300"
              >
                Clear
              </button>
            )}
          </div>
        </div>

        {selectedFile && (
          <div className="mt-4 space-y-4">
            {previewUrl && (
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                  Audio Preview
                </label>
                <audio
                  controls
                  src={previewUrl}
                  className="w-full rounded-xl"
                  aria-label="Uploaded audio preview player"
                />
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-3 text-xs">
                <label className="inline-flex items-center gap-2 font-semibold text-slate-700 dark:text-slate-200">
                  Audio Language:
                  <select
                    value={uploadLanguageMode}
                    onChange={(e) => setUploadLanguageMode(e.target.value as 'match' | 'auto')}
                    className="hc-surface rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  >
                    <option value="match">Match Spoken ({getLanguageLabel(language)})</option>
                    <option value="auto">Auto-detect Language</option>
                  </select>
                </label>

                <label className="inline-flex items-center gap-2 font-semibold text-slate-700 dark:text-slate-200">
                  Insert Mode:
                  <select
                    value={insertMode}
                    onChange={(e) => setInsertMode(e.target.value as 'append' | 'replace')}
                    className="hc-surface rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  >
                    <option value="append">Append to transcript</option>
                    <option value="replace">Replace transcript</option>
                  </select>
                </label>
              </div>

              <button
                type="button"
                onClick={handleTranscribeUpload}
                disabled={isUploadingAudio}
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-brand-600 to-accent-600 px-5 py-2.5 text-xs font-bold text-white shadow-xs transition hover:from-brand-700 hover:to-accent-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isUploadingAudio ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <FileAudio className="h-4 w-4" aria-hidden="true" />
                )}
                {isUploadingAudio ? 'Transcribing Audio...' : 'Transcribe Audio to Text'}
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Original & Translated Panels */}
      <div className={`grid gap-6 ${needsTranslation ? 'lg:grid-cols-2' : 'grid-cols-1'}`}>
        {/* Original Transcription Card */}
        <section className="hc-surface flex flex-col justify-between rounded-3xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div>
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-50 px-2.5 py-0.5 text-xs font-bold text-brand-700 dark:bg-brand-950 dark:text-brand-300">
                  Original • {getLanguageLabel(language)}
                </span>
                <h2 className="mt-1.5 font-display text-lg font-bold text-slate-900 dark:text-white">
                  Recognized Transcription
                </h2>
              </div>

              <div className="flex items-center gap-2 text-xs font-semibold">
                <span className="rounded-xl bg-slate-100 px-2.5 py-1 text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                  {sourceCounts.words} words
                </span>
                <span className="rounded-xl bg-slate-100 px-2.5 py-1 text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                  {sourceCounts.characters} chars
                </span>
              </div>
            </div>

            {interimTranscript && (
              <div
                aria-live="polite"
                className="mb-3 rounded-2xl border border-brand-200 bg-brand-50/70 px-4 py-2.5 text-sm text-brand-900 dark:border-brand-800 dark:bg-brand-950/50 dark:text-brand-100"
              >
                <span className="mr-2 text-xs font-bold uppercase tracking-wider text-brand-600 dark:text-brand-300">
                  Hearing:
                </span>
                <span className="italic">{interimTranscript}</span>
              </div>
            )}

            <label htmlFor="stt-transcript-editor" className="sr-only">
              Original transcription text
            </label>
            <textarea
              id="stt-transcript-editor"
              value={transcript}
              onChange={(e) => onChangeTranscript(e.target.value)}
              rows={8}
              placeholder="Click 'Start' above and speak, upload an audio file, or type/paste text here..."
              className={`hc-surface w-full resize-y rounded-2xl border border-slate-200 bg-slate-50/70 p-4 leading-relaxed text-slate-900 placeholder:text-slate-400 focus:border-brand-500 focus:bg-white dark:border-slate-700 dark:bg-slate-950/70 dark:text-white dark:placeholder:text-slate-500 dark:focus:bg-slate-950 ${fontSizeClass}`}
            />
          </div>

          <div className="mt-4 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => onSendToTts(transcript, language)}
              disabled={!transcript.trim()}
              className="hc-surface inline-flex items-center gap-1.5 rounded-xl border border-brand-200 bg-brand-50 px-3 py-2 text-xs font-semibold text-brand-700 transition hover:bg-brand-100 disabled:cursor-not-allowed disabled:opacity-50 dark:border-brand-800 dark:bg-brand-950/60 dark:text-brand-200"
            >
              <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
              Speak Original
            </button>

            <button
              type="button"
              onClick={() => handleCopy(transcript, 'source')}
              disabled={!transcript.trim()}
              className="hc-surface inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              {copiedSource ? (
                <Check className="h-3.5 w-3.5 text-emerald-600" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
              {copiedSource ? 'Copied' : 'Copy Original'}
            </button>

            <button
              type="button"
              onClick={handleDownloadOriginal}
              disabled={!transcript.trim()}
              className="hc-surface inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              Download .txt
            </button>

            <button
              type="button"
              onClick={onClearAll}
              disabled={!transcript.trim() && !translatedText.trim()}
              className="hc-surface inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-white px-3 py-2 text-xs font-semibold text-rose-700 transition hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-rose-800 dark:bg-slate-800 dark:text-rose-300"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              Clear
            </button>
          </div>
        </section>

        {/* Translated Output Card */}
        {needsTranslation && (
          <section className="hc-surface flex flex-col justify-between rounded-3xl border border-accent-200/80 bg-white p-6 shadow-sm dark:border-accent-900/70 dark:bg-slate-900">
            <div>
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-accent-50 px-2.5 py-0.5 text-xs font-bold text-accent-700 dark:bg-accent-950 dark:text-accent-300">
                    Translated • {getLanguageLabel(outputLanguage)}
                  </span>
                  <h2 className="mt-1.5 font-display text-lg font-bold text-slate-900 dark:text-white">
                    Translated Output
                  </h2>
                </div>

                <div className="flex items-center gap-2 text-xs font-semibold">
                  {isTranslating && (
                    <span className="inline-flex items-center gap-1 rounded-xl bg-accent-50 px-2.5 py-1 text-accent-700 dark:bg-accent-950 dark:text-accent-200">
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      Translating...
                    </span>
                  )}
                  <span className="rounded-xl bg-slate-100 px-2.5 py-1 text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                    {targetCounts.words} words
                  </span>
                  <span className="rounded-xl bg-slate-100 px-2.5 py-1 text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                    {targetCounts.characters} chars
                  </span>
                </div>
              </div>

              {/* Translation API Error Banner */}
              {translationError && (
                <div
                  role="alert"
                  className="mb-3 flex items-start justify-between gap-2 rounded-2xl border border-rose-300 bg-rose-50 p-3.5 text-xs text-rose-950 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-100"
                >
                  <div className="flex items-start gap-2">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
                    <div>
                      <p className="font-bold">Translation Unavailable</p>
                      <p className="mt-0.5 opacity-90">{translationError}</p>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      onClick={onTranslateNow}
                      className="inline-flex items-center gap-1 rounded-lg bg-rose-600 px-2.5 py-1 font-semibold text-white hover:bg-rose-700"
                    >
                      <RefreshCw className="h-3 w-3" />
                      Retry
                    </button>
                    <button
                      type="button"
                      onClick={onClearTranslationError}
                      className="rounded-lg px-2 py-1 font-semibold hover:bg-rose-200/60 dark:hover:bg-rose-900"
                    >
                      Dismiss
                    </button>
                  </div>
                </div>
              )}

              <label htmlFor="stt-translated-output" className="sr-only">
                Translated output text
              </label>
              <textarea
                id="stt-translated-output"
                readOnly
                value={translatedText}
                rows={8}
                placeholder={`Translated text in ${getLanguageLabel(outputLanguage)} will appear here...`}
                className={`hc-surface w-full resize-y rounded-2xl border border-accent-200/70 bg-accent-50/30 p-4 leading-relaxed text-slate-900 placeholder:text-slate-400 dark:border-slate-700 dark:bg-slate-950/70 dark:text-white dark:placeholder:text-slate-500 ${fontSizeClass}`}
              />
            </div>

            <div className="mt-4 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => onSendToTts(translatedText, outputLanguage)}
                disabled={!translatedText.trim()}
                className="hc-surface inline-flex items-center gap-1.5 rounded-xl border border-accent-200 bg-accent-50 px-3 py-2 text-xs font-semibold text-accent-700 transition hover:bg-accent-100 disabled:cursor-not-allowed disabled:opacity-50 dark:border-accent-800 dark:bg-accent-950/60 dark:text-accent-200"
              >
                <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                Speak Translation
              </button>

              <button
                type="button"
                onClick={() => handleCopy(translatedText, 'target')}
                disabled={!translatedText.trim()}
                className="hc-surface inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                {copiedTarget ? (
                  <Check className="h-3.5 w-3.5 text-emerald-600" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
                {copiedTarget ? 'Copied' : 'Copy Translation'}
              </button>

              <button
                type="button"
                onClick={handleDownloadTranslated}
                disabled={!translatedText.trim()}
                className="hc-surface inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                Download Translation .txt
              </button>

              <button
                type="button"
                onClick={handleDownloadBilingual}
                disabled={!transcript.trim()}
                className="hc-surface inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                Both (.txt)
              </button>
            </div>
          </section>
        )}
      </div>

      {/* Save Session Bar */}
      <section className="hc-surface rounded-3xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-1 flex-col gap-2 sm:flex-row sm:items-center">
            <label
              htmlFor="stt-session-title"
              className="shrink-0 text-xs font-semibold text-slate-600 dark:text-slate-300 hc-muted"
            >
              Session Title
            </label>
            <input
              id="stt-session-title"
              type="text"
              value={sessionTitle}
              onChange={(e) => setSessionTitle(e.target.value)}
              maxLength={160}
              placeholder="e.g., Clinic Visit or Multilingual Meeting"
              className="hc-surface w-full max-w-sm rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>

          <button
            type="button"
            onClick={handleSave}
            disabled={isSaving || !transcript.trim()}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-brand-600 to-accent-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:from-brand-700 hover:to-accent-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isSaving ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Save className="h-4 w-4" aria-hidden="true" />
            )}
            {isSaving
              ? 'Saving...'
              : translatedText.trim() && needsTranslation
                ? 'Save Bilingual Session to History'
                : 'Save to History'}
          </button>
        </div>
      </section>
    </div>
  );
}
