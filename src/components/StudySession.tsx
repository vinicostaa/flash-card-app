import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  ArrowLeft,
  Volume2,
  RotateCw,
  CheckCircle2,
  Keyboard,
  HardDrive,
  Gauge,
  Copy,
  Check,
  Pencil,
  X,
  Save,
} from 'lucide-react';
import type { Deck, Flashcard, RatingGrade } from '../types/flashcards';
import { getIntervalPreviewLabels } from '../utils/sm2';
import {
  speakSentenceAndWord,
  speakText,
  stopSpeech,
  isSpeechSupported,
  getVoicesForLanguage,
  subscribeToVoicesChanged,
} from '../utils/speech';

interface StudySessionProps {
  deck: Deck | null; // null means studying due cards across all decks
  allDecks: Deck[];
  sessionCards: Flashcard[];
  onRateCard: (cardId: string, grade: RatingGrade) => Promise<Flashcard | null>;
  onEditCard: (
    cardId: string,
    updates: {
      targetSentence: string;
      targetWord: string;
      translation: string;
      notes: string;
    }
  ) => Promise<Flashcard | null>;
  onExit: () => void;
  lastSavedAt: string | null;
  isSaving: boolean;
  voicePreferences?: Record<string, string>;
  onSelectVoice?: (languageCode: string, voiceURI: string | null) => Promise<void>;
  onOpenVoiceSettings?: () => void;
}

