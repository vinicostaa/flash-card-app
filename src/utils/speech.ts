export interface VoiceInfo {
  voiceURI: string;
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

export function subscribeToVoicesChanged(callback: () => void): () => void {
  if (!isSpeechSupported()) return () => {};
  const handler = () => callback();
  window.speechSynthesis.addEventListener('voiceschanged', handler);
  return () => {
    window.speechSynthesis.removeEventListener('voiceschanged', handler);
  };
}

export function getVoicesForLanguage(langCode: string): VoiceInfo[] {
  if (!isSpeechSupported()) return [];
  const voices = window.speechSynthesis.getVoices();
  if (!voices || voices.length === 0) return [];

  const normalized = langCode.toLowerCase();
  const baseLang = normalized.split('-')[0];

  const matching = voices.filter((v) =>
    v.lang.toLowerCase().startsWith(baseLang)
  );

  // Deduplicate by voiceURI just in case
  const seen = new Set<string>();
  const unique: VoiceInfo[] = [];
  for (const v of matching) {
    const key = v.voiceURI || v.name;
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push({
      voiceURI: key,
      name: v.name,
      lang: v.lang,
      localService: v.localService,
    });
  }

  // Sort: exact langCode match first, then localService, then alphabetically by name
  unique.sort((a, b) => {
    const aExact = a.lang.toLowerCase() === normalized ? 0 : 1;
    const bExact = b.lang.toLowerCase() === normalized ? 0 : 1;
    if (aExact !== bExact) return aExact - bExact;

    const aLocal = a.localService ? 0 : 1;
    const bLocal = b.localService ? 0 : 1;
    if (aLocal !== bLocal) return aLocal - bLocal;

    return a.name.localeCompare(b.name);
  });

  return unique;
}

export function getBestVoiceForLanguage(
  langCode: string,
  preferredVoiceURI?: string
): SpeechSynthesisVoice | null {
  if (!isSpeechSupported()) return null;
  const voices = window.speechSynthesis.getVoices();
  if (!voices || voices.length === 0) return null;

  if (preferredVoiceURI) {
    const preferred = voices.find(
      (v) => v.voiceURI === preferredVoiceURI || v.name === preferredVoiceURI
    );
    if (preferred) return preferred;
  }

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
  onEnd?: () => void,
  preferredVoiceURI?: string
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

    const voice = getBestVoiceForLanguage(langCode, preferredVoiceURI);
    if (voice) {
      utterance.voice = voice;
      utterance.lang = voice.lang;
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
  onComplete?: () => void,
  preferredVoiceURI?: string
): void {
  if (!isSpeechSupported()) {
    onComplete?.();
    return;
  }

  try {
    window.speechSynthesis.cancel();
    const voice = getBestVoiceForLanguage(langCode, preferredVoiceURI);

    const sentenceUtterance = new window.SpeechSynthesisUtterance(sentence.trim());
    sentenceUtterance.lang = voice?.lang || langCode;
    sentenceUtterance.rate = rate;
    if (voice) sentenceUtterance.voice = voice;

    const cleanWord = targetWord?.trim();
    if (cleanWord && cleanWord.toLowerCase() !== sentence.trim().toLowerCase()) {
      const wordUtterance = new window.SpeechSynthesisUtterance(cleanWord);
      wordUtterance.lang = voice?.lang || langCode;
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
