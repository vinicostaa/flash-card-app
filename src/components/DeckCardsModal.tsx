import React from 'react';
import { X, Volume2, Trash2, CheckCircle2, Clock } from 'lucide-react';
import type { Deck, Flashcard } from '../types/flashcards';
import { isCardDueToday, isCardMastered } from '../utils/sm2';
import { speakSentenceAndWord } from '../utils/speech';

interface DeckCardsModalProps {
  deck: Deck | null;
  cards: Flashcard[];
  onClose: () => void;
  onDeleteCard: (cardId: string) => Promise<void>;
}

export const DeckCardsModal: React.FC<DeckCardsModalProps> = ({
  deck,
  cards,
  onClose,
  onDeleteCard,
}) => {
  if (!deck) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 dark:bg-slate-950/80 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl w-full max-w-4xl shadow-2xl overflow-hidden flex flex-col max-h-[85vh]">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800">
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              {deck.name}{' '}
              <span className="text-xs font-normal text-indigo-700 dark:text-indigo-300 ml-2 px-2 py-0.5 rounded bg-indigo-50 dark:bg-indigo-500/15 border border-indigo-200 dark:border-indigo-500/30">
                {deck.languageCode}
              </span>
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {cards.length} cards stored in <code>data/flashcards-db.json</code>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto flex-1">
          {cards.length === 0 ? (
            <div className="text-center py-12 text-slate-500 text-sm">
              No flashcards in this deck yet. Click "Import Sentences" on the dashboard to add cards!
            </div>
          ) : (
            <div className="space-y-3">
              {cards.map((card) => {
                const due = isCardDueToday(card);
                const mastered = isCardMastered(card);
                return (
                  <div
                    key={card.id}
                    className="bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div className="space-y-1 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-semibold text-slate-900 dark:text-white text-sm">
                          {card.targetSentence}
                        </span>
                        {card.targetWord && (
                          <span className="text-xs px-2 py-0.5 rounded bg-indigo-50 dark:bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-500/30">
                            Focus: {card.targetWord}
                          </span>
                        )}
                      </div>
                      <p className="text-sm text-emerald-700 dark:text-emerald-300">
                        {card.translation}
                      </p>
                      <div className="flex items-center gap-3 text-[11px] text-slate-500 dark:text-slate-400 pt-1">
                        <span>Reps: {card.repetitions}</span>
                        <span>Interval: {card.interval}d</span>
                        <span>EF: {card.easeFactor.toFixed(2)}</span>
                        <span>
                          Due: {new Date(card.dueDate).toLocaleDateString()}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 self-end sm:self-center">
                      {mastered ? (
                        <span className="inline-flex items-center gap-1 text-xs px-2.5 py-1 rounded-full bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-500/30">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Mastered
                        </span>
                      ) : due ? (
                        <span className="inline-flex items-center gap-1 text-xs px-2.5 py-1 rounded-full bg-amber-50 dark:bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-500/30">
                          <Clock className="w-3.5 h-3.5" />
                          Due Today
                        </span>
                      ) : (
                        <span className="text-xs px-2.5 py-1 rounded-full bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                          Learning
                        </span>
                      )}

                      <button
                        type="button"
                        onClick={() =>
                          speakSentenceAndWord(
                            card.targetSentence,
                            card.targetWord,
                            deck.languageCode
                          )
                        }
                        className="p-2 rounded-xl bg-white dark:bg-slate-800 hover:bg-indigo-50 dark:hover:bg-indigo-600/30 text-indigo-600 dark:text-indigo-300 border border-slate-200 dark:border-slate-700 transition"
                        title="Pronounce card"
                      >
                        <Volume2 className="w-4 h-4" />
                      </button>

                      <button
                        type="button"
                        onClick={() => void onDeleteCard(card.id)}
                        className="p-2 rounded-xl bg-white dark:bg-slate-800 hover:bg-rose-50 dark:hover:bg-rose-950 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 border border-slate-200 dark:border-slate-700 transition"
                        title="Delete card"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
