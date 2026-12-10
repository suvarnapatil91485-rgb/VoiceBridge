import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  SpeechRecognitionErrorEvent,
  SpeechRecognitionEvent,
  SpeechRecognitionInstance,
} from '../types/voicebridge';

interface UseSpeechRecognitionOptions {
  language: string;
  onFinalTranscript: (finalChunk: string) => void;
  onErrorToast?: (message: string) => void;
}

const DEFAULT_LEVELS = Array.from({ length: 16 }, () => 0.12);
const RESTART_DELAY_MS = 250;
const MAX_CONSECUTIVE_NO_SPEECH = 5;

function mapRecognitionError(errorCode: string): string {
  switch (errorCode) {
    case 'not-allowed':
    case 'service-not-allowed':
      return 'Microphone access was denied or blocked by browser settings. Allow microphone permissions for this site or use Cloud Mic Recording.';
    case 'audio-capture':
      return 'No working microphone was found. Check that your microphone is connected and not locked by another app.';
    case 'no-speech':
      return 'No speech was detected. Speak closer to your microphone or click Start again.';
    case 'network':
      return 'Your browser speech service reported a network issue (Google Web Speech endpoint unreachable). You can retry or switch to Cloud Mic Recording below.';
    case 'language-not-supported':
      return 'This language is not supported by your browser speech engine. Switch to Cloud Mic Recording or try English.';
    default:
      return `Speech recognition stopped (${errorCode}). Please try again or switch to Cloud Mic Recording.`;
  }
}

function detachAndAbort(instance: SpeechRecognitionInstance | null) {
  if (!instance) return;
  instance.onstart = null;
  instance.onspeechstart = null;
  instance.onspeechend = null;
  instance.onsoundstart = null;
  instance.onsoundend = null;
  instance.onresult = null;
  instance.onerror = null;
  instance.onend = null;
  try {
    instance.abort();
  } catch {
    // Ignore cleanup errors on already-ended instances.
  }
}

