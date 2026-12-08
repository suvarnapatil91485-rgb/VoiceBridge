import {
  AlertTriangle,
  Check,
  Copy,
  Download,
  Loader2,
  Pause,
  Play,
  Save,
  Sliders,
  Square,
  Trash2,
  Volume2,
} from 'lucide-react';
import { useState } from 'react';
import { QUICK_PHRASES } from '../constants/languages';
import type { SpeechPlaybackStatus } from '../hooks/useSpeechSynthesis';
import { downloadTranscriptTxt, getTextCounts } from '../utils/session';

interface TextToSpeechViewProps {
  text: string;
  onChangeText: (next: string) => void;
  isSupported: boolean;
  voices: SpeechSynthesisVoice[];
  selectedVoiceURI: string;
  onSelectVoiceURI: (uri: string) => void;
  rate: number;
  onChangeRate: (rate: number) => void;
  pitch: number;
  onChangePitch: (pitch: number) => void;
  status: SpeechPlaybackStatus;
  errorMessage: string | null;
  onClearError: () => void;
  onSpeak: (text: string) => boolean;
  onPause: () => void;
  onResume: () => void;
  onStop: () => void;
  onSaveToBackend: (text: string, language: string, sessionTitle: string) => Promise<boolean>;
  isSaving: boolean;
  fontSizeClass: string;
  onNotify: (type: 'success' | 'error' | 'info' | 'warning', title: string, description?: string) => void;
}

