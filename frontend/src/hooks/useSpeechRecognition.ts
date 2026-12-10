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

function mapRecognitionError(errorCode: string): string {
  switch (errorCode) {
    case 'not-allowed':
    case 'service-not-allowed':
      return 'Microphone access was denied. Please enable microphone permissions in your browser site settings and click Start again.';
    case 'audio-capture':
      return 'No working microphone was found. Please check that your microphone is connected and not in use by another app.';
    case 'no-speech':
      return 'No speech was detected. Please speak clearly near your microphone.';
    case 'network':
      return 'Your browser speech service reported a network issue. Check your connection and try again.';
    case 'language-not-supported':
      return 'The selected language is not supported by your browser speech engine. Try English (US) or English (India).';
    default:
      return `Speech recognition stopped (${errorCode}). Please try again.`;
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

  const [isListening, setIsListening] = useState(false);
  const [interimTranscript, setInterimTranscript] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [audioLevels, setAudioLevels] = useState<number[]>(DEFAULT_LEVELS);
  const [durationSeconds, setDurationSeconds] = useState(0);

  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const shouldKeepListeningRef = useRef(false);
  const fatalErrorRef = useRef(false);
  const lastActivityRef = useRef<number>(0);

  // Audio analyser refs for real-time waveform
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const animFrameRef = useRef<number | null>(null);

  const onFinalRef = useRef(onFinalTranscript);
  onFinalRef.current = onFinalTranscript;

  const onErrorToastRef = useRef(onErrorToast);
  onErrorToastRef.current = onErrorToast;

  const languageRef = useRef(language);
  languageRef.current = language;

  const stopAudioVisualizer = useCallback(() => {
    if (animFrameRef.current !== null) {
      cancelAnimationFrame(animFrameRef.current);
      animFrameRef.current = null;
    }
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((track) => track.stop());
      mediaStreamRef.current = null;
    }
    if (audioContextRef.current) {
      audioContextRef.current.close().catch(() => {});
      audioContextRef.current = null;
    }
    setAudioLevels(DEFAULT_LEVELS);
  }, []);

  const startAudioVisualizer = useCallback(async () => {
    if (!navigator.mediaDevices?.getUserMedia) {
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (!shouldKeepListeningRef.current) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      mediaStreamRef.current = stream;

      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;

      const ctx = new AudioCtx();
      audioContextRef.current = ctx;
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 64;
      analyser.smoothingTimeConstant = 0.78;
      source.connect(analyser);

      const dataArray = new Uint8Array(analyser.frequencyBinCount);

      const tick = () => {
        if (!shouldKeepListeningRef.current) return;
        analyser.getByteFrequencyData(dataArray);
        const bars = Array.from({ length: 16 }, (_, idx) => {
          const bin = dataArray[idx % dataArray.length] ?? 0;
          const activityBoost = Date.now() - lastActivityRef.current < 400 ? 0.15 : 0;
          return Math.min(1, Math.max(0.12, bin / 220 + activityBoost));
        });
        setAudioLevels(bars);
        animFrameRef.current = requestAnimationFrame(tick);
      };

      animFrameRef.current = requestAnimationFrame(tick);
    } catch {
      // Fallback: speech-event-driven subtle pulse if Web Audio analyser isn't available
    }
  }, []);

  useEffect(() => {
    if (!isListening) return undefined;
    const timer = window.setInterval(() => {
      setDurationSeconds((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [isListening]);

  const stopListening = useCallback(() => {
    shouldKeepListeningRef.current = false;
    setInterimTranscript('');
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // Ignore stop errors if already stopped
      }
    }
    stopAudioVisualizer();
    setIsListening(false);
  }, [stopAudioVisualizer]);

  const startListening = useCallback(() => {
    if (!SpeechRecognitionCtor) {
      const msg =
        'Speech recognition is not supported in this browser. Please use Google Chrome, Microsoft Edge, or Safari.';
      setErrorMessage(msg);
      onErrorToastRef.current?.(msg);
      return;
    }

    if (shouldKeepListeningRef.current) {
      return;
    }

    setErrorMessage(null);
    fatalErrorRef.current = false;
    shouldKeepListeningRef.current = true;
    setDurationSeconds(0);

    const createAndStart = () => {
      const recognition = new SpeechRecognitionCtor();
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.maxAlternatives = 1;
      recognition.lang = languageRef.current;
      recognitionRef.current = recognition;

      recognition.onstart = () => {
  console.log('[VoiceBridge STT] Recognition started');
  setIsListening(true);

  if (!mediaStreamRef.current) {
    void startAudioVisualizer();
  }
};

recognition.onspeechstart = () => {
  console.log('[VoiceBridge STT] Speech detected');
};

recognition.onspeechend = () => {
  console.log('[VoiceBridge STT] Speech ended');
};

recognition.onsoundstart = () => {
  console.log('[VoiceBridge STT] Microphone sound detected');
  lastActivityRef.current = Date.now();
};

recognition.onresult = (event: SpeechRecognitionEvent) => {
  console.log('[VoiceBridge STT] Result received:', event.results);

  lastActivityRef.current = Date.now();
  setErrorMessage((prev) =>
    prev && prev.startsWith('No speech was detected') ? null : prev
  );

  let finalText = '';
  let interimText = '';

  for (let i = event.resultIndex; i < event.results.length; i += 1) {
    const result = event.results[i];
    const transcriptPiece = result[0]?.transcript ?? '';

    if (result.isFinal) {
      finalText += transcriptPiece;
    } else {
      interimText += transcriptPiece;
    }
  }

  if (finalText.trim()) {
    console.log('[VoiceBridge STT] Final transcript:', finalText);
    onFinalRef.current(finalText);
  }

  setInterimTranscript(interimText);
};

      recognition.onsoundstart = () => {
        lastActivityRef.current = Date.now();
      };

      recognition.onresult = (event: SpeechRecognitionEvent) => {
        lastActivityRef.current = Date.now();
        setErrorMessage((prev) =>
          prev && prev.startsWith('No speech was detected') ? null : prev
        );
        let finalText = '';
        let interimText = '';

        for (let i = event.resultIndex; i < event.results.length; i += 1) {
          const result = event.results[i];
          const transcriptPiece = result[0]?.transcript ?? '';
          if (result.isFinal) {
            finalText += transcriptPiece;
          } else {
            interimText += transcriptPiece;
          }
        }

        if (finalText.trim()) {
          onFinalRef.current(finalText);
        }
        setInterimTranscript(interimText);
      };

      recognition.onerror = (event: SpeechRecognitionErrorEvent) => {
        if (event.error === 'aborted' && !shouldKeepListeningRef.current) {
          return;
        }

        const friendly = mapRecognitionError(event.error);
        setErrorMessage(friendly);

        if (
          event.error === 'not-allowed' ||
          event.error === 'service-not-allowed' ||
          event.error === 'audio-capture' ||
          event.error === 'language-not-supported'
        ) {
          fatalErrorRef.current = true;
          shouldKeepListeningRef.current = false;
          setIsListening(false);
          stopAudioVisualizer();
          onErrorToastRef.current?.(friendly);
        } else if (event.error === 'network') {
          fatalErrorRef.current = true;
          shouldKeepListeningRef.current = false;
          setIsListening(false);
          stopAudioVisualizer();
          onErrorToastRef.current?.(friendly);
        }
      };

      recognition.onend = () => {
        setInterimTranscript('');
        if (shouldKeepListeningRef.current && !fatalErrorRef.current) {
          try {
            createAndStart();
            return;
          } catch {
            // Fall through to clean stop if restart fails
          }
        }
        shouldKeepListeningRef.current = false;
        setIsListening(false);
        stopAudioVisualizer();
      };

      try {
        recognition.start();
      } catch (err) {
        shouldKeepListeningRef.current = false;
        setIsListening(false);
        stopAudioVisualizer();
        const msg =
          err instanceof Error
            ? err.message
            : 'Failed to start microphone speech recognition.';
        setErrorMessage(msg);
        onErrorToastRef.current?.(msg);
      }
    };

    createAndStart();
  }, [SpeechRecognitionCtor, language, startAudioVisualizer, stopAudioVisualizer]);

  // Restart recognition cleanly if language changes while listening
  useEffect(() => {
    if (isListening && recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // onend will restart with new language
      }
    }
  }, [language]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    return () => {
      shouldKeepListeningRef.current = false;
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch {
          // Ignore cleanup errors
        }
      }
      stopAudioVisualizer();
    };
  }, [stopAudioVisualizer]);

  return {
    isSupported,
    isListening,
    interimTranscript,
    errorMessage,
    audioLevels,
    durationSeconds,
    startListening,
    stopListening,
    clearError: () => setErrorMessage(null),
  };
}
