import type { Flashcard, RatingGrade, StudyStats } from '../types/flashcards';

const MIN_EASE_FACTOR = 1.3;
export const DEFAULT_EASE_FACTOR = 2.5;

export function toLocalDateKey(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getEndOfLocalDay(date: Date = new Date()): Date {
  const end = new Date(date);
  end.setHours(23, 59, 59, 999);
  return end;
}

export function addDays(baseDate: Date, days: number): Date {
  const result = new Date(baseDate);
  result.setDate(result.getDate() + days);
  // Schedule at start of local day so it becomes due at the beginning of that target day
  result.setHours(4, 0, 0, 0);
  return result;
}

/**
 * SuperMemo-2 (SM-2) spaced repetition calculation for 4 rating buttons:
 * - again (1): Reset repetitions to 0, interval = 0 (due today), easeFactor - 0.20
 * - hard  (2): Slower interval growth (1.2x), easeFactor - 0.15
 * - good  (3): Standard SM-2 interval progression (1d -> 6d -> interval * EF)
 * - easy  (4): Accelerated interval growth (4d -> 10d -> interval * EF * 1.3), easeFactor + 0.15
 */
export function reviewCard(
  card: Flashcard,
  grade: RatingGrade,
  now: Date = new Date()
): Flashcard {
  let interval = card.interval;
  let repetitions = card.repetitions;
  let easeFactor = card.easeFactor || DEFAULT_EASE_FACTOR;
  let lapses = card.lapses || 0;
  let dueDate: Date;

  if (grade === 'again') {
    repetitions = 0;
    interval = 0;
    easeFactor = Math.max(MIN_EASE_FACTOR, Number((easeFactor - 0.2).toFixed(2)));
    lapses += 1;
    dueDate = new Date(now);
  } else if (grade === 'hard') {
    if (repetitions === 0) {
      interval = 1;
    } else if (repetitions === 1) {
      interval = Math.max(2, Math.round(card.interval * 1.2));
    } else {
      interval = Math.max(card.interval + 1, Math.round(card.interval * 1.2));
    }
    repetitions += 1;
    easeFactor = Math.max(MIN_EASE_FACTOR, Number((easeFactor - 0.15).toFixed(2)));
    dueDate = addDays(now, interval);
  } else if (grade === 'good') {
    if (repetitions === 0) {
      interval = 1;
    } else if (repetitions === 1) {
      interval = 6;
    } else {
      interval = Math.max(card.interval + 1, Math.round(card.interval * easeFactor));
    }
    repetitions += 1;
    // Standard SM-2 quality = 4 leaves EF unchanged: EF + (0.1 - (5-4)*(0.08 + (5-4)*0.02)) = EF + 0
    easeFactor = Math.max(MIN_EASE_FACTOR, Number(easeFactor.toFixed(2)));
    dueDate = addDays(now, interval);
  } else {
    // easy (quality = 5)
    if (repetitions === 0) {
      interval = 4;
    } else if (repetitions === 1) {
      interval = 10;
    } else {
      interval = Math.max(card.interval + 2, Math.round(card.interval * easeFactor * 1.3));
    }
    repetitions += 1;
    easeFactor = Math.max(MIN_EASE_FACTOR, Number((easeFactor + 0.15).toFixed(2)));
    dueDate = addDays(now, interval);
  }

  return {
    ...card,
    interval,
    repetitions,
    easeFactor,
    lapses,
    dueDate: dueDate.toISOString(),
    lastReviewed: now.toISOString(),
  };
}

export function getIntervalPreviewLabels(card: Flashcard): Record<RatingGrade, string> {
  const now = new Date();
  const formatDays = (days: number): string => {
    if (days <= 0) return '< 10m';
    if (days === 1) return '1 day';
    return `${days} days`;
  };

  return {
    again: formatDays(reviewCard(card, 'again', now).interval),
    hard: formatDays(reviewCard(card, 'hard', now).interval),
    good: formatDays(reviewCard(card, 'good', now).interval),
    easy: formatDays(reviewCard(card, 'easy', now).interval),
  };
}

export function isCardDueToday(card: Flashcard, now: Date = new Date()): boolean {
  const dueTime = new Date(card.dueDate).getTime();
  if (Number.isNaN(dueTime)) return true;
  return dueTime <= getEndOfLocalDay(now).getTime();
}

export function isCardMastered(card: Flashcard): boolean {
  return card.repetitions >= 3 || card.interval >= 21;
}

export function isCardLearning(card: Flashcard): boolean {
  return card.repetitions > 0 && !isCardMastered(card);
}

export function updateStudyStatsOnReview(
  stats: StudyStats,
  now: Date = new Date()
): StudyStats {
  const todayKey = toLocalDateKey(now);
  const yesterday = new Date(now);
  yesterday.setDate(yesterday.getDate() - 1);
  const yesterdayKey = toLocalDateKey(yesterday);

  let nextStreak = stats.streak || 0;
  if (stats.lastStudyDate === todayKey) {
    nextStreak = Math.max(1, nextStreak);
  } else if (stats.lastStudyDate === yesterdayKey) {
    nextStreak = nextStreak + 1;
  } else {
    nextStreak = 1;
  }

  const prevTodayCount = stats.dailyReviews?.[todayKey] ?? 0;

  return {
    streak: nextStreak,
    lastStudyDate: todayKey,
    totalReviews: (stats.totalReviews || 0) + 1,
    dailyReviews: {
      ...(stats.dailyReviews || {}),
      [todayKey]: prevTodayCount + 1,
    },
  };
}

export function createInitialFlashcard(params: {
  id?: string;
  deckId: string;
  targetSentence: string;
  targetWord?: string;
  translation: string;
  notes?: string;
  now?: Date;
}): Flashcard {
  const now = params.now ?? new Date();
  const cleanSentence = params.targetSentence.trim();
  const inferredWord =
    params.targetWord && params.targetWord.trim().length > 0
      ? params.targetWord.trim()
      : extractDefaultTargetWord(cleanSentence);

  return {
    id:
      params.id ??
      `card-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    deckId: params.deckId,
    targetSentence: cleanSentence,
    targetWord: inferredWord,
    translation: params.translation.trim(),
    notes: params.notes?.trim() || '',
    interval: 0,
    repetitions: 0,
    easeFactor: DEFAULT_EASE_FACTOR,
    dueDate: now.toISOString(),
    lastReviewed: null,
    lapses: 0,
    createdAt: now.toISOString(),
  };
}

export function extractDefaultTargetWord(sentence: string): string {
  const cleaned = sentence
    .replace(/[¿?¡!.,;:"'()[\]{}«»]/g, ' ')
    .trim();
  const words = cleaned.split(/\s+/).filter(Boolean);
  if (words.length === 0) return sentence.trim();
  // Pick the longest meaningful content word as default focus word if none was provided
  const sorted = [...words].sort((a, b) => b.length - a.length);
  return sorted[0] || words[0];
}