export function TextToSpeechView({
  text,
  onChangeText,
  isSupported,
  voices,
  selectedVoiceURI,
  onSelectVoiceURI,
  rate,
  onChangeRate,
  pitch,
  onChangePitch,
  status,
  errorMessage,
  onClearError,
  onSpeak,
  onPause,
  onResume,
  onStop,
  onSaveToBackend,
  isSaving,
  fontSizeClass,
  onNotify,
}: TextToSpeechViewProps) {
  const [sessionTitle, setSessionTitle] = useState('Spoken Message');
  const [copied, setCopied] = useState(false);

  const { words, characters } = getTextCounts(text);
  const selectedVoice = voices.find((v) => v.voiceURI === selectedVoiceURI);

  const handlePlay = () => {
    if (status === 'paused') {
      onResume();
      return;
    }
    onSpeak(text);
  };

  const handleQuickPhrase = (phrase: string) => {
    onChangeText(phrase);
    onSpeak(phrase);
  };

  const handleCopy = async () => {
    if (!text.trim()) {
      onNotify('warning', 'Nothing to copy', 'Enter text first.');
      return;
    }
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      onNotify('success', 'Text copied to clipboard');
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      onNotify('error', 'Clipboard unavailable', 'Please copy the text manually.');
    }
  };

  const handleDownload = () => {
    if (!text.trim()) {
      onNotify('warning', 'Nothing to download', 'Enter some text first.');
      return;
    }
    downloadTranscriptTxt(text, 'voicebridge-tts');
    onNotify('success', 'Text downloaded (.txt)');
  };

  const handleSave = async () => {
    if (!text.trim()) {
      onNotify('warning', 'Message is empty', 'Enter text before saving to history.');
      return;
    }
    const rawLang = (selectedVoice?.lang || 'en-US').trim().replace(/_/g, '-');
    const safeLang = /^[a-zA-Z]{2,3}(-[a-zA-Z0-9]{2,8})*$/.test(rawLang) ? rawLang : 'en-US';
    await onSaveToBackend(
      text,
      safeLang,
      sessionTitle.trim() || 'Spoken Message'
    );
  };

  return (
    <div className="space-y-6">
      {!isSupported && (
        <div
          role="alert"
          className="hc-surface flex items-start gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-amber-950 dark:border-amber-700 dark:bg-amber-950/60 dark:text-amber-100"
        >
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400" />
          <div>
            <h2 className="text-sm font-bold">Text-to-Speech Not Supported</h2>
            <p className="mt-1 text-sm opacity-90">
              Your browser does not expose <code>window.speechSynthesis</code>. Try Google Chrome,
              Microsoft Edge, Firefox, or Safari.
            </p>
          </div>
        </div>
      )}

      {errorMessage && (
        <div
          role="alert"
          className="hc-surface flex items-start justify-between gap-3 rounded-2xl border border-rose-300 bg-rose-50 p-4 text-rose-950 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-100"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600 dark:text-rose-400" />
            <p className="text-sm font-medium">{errorMessage}</p>
          </div>
          <button
            type="button"
            onClick={onClearError}
            className="rounded-lg px-2.5 py-1 text-xs font-semibold hover:bg-rose-200/60 dark:hover:bg-rose-900"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Playback & Voice Controls */}
      <section className="hc-surface rounded-3xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-4">
            <div
              className={`flex h-14 w-14 items-center justify-center rounded-2xl text-white shadow-md transition ${
                status === 'speaking'
                  ? 'animate-pulse bg-gradient-to-br from-accent-600 to-brand-600'
                  : 'bg-gradient-to-br from-brand-600 to-accent-600'
              }`}
            >
              <Volume2 className="h-7 w-7" aria-hidden="true" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span
                  role="status"
                  aria-live="polite"
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-0.5 text-xs font-bold ${
                    status === 'speaking'
                      ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200'
                      : status === 'paused'
                        ? 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-200'
                        : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                  }`}
                >
                  {status === 'speaking'
                    ? 'Speaking Aloud'
                    : status === 'paused'
                      ? 'Paused'
                      : 'Ready to Speak'}
                </span>
              </div>
              <h1 className="mt-1.5 font-display text-xl font-bold text-slate-900 dark:text-white">
                Text-to-Speech Voice Studio
              </h1>
              <p className="text-sm text-slate-500 dark:text-slate-400 hc-muted">
                Convert typed messages into clear spoken audio using your device voices.
              </p>
            </div>
          </div>

          {/* Play / Pause / Stop */}
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handlePlay}
              disabled={!isSupported || (!text.trim() && status !== 'paused') || status === 'speaking'}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-brand-600 to-accent-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:from-brand-700 hover:to-accent-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Play className="h-4 w-4" aria-hidden="true" />
              {status === 'paused' ? 'Resume' : 'Speak'}
            </button>

            <button
              type="button"
              onClick={onPause}
              disabled={!isSupported || status !== 'speaking'}
              className="hc-surface inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <Pause className="h-4 w-4" aria-hidden="true" />
              Pause
            </button>

            <button
              type="button"
              onClick={onStop}
              disabled={!isSupported || status === 'idle'}
              className="hc-surface inline-flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm font-semibold text-rose-700 transition hover:bg-rose-100 disabled:cursor-not-allowed disabled:opacity-50 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-200"
            >
              <Square className="h-4 w-4" aria-hidden="true" />
              Stop
            </button>
          </div>
        </div>

        {/* Voice, Speed, Pitch */}
        <div className="mt-6 grid gap-4 border-t border-slate-100 pt-5 dark:border-slate-800 md:grid-cols-3">
          <div>
            <label
              htmlFor="tts-voice"
              className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-300 hc-muted"
            >
              System Voice & Language ({voices.length} available)
            </label>
            <select
              id="tts-voice"
              value={selectedVoiceURI}
              onChange={(e) => onSelectVoiceURI(e.target.value)}
              disabled={voices.length === 0}
              className="hc-surface w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            >
              {voices.length === 0 ? (
                <option value="">System Default Voice</option>
              ) : (
                voices.map((voice) => (
                  <option key={voice.voiceURI} value={voice.voiceURI}>
                    {voice.name} ({voice.lang})
                  </option>
                ))
              )}
            </select>
            {isSupported && voices.length === 0 && (
              <p className="mt-1 text-[11px] text-amber-700 dark:text-amber-300">
                No system voices listed yet; playback will fall back to your browser default voice.
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="tts-rate"
              className="mb-1.5 flex items-center justify-between text-xs font-semibold text-slate-600 dark:text-slate-300 hc-muted"
            >
              <span className="inline-flex items-center gap-1">
                <Sliders className="h-3.5 w-3.5" aria-hidden="true" />
                Speaking Speed
              </span>
              <span>{rate.toFixed(1)}x</span>
            </label>
            <input
              id="tts-rate"
              type="range"
              min="0.6"
              max="1.6"
              step="0.1"
              value={rate}
              onChange={(e) => onChangeRate(Number.parseFloat(e.target.value))}
              className="mt-2 h-2 w-full cursor-pointer accent-brand-600"
            />
          </div>

          <div>
            <label
              htmlFor="tts-pitch"
              className="mb-1.5 flex items-center justify-between text-xs font-semibold text-slate-600 dark:text-slate-300 hc-muted"
            >
              <span>Voice Pitch</span>
              <span>{pitch.toFixed(1)}</span>
            </label>
            <input
              id="tts-pitch"
              type="range"
              min="0.7"
              max="1.5"
              step="0.1"
              value={pitch}
              onChange={(e) => onChangePitch(Number.parseFloat(e.target.value))}
              className="mt-2 h-2 w-full cursor-pointer accent-accent-600"
            />
          </div>
        </div>
      </section>

      {/* Quick Phrases */}
      <section className="hc-surface rounded-3xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 hc-muted">
          One-Tap Quick Phrases
        </h2>
        <div className="mt-3 flex flex-wrap gap-2">
          {QUICK_PHRASES.map((phrase) => (
            <button
              key={phrase}
              type="button"
              onClick={() => handleQuickPhrase(phrase)}
              className="hc-surface rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-left text-xs font-medium text-slate-700 transition hover:border-brand-300 hover:bg-brand-50 hover:text-brand-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-brand-600 dark:hover:bg-brand-950/60"
            >
              {phrase}
            </button>
          ))}
        </div>
      </section>

      {/* Message Editor */}
      <section className="hc-surface rounded-3xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <label
            htmlFor="tts-message-input"
            className="font-display text-lg font-bold text-slate-900 dark:text-white"
          >
            Message to Speak
          </label>
          <div className="flex items-center gap-2 text-xs font-semibold">
            <span className="rounded-xl bg-slate-100 px-3 py-1.5 text-slate-700 dark:bg-slate-800 dark:text-slate-200">
              {words} {words === 1 ? 'word' : 'words'}
            </span>
            <span className="rounded-xl bg-slate-100 px-3 py-1.5 text-slate-700 dark:bg-slate-800 dark:text-slate-200">
              {characters} {characters === 1 ? 'character' : 'characters'}
            </span>
          </div>
        </div>

        <textarea
          id="tts-message-input"
          value={text}
          onChange={(e) => onChangeText(e.target.value)}
          rows={7}
          placeholder="Type what you want VoiceBridge to speak aloud..."
          className={`hc-surface w-full resize-y rounded-2xl border border-slate-200 bg-slate-50/70 p-4 leading-relaxed text-slate-900 placeholder:text-slate-400 focus:border-brand-500 focus:bg-white dark:border-slate-700 dark:bg-slate-950/70 dark:text-white dark:placeholder:text-slate-500 dark:focus:bg-slate-950 ${fontSizeClass}`}
        />

        <div className="mt-5 flex flex-col gap-4 border-t border-slate-100 pt-5 dark:border-slate-800 xl:flex-row xl:items-center xl:justify-between">
          <div className="flex flex-1 flex-col gap-2 sm:flex-row sm:items-center">
            <label
              htmlFor="tts-session-title"
              className="shrink-0 text-xs font-semibold text-slate-600 dark:text-slate-300 hc-muted"
            >
              Session Title
            </label>
            <input
              id="tts-session-title"
              type="text"
              value={sessionTitle}
              onChange={(e) => setSessionTitle(e.target.value)}
              maxLength={160}
              className="hc-surface w-full max-w-xs rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
            <button
              type="button"
              onClick={handleSave}
              disabled={isSaving || !text.trim()}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-brand-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isSaving ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Save className="h-4 w-4" aria-hidden="true" />
              )}
              {isSaving ? 'Saving...' : 'Save to History'}
            </button>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleCopy}
              disabled={!text.trim()}
              className="hc-surface inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              {copied ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />}
              {copied ? 'Copied' : 'Copy'}
            </button>

            <button
              type="button"
              onClick={handleDownload}
              disabled={!text.trim()}
              className="hc-surface inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              Download .txt
            </button>

            <button
              type="button"
              onClick={() => {
                onStop();
                onChangeText('');
              }}
              disabled={!text.trim()}
              className="hc-surface inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-white px-3.5 py-2 text-sm font-semibold text-rose-700 transition hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-rose-800 dark:bg-slate-800 dark:text-rose-300"
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
              Clear
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
