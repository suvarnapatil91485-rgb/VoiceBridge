import { useCallback, useEffect, useRef, useState } from 'react';
import { ApiClientError, transcribeAudioFile } from '../utils/api';

interface UseCloudAudioRecorderOptions {
  language: string;
  onFinalTranscript: (chunk: string) => void;
  onErrorToast?: (message: string) => void;
  onSuccessToast?: (title: string, description?: string) => void;
}

const DEFAULT_LEVELS = Array.from({ length: 16 }, () => 0.12);

const MIME_CANDIDATES = [
  'audio/webm;codecs=opus',
  'audio/webm',
  'audio/mp4',
  'audio/ogg;codecs=opus',
  'audio/ogg',
];

function selectSupportedMimeType(): string {
  if (typeof MediaRecorder === 'undefined' || typeof MediaRecorder.isTypeSupported !== 'function') {
    return '';
  }
  return MIME_CANDIDATES.find((type) => MediaRecorder.isTypeSupported(type)) || '';
}

function extFromMime(mimeType: string): string {
  const base = mimeType.split(';')[0].trim().toLowerCase();
  if (base.includes('mp4')) return 'm4a';
  if (base.includes('ogg')) return 'ogg';
  if (base.includes('wav')) return 'wav';
  return 'webm';
}

