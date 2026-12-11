import React, { useState, useEffect } from 'react';
import {
  Flame,
  Clock,
  Award,
  Upload,
  FolderPlus,
  Play,
  BookOpen,
  Layers,
  Trash2,
  Volume2,
  CheckCircle2,
  Sparkles,
  AlertTriangle,
  X,
} from 'lucide-react';
import {
  SUPPORTED_LANGUAGES,
  type Deck,
  type Flashcard,
  type StudyStats,
} from '../types/flashcards';
import {
  isCardDueToday,
  isCardMastered,
  isCardLearning,
  toLocalDateKey,
} from '../utils/sm2';

interface DashboardProps {
  decks: Deck[];
  cards: Flashcard[];
  stats: StudyStats;
  onStartStudyDue: (deckId?: string) => void;
  onStartPracticeAll: (deckId: string) => void;
  onOpenImportModal: (defaultDeckId?: string) => void;
  onOpenNewDeckModal: () => void;
  onInspectDeck: (deck: Deck) => void;
  onDeleteDeck: (deckId: string) => Promise<void>;
}

export const Dashboard: React.FC<DashboardProps> = ({
  decks,
  cards,
  stats,
  onStartStudyDue,
  onStartPracticeAll,
  onOpenImportModal,
  onOpenNewDeckModal,
  onInspectDeck,
  onDeleteDeck,
}) => {
  const [deckToDelete, setDeckToDelete] = useState<{
    deck: Deck;
    cardCount: number;
  } | null>(null);
  const [isDeleting, setIsDeleting] = useState<boolean>(false);

  useEffect(() => {
    if (!deckToDelete) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isDeleting) {
        setDeckToDelete(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [deckToDelete, isDeleting]);

  const handleConfirmDelete = async () => {
    if (!deckToDelete || isDeleting) return;
    try {
      setIsDeleting(true);
      await onDeleteDeck(deckToDelete.deck.id);
      setDeckToDelete(null);
    } finally {
      setIsDeleting(false);
    }
  };

  const dueCardsAll = cards.filter((c) => isCardDueToday(c));
  const masteredCardsAll = cards.filter((c) => isCardMastered(c));
  const learningCardsAll = cards.filter((c) => isCardLearning(c));
  const todayKey = toLocalDateKey(new Date());
  const reviewsToday = stats.dailyReviews?.[todayKey] ?? 0;

  const getLanguageFlag = (code: string): string => {
    const found = SUPPORTED_LANGUAGES.find((l) => l.code === code);
    return found ? found.flag : '🌐';
  };

  return (
    <div className="space-y-8">
      {/* Hero Banner & Quick Actions */}
      <div className="bg-gradient-to-r from-indigo-50 via-white to-slate-50 dark:from-indigo-950/70 dark:via-slate-900 dark:to-slate-900 border border-indigo-200 dark:border-indigo-500/30 rounded-3xl p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6 shadow-sm dark:shadow-xl transition-colors">
        <div className="space-y-2 max-w-2xl">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-100 dark:bg-indigo-500/15 border border-indigo-200 dark:border-indigo-500/30 text-indigo-700 dark:text-indigo-300 text-xs font-medium">
            <Sparkles className="w-3.5 h-3.5" />
            100% Local Offline Spaced Repetition · SM-2 Engine
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
            Master Languages with Local Sentence Flashcards
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            Every review, new deck, and imported sentence is atomically persisted to{' '}
            <code className="text-indigo-700 dark:text-indigo-300 bg-indigo-50 dark:bg-slate-950/80 px-2 py-0.5 rounded border border-indigo-200 dark:border-slate-800">
              data/flashcards-db.json
            </code>{' '}
            on your hard drive—zero browser storage lock-in, with offline Chrome Web Speech pronunciation.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => onOpenImportModal()}
            className="inline-flex items-center gap-2 px-5 py-3 rounded-2xl bg-indigo-600 hover:bg-indigo-500 text-white font-semibold text-sm shadow-lg shadow-indigo-600/25 transition"
          >
            <Upload className="w-4 h-4" />
            Import Sentences
          </button>

          <button
            type="button"
            onClick={onOpenNewDeckModal}
            className="inline-flex items-center gap-2 px-4 py-3 rounded-2xl bg-white hover:bg-slate-100 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-slate-700 font-semibold text-sm shadow-sm transition"
          >
            <FolderPlus className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
            New Deck
          </button>

          {dueCardsAll.length > 0 && (
            <button
              type="button"
              onClick={() => onStartStudyDue()}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-sm shadow-lg shadow-emerald-600/25 transition"
            >
              <Play className="w-4 h-4 fill-current" />
              Study All Due ({dueCardsAll.length})
            </button>
          )}
        </div>
      </div>

      {/* Top Progress Metrics Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Daily Streak Counter */}
        <div
          data-testid="metric-streak"
          className="bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 flex items-center justify-between shadow-sm transition-colors"
        >
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Daily Streak
            </p>
            <p
              data-testid="streak-value"
              className="text-3xl font-extrabold text-slate-900 dark:text-white mt-1"
            >
              {stats.streak} {stats.streak === 1 ? 'Day' : 'Days'}
            </p>
            <p className="text-xs text-amber-600 dark:text-amber-400/90 mt-1 font-medium">
              {stats.lastStudyDate === todayKey
                ? 'Studied today! Keep it going'
                : 'Review a card to extend streak'}
            </p>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-amber-50 dark:bg-amber-500/15 border border-amber-200 dark:border-amber-500/30 flex items-center justify-center text-amber-600 dark:text-amber-400">
            <Flame className="w-6 h-6" />
          </div>
        </div>

        {/* Cards Due Today */}
        <div
          data-testid="metric-due-today"
          className="bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 flex items-center justify-between shadow-sm transition-colors"
        >
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Cards Due Today
            </p>
            <p
              data-testid="due-today-value"
              className="text-3xl font-extrabold text-slate-900 dark:text-white mt-1"
            >
              {dueCardsAll.length}
            </p>
            <p className="text-xs text-indigo-600 dark:text-indigo-300 mt-1 font-medium">
              {dueCardsAll.length === 0
                ? 'All caught up for today!'
                : `Across ${decks.length} active ${decks.length === 1 ? 'deck' : 'decks'}`}
            </p>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-indigo-50 dark:bg-indigo-500/15 border border-indigo-200 dark:border-indigo-500/30 flex items-center justify-center text-indigo-600 dark:text-indigo-400">
            <Clock className="w-6 h-6" />
          </div>
        </div>

        {/* Total Cards Mastered */}
        <div
          data-testid="metric-mastered"
          className="bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 flex items-center justify-between shadow-sm transition-colors"
        >
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Total Cards Mastered
            </p>
            <p
              data-testid="mastered-value"
              className="text-3xl font-extrabold text-slate-900 dark:text-white mt-1"
            >
              {masteredCardsAll.length}
              <span className="text-sm font-normal text-slate-500 dark:text-slate-400 ml-1.5">
                / {cards.length}
              </span>
            </p>
            <p className="text-xs text-emerald-600 dark:text-emerald-400 mt-1 font-medium">
              {learningCardsAll.length} currently in learning phase
            </p>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-500/30 flex items-center justify-center text-emerald-600 dark:text-emerald-400">
            <Award className="w-6 h-6" />
          </div>
        </div>

        {/* Reviews Completed */}
        <div
          data-testid="metric-reviews"
          className="bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 flex items-center justify-between shadow-sm transition-colors"
        >
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Reviews Today
            </p>
            <p
              data-testid="reviews-today-value"
              className="text-3xl font-extrabold text-slate-900 dark:text-white mt-1"
            >
              {reviewsToday}
            </p>
            <p className="text-xs text-sky-600 dark:text-sky-400 mt-1 font-medium">
              {stats.totalReviews} lifetime SM-2 reviews
            </p>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-sky-50 dark:bg-sky-500/15 border border-sky-200 dark:border-sky-500/30 flex items-center justify-center text-sky-600 dark:text-sky-400">
            <CheckCircle2 className="w-6 h-6" />
          </div>
        </div>
      </div>

      {/* Decks Section */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Layers className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
            <h2 className="text-xl font-bold text-slate-900 dark:text-white">
              Your Language Decks
            </h2>
          </div>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            {decks.length} {decks.length === 1 ? 'deck' : 'decks'} · {cards.length} total cards
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {decks.map((deck) => {
            const deckCards = cards.filter((c) => c.deckId === deck.id);
            const deckDue = deckCards.filter((c) => isCardDueToday(c));
            const deckMastered = deckCards.filter((c) => isCardMastered(c));
            const deckLearning = deckCards.filter((c) => isCardLearning(c));
            const masteryPct =
              deckCards.length > 0
                ? Math.round((deckMastered.length / deckCards.length) * 100)
                : 0;

            return (
              <div
                key={deck.id}
                className="bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 hover:border-indigo-300 dark:hover:border-slate-700 rounded-3xl p-6 flex flex-col justify-between transition shadow-sm dark:shadow-lg"
              >
                <div>
                  <div className="flex items-start justify-between gap-3 mb-3">
                    <div>
                      <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-transparent text-xs font-medium mb-2">
                        <span>{getLanguageFlag(deck.languageCode)}</span>
                        <span>{deck.languageName}</span>
                        <span className="text-slate-500 dark:text-slate-400">
                          ({deck.languageCode})
                        </span>
                        <Volume2 className="w-3 h-3 text-indigo-600 dark:text-indigo-400 ml-0.5" />
                      </div>
                      <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                        {deck.name}
                      </h3>
                    </div>

                    {decks.length > 1 && (
                      <button
                        type="button"
                        onClick={() =>
                          setDeckToDelete({ deck, cardCount: deckCards.length })
                        }
                        className="p-2 rounded-xl text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                        title="Delete deck"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>

                  <p className="text-xs text-slate-600 dark:text-slate-400 mb-5 line-clamp-2">
                    {deck.description}
                  </p>

                  {/* Deck Stats Pills */}
                  <div className="grid grid-cols-3 gap-2.5 mb-4">
                    <div className="bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800/80 rounded-xl p-2.5 text-center">
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        Due Today
                      </div>
                      <div className="text-lg font-bold text-amber-600 dark:text-amber-400 mt-0.5">
                        {deckDue.length}
                      </div>
                    </div>
                    <div className="bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800/80 rounded-xl p-2.5 text-center">
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        Learning
                      </div>
                      <div className="text-lg font-bold text-sky-600 dark:text-sky-400 mt-0.5">
                        {deckLearning.length}
                      </div>
                    </div>
                    <div className="bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800/80 rounded-xl p-2.5 text-center">
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        Mastered
                      </div>
                      <div className="text-lg font-bold text-emerald-600 dark:text-emerald-400 mt-0.5">
                        {deckMastered.length}
                      </div>
                    </div>
                  </div>

                  {/* Mastery Progress Bar */}
                  <div className="mb-6">
                    <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 mb-1.5">
                      <span>Deck Mastery ({masteryPct}%)</span>
                      <span>{deckCards.length} total cards</span>
                    </div>
                    <div className="w-full h-2 bg-slate-100 dark:bg-slate-950 rounded-full overflow-hidden border border-slate-200 dark:border-slate-800">
                      <div
                        className="h-full bg-gradient-to-r from-emerald-500 to-teal-400 transition-all duration-300"
                        style={{ width: `${masteryPct}%` }}
                      />
                    </div>
                  </div>
                </div>

                {/* Deck Action Buttons */}
                <div className="flex flex-wrap items-center gap-2.5 pt-3 border-t border-slate-100 dark:border-slate-800/80">
                  {deckDue.length > 0 ? (
                    <button
                      type="button"
                      onClick={() => onStartStudyDue(deck.id)}
                      className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs sm:text-sm font-semibold shadow-md shadow-indigo-600/20 transition"
                    >
                      <Play className="w-4 h-4 fill-current" />
                      Study Due ({deckDue.length})
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={deckCards.length === 0}
                      onClick={() => onStartPracticeAll(deck.id)}
                      className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-600/20 hover:bg-emerald-100 dark:hover:bg-emerald-600/30 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-500/30 text-xs sm:text-sm font-semibold transition disabled:opacity-40"
                    >
                      <Play className="w-4 h-4" />
                      Practice All ({deckCards.length})
                    </button>
                  )}

                  {deckDue.length > 0 && deckCards.length > deckDue.length && (
                    <button
                      type="button"
                      onClick={() => onStartPracticeAll(deck.id)}
                      className="px-3 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-medium border border-slate-200 dark:border-slate-700 transition"
                      title="Practice all cards in this deck"
                    >
                      Practice All
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => onInspectDeck(deck)}
                    className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-medium border border-slate-200 dark:border-slate-700 transition"
                  >
                    <BookOpen className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                    Cards ({deckCards.length})
                  </button>

                  <button
                    type="button"
                    onClick={() => onOpenImportModal(deck.id)}
                    className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 dark:bg-slate-800 dark:hover:bg-slate-700 text-indigo-700 dark:text-indigo-300 text-xs font-medium border border-indigo-200 dark:border-slate-700 transition"
                    title="Import sentences into this deck"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    Import
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Delete Deck Confirmation Modal */}
      {deckToDelete && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 dark:bg-slate-950/80 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-deck-modal-title"
          onClick={() => {
            if (!isDeleting) setDeckToDelete(null);
          }}
        >
          <div
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl w-full max-w-md shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-rose-50 dark:bg-rose-500/20 border border-rose-200 dark:border-rose-500/40 flex items-center justify-center text-rose-600 dark:text-rose-400">
                  <AlertTriangle className="w-5 h-5" />
                </div>
                <h2
                  id="delete-deck-modal-title"
                  className="text-lg font-bold text-slate-900 dark:text-white"
                >
                  Delete Deck?
                </h2>
              </div>
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => setDeckToDelete(null)}
                className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50"
                aria-label="Close confirmation dialog"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                Are you sure you want to delete{' '}
                <span className="font-semibold text-slate-900 dark:text-white">
                  {deckToDelete.deck.name}
                </span>
                ? This will permanently remove{' '}
                <span className="font-semibold text-rose-600 dark:text-rose-400">
                  {deckToDelete.cardCount}{' '}
                  {deckToDelete.cardCount === 1 ? 'card' : 'cards'}
                </span>{' '}
                and cannot be undone.
              </p>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  disabled={isDeleting}
                  onClick={() => setDeckToDelete(null)}
                  className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-sm font-medium border border-slate-200 dark:border-slate-700 transition disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={isDeleting}
                  onClick={() => void handleConfirmDelete()}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-sm font-semibold shadow-sm transition disabled:opacity-50"
                >
                  <Trash2 className="w-4 h-4" />
                  {isDeleting ? 'Deleting...' : 'Delete Deck'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
