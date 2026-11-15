export interface VoiceInfo {
  name: string;
  lang: string;
  localService: boolean;
}

export function isSpeechSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    typeof window.SpeechSynthesisUtterance !== 'undefined'
  );
}

export function getBestVoiceForLanguage(langCode: string): SpeechSynthesisVoice | null {
  if (!isSpeechSupported()) return null;
  const voices = window.speechSynthesis.getVoices();
  if (!voices || voices.length === 0) return null;

  const normalized = langCode.toLowerCase();
  const baseLang = normalized.split('-')[0];

  // 1. Exact language match with localService (offline built-in voice)
  const exactOffline = voices.find(
    (v) => v.lang.toLowerCase() === normalized && v.localService
  );
  if (exactOffline) return exactOffline;

  // 2. Exact language match
  const exactMatch = voices.find((v) => v.lang.toLowerCase() === normalized);
  if (exactMatch) return exactMatch;

  // 3. Base language match with localService (e.g. 'es' matching 'es-ES' or 'es-MX')
  const baseOffline = voices.find(
    (v) => v.lang.toLowerCase().startsWith(baseLang) && v.localService
  );
  if (baseOffline) return baseOffline;

  // 4. Any base language match
  const baseMatch = voices.find((v) => v.lang.toLowerCase().startsWith(baseLang));
  return baseMatch || null;
}

export function stopSpeech(): void {
  if (!isSpeechSupported()) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // Ignore errors in headless/restricted environments
  }
}

export function speakText(
  text: string,
  langCode: string = 'es-ES',
  rate: number = 0.95,
  onEnd?: () => void
): void {
  if (!isSpeechSupported() || !text.trim()) {
    onEnd?.();
    return;
  }

  try {
    window.speechSynthesis.cancel();
    const utterance = new window.SpeechSynthesisUtterance(text.trim());
    utterance.lang = langCode;
    utterance.rate = rate;
    utterance.pitch = 1.0;

    const voice = getBestVoiceForLanguage(langCode);
    if (voice) {
      utterance.voice = voice;
    }

    if (onEnd) {
      utterance.onend = () => onEnd();
      utterance.onerror = () => onEnd();
    }

    window.speechSynthesis.speak(utterance);
  } catch {
    onEnd?.();
  }
}

/**
 * Pronounces the target language sentence followed by the focus vocabulary word
 * using Chrome's native Web Speech API (window.speechSynthesis).
 */
export function speakSentenceAndWord(
  sentence: string,
  targetWord: string | undefined,
  langCode: string = 'es-ES',
  rate: number = 0.95,
  onComplete?: () => void
): void {
  if (!isSpeechSupported()) {
    onComplete?.();
    return;
  }

  try {
    window.speechSynthesis.cancel();
    const voice = getBestVoiceForLanguage(langCode);

    const sentenceUtterance = new window.SpeechSynthesisUtterance(sentence.trim());
    sentenceUtterance.lang = langCode;
    sentenceUtterance.rate = rate;
    if (voice) sentenceUtterance.voice = voice;

    const cleanWord = targetWord?.trim();
    if (cleanWord && cleanWord.toLowerCase() !== sentence.trim().toLowerCase()) {
      const wordUtterance = new window.SpeechSynthesisUtterance(cleanWord);
      wordUtterance.lang = langCode;
      wordUtterance.rate = Math.max(0.8, rate - 0.08);
      if (voice) wordUtterance.voice = voice;

      if (onComplete) {
        wordUtterance.onend = () => onComplete();
        wordUtterance.onerror = () => onComplete();
      }

      window.speechSynthesis.speak(sentenceUtterance);
      window.speechSynthesis.speak(wordUtterance);
    } else {
      if (onComplete) {
        sentenceUtterance.onend = () => onComplete();
        sentenceUtterance.onerror = () => onComplete();
      }
      window.speechSynthesis.speak(sentenceUtterance);
    }
  } catch {
    onComplete?.();
  }
}