export const StudySession: React.FC<StudySessionProps> = ({
  deck,
  allDecks,
  sessionCards,
  onRateCard,
  onEditCard,
  onExit,
  lastSavedAt,
  isSaving,
  voicePreferences = {},
  onSelectVoice,
  onOpenVoiceSettings,
}) => {
  const [queue, setQueue] = useState<Flashcard[]>(() => [...sessionCards]);
  const [currentIndex, setCurrentIndex] = useState<number>(0);
  const [isFlipped, setIsFlipped] = useState<boolean>(false);
  const [autoPlayAudio, setAutoPlayAudio] = useState<boolean>(true);
  const [isSpeaking, setIsSpeaking] = useState<boolean>(false);
  const [isCopied, setIsCopied] = useState<boolean>(false);
  const [completedCount, setCompletedCount] = useState<number>(0);
  const [ratingsBreakdown, setRatingsBreakdown] = useState<Record<RatingGrade, number>>({
    again: 0,
    hard: 0,
    good: 0,
    easy: 0,
  });

  // Edit modal state
  const [isEditModalOpen, setIsEditModalOpen] = useState<boolean>(false);
  const [editSentence, setEditSentence] = useState<string>('');
  const [editWord, setEditWord] = useState<string>('');
  const [editTranslation, setEditTranslation] = useState<string>('');
  const [editNotes, setEditNotes] = useState<string>('');
  const [editError, setEditError] = useState<string | null>(null);
  const [isSavingEdit, setIsSavingEdit] = useState<boolean>(false);

  const currentCard: Flashcard | undefined = queue[currentIndex];

  const currentCardDeck = useMemo(() => {
    if (!currentCard) return deck;
    return allDecks.find((d) => d.id === currentCard.deckId) || deck;
  }, [currentCard, allDecks, deck]);

  const langCode = currentCardDeck?.languageCode || 'en-US';
  const preferredVoiceURI = voicePreferences[langCode];

  const [voicesVersion, setVoicesVersion] = useState<number>(0);
  useEffect(() => {
    return subscribeToVoicesChanged(() => setVoicesVersion((v) => v + 1));
  }, []);

  const availableVoices = useMemo(() => {
    void voicesVersion;
    return getVoicesForLanguage(langCode);
  }, [langCode, voicesVersion]);

  const triggerPronunciation = useCallback(
    (rate: number = 0.95) => {
      if (!currentCard) return;
      setIsSpeaking(true);
      speakSentenceAndWord(
        currentCard.targetSentence,
        currentCard.targetWord,
        langCode,
        rate,
        () => setIsSpeaking(false),
        preferredVoiceURI
      );
    },
    [currentCard, langCode, preferredVoiceURI]
  );

  const triggerWordOnly = useCallback(
    (e: React.MouseEvent) => {
      e.stopPropagation();
      if (!currentCard?.targetWord) return;
      setIsSpeaking(true);
      speakText(
        currentCard.targetWord,
        langCode,
        0.88,
        () => setIsSpeaking(false),
        preferredVoiceURI
      );
    },
    [currentCard, langCode, preferredVoiceURI]
  );

  // Automatically pronounce target sentence and word when a new card appears
  useEffect(() => {
    if (currentCard && autoPlayAudio) {
      const timer = setTimeout(() => {
        triggerPronunciation(0.95);
      }, 160);
      return () => {
        clearTimeout(timer);
        stopSpeech();
      };
    }
    return () => stopSpeech();
  }, [currentCard?.id, currentIndex, autoPlayAudio, triggerPronunciation]);

  const copySentenceAndMeaning = useCallback(async () => {
    if (!currentCard) return;
    const textToCopy = `${currentCard.targetSentence}\n${currentCard.translation}`;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(textToCopy);
      } else {
        const textArea = document.createElement('textarea');
        textArea.value = textToCopy;
        textArea.style.position = 'fixed';
        textArea.style.opacity = '0';
        document.body.appendChild(textArea);
        textArea.select();
        document.execCommand('copy');
        document.body.removeChild(textArea);
      }
      setIsCopied(true);
    } catch {
      // Ignore clipboard permission errors
    }
  }, [currentCard]);

  useEffect(() => {
    if (!isCopied) return;
    const timer = setTimeout(() => setIsCopied(false), 2000);
    return () => clearTimeout(timer);
  }, [isCopied]);

  const handleFlip = useCallback(() => {
    if (!currentCard) return;
    setIsCopied(false);
    setIsFlipped((prev) => !prev);
  }, [currentCard]);

  const handleCardClick = useCallback(() => {
    const selectedText = window.getSelection()?.toString().trim();
    if (selectedText && selectedText.length > 0) {
      return;
    }
    handleFlip();
  }, [handleFlip]);

  const handleGrade = useCallback(
    async (grade: RatingGrade) => {
      if (!currentCard || isSaving) return;
      stopSpeech();

      const updatedCard = await onRateCard(currentCard.id, grade);

      setRatingsBreakdown((prev) => ({
        ...prev,
        [grade]: prev[grade] + 1,
      }));
      setCompletedCount((prev) => prev + 1);
      setIsCopied(false);
      setIsFlipped(false);

      if (grade === 'again' && updatedCard) {
        setQueue((prev) => [...prev, updatedCard]);
      }

      setCurrentIndex((prev) => prev + 1);
    },
    [currentCard, isSaving, onRateCard]
  );

  // Keyboard shortcuts: Space to flip, 1-4 to rate, R to replay audio, Cmd/Ctrl+C on card back to copy sentence & meaning
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (isEditModalOpen) {
        if (e.key === 'Escape' && !isSavingEdit) {
          setIsEditModalOpen(false);
        }
        return;
      }

      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return;
      }

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'c') {
        if (isFlipped && currentCard) {
          const selectedText = window.getSelection()?.toString().trim();
          if (!selectedText) {
            e.preventDefault();
            void copySentenceAndMeaning();
          }
        }
        return;
      }

      if (e.metaKey || e.ctrlKey || e.altKey) {
        return;
      }

      if (e.code === 'Space') {
        e.preventDefault();
        handleFlip();
      } else if (e.key === '1') {
        e.preventDefault();
        if (!isFlipped) setIsFlipped(true);
        else void handleGrade('again');
      } else if (e.key === '2') {
        e.preventDefault();
        if (!isFlipped) setIsFlipped(true);
        else void handleGrade('hard');
      } else if (e.key === '3') {
        e.preventDefault();
        if (!isFlipped) setIsFlipped(true);
        else void handleGrade('good');
      } else if (e.key === '4') {
        e.preventDefault();
        if (!isFlipped) setIsFlipped(true);
        else void handleGrade('easy');
      } else if (e.key.toLowerCase() === 'r') {
        e.preventDefault();
        triggerPronunciation(0.95);
      }
    };

    const onCopy = (e: ClipboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return;
      }
      if (isFlipped && currentCard) {
        const selectedText = window.getSelection()?.toString().trim();
        if (!selectedText && e.clipboardData) {
          e.preventDefault();
          e.clipboardData.setData(
            'text/plain',
            `${currentCard.targetSentence}\n${currentCard.translation}`
          );
          setIsCopied(true);
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('copy', onCopy);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('copy', onCopy);
    };
  }, [
    handleFlip,
    handleGrade,
    isFlipped,
    currentCard,
    copySentenceAndMeaning,
    triggerPronunciation,
    isEditModalOpen,
    isSavingEdit,
  ]);

  const openEditModal = useCallback(() => {
    if (!currentCard) return;
    stopSpeech();
    setEditSentence(currentCard.targetSentence);
    setEditWord(currentCard.targetWord);
    setEditTranslation(currentCard.translation);
    setEditNotes(currentCard.notes || '');
    setEditError(null);
    setIsEditModalOpen(true);
  }, [currentCard]);

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentCard || isSavingEdit) return;

    if (!editSentence.trim()) {
      setEditError('Target sentence cannot be empty.');
      return;
    }
    if (!editTranslation.trim()) {
      setEditError('Translation / meaning cannot be empty.');
      return;
    }

    try {
      setIsSavingEdit(true);
      setEditError(null);
      const updated = await onEditCard(currentCard.id, {
        targetSentence: editSentence,
        targetWord: editWord,
        translation: editTranslation,
        notes: editNotes,
      });
      if (updated) {
        setQueue((prev) =>
          prev.map((c) => (c.id === updated.id ? updated : c))
        );
      }
      setIsEditModalOpen(false);
    } catch (err) {
      setEditError(err instanceof Error ? err.message : 'Failed to save card');
    } finally {
      setIsSavingEdit(false);
    }
  };

  const intervalPreviews = useMemo(() => {
    if (!currentCard) {
      return { again: '< 10m', hard: '1 day', good: '1 day', easy: '4 days' };
    }
    return getIntervalPreviewLabels(currentCard);
  }, [currentCard]);

  // Highlight targetWord inside targetSentence if present
  const renderHighlightedSentence = (sentence: string, word?: string) => {
    if (!word || !word.trim()) return sentence;
    const escaped = word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(`(${escaped})`, 'gi');
    const parts = sentence.split(regex);

    return parts.map((part, idx) =>
      part.toLowerCase() === word.toLowerCase() ? (
        <span
          key={idx}
          className="underline decoration-indigo-500 dark:decoration-indigo-400/80 decoration-2 underline-offset-4 text-indigo-700 dark:text-indigo-200 font-semibold"
        >
          {part}
        </span>
      ) : (
        <React.Fragment key={idx}>{part}</React.Fragment>
      )
    );
  };

  // Session Finished Screen
  if (!currentCard) {
    return (
      <div className="max-w-2xl mx-auto py-12 px-4">
        <div className="bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 rounded-3xl p-8 text-center shadow-xl">
          <div className="w-16 h-16 rounded-2xl bg-emerald-50 dark:bg-emerald-500/20 border border-emerald-200 dark:border-emerald-500/40 flex items-center justify-center mx-auto mb-5 text-emerald-600 dark:text-emerald-400">
            <CheckCircle2 className="w-9 h-9" />
          </div>
          <h2 className="text-3xl font-bold text-slate-900 dark:text-white mb-2">
            Study Session Complete!
          </h2>
          <p className="text-slate-600 dark:text-slate-400 mb-6">
            All ratings and SM-2 intervals have been atomically saved to{' '}
            <code className="text-indigo-700 dark:text-indigo-300 bg-indigo-50 dark:bg-slate-800 px-2 py-0.5 rounded text-sm">
              data/flashcards-db.json
            </code>
            .
          </p>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-8">
            <div className="bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/40 rounded-xl p-3">
              <div className="text-xs text-rose-700 dark:text-rose-300 uppercase font-medium">
                Again
              </div>
              <div className="text-2xl font-bold text-rose-600 dark:text-rose-400 mt-1">
                {ratingsBreakdown.again}
              </div>
            </div>
            <div className="bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/40 rounded-xl p-3">
              <div className="text-xs text-amber-700 dark:text-amber-300 uppercase font-medium">
                Hard
              </div>
              <div className="text-2xl font-bold text-amber-600 dark:text-amber-400 mt-1">
                {ratingsBreakdown.hard}
              </div>
            </div>
            <div className="bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/40 rounded-xl p-3">
              <div className="text-xs text-emerald-700 dark:text-emerald-300 uppercase font-medium">
                Good
              </div>
              <div className="text-2xl font-bold text-emerald-600 dark:text-emerald-400 mt-1">
                {ratingsBreakdown.good}
              </div>
            </div>
            <div className="bg-sky-50 dark:bg-sky-950/40 border border-sky-200 dark:border-sky-800/40 rounded-xl p-3">
              <div className="text-xs text-sky-700 dark:text-sky-300 uppercase font-medium">
                Easy
              </div>
              <div className="text-2xl font-bold text-sky-600 dark:text-sky-400 mt-1">
                {ratingsBreakdown.easy}
              </div>
            </div>
          </div>

          <button
            onClick={onExit}
            className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-semibold transition shadow-lg shadow-indigo-600/30"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Dashboard
          </button>
        </div>
      </div>
    );
  }

  const progressPct = Math.min(
    100,
    Math.round(((currentIndex + 1) / queue.length) * 100)
  );

  return (
    <div className="max-w-3xl mx-auto py-4 px-4">
      {/* Top Session Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
        <button
          onClick={() => {
            stopSpeech();
            onExit();
          }}
          className="inline-flex items-center gap-2 text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 px-3.5 py-2 rounded-xl text-sm font-medium shadow-sm transition"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Dashboard
        </button>

        <div className="flex flex-wrap items-center gap-2.5">
          <span className="text-xs font-medium px-3 py-1.5 rounded-full bg-indigo-50 dark:bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-500/30">
            {currentCardDeck?.name || 'All Decks'} ({langCode})
          </span>

          {availableVoices.length > 0 && onSelectVoice && (
            <div className="inline-flex items-center gap-1.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 px-2.5 py-1 rounded-xl shadow-sm">
              <Volume2 className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400 shrink-0" />
              <select
                value={preferredVoiceURI || ''}
                onChange={(e) => {
                  const val = e.target.value || null;
                  void onSelectVoice(langCode, val);
                }}
                aria-label={`Select pronunciation voice for ${langCode}`}
                className="text-xs bg-transparent text-slate-700 dark:text-slate-200 focus:outline-none max-w-[165px] truncate cursor-pointer"
              >
                <option value="" className="bg-white dark:bg-slate-900">
                  Auto Voice ({langCode})
                </option>
                {availableVoices.map((v) => (
                  <option
                    key={v.voiceURI}
                    value={v.voiceURI}
                    className="bg-white dark:bg-slate-900"
                  >
                    {v.name} ({v.lang})
                  </option>
                ))}
              </select>
              {onOpenVoiceSettings && (
                <button
                  type="button"
                  onClick={onOpenVoiceSettings}
                  className="text-[11px] font-medium text-indigo-600 dark:text-indigo-400 hover:underline pl-1 border-l border-slate-200 dark:border-slate-700"
                  title="Preview and compare all voices"
                >
                  Test
                </button>
              )}
            </div>
          )}

          <label className="inline-flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 px-3 py-1.5 rounded-xl cursor-pointer select-none shadow-sm">
            <input
              type="checkbox"
              checked={autoPlayAudio}
              onChange={(e) => setAutoPlayAudio(e.target.checked)}
              className="rounded border-slate-300 dark:border-slate-700 text-indigo-600 focus:ring-indigo-500"
            />
            Auto-Audio
          </label>
        </div>
      </div>

      {/* Progress Bar */}
      <div className="mb-6">
        <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 mb-2">
          <span>
            Card <strong className="text-slate-900 dark:text-white">{currentIndex + 1}</strong> of{' '}
            <strong className="text-slate-900 dark:text-white">{queue.length}</strong>
          </span>
          <span className="inline-flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400 font-medium">
            <HardDrive className="w-3.5 h-3.5" />
            {isSaving
              ? 'Saving to data/flashcards-db.json...'
              : lastSavedAt
              ? `Synced to disk (${new Date(lastSavedAt).toLocaleTimeString()})`
              : 'Synced with data/flashcards-db.json'}
          </span>
        </div>
        <div className="w-full h-2 bg-slate-200 dark:bg-slate-900 rounded-full overflow-hidden border border-slate-200 dark:border-slate-800">
          <div
            className="h-full bg-gradient-to-r from-indigo-500 to-cyan-400 transition-all duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </div>

      {/* 3D Flip Flashcard Container */}
      <div
        onClick={handleCardClick}
        aria-label="Flashcard - Click or press Space to flip"
        className="perspective-1000 w-full min-h-[370px] cursor-pointer select-text mb-6"
      >
        <div
          className={`relative w-full min-h-[370px] transition-transform duration-500 transform-style-3d ${
            isFlipped ? 'rotate-y-180' : ''
          }`}
        >
          {/* FRONT OF CARD */}
          <div
            className={`absolute inset-0 w-full h-full backface-hidden bg-white dark:bg-gradient-to-br dark:from-slate-900 dark:via-slate-900 dark:to-slate-950 border border-slate-200 dark:border-slate-800 hover:border-indigo-400 dark:hover:border-indigo-500/40 rounded-3xl p-8 flex flex-col justify-between shadow-lg dark:shadow-2xl ${
              isFlipped ? 'pointer-events-none' : 'pointer-events-auto'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold uppercase tracking-wider px-2.5 py-1 rounded-md bg-indigo-50 dark:bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-500/30">
                  Target Sentence
                </span>
                {currentCard.repetitions === 0 ? (
                  <span className="text-xs px-2.5 py-1 rounded-md bg-sky-50 dark:bg-sky-500/15 text-sky-700 dark:text-sky-300 border border-sky-200 dark:border-sky-500/30">
                    New Card
                  </span>
                ) : (
                  <span className="text-xs px-2.5 py-1 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                    Rep #{currentCard.repetitions} · Interval: {currentCard.interval}d · EF:{' '}
                    {currentCard.easeFactor.toFixed(2)}
                  </span>
                )}
              </div>

              {/* Audio Replay Controls */}
              <div
                className="flex items-center gap-2"
                onClick={(e) => e.stopPropagation()}
              >
                <button
                  type="button"
                  onClick={() => triggerPronunciation(0.95)}
                  title="Replay sentence & word audio (Shortcut: R)"
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium border transition ${
                    isSpeaking
                      ? 'bg-indigo-600 text-white border-indigo-400 animate-pulse'
                      : 'bg-slate-100 dark:bg-slate-800/90 hover:bg-indigo-50 dark:hover:bg-indigo-600/30 text-indigo-700 dark:text-indigo-200 border-slate-200 dark:border-slate-700 hover:border-indigo-300 dark:hover:border-indigo-500/50'
                  }`}
                >
                  <Volume2 className="w-4 h-4" />
                  Replay Audio
                </button>
                <button
                  type="button"
                  onClick={() => triggerPronunciation(0.72)}
                  title="Slow pronunciation (0.72x)"
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-medium bg-slate-100 dark:bg-slate-800/80 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 transition"
                >
                  <Gauge className="w-3.5 h-3.5" />
                  Slow
                </button>
                <button
                  type="button"
                  onClick={openEditModal}
                  title="Edit this card"
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-medium bg-slate-100 dark:bg-slate-800/80 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 transition"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  Edit
                </button>
              </div>
            </div>

            <div className="my-auto py-6 text-center">
              <p className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white leading-relaxed tracking-tight select-text cursor-text">
                {renderHighlightedSentence(
                  currentCard.targetSentence,
                  currentCard.targetWord
                )}
              </p>
            </div>

            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 border-t border-slate-100 dark:border-slate-800/80 pt-4">
              <span className="inline-flex items-center gap-1.5">
                <RotateCw className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                Click card or press{' '}
                <kbd className="px-1.5 py-0.5 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 rounded border border-slate-300 dark:border-slate-700">
                  Space
                </kbd>{' '}
                to flip card
              </span>
              {!isSpeechSupported() && (
                <span className="text-amber-600 dark:text-amber-400">
                  Web Speech API unavailable
                </span>
              )}
            </div>
          </div>

          {/* BACK OF CARD */}
          <div
            className={`absolute inset-0 w-full h-full backface-hidden rotate-y-180 bg-gradient-to-br from-white via-indigo-50/40 to-white dark:from-slate-900 dark:via-indigo-950/30 dark:to-slate-950 border border-indigo-300 dark:border-indigo-500/40 rounded-3xl p-8 flex flex-col justify-between shadow-lg dark:shadow-2xl ${
              isFlipped ? 'pointer-events-auto' : 'pointer-events-none'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold uppercase tracking-wider px-2.5 py-1 rounded-md bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-500/30">
                Meaning / Translation & Breakdown
              </span>

              <div
                className="flex items-center gap-2"
                onClick={(e) => e.stopPropagation()}
              >
                <button
                  type="button"
                  onClick={() => void copySentenceAndMeaning()}
                  title="Copy sentence and meaning (Shortcut: Cmd/Ctrl + C)"
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium border transition ${
                    isCopied
                      ? 'bg-emerald-600 text-white border-emerald-500'
                      : 'bg-white dark:bg-slate-800/90 hover:bg-emerald-50 dark:hover:bg-emerald-600/20 text-emerald-700 dark:text-emerald-300 border-slate-200 dark:border-slate-700 hover:border-emerald-300 dark:hover:border-emerald-500/50'
                  }`}
                >
                  {isCopied ? (
                    <>
                      <Check className="w-4 h-4" />
                      Copied!
                    </>
                  ) : (
                    <>
                      <Copy className="w-4 h-4" />
                      Copy (⌘C)
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => triggerPronunciation(0.95)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium bg-white dark:bg-slate-800/90 hover:bg-indigo-50 dark:hover:bg-indigo-600/30 text-indigo-700 dark:text-indigo-200 border border-slate-200 dark:border-slate-700 hover:border-indigo-300 dark:hover:border-indigo-500/50 transition"
                >
                  <Volume2 className="w-4 h-4" />
                  Replay Audio
                </button>
                {currentCard.targetWord && (
                  <button
                    type="button"
                    onClick={triggerWordOnly}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium bg-white dark:bg-slate-800/90 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 transition"
                  >
                    Speak Word
                  </button>
                )}
                <button
                  type="button"
                  onClick={openEditModal}
                  title="Edit this card"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium bg-white dark:bg-slate-800/90 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 transition"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  Edit
                </button>
              </div>
            </div>

            <div className="my-auto py-4 text-center space-y-4">
              <p className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white leading-snug select-text cursor-text">
                {renderHighlightedSentence(
                  currentCard.targetSentence,
                  currentCard.targetWord
                )}
              </p>

              <div className="w-16 h-0.5 bg-indigo-500/30 mx-auto rounded-full" />

              <p className="text-lg sm:text-xl font-semibold text-emerald-700 dark:text-emerald-300 leading-snug max-w-2xl mx-auto select-text cursor-text">
                {currentCard.translation}
              </p>

              {currentCard.targetWord && (
                <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700 text-xs text-slate-700 dark:text-slate-300 select-text cursor-text">
                  <span>Key Expression:</span>
                  <strong className="text-slate-900 dark:text-white">
                    {currentCard.targetWord}
                  </strong>
                </div>
              )}

              {currentCard.notes && (
                <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 max-w-xl mx-auto bg-white/90 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 rounded-xl px-4 py-2.5 select-text cursor-text">
                  {currentCard.notes}
                </p>
              )}
            </div>

            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 border-t border-slate-200/80 dark:border-slate-800/80 pt-3">
              <span>
                Rate recall below (Keys 1 - 4) ·{' '}
                <kbd className="px-1.5 py-0.5 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 rounded border border-slate-300 dark:border-slate-700">
                  ⌘C
                </kbd>{' '}
                Copy sentence & meaning
              </span>
              <span>SM-2 Ease: {(currentCard.easeFactor * 100).toFixed(0)}%</span>
            </div>
          </div>
        </div>
      </div>

      {/* SM-2 Rating Controls */}
      {!isFlipped ? (
        <div className="flex flex-col items-center gap-3">
          <button
            type="button"
            onClick={handleFlip}
            className="w-full py-4 rounded-2xl bg-indigo-600 hover:bg-indigo-500 text-white font-semibold text-base shadow-lg shadow-indigo-600/25 transition flex items-center justify-center gap-2"
          >
            <RotateCw className="w-5 h-5" />
            Show Answer (Space)
          </button>
          <div className="inline-flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <Keyboard className="w-3.5 h-3.5" />
            <span>Shortcuts:</span>
            <kbd className="px-1.5 py-0.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded text-slate-700 dark:text-slate-300">
              Space
            </kbd>{' '}
            Flip ·{' '}
            <kbd className="px-1.5 py-0.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded text-slate-700 dark:text-slate-300">
              1-4
            </kbd>{' '}
            Rate ·{' '}
            <kbd className="px-1.5 py-0.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded text-slate-700 dark:text-slate-300">
              R
            </kbd>{' '}
            Replay Audio
          </div>
        </div>
      ) : (
        <div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <button
              type="button"
              disabled={isSaving}
              onClick={() => void handleGrade('again')}
              className="group flex flex-col items-center justify-center p-4 rounded-2xl bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/50 dark:hover:bg-rose-900/60 border border-rose-200 dark:border-rose-800/60 hover:border-rose-400 dark:hover:border-rose-500 transition disabled:opacity-50"
            >
              <span className="text-xs font-mono text-rose-600 dark:text-rose-300/90 mb-1">
                {intervalPreviews.again}
              </span>
              <span className="text-base font-bold text-rose-700 dark:text-rose-300 dark:group-hover:text-white">
                Again
              </span>
              <span className="mt-1 text-[11px] px-2 py-0.5 rounded bg-white dark:bg-rose-950/90 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-800/60">
                Key 1
              </span>
            </button>

            <button
              type="button"
              disabled={isSaving}
              onClick={() => void handleGrade('hard')}
              className="group flex flex-col items-center justify-center p-4 rounded-2xl bg-amber-50 hover:bg-amber-100 dark:bg-amber-950/50 dark:hover:bg-amber-900/60 border border-amber-200 dark:border-amber-800/60 hover:border-amber-400 dark:hover:border-amber-500 transition disabled:opacity-50"
            >
              <span className="text-xs font-mono text-amber-600 dark:text-amber-300/90 mb-1">
                {intervalPreviews.hard}
              </span>
              <span className="text-base font-bold text-amber-700 dark:text-amber-300 dark:group-hover:text-white">
                Hard
              </span>
              <span className="mt-1 text-[11px] px-2 py-0.5 rounded bg-white dark:bg-amber-950/90 text-amber-600 dark:text-amber-400 border border-amber-200 dark:border-amber-800/60">
                Key 2
              </span>
            </button>

            <button
              type="button"
              disabled={isSaving}
              onClick={() => void handleGrade('good')}
              className="group flex flex-col items-center justify-center p-4 rounded-2xl bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/50 dark:hover:bg-emerald-900/60 border border-emerald-200 dark:border-emerald-800/60 hover:border-emerald-400 dark:hover:border-emerald-500 transition disabled:opacity-50"
            >
              <span className="text-xs font-mono text-emerald-600 dark:text-emerald-300/90 mb-1">
                {intervalPreviews.good}
              </span>
              <span className="text-base font-bold text-emerald-700 dark:text-emerald-300 dark:group-hover:text-white">
                Good
              </span>
              <span className="mt-1 text-[11px] px-2 py-0.5 rounded bg-white dark:bg-emerald-950/90 text-emerald-600 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800/60">
                Key 3
              </span>
            </button>

            <button
              type="button"
              disabled={isSaving}
              onClick={() => void handleGrade('easy')}
              className="group flex flex-col items-center justify-center p-4 rounded-2xl bg-sky-50 hover:bg-sky-100 dark:bg-sky-950/50 dark:hover:bg-sky-900/60 border border-sky-200 dark:border-sky-800/60 hover:border-sky-400 dark:hover:border-sky-500 transition disabled:opacity-50"
            >
              <span className="text-xs font-mono text-sky-600 dark:text-sky-300/90 mb-1">
                {intervalPreviews.easy}
              </span>
              <span className="text-base font-bold text-sky-700 dark:text-sky-300 dark:group-hover:text-white">
                Easy
              </span>
              <span className="mt-1 text-[11px] px-2 py-0.5 rounded bg-white dark:bg-sky-950/90 text-sky-600 dark:text-sky-400 border border-sky-200 dark:border-sky-800/60">
                Key 4
              </span>
            </button>
          </div>

          <div className="text-center mt-3 text-xs text-slate-500 dark:text-slate-400">
            Session reviews completed:{' '}
            <strong className="text-slate-800 dark:text-slate-200">{completedCount}</strong>
          </div>
        </div>
      )}

      {/* Edit Card Modal */}
      {isEditModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 dark:bg-slate-950/80 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-card-modal-title"
          onClick={() => {
            if (!isSavingEdit) setIsEditModalOpen(false);
          }}
        >
          <div
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl w-full max-w-lg shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-indigo-50 dark:bg-indigo-500/20 border border-indigo-200 dark:border-indigo-500/40 flex items-center justify-center text-indigo-600 dark:text-indigo-400">
                  <Pencil className="w-4 h-4" />
                </div>
                <h2
                  id="edit-card-modal-title"
                  className="text-lg font-bold text-slate-900 dark:text-white"
                >
                  Edit Flashcard
                </h2>
              </div>
              <button
                type="button"
                disabled={isSavingEdit}
                onClick={() => setIsEditModalOpen(false)}
                className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50"
                aria-label="Close edit dialog"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={(e) => void handleSaveEdit(e)} className="p-6 space-y-4">
              {editError && (
                <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-500/40 text-rose-700 dark:text-rose-300 text-xs">
                  {editError}
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-400 mb-1.5">
                  Target Sentence
                </label>
                <textarea
                  rows={2}
                  value={editSentence}
                  onChange={(e) => setEditSentence(e.target.value)}
                  className="w-full rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white outline-none transition"
                  placeholder="Enter target sentence..."
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-400 mb-1.5">
                  Focus Word / Expression
                </label>
                <input
                  type="text"
                  value={editWord}
                  onChange={(e) => setEditWord(e.target.value)}
                  className="w-full rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white outline-none transition"
                  placeholder="Key word or phrase to highlight..."
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-400 mb-1.5">
                  Translation / Meaning
                </label>
                <textarea
                  rows={2}
                  value={editTranslation}
                  onChange={(e) => setEditTranslation(e.target.value)}
                  className="w-full rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white outline-none transition"
                  placeholder="Meaning or translation..."
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-400 mb-1.5">
                  Notes (Optional)
                </label>
                <textarea
                  rows={2}
                  value={editNotes}
                  onChange={(e) => setEditNotes(e.target.value)}
                  className="w-full rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white outline-none transition"
                  placeholder="Grammar tips, context, or pronunciation notes..."
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  disabled={isSavingEdit}
                  onClick={() => setIsEditModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-sm font-medium border border-slate-200 dark:border-slate-700 transition disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSavingEdit}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-semibold shadow-sm transition disabled:opacity-50"
                >
                  <Save className="w-4 h-4" />
                  {isSavingEdit ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
