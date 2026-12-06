import { useCallback, useEffect, useState } from 'react';

export type SpeechPlaybackStatus = 'idle' | 'speaking' | 'paused';

export function useSpeechSynthesis() {
  const isSupported =
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    typeof SpeechSynthesisUtterance !== 'undefined';

  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [selectedVoiceURI, setSelectedVoiceURI] = useState<string>('');
  const [rate, setRate] = useState<number>(1);
  const [pitch, setPitch] = useState<number>(1);
  const [status, setStatus] = useState<SpeechPlaybackStatus>('idle');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!isSupported) return undefined;

    const loadVoices = () => {
      const available = window.speechSynthesis.getVoices();
      const sorted = [...available].sort((a, b) => {
        if (a.default && !b.default) return -1;
        if (!a.default && b.default) return 1;
        return a.lang.localeCompare(b.lang) || a.name.localeCompare(b.name);
      });
      setVoices(sorted);
      setSelectedVoiceURI((prev) => {
        if (prev && sorted.some((v) => v.voiceURI === prev)) {
          return prev;
        }
        const preferred =
          sorted.find((v) => v.lang.startsWith('en') && v.default) ||
          sorted.find((v) => v.lang.startsWith('en')) ||
          sorted[0];
        return preferred?.voiceURI || '';
      });
    };

    loadVoices();
    window.speechSynthesis.addEventListener('voiceschanged', loadVoices);
    return () => {
      window.speechSynthesis.removeEventListener('voiceschanged', loadVoices);
    };
  }, [isSupported]);

  useEffect(() => {
    return () => {
      if (isSupported) {
        window.speechSynthesis.cancel();
      }
    };
  }, [isSupported]);

  const speak = useCallback(
    (text: string) => {
      if (!isSupported) {
        setErrorMessage('Text-to-Speech is not supported in this browser.');
        return false;
      }

      const cleanText = text.trim();
      if (!cleanText) {
        setErrorMessage('Please enter or select some text to speak.');
        return false;
      }

      setErrorMessage(null);
      window.speechSynthesis.cancel();

      const utterance = new SpeechSynthesisUtterance(cleanText);
      const voice = voices.find((v) => v.voiceURI === selectedVoiceURI);
      if (voice) {
        utterance.voice = voice;
        utterance.lang = voice.lang;
      }
      utterance.rate = rate;
      utterance.pitch = pitch;

      utterance.onstart = () => setStatus('speaking');
      utterance.onpause = () => setStatus('paused');
      utterance.onresume = () => setStatus('speaking');
      utterance.onend = () => setStatus('idle');
      utterance.onerror = (event) => {
        if (event.error !== 'interrupted' && event.error !== 'canceled') {
          setErrorMessage(`Speech playback failed (${event.error}).`);
        }
        setStatus('idle');
      };

      window.speechSynthesis.speak(utterance);
      setStatus('speaking');
      return true;
    },
    [isSupported, pitch, rate, selectedVoiceURI, voices]
  );

  const pause = useCallback(() => {
    if (!isSupported) return;
    if (window.speechSynthesis.speaking && !window.speechSynthesis.paused) {
      window.speechSynthesis.pause();
      setStatus('paused');
    }
  }, [isSupported]);

  const resume = useCallback(() => {
    if (!isSupported) return;
    if (window.speechSynthesis.paused) {
      window.speechSynthesis.resume();
      setStatus('speaking');
    }
  }, [isSupported]);

  const stop = useCallback(() => {
    if (!isSupported) return;
    window.speechSynthesis.cancel();
    setStatus('idle');
  }, [isSupported]);

  const selectedVoice = voices.find((v) => v.voiceURI === selectedVoiceURI) || null;

  return {
    isSupported,
    voices,
    selectedVoice,
    selectedVoiceURI,
    setSelectedVoiceURI,
    rate,
    setRate,
    pitch,
    setPitch,
    status,
    errorMessage,
    clearError: () => setErrorMessage(null),
    speak,
    pause,
    resume,
    stop,
  };
}
