import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AboutView } from './components/AboutView';
import { AccessibilityToolbar } from './components/AccessibilityToolbar';
import { DashboardView } from './components/DashboardView';
import { HistoryView } from './components/HistoryView';
import { Sidebar } from './components/Sidebar';
import { SpeechToTextView } from './components/SpeechToTextView';
import { TextToSpeechView } from './components/TextToSpeechView';
import { ToastContainer } from './components/ToastContainer';
import {
  getTranslateCode,
  isSameBaseLanguage,
} from './constants/languages';
import { useCloudAudioRecorder } from './hooks/useCloudAudioRecorder';
import { useSpeechRecognition } from './hooks/useSpeechRecognition';
import { useSpeechSynthesis } from './hooks/useSpeechSynthesis';
import type {
  FontSizeLevel,
  HealthResponse,
  NavTab,
  SttEngineMode,
  ThemeMode,
  ToastMessage,
  TranscriptRecord,
  UpdateTranscriptPayload,
} from './types/voicebridge';
import {
  ApiClientError,
  checkBackendHealth,
  createTranscript,
  deleteTranscript,
  fetchTranscripts,
  transcribeAudioFile,
  translateText,
  updateTranscript,
} from './utils/api';
import { getOrCreateSessionId } from './utils/session';

const FONT_CLASS_MAP: Record<FontSizeLevel, string> = {
  normal: 'text-base',
  large: 'text-lg',
  xlarge: 'text-xl',
};