export function useCloudAudioRecorder({
  language,
  onFinalTranscript,
  onErrorToast,
  onSuccessToast,
}: UseCloudAudioRecorderOptions) {
  const isSupported =
    typeof window !== 'undefined' &&
    typeof navigator !== 'undefined' &&
    Boolean(navigator.mediaDevices?.getUserMedia) &&
    typeof MediaRecorder !== 'undefined';

  const [isRecording, setIsRecording] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [audioLevels, setAudioLevels] = useState<number[]>(DEFAULT_LEVELS);
  const [durationSeconds, setDurationSeconds] = useState(0);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const animFrameRef = useRef<number | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const shouldTranscribeOnStopRef = useRef(false);
  const isStartingRef = useRef(false);
  const mountedRef = useRef(true);

  const languageRef = useRef(language);
  languageRef.current = language;
  const onFinalRef = useRef(onFinalTranscript);
  onFinalRef.current = onFinalTranscript;
  const onErrorToastRef = useRef(onErrorToast);
  onErrorToastRef.current = onErrorToast;
  const onSuccessToastRef = useRef(onSuccessToast);
  onSuccessToastRef.current = onSuccessToast;

  const cleanupMedia = useCallback(() => {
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

  useEffect(() => {
    if (!isRecording) return undefined;
    const timer = window.setInterval(() => {
      setDurationSeconds((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [isRecording]);

  const startVisualizerForStream = useCallback((stream: MediaStream) => {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    try {
      const ctx = new AudioCtx();
      audioContextRef.current = ctx;
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 64;
      analyser.smoothingTimeConstant = 0.78;
      source.connect(analyser);

      const dataArray = new Uint8Array(analyser.frequencyBinCount);
      let lastDraw = 0;

      const tick = (now: number) => {
        if (!mediaStreamRef.current) return;
        if (now - lastDraw >= 70) {
          lastDraw = now;
          analyser.getByteFrequencyData(dataArray);
          const bars = Array.from({ length: 16 }, (_, idx) => {
            const bin = dataArray[idx % dataArray.length] ?? 0;
            return Math.min(1, Math.max(0.14, bin / 200));
          });
          setAudioLevels(bars);
        }
        animFrameRef.current = requestAnimationFrame(tick);
      };

      animFrameRef.current = requestAnimationFrame(tick);
    } catch {
      // Visualizer optional; recording continues cleanly
    }
  }, []);

  const startRecording = useCallback(async () => {
    if (typeof window !== 'undefined' && window.isSecureContext === false) {
      const msg = 'Microphone recording requires a secure HTTPS connection (or localhost).';
      setErrorMessage(msg);
      onErrorToastRef.current?.(msg);
      return;
    }

    if (!isSupported) {
      const msg = 'Audio recording (MediaRecorder) is not supported in this browser.';
      setErrorMessage(msg);
      onErrorToastRef.current?.(msg);
      return;
    }

    if (isStartingRef.current || mediaRecorderRef.current || isTranscribing) {
      return;
    }

    isStartingRef.current = true;
    setErrorMessage(null);
    setDurationSeconds(0);
    chunksRef.current = [];
    shouldTranscribeOnStopRef.current = false;

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (!mountedRef.current) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }

      mediaStreamRef.current = stream;
      startVisualizerForStream(stream);

      const preferredMime = selectSupportedMimeType();
      const recorder = preferredMime
        ? new MediaRecorder(stream, { mimeType: preferredMime })
        : new MediaRecorder(stream);

      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (event: BlobEvent) => {
        if (event.data && event.data.size > 0) {
          chunksRef.current.push(event.data);
        }
      };

      recorder.onerror = () => {
        cleanupMedia();
        mediaRecorderRef.current = null;
        if (mountedRef.current) {
          setIsRecording(false);
          const msg = 'Audio recording failed. Check microphone permissions and try again.';
          setErrorMessage(msg);
          onErrorToastRef.current?.(msg);
        }
      };

      recorder.onstop = async () => {
        const capturedChunks = [...chunksRef.current];
        const mimeType = recorder.mimeType || preferredMime || 'audio/webm';
        const shouldTranscribe = shouldTranscribeOnStopRef.current;

        chunksRef.current = [];
        mediaRecorderRef.current = null;
        cleanupMedia();

        if (!mountedRef.current) return;
        setIsRecording(false);

        if (!shouldTranscribe) return;

        const audioBlob = new Blob(capturedChunks, { type: mimeType });
        if (audioBlob.size === 0) {
          const msg = 'No audio was captured. Speak closer to the microphone and try again.';
          setErrorMessage(msg);
          onErrorToastRef.current?.(msg);
          return;
        }

        const ext = extFromMime(mimeType);
        const file = new File([audioBlob], `voicebridge-mic-${Date.now()}.${ext}`, {
          type: mimeType.split(';')[0] || 'audio/webm',
        });

        setIsTranscribing(true);
        try {
          const result = await transcribeAudioFile({
            file,
            language: languageRef.current,
          });
          if (!mountedRef.current) return;

          if (!result.text.trim()) {
            const msg = 'No recognizable speech was detected in the recording.';
            setErrorMessage(msg);
            onErrorToastRef.current?.(msg);
          } else {
            onFinalRef.current(result.text);
            onSuccessToastRef.current?.(
              'Audio transcribed',
              `Transcribed via ${result.provider}.`
            );
          }
        } catch (err) {
          if (!mountedRef.current) return;
          const msg =
            err instanceof ApiClientError
              ? err.message
              : 'Failed to transcribe recorded audio.';
          setErrorMessage(msg);
          onErrorToastRef.current?.(msg);
        } finally {
          if (mountedRef.current) {
            setIsTranscribing(false);
          }
        }
      };

      recorder.start(250);
      setIsRecording(true);
    } catch (err) {
      cleanupMedia();
      mediaRecorderRef.current = null;
      const msg =
        err instanceof DOMException &&
        (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError')
          ? 'Microphone access was denied. Enable microphone permissions in your browser settings.'
          : err instanceof Error
            ? err.message
            : 'Unable to access microphone for recording.';
      setErrorMessage(msg);
      onErrorToastRef.current?.(msg);
    } finally {
      isStartingRef.current = false;
    }
  }, [cleanupMedia, isSupported, isTranscribing, startVisualizerForStream]);

  const stopAndTranscribe = useCallback(() => {
    const recorder = mediaRecorderRef.current;
    if (!recorder || recorder.state === 'inactive') return;
    shouldTranscribeOnStopRef.current = true;
    try {
      recorder.stop();
    } catch {
      cleanupMedia();
      setIsRecording(false);
    }
  }, [cleanupMedia]);

  const cancelRecording = useCallback(() => {
    shouldTranscribeOnStopRef.current = false;
    const recorder = mediaRecorderRef.current;
    if (recorder && recorder.state !== 'inactive') {
      try {
        recorder.stop();
      } catch {
        cleanupMedia();
      }
    } else {
      cleanupMedia();
    }
    setIsRecording(false);
  }, [cleanupMedia]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      shouldTranscribeOnStopRef.current = false;
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        try {
          mediaRecorderRef.current.stop();
        } catch {
          // Ignore unmount stop errors
        }
      }
      cleanupMedia();
    };
  }, [cleanupMedia]);

  return {
    isSupported,
    isRecording,
    isTranscribing,
    errorMessage,
    audioLevels,
    durationSeconds,
    startRecording,
    stopAndTranscribe,
    cancelRecording,
    clearError: () => setErrorMessage(null),
  };
}
