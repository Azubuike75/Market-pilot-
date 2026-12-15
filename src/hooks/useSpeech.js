// Voice for the Assistant, using the phone browser's own speech features. No extra service, no cost.
// Note: in Chrome, turning speech into text is done by the browser's speech service (Google's), not by MarketPilot.
import { useCallback, useEffect, useRef, useState } from 'react';

const Recognition = typeof window !== 'undefined' ? window.SpeechRecognition || window.webkitSpeechRecognition : null;
export const canListen = Boolean(Recognition);
export const canSpeak = typeof window !== 'undefined' && Boolean(window.speechSynthesis && window.SpeechSynthesisUtterance);

const ERRORS = {
  'not-allowed': 'The microphone is blocked. Allow microphone access for this site in your browser settings.',
  'service-not-allowed': 'The microphone is blocked. Allow microphone access for this site in your browser settings.',
  'no-speech': 'I did not hear anything. Tap the microphone and try again.',
  'audio-capture': 'No microphone was found.',
  network: 'Speech recognition needs an internet connection.',
};

export function useListen(onResult, lang = 'en-NG') {
  const recRef = useRef(null);
  const handler = useRef(onResult);
  handler.current = onResult;
  const [listening, setListening] = useState(false);
  const [error, setError] = useState('');

  const stop = useCallback(() => recRef.current?.stop(), []);

  const start = useCallback(() => {
    if (!Recognition || recRef.current) return;
    setError('');
    const rec = new Recognition();
    rec.lang = lang;
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    rec.onresult = (e) => {
      const text = e.results?.[0]?.[0]?.transcript?.trim();
      if (text) handler.current(text);
    };
    rec.onerror = (e) => setError(ERRORS[e.error] || 'I could not hear you. Please try again.');
    rec.onend = () => {
      recRef.current = null;
      setListening(false);
    };
    recRef.current = rec;
    setListening(true);
    try {
      rec.start();
    } catch {
      recRef.current = null;
      setListening(false);
    }
  }, [lang]);

  useEffect(() => () => recRef.current?.abort?.(), []);
  return { listening, error, start, stop };
}

// Speech engines often skip the ₦ sign, so say "naira" after the number instead.
export function forSpeech(text) {
  return String(text)
    .replace(/-₦(\d+(?:,\d{3})*(?:\.\d+)?)/g, 'minus $1 naira')
    .replace(/₦(\d+(?:,\d{3})*(?:\.\d+)?)/g, '$1 naira');
}

export function speak(text, lang = 'en-NG') {
  if (!canSpeak) return;
  try {
    window.speechSynthesis.cancel();
    const u = new window.SpeechSynthesisUtterance(forSpeech(text));
    u.lang = lang;
    window.speechSynthesis.speak(u);
  } catch {
    /* if the phone cannot speak, the written answer is still shown */
  }
}

export function stopSpeaking() {
  if (canSpeak) window.speechSynthesis.cancel();
}
