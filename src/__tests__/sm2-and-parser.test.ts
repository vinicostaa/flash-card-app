import { describe, it, expect } from 'vitest';
import {
  createInitialFlashcard,
  reviewCard,
  isCardMastered,
  updateStudyStatsOnReview,
} from '../utils/sm2';
import {
  parseSentenceInput,
  convertDraftsToFlashcards,
} from '../utils/parser';

describe('SM-2 Spaced Repetition Engine', () => {
  const fixedNow = new Date('2026-11-13T10:00:00.000Z');

  it('initializes new flashcards with default SM-2 values', () => {
    const card = createInitialFlashcard({
      deckId: 'deck-1',
      targetSentence: 'Hola, ¿cómo estás hoy?',
      translation: 'Hello, how are you today?',
      now: fixedNow,
    });

    expect(card.interval).toBe(0);
    expect(card.repetitions).toBe(0);
    expect(card.easeFactor).toBe(2.5);
    expect(card.dueDate).toBe(fixedNow.toISOString());
    expect(isCardMastered(card)).toBe(false);
  });

  it('progresses intervals accurately across Good (3) ratings', () => {
    let card = createInitialFlashcard({
      deckId: 'deck-1',
      targetSentence: 'Buenos días',
      translation: 'Good morning',
      now: fixedNow,
    });

    // 1st review (Good) -> interval = 1, repetitions = 1
    card = reviewCard(card, 'good', fixedNow);
    expect(card.repetitions).toBe(1);
    expect(card.interval).toBe(1);
    expect(card.easeFactor).toBe(2.5);

    // 2nd review (Good) -> interval = 6, repetitions = 2
    card = reviewCard(card, 'good', fixedNow);
    expect(card.repetitions).toBe(2);
    expect(card.interval).toBe(6);

    // 3rd review (Good) -> interval = round(6 * 2.5) = 15, repetitions = 3 -> Mastered!
    card = reviewCard(card, 'good', fixedNow);
    expect(card.repetitions).toBe(3);
    expect(card.interval).toBe(15);
    expect(isCardMastered(card)).toBe(true);
  });

  it('resets repetitions and interval on Again (1) while enforcing minimum easeFactor >= 1.3', () => {
    let card = createInitialFlashcard({
      deckId: 'deck-1',
      targetSentence: 'Prueba',
      translation: 'Test',
      now: fixedNow,
    });
    card.repetitions = 2;
    card.interval = 6;
    card.easeFactor = 1.4;

    const failedOnce = reviewCard(card, 'again', fixedNow);
    expect(failedOnce.repetitions).toBe(0);
    expect(failedOnce.interval).toBe(0);
    expect(failedOnce.easeFactor).toBe(1.3);
    expect(failedOnce.lapses).toBe(1);
  });

  it('accelerates intervals and boosts easeFactor on Easy (4)', () => {
    const card = createInitialFlashcard({
      deckId: 'deck-1',
      targetSentence: 'Fácil',
      translation: 'Easy',
      now: fixedNow,
    });

    const reviewed = reviewCard(card, 'easy', fixedNow);
    expect(reviewed.repetitions).toBe(1);
    expect(reviewed.interval).toBe(4);
    expect(reviewed.easeFactor).toBe(2.65);
  });

  it('updates daily streak when studying on consecutive days', () => {
    const initialStats = {
      streak: 3,
      lastStudyDate: '2026-11-12',
      totalReviews: 10,
      dailyReviews: { '2026-11-12': 5 },
    };

    const updated = updateStudyStatsOnReview(
      initialStats,
      new Date(2026, 10, 13, 12, 0, 0)
    );
    expect(updated.streak).toBe(4);
    expect(updated.lastStudyDate).toBe('2026-11-13');
    expect(updated.totalReviews).toBe(11);
    expect(updated.dailyReviews['2026-11-13']).toBe(1);
  });
});

describe('Custom Sentence Importer Parser', () => {
  it('parses dash, pipe, tab, and CSV separated lines accurately', () => {
    const input = [
      'Target Sentence,Translation',
      '¿Dónde está la biblioteca? - Where is the library?',
      'Quiero aprender español | I want to learn Spanish | aprender',
      'Hace buen tiempo hoy\tThe weather is nice today\ttiempo',
      '"El tren llega temprano","The train arrives early","temprano"',
    ].join('\n');

    const drafts = parseSentenceInput(input);
    expect(drafts).toHaveLength(4);

    expect(drafts[0].targetSentence).toBe('¿Dónde está la biblioteca?');
    expect(drafts[0].translation).toBe('Where is the library?');

    expect(drafts[1].targetSentence).toBe('Quiero aprender español');
    expect(drafts[1].translation).toBe('I want to learn Spanish');
    expect(drafts[1].targetWord).toBe('aprender');

    expect(drafts[2].targetSentence).toBe('Hace buen tiempo hoy');
    expect(drafts[2].translation).toBe('The weather is nice today');
    expect(drafts[2].targetWord).toBe('tiempo');

    expect(drafts[3].targetSentence).toBe('El tren llega temprano');
    expect(drafts[3].translation).toBe('The train arrives early');
    expect(drafts[3].targetWord).toBe('temprano');

    const cards = convertDraftsToFlashcards(drafts, 'deck-custom');
    expect(cards).toHaveLength(4);
    expect(cards[0].deckId).toBe('deck-custom');
    expect(cards[0].easeFactor).toBe(2.5);
    expect(cards[0].interval).toBe(0);
    expect(cards[0].repetitions).toBe(0);
  });
});
