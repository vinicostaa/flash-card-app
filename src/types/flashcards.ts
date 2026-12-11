export type RatingGrade = 'again' | 'hard' | 'good' | 'easy';
export type ThemeMode = 'light' | 'dark';

export interface Flashcard {
  id: string;
  deckId: string;
  targetSentence: string;
  targetWord: string;
  translation: string;
  notes?: string;
  // SM-2 Spaced Repetition state
  interval: number;       // Days until next review
  repetitions: number;    // Consecutive successful recalls (q >= 3)
  easeFactor: number;     // SuperMemo-2 EF (>= 1.3, default 2.5)
  dueDate: string;        // ISO 8601 date string
  lastReviewed: string | null;
  lapses: number;
  createdAt: string;
}

export interface Deck {
  id: string;
  name: string;
  description: string;
  languageCode: string;   // BCP-47 tag, e.g. 'es-ES', 'fr-FR', 'de-DE', 'ja-JP', 'it-IT', 'pt-BR'
  languageName: string;   // Human-readable name, e.g. 'Spanish', 'French'
  createdAt: string;
}

export interface StudyStats {
  streak: number;
  lastStudyDate: string | null;          // YYYY-MM-DD in local time
  totalReviews: number;
  dailyReviews: Record<string, number>;  // YYYY-MM-DD -> count
}

export interface FlashcardsDatabase {
  version: number;
  updatedAt: string;
  theme?: ThemeMode;
  voicePreferences?: Record<string, string>; // languageCode -> voiceURI
  stats: StudyStats;
  decks: Deck[];
  cards: Flashcard[];
}

export interface ParsedFlashcardDraft {
  id: string;
  targetSentence: string;
  targetWord: string;
  translation: string;
  notes?: string;
  separatorUsed: string;
}

export interface LanguageOption {
  code: string;
  name: string;
  flag: string;
}

export const SUPPORTED_LANGUAGES: LanguageOption[] = [
  { code: 'es-ES', name: 'Spanish (Spain)', flag: '🇪🇸' },
  { code: 'es-MX', name: 'Spanish (Mexico)', flag: '🇲🇽' },
  { code: 'fr-FR', name: 'French', flag: '🇫🇷' },
  { code: 'de-DE', name: 'German', flag: '🇩🇪' },
  { code: 'it-IT', name: 'Italian', flag: '🇮🇹' },
  { code: 'pt-BR', name: 'Portuguese (Brazil)', flag: '🇧🇷' },
  { code: 'ja-JP', name: 'Japanese', flag: '🇯🇵' },
  { code: 'ko-KR', name: 'Korean', flag: '🇰🇷' },
  { code: 'zh-CN', name: 'Chinese (Mandarin)', flag: '🇨🇳' },
  { code: 'en-US', name: 'English (US)', flag: '🇺🇸' },
];