export function useSpeechRecognition({
  language,
  onFinalTranscript,
  onErrorToast,
}: UseSpeechRecognitionOptions) {
  const SpeechRecognitionCtor =
    typeof window !== 'undefined'
      ? window.SpeechRecognition || window.webkitSpeechRecognition
      : undefined;

  const isSupported = Boolean(SpeechRecognitionCtor);
  const isAndroid =
    typeof navigator !== 'undefined' && /Android/i.test(navigator.userAgent);

  const [isListening, setIsListening] = useState(false);
  const [interimTranscript, setInterimTranscript] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [shouldSuggestFallback, setShouldSuggestFallback] = useState(false);
  const [audioLevels, setAudioLevels] = useState<number[]>(DEFAULT_LEVELS);
  const [durationSeconds, setDurationSeconds] = useState(0);

  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const instanceIdRef = useRef(0);
  const shouldKeepListeningRef = useRef(false);
  const fatalErrorRef = useRef(false);
  const lastActivityRef = useRef(0);
  const speechActiveRef = useRef(false);
  const noSpeechCountRef = useRef(0);
  const restartTimeoutRef = useRef<number | null>(null);
  const animFrameRef = useRef<number | null>(null);

  // Deduplication & interim-flush refs (prevents Android duplicate/lost text)
  const highestFinalIndexRef = useRef(-1);
  const latestInterimRef = useRef('');
  const lastCommittedRef = useRef<{ text: string; at: number }>({ text: '', at: 0 });

  const onFinalRef = useRef(onFinalTranscript);
  onFinalRef.current = onFinalTranscript;

  const onErrorToastRef = useRef(onErrorToast);
  onErrorToastRef.current = onErrorToast;

  const languageRef = useRef(language);
  languageRef.current = language;

  const clearRestartTimer = useCallback(() => {
    if (restartTimeoutRef.current !== null) {
      window.clearTimeout(restartTimeoutRef.current);
      restartTimeoutRef.current = null;
    }
  }, []);

  const commitFinalChunk = useCallback((rawChunk: string) => {
    const cleaned = rawChunk.trim();
    if (!cleaned) return;

    const now = Date.now();
    const prev = lastCommittedRef.current;
    // Guard against Android Chrome emitting the identical final phrase twice in rapid succession
    if (
      prev.text === cleaned &&
      now - prev.at < 1500
    ) {
      return;
    }

    lastCommittedRef.current = { text: cleaned, at: now };
    onFinalRef.current(cleaned);
  }, []);

  const stopWaveformAnimation = useCallback(() => {
    speechActiveRef.current = false;
    if (animFrameRef.current !== null) {
      cancelAnimationFrame(animFrameRef.current);
      animFrameRef.current = null;
    }
    setAudioLevels(DEFAULT_LEVELS);
  }, []);

  /**
   * Drive the waveform visualizer from SpeechRecognition lifecycle & result activity
   * instead of opening a second getUserMedia({ audio: true }) stream, which steals
   * exclusive microphone hardware access from SpeechRecognition on Android Chrome.
   */
  const startWaveformAnimation = useCallback(() => {
    if (animFrameRef.current !== null) return;
    let lastDraw = 0;

    const tick = (now: number) => {
      if (!shouldKeepListeningRef.current) {
        animFrameRef.current = null;
        setAudioLevels(DEFAULT_LEVELS);
        return;
      }

      if (now - lastDraw >= 75) {
        lastDraw = now;
        const msSinceActivity = Date.now() - lastActivityRef.current;
        const active = speechActiveRef.current || msSinceActivity < 650;
        const t = now * 0.008;

        const bars = Array.from({ length: 16 }, (_, idx) => {
          if (!active) {
            return 0.16 + 0.05 * Math.abs(Math.sin(t * 0.45 + idx * 0.5));
          }
          const wave =
            0.45 +
            0.35 * Math.abs(Math.sin(t + idx * 0.55)) +
            0.15 * Math.abs(Math.cos(t * 1.4 + idx));
          return Math.min(0.95, Math.max(0.22, wave));
        });

        setAudioLevels(bars);
      }

      animFrameRef.current = requestAnimationFrame(tick);
    };

    animFrameRef.current = requestAnimationFrame(tick);
  }, []);

  useEffect(() => {
    if (!isListening) return undefined;

    const timer = window.setInterval(() => {
      setDurationSeconds((prev) => prev + 1);
    }, 1000);

    return () => window.clearInterval(timer);
  }, [isListening]);

  const createAndStart = useCallback(() => {
    if (!SpeechRecognitionCtor) return;
    if (!shouldKeepListeningRef.current || fatalErrorRef.current) return;

    // Cleanly dispose any previous instance before starting a new one
    if (recognitionRef.current) {
      detachAndAbort(recognitionRef.current);
      recognitionRef.current = null;
    }

    const myInstanceId = ++instanceIdRef.current;
    highestFinalIndexRef.current = -1;
    latestInterimRef.current = '';

    const recognition = new SpeechRecognitionCtor();
    // Android Chrome continuous=true frequently stalls or drops results; single-utterance
    // mode with controlled auto-restart matches Chrome's own Android Web Speech demo.
    recognition.continuous = !isAndroid;
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;
    recognition.lang = languageRef.current;

    recognitionRef.current = recognition;

    recognition.onstart = () => {
      if (myInstanceId !== instanceIdRef.current) return;
      setIsListening(true);
      startWaveformAnimation();
    };

    recognition.onsoundstart = () => {
      if (myInstanceId !== instanceIdRef.current) return;
      speechActiveRef.current = true;
      lastActivityRef.current = Date.now();
    };

    recognition.onspeechstart = () => {
      if (myInstanceId !== instanceIdRef.current) return;
      speechActiveRef.current = true;
      lastActivityRef.current = Date.now();
    };

    recognition.onspeechend = () => {
      if (myInstanceId !== instanceIdRef.current) return;
      speechActiveRef.current = false;
      lastActivityRef.current = Date.now();
    };

    recognition.onsoundend = () => {
      if (myInstanceId !== instanceIdRef.current) return;
      speechActiveRef.current = false;
    };

    recognition.onresult = (event: SpeechRecognitionEvent) => {
      if (myInstanceId !== instanceIdRef.current) return;

      lastActivityRef.current = Date.now();
      speechActiveRef.current = true;
      noSpeechCountRef.current = 0;

      setErrorMessage((prev) =>
        prev && prev.startsWith('No speech was detected') ? null : prev
      );

      let finalText = '';
      let interimText = '';
      const startIndex = Math.max(0, event.resultIndex || 0);

      for (let i = startIndex; i < event.results.length; i += 1) {
        const result = event.results[i];
        const transcriptPiece = result?.[0]?.transcript ?? '';
        if (!transcriptPiece) continue;

        if (result.isFinal) {
          if (i <= highestFinalIndexRef.current) {
            continue;
          }
          highestFinalIndexRef.current = i;
          finalText += (finalText ? ' ' : '') + transcriptPiece;
        } else {
          interimText += transcriptPiece;
        }
      }

      if (finalText.trim()) {
        latestInterimRef.current = '';
        commitFinalChunk(finalText);
      } else {
        latestInterimRef.current = interimText;
      }

      setInterimTranscript(interimText);
    };

    recognition.onerror = (event: SpeechRecognitionErrorEvent) => {
      if (myInstanceId !== instanceIdRef.current) return;

      if (event.error === 'aborted' && !shouldKeepListeningRef.current) {
        return;
      }

      if (event.error === 'no-speech') {
        noSpeechCountRef.current += 1;
        if (noSpeechCountRef.current >= MAX_CONSECUTIVE_NO_SPEECH) {
          const msg = mapRecognitionError('no-speech');
          fatalErrorRef.current = true;
          shouldKeepListeningRef.current = false;
          clearRestartTimer();
          setErrorMessage(msg);
          setIsListening(false);
          stopWaveformAnimation();
        }
        return;
      }

      const friendly = mapRecognitionError(event.error);
      setErrorMessage(friendly);

      if (
        event.error === 'network' ||
        event.error === 'service-not-allowed' ||
        event.error === 'language-not-supported'
      ) {
        setShouldSuggestFallback(true);
      }

      if (
        event.error === 'not-allowed' ||
        event.error === 'service-not-allowed' ||
        event.error === 'audio-capture' ||
        event.error === 'language-not-supported' ||
        event.error === 'network'
      ) {
        fatalErrorRef.current = true;
        shouldKeepListeningRef.current = false;
        clearRestartTimer();
        detachAndAbort(recognition);
        recognitionRef.current = null;
        setIsListening(false);
        stopWaveformAnimation();
        onErrorToastRef.current?.(friendly);
      }
    };

    recognition.onend = () => {
      if (myInstanceId !== instanceIdRef.current) return;

      speechActiveRef.current = false;
      recognitionRef.current = null;

      // Flush any trailing unfinalized interim transcript (common on Android Chrome)
      if (latestInterimRef.current.trim()) {
        const uncommitted = latestInterimRef.current;
        latestInterimRef.current = '';
        commitFinalChunk(uncommitted);
      }
      setInterimTranscript('');

      if (shouldKeepListeningRef.current && !fatalErrorRef.current) {
        clearRestartTimer();
        restartTimeoutRef.current = window.setTimeout(() => {
          restartTimeoutRef.current = null;
          if (shouldKeepListeningRef.current && !fatalErrorRef.current) {
            createAndStart();
          }
        }, RESTART_DELAY_MS);
        return;
      }

      shouldKeepListeningRef.current = false;
      setIsListening(false);
      stopWaveformAnimation();
    };

    try {
      recognition.start();
    } catch (err) {
      if (myInstanceId !== instanceIdRef.current) return;
      detachAndAbort(recognition);
      recognitionRef.current = null;
      shouldKeepListeningRef.current = false;
      clearRestartTimer();
      setIsListening(false);
      stopWaveformAnimation();

      const msg =
        err instanceof Error
          ? err.message
          : 'Failed to start microphone speech recognition.';
      setErrorMessage(msg);
      onErrorToastRef.current?.(msg);
    }
  }, [
    SpeechRecognitionCtor,
    clearRestartTimer,
    commitFinalChunk,
    isAndroid,
    startWaveformAnimation,
    stopWaveformAnimation,
  ]);

  const stopListening = useCallback(() => {
    shouldKeepListeningRef.current = false;
    clearRestartTimer();
    instanceIdRef.current += 1;

    // Commit any trailing interim phrase on intentional stop so words aren't lost
    if (latestInterimRef.current.trim()) {
      const uncommitted = latestInterimRef.current;
      latestInterimRef.current = '';
      commitFinalChunk(uncommitted);
    }
    setInterimTranscript('');

    if (recognitionRef.current) {
      const active = recognitionRef.current;
      recognitionRef.current = null;
      active.onend = null;
      active.onerror = null;
      active.onresult = null;
      try {
        active.stop();
      } catch {
        detachAndAbort(active);
      }
    }

    stopWaveformAnimation();
    setIsListening(false);
  }, [clearRestartTimer, commitFinalChunk, stopWaveformAnimation]);

  const startListening = useCallback(() => {
    if (typeof window !== 'undefined' && window.isSecureContext === false) {
      const msg =
        'Microphone speech recognition requires a secure HTTPS connection (or localhost).';
      setErrorMessage(msg);
      onErrorToastRef.current?.(msg);
      return;
    }

    if (!SpeechRecognitionCtor) {
      const msg =
        'Browser speech recognition is not supported here. Use Google Chrome, Microsoft Edge, or switch to Cloud Mic Recording.';
      setErrorMessage(msg);
      setShouldSuggestFallback(true);
      onErrorToastRef.current?.(msg);
      return;
    }

    if (shouldKeepListeningRef.current) {
      return;
    }

    clearRestartTimer();
    setErrorMessage(null);
    setShouldSuggestFallback(false);
    setInterimTranscript('');
    fatalErrorRef.current = false;
    noSpeechCountRef.current = 0;
    shouldKeepListeningRef.current = true;
    setDurationSeconds(0);

    createAndStart();
  }, [SpeechRecognitionCtor, clearRestartTimer, createAndStart]);

  // Restart recognition cleanly when the selected spoken language changes mid-session
  useEffect(() => {
    if (!shouldKeepListeningRef.current || fatalErrorRef.current) return;

    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        clearRestartTimer();
        createAndStart();
      }
    } else if (restartTimeoutRef.current !== null) {
      clearRestartTimer();
      createAndStart();
    }
  }, [language, clearRestartTimer, createAndStart]);

  // Cleanup when unmounting
  useEffect(() => {
    return () => {
      shouldKeepListeningRef.current = false;
      instanceIdRef.current += 1;
      clearRestartTimer();
      if (recognitionRef.current) {
        detachAndAbort(recognitionRef.current);
        recognitionRef.current = null;
      }
      stopWaveformAnimation();
    };
  }, [clearRestartTimer, stopWaveformAnimation]);

  return {
    isSupported,
    isListening,
    interimTranscript,
    errorMessage,
    shouldSuggestFallback,
    audioLevels,
    durationSeconds,
    startListening,
    stopListening,
    clearError: () => {
      setErrorMessage(null);
      setShouldSuggestFallback(false);
    },
  };
}
