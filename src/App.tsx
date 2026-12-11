import React, { useState, useEffect, useCallback } from 'react';
import {
  BookOpenCheck,
  HardDrive,
  RefreshCw,
  AlertCircle,
  CheckCircle2,
  Sun,
  Moon,
  Volume2,
} from 'lucide-react';
import {
  SUPPORTED_LANGUAGES,
  type Deck,
  type Flashcard,
  type FlashcardsDatabase,
  type ParsedFlashcardDraft,
  type RatingGrade,
  type ThemeMode,
} from './types/flashcards';
import { fetchDatabaseFromDisk, saveDatabaseToDisk } from './utils/api';
import {
  isCardDueToday,
  reviewCard,
  updateStudyStatsOnReview,
} from './utils/sm2';
import { convertDraftsToFlashcards } from './utils/parser';
import { Dashboard } from './components/Dashboard';
import { StudySession } from './components/StudySession';
import { ImportModal } from './components/ImportModal';
import { NewDeckModal } from './components/NewDeckModal';
import { DeckCardsModal } from './components/DeckCardsModal';
import { VoiceSettingsModal } from './components/VoiceSettingsModal';

export const App: React.FC = () => {
  const [db, setDb] = useState<FlashcardsDatabase | null>(null);
  const [theme, setTheme] = useState<ThemeMode>('light');
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(null);

  // Active view state
  const [activeStudySession, setActiveStudySession] = useState<{
    deck: Deck | null;
    cards: Flashcard[];
  } | null>(null);

  // Modal states
  const [isImportModalOpen, setIsImportModalOpen] = useState<boolean>(false);
  const [importDefaultDeckId, setImportDefaultDeckId] = useState<string | undefined>(
    undefined
  );
  const [isNewDeckModalOpen, setIsNewDeckModalOpen] = useState<boolean>(false);
  const [inspectedDeckId, setInspectedDeckId] = useState<string | null>(null);
  const [isVoiceModalOpen, setIsVoiceModalOpen] = useState<boolean>(false);

  // Sync Tailwind 'dark' class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [theme]);

  const loadDatabase = useCallback(async () => {
    try {
      setIsLoading(true);
      setError(null);
      const loaded = await fetchDatabaseFromDisk();
      setDb(loaded);
      setTheme(loaded.theme === 'dark' ? 'dark' : 'light');
      setLastSavedAt(loaded.updatedAt);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Failed to load data/flashcards-db.json from server'
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadDatabase();
  }, [loadDatabase]);

  const persistDatabase = useCallback(
    async (nextDb: FlashcardsDatabase): Promise<FlashcardsDatabase> => {
      setIsSaving(true);
      setError(null);
      try {
        const res = await saveDatabaseToDisk(nextDb);
        const syncedDb: FlashcardsDatabase = {
          ...nextDb,
          updatedAt: res.updatedAt || nextDb.updatedAt,
        };
        setDb(syncedDb);
        setLastSavedAt(syncedDb.updatedAt);
        return syncedDb;
      } catch (err) {
        const msg =
          err instanceof Error ? err.message : 'Failed to write to data/flashcards-db.json';
        setError(msg);
        throw err;
      } finally {
        setIsSaving(false);
      }
    },
    []
  );

  // Toggle between White (Light) Theme and Dark Theme & persist to data/flashcards-db.json
  const handleToggleTheme = useCallback(async () => {
    const nextTheme: ThemeMode = theme === 'light' ? 'dark' : 'light';
    setTheme(nextTheme);
    if (!db) return;
    const nextDb: FlashcardsDatabase = {
      ...db,
      theme: nextTheme,
      updatedAt: new Date().toISOString(),
    };
    await persistDatabase(nextDb);
  }, [theme, db, persistDatabase]);

  // Rate card during Study Session & immediately persist to data/flashcards-db.json
  const handleRateCard = useCallback(
    async (cardId: string, grade: RatingGrade): Promise<Flashcard | null> => {
      if (!db) return null;
      const now = new Date();
      let updatedCardResult: Flashcard | null = null;

      const nextCards = db.cards.map((card) => {
        if (card.id !== cardId) return card;
        const reviewed = reviewCard(card, grade, now);
        updatedCardResult = reviewed;
        return reviewed;
      });

      const nextStats = updateStudyStatsOnReview(db.stats, now);
      const nextDb: FlashcardsDatabase = {
        ...db,
        theme,
        updatedAt: now.toISOString(),
        stats: nextStats,
        cards: nextCards,
      };

      await persistDatabase(nextDb);
      return updatedCardResult;
    },
    [db, theme, persistDatabase]
  );

  // Create a new deck & persist to disk
  const handleCreateDeck = useCallback(
    async (params: {
      name: string;
      description: string;
      languageCode: string;
      languageName: string;
    }) => {
      if (!db) return;
      const now = new Date();
      const newDeck: Deck = {
        id: `deck-${now.getTime()}-${Math.random().toString(36).slice(2, 6)}`,
        name: params.name,
        description: params.description,
        languageCode: params.languageCode,
        languageName: params.languageName,
        createdAt: now.toISOString(),
      };

      const nextDb: FlashcardsDatabase = {
        ...db,
        theme,
        updatedAt: now.toISOString(),
        decks: [...db.decks, newDeck],
      };

      await persistDatabase(nextDb);
    },
    [db, theme, persistDatabase]
  );

  // Save imported sentences from ImportModal (to existing deck or newly created deck)
  const handleSaveImportedCards = useCallback(
    async (params: {
      mode: 'existing' | 'new';
      existingDeckId: string;
      newDeckName: string;
      newDeckDescription: string;
      newDeckLanguageCode: string;
      drafts: ParsedFlashcardDraft[];
    }) => {
      if (!db) return;
      const now = new Date();
      let targetDeckId = params.existingDeckId;
      let nextDecks = [...db.decks];

      if (params.mode === 'new') {
        const langObj =
          SUPPORTED_LANGUAGES.find((l) => l.code === params.newDeckLanguageCode) ||
          SUPPORTED_LANGUAGES[0];

        const createdDeck: Deck = {
          id: `deck-${now.getTime()}-${Math.random().toString(36).slice(2, 6)}`,
          name: params.newDeckName,
          description: params.newDeckDescription,
          languageCode: langObj.code,
          languageName: langObj.name,
          createdAt: now.toISOString(),
        };
        targetDeckId = createdDeck.id;
        nextDecks.push(createdDeck);
      }

      const newFlashcards = convertDraftsToFlashcards(
        params.drafts,
        targetDeckId,
        now
      );

      const nextDb: FlashcardsDatabase = {
        ...db,
        theme,
        updatedAt: now.toISOString(),
        decks: nextDecks,
        cards: [...db.cards, ...newFlashcards],
      };

      await persistDatabase(nextDb);
    },
    [db, theme, persistDatabase]
  );

  const handleDeleteDeck = useCallback(
    async (deckId: string) => {
      if (!db) return;
      const nextDb: FlashcardsDatabase = {
        ...db,
        theme,
        updatedAt: new Date().toISOString(),
        decks: db.decks.filter((d) => d.id !== deckId),
        cards: db.cards.filter((c) => c.deckId !== deckId),
      };
      await persistDatabase(nextDb);
    },
    [db, theme, persistDatabase]
  );

  const handleDeleteCard = useCallback(
    async (cardId: string) => {
      if (!db) return;
      const nextDb: FlashcardsDatabase = {
        ...db,
        theme,
        updatedAt: new Date().toISOString(),
        cards: db.cards.filter((c) => c.id !== cardId),
      };
      await persistDatabase(nextDb);
    },
    [db, theme, persistDatabase]
  );

  const handleEditCard = useCallback(
    async (
      cardId: string,
      updates: {
        targetSentence: string;
        targetWord: string;
        translation: string;
        notes: string;
      }
    ): Promise<Flashcard | null> => {
      if (!db) return null;
      let updatedCard: Flashcard | null = null;
      const nextCards = db.cards.map((c) => {
        if (c.id !== cardId) return c;
        updatedCard = {
          ...c,
          targetSentence: updates.targetSentence.trim(),
          targetWord: updates.targetWord.trim(),
          translation: updates.translation.trim(),
          notes: updates.notes.trim(),
        };
        return updatedCard;
      });
      if (!updatedCard) return null;

      const nextDb: FlashcardsDatabase = {
        ...db,
        theme,
        updatedAt: new Date().toISOString(),
        cards: nextCards,
      };
      await persistDatabase(nextDb);
      return updatedCard;
    },
    [db, theme, persistDatabase]
  );

  const handleSelectVoice = useCallback(
    async (languageCode: string, voiceURI: string | null) => {
      if (!db) return;
      const nextPrefs = { ...(db.voicePreferences || {}) };
      if (voiceURI) {
        nextPrefs[languageCode] = voiceURI;
      } else {
        delete nextPrefs[languageCode];
      }

      const nextDb: FlashcardsDatabase = {
        ...db,
        theme,
        voicePreferences: nextPrefs,
        updatedAt: new Date().toISOString(),
      };
      await persistDatabase(nextDb);
    },
    [db, theme, persistDatabase]
  );

  const startStudyDue = (deckId?: string) => {
    if (!db) return;
    const dueCards = db.cards.filter(
      (c) => (!deckId || c.deckId === deckId) && isCardDueToday(c)
    );
    if (dueCards.length === 0) return;
    const targetDeck = deckId
      ? db.decks.find((d) => d.id === deckId) || null
      : null;
    setActiveStudySession({
      deck: targetDeck,
      cards: dueCards,
    });
  };

  const startPracticeAll = (deckId: string) => {
    if (!db) return;
    const deckCards = db.cards.filter((c) => c.deckId === deckId);
    if (deckCards.length === 0) return;
    const targetDeck = db.decks.find((d) => d.id === deckId) || null;
    setActiveStudySession({
      deck: targetDeck,
      cards: deckCards,
    });
  };

  const inspectedDeck = db?.decks.find((d) => d.id === inspectedDeckId) || null;
  const inspectedDeckCards = db
    ? db.cards.filter((c) => c.deckId === inspectedDeckId)
    : [];

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100 flex flex-col transition-colors duration-200">
      {/* Top Navigation Bar */}
      <header className="sticky top-0 z-30 bg-white/85 dark:bg-slate-950/85 backdrop-blur-md border-b border-slate-200 dark:border-slate-800/80 transition-colors">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => setActiveStudySession(null)}
            className="flex items-center gap-3 text-left group"
          >
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-indigo-500 to-cyan-500 flex items-center justify-center text-white shadow-lg shadow-indigo-500/20">
              <BookOpenCheck className="w-5 h-5" />
            </div>
            <div>
              <span className="text-lg font-extrabold tracking-tight text-slate-900 dark:text-white group-hover:text-indigo-600 dark:group-hover:text-indigo-300 transition">
                LingoPulse
              </span>
              <span className="hidden sm:inline-block ml-2 text-xs px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400">
                Offline SM-2
              </span>
            </div>
          </button>

          {/* Voice Settings, Theme Toggle & Disk Persistence Status Badge */}
          <div className="flex items-center gap-2.5">
            {db && (
              <button
                type="button"
                onClick={() => setIsVoiceModalOpen(true)}
                className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-900 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 transition"
                title="Choose and preview pronunciation voices"
              >
                <Volume2 className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                <span className="hidden sm:inline">Voices</span>
              </button>
            )}

            <button
              type="button"
              data-testid="theme-toggle-btn"
              onClick={() => void handleToggleTheme()}
              className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-900 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 transition"
              title={
                theme === 'light'
                  ? 'Currently White Theme — Click to switch to Dark Theme'
                  : 'Currently Dark Theme — Click to switch to White Theme'
              }
            >
              {theme === 'light' ? (
                <>
                  <Sun className="w-4 h-4 text-amber-500" />
                  <span>White Theme</span>
                </>
              ) : (
                <>
                  <Moon className="w-4 h-4 text-indigo-400" />
                  <span>Dark Theme</span>
                </>
              )}
            </button>

            <div
              data-testid="disk-sync-status"
              className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs text-slate-700 dark:text-slate-300"
            >
              <HardDrive className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400 shrink-0" />
              <span className="hidden md:inline text-slate-500 dark:text-slate-400">
                DB:
              </span>
              <code className="text-indigo-700 dark:text-indigo-300 font-mono">
                data/flashcards-db.json
              </code>
              {isSaving ? (
                <span className="text-amber-600 dark:text-amber-400 animate-pulse">
                  Saving...
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-medium">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Synced</span>
                </span>
              )}
            </div>

            <button
              type="button"
              onClick={() => void loadDatabase()}
              title="Reload data/flashcards-db.json from disk"
              className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-900 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white border border-slate-200 dark:border-slate-800 transition"
            >
              <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-8">
        {error && (
          <div className="mb-6 p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-200 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 text-sm">
              <AlertCircle className="w-5 h-5 text-rose-600 dark:text-rose-400 shrink-0" />
              <span>{error}</span>
            </div>
            <button
              type="button"
              onClick={() => void loadDatabase()}
              className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-xs font-medium text-white"
            >
              Retry
            </button>
          </div>
        )}

        {isLoading || !db ? (
          <div className="py-24 text-center space-y-3">
            <RefreshCw className="w-8 h-8 text-indigo-600 dark:text-indigo-400 animate-spin mx-auto" />
            <p className="text-slate-500 dark:text-slate-400 text-sm">
              Reading local database from <code>data/flashcards-db.json</code>...
            </p>
          </div>
        ) : activeStudySession ? (
          <StudySession
            deck={activeStudySession.deck}
            allDecks={db.decks}
            sessionCards={activeStudySession.cards}
            onRateCard={handleRateCard}
            onEditCard={handleEditCard}
            onExit={() => setActiveStudySession(null)}
            lastSavedAt={lastSavedAt}
            isSaving={isSaving}
            voicePreferences={db.voicePreferences || {}}
            onSelectVoice={handleSelectVoice}
            onOpenVoiceSettings={() => setIsVoiceModalOpen(true)}
          />
        ) : (
          <Dashboard
            decks={db.decks}
            cards={db.cards}
            stats={db.stats}
            onStartStudyDue={startStudyDue}
            onStartPracticeAll={startPracticeAll}
            onOpenImportModal={(defaultDeckId) => {
              setImportDefaultDeckId(defaultDeckId);
              setIsImportModalOpen(true);
            }}
            onOpenNewDeckModal={() => setIsNewDeckModalOpen(true)}
            onInspectDeck={(deck) => setInspectedDeckId(deck.id)}
            onDeleteDeck={handleDeleteDeck}
          />
        )}
      </main>

      {/* Modals */}
      {db && (
        <>
          <ImportModal
            isOpen={isImportModalOpen}
            decks={db.decks}
            defaultDeckId={importDefaultDeckId}
            onClose={() => setIsImportModalOpen(false)}
            onSaveImportedCards={handleSaveImportedCards}
          />

          <NewDeckModal
            isOpen={isNewDeckModalOpen}
            onClose={() => setIsNewDeckModalOpen(false)}
            onCreateDeck={handleCreateDeck}
          />

          <DeckCardsModal
            deck={inspectedDeck}
            cards={inspectedDeckCards}
            onClose={() => setInspectedDeckId(null)}
            onDeleteCard={handleDeleteCard}
          />

          <VoiceSettingsModal
            isOpen={isVoiceModalOpen}
            onClose={() => setIsVoiceModalOpen(false)}
            decks={db.decks}
            initialLanguageCode={activeStudySession?.deck?.languageCode}
            voicePreferences={db.voicePreferences || {}}
            onSelectVoice={handleSelectVoice}
          />
        </>
      )}
    </div>
  );
};

export default App;