export function App() {
  const [activeTab, setActiveTab] = useState<NavTab>('dashboard');

  // Accessibility preferences
  const [theme, setTheme] = useState<ThemeMode>(() => {
    try {
      const saved = localStorage.getItem('vb_theme');
      return saved === 'dark' ? 'dark' : 'light';
    } catch {
      return 'light';
    }
  });

  const [highContrast, setHighContrast] = useState<boolean>(() => {
    try {
      return localStorage.getItem('vb_high_contrast') === 'true';
    } catch {
      return false;
    }
  });

  const [fontSize, setFontSize] = useState<FontSizeLevel>(() => {
    try {
      const saved = localStorage.getItem('vb_font_size');
      if (saved === 'large' || saved === 'xlarge') return saved;
      return 'normal';
    } catch {
      return 'normal';
    }
  });

  // Shared speech & text state
  const [sttTranscript, setSttTranscript] = useState('');
  const [sttLanguage, setSttLanguage] = useState('en-US');
  const [outputLanguage, setOutputLanguage] = useState('en-US');
  const [translatedText, setTranslatedText] = useState('');
  const [isTranslating, setIsTranslating] = useState(false);
  const [translationError, setTranslationError] = useState<string | null>(null);
  const [translationProvider, setTranslationProvider] = useState<string | null>(null);
  const [autoTranslate, setAutoTranslate] = useState(true);
  const translationReqIdRef = useRef(0);
  const [ttsText, setTtsText] = useState('');

  // Backend & History state
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [healthError, setHealthError] = useState<string | null>(null);
  const [historyRecords, setHistoryRecords] = useState<TranscriptRecord[]>([]);
  const [historyTotal, setHistoryTotal] = useState<number | null>(null);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [languageFilter, setLanguageFilter] = useState('all');
  const [isSaving, setIsSaving] = useState(false);

  // Notifications
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const sessionId = useMemo(() => getOrCreateSessionId(), []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const notify = useCallback(
    (type: ToastMessage['type'], title: string, description?: string) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev.slice(-3), { id, type, title, description }]);
      window.setTimeout(() => {
        dismissToast(id);
      }, 4500);
    },
    [dismissToast]
  );

  // Sync theme and high contrast to <html>
  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', theme === 'dark');
    root.classList.toggle('high-contrast', highContrast);
    try {
      localStorage.setItem('vb_theme', theme);
      localStorage.setItem('vb_high_contrast', String(highContrast));
      localStorage.setItem('vb_font_size', fontSize);
    } catch {
      // Ignore storage errors
    }
  }, [theme, highContrast, fontSize]);

  // Append finalized speech seamlessly
  const handleFinalSpeech = useCallback((finalChunk: string) => {
    const cleaned = finalChunk.trim();
    if (!cleaned) return;
    setSttTranscript((prev) => {
      const trimmedPrev = prev.trimEnd();
      return trimmedPrev ? `${trimmedPrev} ${cleaned}` : cleaned;
    });
  }, []);

  const stt = useSpeechRecognition({
    language: sttLanguage,
    onFinalTranscript: handleFinalSpeech,
    onErrorToast: (msg) => notify('error', 'Speech Recognition', msg),
  });

  const cloudStt = useCloudAudioRecorder({
    language: sttLanguage,
    onFinalTranscript: handleFinalSpeech,
    onErrorToast: (msg) => notify('error', 'Cloud Speech Recognition', msg),
    onSuccessToast: (title, description) => notify('success', title, description),
  });

  const [sttMode, setSttMode] = useState<SttEngineMode>(() =>
    stt.isSupported ? 'browser' : 'cloud'
  );
  const [isUploadingAudio, setIsUploadingAudio] = useState(false);
  const [audioUploadError, setAudioUploadError] = useState<string | null>(null);

  const handleChangeSttMode = useCallback(
    (nextMode: SttEngineMode) => {
      if (nextMode === sttMode) return;
      if (stt.isListening) {
        stt.stopListening();
      }
      if (cloudStt.isRecording) {
        cloudStt.cancelRecording();
      }
      setSttMode(nextMode);
    },
    [cloudStt, stt, sttMode]
  );

  const handleTranscribeUploadedAudio = useCallback(
    async (
      file: File,
      audioLanguage: string,
      insertMode: 'append' | 'replace'
    ): Promise<boolean> => {
      setIsUploadingAudio(true);
      setAudioUploadError(null);
      try {
        const result = await transcribeAudioFile({
          file,
          language: audioLanguage,
        });

        const cleaned = result.text.trim();
        if (!cleaned) {
          const msg = 'No recognizable speech was detected in this audio file.';
          setAudioUploadError(msg);
          notify('warning', 'Empty Transcription', msg);
          return false;
        }

        if (insertMode === 'replace') {
          setSttTranscript(cleaned);
        } else {
          handleFinalSpeech(cleaned);
        }

        notify(
          'success',
          'Audio file transcribed',
          `${result.fileName} (${result.provider})`
        );
        return true;
      } catch (err) {
        const msg =
          err instanceof ApiClientError
            ? err.message
            : 'Failed to transcribe the uploaded audio file.';
        setAudioUploadError(msg);
        notify('error', 'Audio Transcription Failed', msg);
        return false;
      } finally {
        setIsUploadingAudio(false);
      }
    },
    [handleFinalSpeech, notify]
  );

  const tts = useSpeechSynthesis();

  const runTranslation = useCallback(
    async (textToTranslate: string, sourceLang: string, targetLang: string) => {
      const clean = textToTranslate.trim();
      if (!clean) {
        setTranslatedText('');
        setTranslationError(null);
        setTranslationProvider(null);
        return;
      }

      if (isSameBaseLanguage(sourceLang, targetLang)) {
        setTranslatedText('');
        setTranslationError(null);
        setTranslationProvider(null);
        return;
      }

      const reqId = ++translationReqIdRef.current;
      setIsTranslating(true);
      setTranslationError(null);

      try {
        const res = await translateText({
          text: clean,
          sourceLanguage: sourceLang,
          targetLanguage: targetLang,
        });
        if (reqId !== translationReqIdRef.current) return;
        setTranslatedText(res.translatedText);
        setTranslationProvider(res.provider);
      } catch (err) {
        if (reqId !== translationReqIdRef.current) return;
        const msg =
          err instanceof ApiClientError
            ? err.message
            : 'Translation failed. Please verify the translation service.';
        setTranslatedText('');
        setTranslationProvider(null);
        setTranslationError(msg);
      } finally {
        if (reqId === translationReqIdRef.current) {
          setIsTranslating(false);
        }
      }
    },
    []
  );

  // Debounced auto-translation when transcript or language pair changes
  useEffect(() => {
    if (isSameBaseLanguage(sttLanguage, outputLanguage)) {
      setTranslatedText('');
      setTranslationError(null);
      setTranslationProvider(null);
      return;
    }

    if (!sttTranscript.trim()) {
      setTranslatedText('');
      setTranslationError(null);
      return;
    }

    if (!autoTranslate) {
      return;
    }

    const timer = window.setTimeout(() => {
      void runTranslation(sttTranscript, sttLanguage, outputLanguage);
    }, 550);

    return () => window.clearTimeout(timer);
  }, [sttTranscript, sttLanguage, outputLanguage, autoTranslate, runTranslation]);

  // Keyboard shortcut: Alt+M toggles mic
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.altKey && event.key.toLowerCase() === 'm') {
        event.preventDefault();
        if (sttMode === 'cloud') {
          if (cloudStt.isRecording) {
            cloudStt.stopAndTranscribe();
            notify('info', 'Recording stopped — transcribing audio');
          } else {
            setActiveTab('stt');
            void cloudStt.startRecording();
          }
          return;
        }

        if (stt.isListening) {
          stt.stopListening();
          notify('info', 'Microphone stopped');
        } else {
          setActiveTab('stt');
          stt.startListening();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [cloudStt, notify, stt, sttMode]);

  const loadHealth = useCallback(async () => {
    try {
      const status = await checkBackendHealth();
      setHealth(status);
      setHealthError(
        status.database.isConnected
          ? null
          : status.database.message ||
              'Backend reached, but Supabase PostgreSQL is disconnected. Check SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.'
      );
      return status;
    } catch (err) {
      const msg =
        err instanceof ApiClientError
          ? err.message
          : 'Unable to connect to backend server.';
      setHealth(null);
      setHealthError(msg);
      return null;
    }
  }, []);

  const loadHistory = useCallback(
    async (overrideSearch = searchQuery, overrideLang = languageFilter) => {
      setHistoryLoading(true);
      setHistoryError(null);
      try {
        const res = await fetchTranscripts({
          search: overrideSearch,
          language: overrideLang,
          limit: 50,
        });
        setHistoryRecords(res.data);
        setHistoryTotal(res.pagination.total);
      } catch (err) {
        const msg =
          err instanceof ApiClientError
            ? err.message
            : 'Failed to retrieve saved transcripts.';
        setHistoryError(msg);
      } finally {
        setHistoryLoading(false);
      }
    },
    [languageFilter, searchQuery]
  );

  // Initial health + history count check
  useEffect(() => {
    void (async () => {
      const status = await loadHealth();
      if (status?.database.isConnected) {
        await loadHistory('', 'all');
      }
    })();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Reload history when entering History tab or changing filters
  useEffect(() => {
    if (activeTab !== 'history') return;
    const timer = window.setTimeout(() => {
      void loadHealth();
      void loadHistory(searchQuery, languageFilter);
    }, 180);
    return () => window.clearTimeout(timer);
  }, [activeTab, searchQuery, languageFilter, loadHealth, loadHistory]);

  const handleSaveTranscript = useCallback(
    async (
      text: string,
      language: string,
      sessionTitle: string,
      source: 'speech-to-text' | 'text-to-speech',
      durationSeconds = 0,
      bilingual?: { translatedText: string; outputLanguage: string }
    ): Promise<boolean> => {
      setIsSaving(true);
      try {
        const hasTranslation = Boolean(
          bilingual?.translatedText.trim() &&
            bilingual.outputLanguage &&
            !isSameBaseLanguage(language, bilingual.outputLanguage)
        );
        const created = await createTranscript({
          original_text: text.trim(),
          input_language: language,
          ...(hasTranslation && bilingual
            ? {
                translated_text: bilingual.translatedText.trim(),
                output_language: bilingual.outputLanguage,
              }
            : {}),
          session_id: sessionId,
          session_title: sessionTitle,
          source,
          duration_seconds: durationSeconds,
          user_agent: navigator.userAgent,
        });
        setHistoryRecords((prev) => [created, ...prev]);
        setHistoryTotal((prev) => (prev === null ? 1 : prev + 1));
        setHistoryError(null);
        await loadHealth();
        notify('success', 'Saved to Supabase History', `"${created.session_title}" was saved.`);
        return true;
      } catch (err) {
        const msg =
          err instanceof ApiClientError
            ? err.message
            : 'Failed to save transcript to the backend.';
        notify('error', 'Save Failed', msg);
        return false;
      } finally {
        setIsSaving(false);
      }
    },
    [loadHealth, notify, sessionId]
  );

  const handleUpdateRecord = useCallback(
    async (id: string, payload: UpdateTranscriptPayload): Promise<boolean> => {
      try {
        const updated = await updateTranscript(id, payload);
        setHistoryRecords((prev) => prev.map((item) => (item.id === id ? updated : item)));
        notify('success', 'Transcript updated');
        return true;
      } catch (err) {
        const msg =
          err instanceof ApiClientError ? err.message : 'Could not update transcript.';
        notify('error', 'Update Failed', msg);
        return false;
      }
    },
    [notify]
  );

  const handleDeleteRecord = useCallback(
    async (id: string): Promise<boolean> => {
      try {
        await deleteTranscript(id);
        setHistoryRecords((prev) => prev.filter((item) => item.id !== id));
        setHistoryTotal((prev) => (prev !== null ? Math.max(0, prev - 1) : null));
        notify('info', 'Transcript deleted');
        return true;
      } catch (err) {
        const msg =
          err instanceof ApiClientError ? err.message : 'Could not delete transcript.';
        notify('error', 'Delete Failed', msg);
        return false;
      }
    },
    [notify]
  );

  const handleOpenInTts = useCallback(
    (text: string, preferredLang?: string) => {
      setTtsText(text);
      if (preferredLang && tts.voices.length > 0) {
        const targetBase = getTranslateCode(preferredLang);
        const matchingVoice =
          tts.voices.find((v) => v.lang.toLowerCase() === preferredLang.toLowerCase()) ||
          tts.voices.find((v) => v.lang.toLowerCase().startsWith(targetBase));
        if (matchingVoice) {
          tts.setSelectedVoiceURI(matchingVoice.voiceURI);
        }
      }
      setActiveTab('tts');
      notify('info', 'Loaded into Text-to-Speech');
    },
    [notify, tts]
  );

  const fontSizeClass = FONT_CLASS_MAP[fontSize];

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100 lg:flex">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-xl focus:bg-brand-600 focus:px-4 focus:py-2 focus:text-sm focus:font-bold focus:text-white"
      >
        Skip to main content
      </a>

      <Sidebar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        health={health}
        healthError={healthError}
        isListening={stt.isListening || cloudStt.isRecording}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Accessibility & Context Bar */}
        <div className="hc-surface sticky top-0 z-20 hidden border-b border-slate-200/80 bg-white/85 px-6 py-3.5 backdrop-blur-md dark:border-slate-800 dark:bg-slate-950/85 lg:flex lg:items-center lg:justify-between">
          <div className="flex items-center gap-3">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
              VoiceBridge Studio
            </span>
            <span className="text-slate-300 dark:text-slate-700">/</span>
            <span className="text-sm font-semibold capitalize text-slate-800 dark:text-slate-100">
              {activeTab === 'stt'
                ? 'Speech-to-Text'
                : activeTab === 'tts'
                  ? 'Text-to-Speech'
                  : activeTab === 'about'
                    ? 'About & Social Impact'
                    : activeTab}
            </span>
            <span className="ml-2 hidden rounded-lg bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-500 dark:bg-slate-900 dark:text-slate-400 xl:inline-block">
              Shortcut: Alt + M toggles mic
            </span>
          </div>

          <AccessibilityToolbar
            theme={theme}
            onToggleTheme={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
            highContrast={highContrast}
            onToggleHighContrast={() => setHighContrast((prev) => !prev)}
            fontSize={fontSize}
            onChangeFontSize={setFontSize}
          />
        </div>

        {/* Mobile Accessibility Bar */}
        <div className="border-b border-slate-200 bg-white px-4 py-2.5 dark:border-slate-800 dark:bg-slate-950 lg:hidden">
          <AccessibilityToolbar
            theme={theme}
            onToggleTheme={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
            highContrast={highContrast}
            onToggleHighContrast={() => setHighContrast((prev) => !prev)}
            fontSize={fontSize}
            onChangeFontSize={setFontSize}
          />
        </div>

        {/* Page Content */}
        <main id="main-content" className="mx-auto w-full max-w-6xl flex-1 p-4 sm:p-6 lg:p-8">
          {activeTab === 'dashboard' && (
            <DashboardView
              onNavigate={setActiveTab}
              sttSupported={stt.isSupported}
              ttsSupported={tts.isSupported}
              savedCount={historyTotal}
              health={health}
              fontSizeClass={fontSizeClass}
            />
          )}

          {activeTab === 'stt' && (
            <SpeechToTextView
              transcript={sttTranscript}
              onChangeTranscript={setSttTranscript}
              language={sttLanguage}
              onChangeLanguage={setSttLanguage}
              outputLanguage={outputLanguage}
              onChangeOutputLanguage={setOutputLanguage}
              translatedText={translatedText}
              isTranslating={isTranslating}
              translationError={translationError}
              translationProvider={translationProvider}
              autoTranslate={autoTranslate}
              onToggleAutoTranslate={() => setAutoTranslate((prev) => !prev)}
              onTranslateNow={() => void runTranslation(sttTranscript, sttLanguage, outputLanguage)}
              onClearTranslationError={() => setTranslationError(null)}
              onClearAll={() => {
                setSttTranscript('');
                setTranslatedText('');
                setTranslationError(null);
                setTranslationProvider(null);
                notify('info', 'Transcript cleared');
              }}
              sttMode={sttMode}
              onChangeSttMode={handleChangeSttMode}
              sttBackendStatus={health?.stt}
              isSupported={sttMode === 'browser' ? stt.isSupported : cloudStt.isSupported}
              isListening={sttMode === 'browser' ? stt.isListening : cloudStt.isRecording}
              isTranscribingAudio={sttMode === 'cloud' && cloudStt.isTranscribing}
              interimTranscript={sttMode === 'browser' ? stt.interimTranscript : ''}
              errorMessage={sttMode === 'browser' ? stt.errorMessage : cloudStt.errorMessage}
              shouldSuggestFallback={sttMode === 'browser' && stt.shouldSuggestFallback}
              audioLevels={sttMode === 'browser' ? stt.audioLevels : cloudStt.audioLevels}
              durationSeconds={
                sttMode === 'browser' ? stt.durationSeconds : cloudStt.durationSeconds
              }
              onStartListening={
                sttMode === 'browser'
                  ? stt.startListening
                  : () => void cloudStt.startRecording()
              }
              onStopListening={
                sttMode === 'browser' ? stt.stopListening : cloudStt.stopAndTranscribe
              }
              onCancelCloudRecording={
                sttMode === 'cloud' ? cloudStt.cancelRecording : undefined
              }
              onClearError={
                sttMode === 'browser' ? stt.clearError : cloudStt.clearError
              }
              onTranscribeAudioFile={handleTranscribeUploadedAudio}
              isUploadingAudio={isUploadingAudio}
              audioUploadError={audioUploadError}
              onClearAudioUploadError={() => setAudioUploadError(null)}
              onSendToTts={handleOpenInTts}
              onSaveToBackend={(title, duration) =>
                handleSaveTranscript(sttTranscript, sttLanguage, title, 'speech-to-text', duration, {
                  translatedText,
                  outputLanguage,
                })
              }
              isSaving={isSaving}
              fontSizeClass={fontSizeClass}
              onNotify={notify}
            />
          )}

          {activeTab === 'tts' && (
            <TextToSpeechView
              text={ttsText}
              onChangeText={setTtsText}
              isSupported={tts.isSupported}
              voices={tts.voices}
              selectedVoiceURI={tts.selectedVoiceURI}
              onSelectVoiceURI={tts.setSelectedVoiceURI}
              rate={tts.rate}
              onChangeRate={tts.setRate}
              pitch={tts.pitch}
              onChangePitch={tts.setPitch}
              status={tts.status}
              errorMessage={tts.errorMessage}
              onClearError={tts.clearError}
              onSpeak={tts.speak}
              onPause={tts.pause}
              onResume={tts.resume}
              onStop={tts.stop}
              onSaveToBackend={(text, lang, title) =>
                handleSaveTranscript(text, lang, title, 'text-to-speech', 0)
              }
              isSaving={isSaving}
              fontSizeClass={fontSizeClass}
              onNotify={notify}
            />
          )}

          {activeTab === 'history' && (
            <HistoryView
              records={historyRecords}
              isLoading={historyLoading}
              error={historyError}
              searchQuery={searchQuery}
              onChangeSearchQuery={setSearchQuery}
              languageFilter={languageFilter}
              onChangeLanguageFilter={setLanguageFilter}
              onRefresh={() => {
                void loadHealth();
                void loadHistory(searchQuery, languageFilter);
              }}
              onUpdateRecord={handleUpdateRecord}
              onDeleteRecord={handleDeleteRecord}
              onOpenInTts={handleOpenInTts}
              fontSizeClass={fontSizeClass}
              onNotify={notify}
            />
          )}

          {activeTab === 'about' && <AboutView fontSizeClass={fontSizeClass} />}
        </main>
      </div>

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}

export default App;
