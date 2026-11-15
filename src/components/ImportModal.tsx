import React, { useState, useMemo, useRef } from 'react';
import {
  X,
  Upload,
  FileText,
  Plus,
  Trash2,
  CheckCircle2,
  Sparkles,
  FolderPlus,
  Layers,
} from 'lucide-react';
import {
  SUPPORTED_LANGUAGES,
  type Deck,
  type ParsedFlashcardDraft,
} from '../types/flashcards';
import { parseSentenceInput } from '../utils/parser';

interface ImportModalProps {
  isOpen: boolean;
  decks: Deck[];
  defaultDeckId?: string;
  onClose: () => void;
  onSaveImportedCards: (params: {
    mode: 'existing' | 'new';
    existingDeckId: string;
    newDeckName: string;
    newDeckDescription: string;
    newDeckLanguageCode: string;
    drafts: ParsedFlashcardDraft[];
  }) => Promise<void>;
}

const SAMPLE_MULTI_SEPARATOR_TEXT = `¿Dónde puedo comprar un boleto de tren? - Where can I buy a train ticket?
El restaurante abre a las ocho de la noche | The restaurant opens at eight in the evening | abre
Necesito practicar mi pronunciación todos los días\tI need to practice my pronunciation every day\tpronunciación
La biblioteca está al lado del museo - The library is next to the museum`;

export const ImportModal: React.FC<ImportModalProps> = ({
  isOpen,
  decks,
  defaultDeckId,
  onClose,
  onSaveImportedCards,
}) => {
  const [rawText, setRawText] = useState<string>('');
  const [uploadedFileName, setUploadedFileName] = useState<string | null>(null);
  const [deckMode, setDeckMode] = useState<'existing' | 'new'>(
    decks.length > 0 ? 'existing' : 'new'
  );
  const [selectedDeckId, setSelectedDeckId] = useState<string>(
    defaultDeckId || decks[0]?.id || ''
  );
  const [newDeckName, setNewDeckName] = useState<string>('');
  const [newDeckDescription, setNewDeckDescription] = useState<string>('');
  const [newDeckLanguageCode, setNewDeckLanguageCode] = useState<string>('es-ES');
  const [overrides, setOverrides] = useState<Record<string, Partial<ParsedFlashcardDraft>>>({});
  const [removedIds, setRemovedIds] = useState<Set<string>>(new Set());
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const parsedDrafts = useMemo(() => {
    const base = parseSentenceInput(rawText);
    return base
      .filter((item) => !removedIds.has(item.id))
      .map((item) => ({
        ...item,
        ...(overrides[item.id] || {}),
      }));
  }, [rawText, overrides, removedIds]);

  if (!isOpen) return null;

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadedFileName(file.name);
    setErrorMessage(null);

    const reader = new FileReader();
    reader.onload = (event) => {
      const content = typeof event.target?.result === 'string' ? event.target.result : '';
      setRawText((prev) => (prev.trim() ? `${prev.trim()}\n${content.trim()}` : content));
      setRemovedIds(new Set());
      setOverrides({});
    };
    reader.onerror = () => {
      setErrorMessage('Failed to read the selected file.');
    };
    reader.readAsText(file, 'utf-8');
  };

  const handleFieldOverride = (
    id: string,
    field: keyof ParsedFlashcardDraft,
    value: string
  ) => {
    setOverrides((prev) => ({
      ...prev,
      [id]: {
        ...(prev[id] || {}),
        [field]: value,
      },
    }));
  };

  const handleRemoveRow = (id: string) => {
    setRemovedIds((prev) => {
      const next = new Set(prev);
      next.add(id);
      return next;
    });
  };

  const handleSave = async () => {
    setErrorMessage(null);
    if (parsedDrafts.length === 0) {
      setErrorMessage('Please enter or upload at least one valid sentence pair to import.');
      return;
    }

    if (deckMode === 'existing' && !selectedDeckId) {
      setErrorMessage('Please select an existing deck or choose "Create New Deck".');
      return;
    }

    if (deckMode === 'new' && !newDeckName.trim()) {
      setErrorMessage('Please enter a name for the new deck.');
      return;
    }

    try {
      setIsSubmitting(true);
      await onSaveImportedCards({
        mode: deckMode,
        existingDeckId: selectedDeckId || decks[0]?.id || '',
        newDeckName: newDeckName.trim(),
        newDeckDescription:
          newDeckDescription.trim() ||
          `Imported ${parsedDrafts.length} sentences on ${new Date().toLocaleDateString()}`,
        newDeckLanguageCode,
        drafts: parsedDrafts,
      });
      onClose();
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Failed to save imported flashcards.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 dark:bg-slate-950/80 backdrop-blur-sm p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="import-modal-title"
    >
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl w-full max-w-4xl shadow-2xl overflow-hidden my-8 flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-5 border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/90">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-50 dark:bg-indigo-500/20 border border-indigo-200 dark:border-indigo-500/40 flex items-center justify-center text-indigo-600 dark:text-indigo-400">
              <Upload className="w-5 h-5" />
            </div>
            <div>
              <h2 id="import-modal-title" className="text-xl font-bold text-slate-900 dark:text-white">
                Import Sentences
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Upload a <code className="text-indigo-600 dark:text-indigo-300">.csv</code> /{' '}
                <code className="text-indigo-600 dark:text-indigo-300">.txt</code> file or paste lines using{' '}
                <code className="text-indigo-600 dark:text-indigo-300">-</code>,{' '}
                <code className="text-indigo-600 dark:text-indigo-300">|</code>, or{' '}
                <code className="text-indigo-600 dark:text-indigo-300">Tab</code> separators
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="p-6 overflow-y-auto space-y-6 flex-1">
          {errorMessage && (
            <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-700/60 text-rose-700 dark:text-rose-200 text-sm">
              {errorMessage}
            </div>
          )}

          {/* Target Deck Selection */}
          <div className="bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                1. Destination Deck
              </span>

              <div className="inline-flex rounded-xl bg-white dark:bg-slate-900 p-1 border border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setDeckMode('existing')}
                  disabled={decks.length === 0}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition ${
                    deckMode === 'existing'
                      ? 'bg-indigo-600 text-white shadow'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white disabled:opacity-40'
                  }`}
                >
                  <Layers className="w-3.5 h-3.5" />
                  Add to Existing Deck
                </button>
                <button
                  type="button"
                  onClick={() => setDeckMode('new')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition ${
                    deckMode === 'new'
                      ? 'bg-indigo-600 text-white shadow'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <FolderPlus className="w-3.5 h-3.5" />
                  Create New Deck
                </button>
              </div>
            </div>

            {deckMode === 'existing' ? (
              <div>
                <label className="block text-xs text-slate-500 dark:text-slate-400 mb-1.5">
                  Select Existing Deck
                </label>
                <select
                  value={selectedDeckId}
                  onChange={(e) => setSelectedDeckId(e.target.value)}
                  className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500"
                >
                  {decks.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name} ({d.languageName} — {d.languageCode})
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs text-slate-500 dark:text-slate-400 mb-1">
                    New Deck Name *
                  </label>
                  <input
                    type="text"
                    value={newDeckName}
                    onChange={(e) => setNewDeckName(e.target.value)}
                    placeholder="e.g., Spanish Subjunctive Practice"
                    className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl px-3.5 py-2 text-sm text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:border-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-500 dark:text-slate-400 mb-1">
                    Target Language Voice
                  </label>
                  <select
                    value={newDeckLanguageCode}
                    onChange={(e) => setNewDeckLanguageCode(e.target.value)}
                    className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500"
                  >
                    {SUPPORTED_LANGUAGES.map((lang) => (
                      <option key={lang.code} value={lang.code}>
                        {lang.flag} {lang.name} ({lang.code})
                      </option>
                    ))}
                  </select>
                </div>
                <div className="sm:col-span-3">
                  <label className="block text-xs text-slate-500 dark:text-slate-400 mb-1">
                    Deck Description (optional)
                  </label>
                  <input
                    type="text"
                    value={newDeckDescription}
                    onChange={(e) => setNewDeckDescription(e.target.value)}
                    placeholder="Brief description of these sentences..."
                    className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl px-3.5 py-2 text-sm text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:border-indigo-500"
                  />
                </div>
              </div>
            )}
          </div>

          {/* File Upload OR Paste Text Box */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                2. Upload File (.csv / .txt) or Paste Sentences
              </span>

              <div className="flex items-center gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".csv,.txt,.tsv,text/plain,text/csv"
                  onChange={handleFileUpload}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 text-xs font-medium transition"
                >
                  <FileText className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                  {uploadedFileName ? `Uploaded: ${uploadedFileName}` : 'Upload .csv / .txt'}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setRawText(SAMPLE_MULTI_SEPARATOR_TEXT);
                    setRemovedIds(new Set());
                    setOverrides({});
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-500/15 dark:hover:bg-indigo-500/25 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-500/30 text-xs font-medium transition"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  Load Sample Lines
                </button>
              </div>
            </div>

            <textarea
              value={rawText}
              onChange={(e) => {
                setRawText(e.target.value);
                setRemovedIds(new Set());
              }}
              rows={5}
              placeholder={`Paste one card per line using any of these formats:\nTarget Sentence - Meaning / Translation\nTarget Sentence | Meaning / Translation | Focus Word (optional)\nTarget Sentence [TAB] Meaning / Translation`}
              className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 focus:border-indigo-500 rounded-2xl p-4 text-sm text-slate-900 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 font-mono focus:outline-none"
            />
          </div>

          {/* Live Preview Table */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                3. Live Flashcard Preview ({parsedDrafts.length} parsed)
              </span>
              <span className="text-xs text-emerald-600 dark:text-emerald-400 inline-flex items-center gap-1 font-medium">
                <CheckCircle2 className="w-3.5 h-3.5" />
                Auto-initialized with SM-2 (EF 2.5, Interval 0d, Ready Today)
              </span>
            </div>

            {parsedDrafts.length === 0 ? (
              <div className="bg-slate-50 dark:bg-slate-950/60 border border-dashed border-slate-300 dark:border-slate-800 rounded-2xl p-8 text-center text-slate-500 text-sm">
                Paste sentences above or upload a{' '}
                <code className="text-slate-700 dark:text-slate-400">.csv</code> /{' '}
                <code className="text-slate-700 dark:text-slate-400">.txt</code> file to preview parsed flashcards here.
              </div>
            ) : (
              <div className="border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden bg-white dark:bg-slate-950/60">
                <div className="max-h-60 overflow-y-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead className="bg-slate-100 dark:bg-slate-900/90 text-slate-600 dark:text-slate-400 uppercase tracking-wider sticky top-0">
                      <tr>
                        <th className="py-2.5 px-3 border-b border-slate-200 dark:border-slate-800 w-10">
                          #
                        </th>
                        <th className="py-2.5 px-3 border-b border-slate-200 dark:border-slate-800">
                          Target Sentence
                        </th>
                        <th className="py-2.5 px-3 border-b border-slate-200 dark:border-slate-800">
                          Meaning / Translation
                        </th>
                        <th className="py-2.5 px-3 border-b border-slate-200 dark:border-slate-800 w-36">
                          Focus Word
                        </th>
                        <th className="py-2.5 px-3 border-b border-slate-200 dark:border-slate-800 w-24">
                          SM-2 Init
                        </th>
                        <th className="py-2.5 px-3 border-b border-slate-200 dark:border-slate-800 w-12 text-center">
                          Del
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 dark:divide-slate-800/70">
                      {parsedDrafts.map((item, idx) => (
                        <tr key={item.id} className="hover:bg-slate-50 dark:hover:bg-slate-900/50">
                          <td className="py-2 px-3 text-slate-500 font-mono">
                            {idx + 1}
                          </td>
                          <td className="py-2 px-3">
                            <input
                              type="text"
                              value={item.targetSentence}
                              onChange={(e) =>
                                handleFieldOverride(
                                  item.id,
                                  'targetSentence',
                                  e.target.value
                                )
                              }
                              className="w-full bg-transparent border border-transparent hover:border-slate-300 dark:hover:border-slate-700 focus:border-indigo-500 focus:bg-white dark:focus:bg-slate-900 rounded px-2 py-1 text-slate-900 dark:text-slate-100 focus:outline-none"
                            />
                          </td>
                          <td className="py-2 px-3">
                            <input
                              type="text"
                              value={item.translation}
                              onChange={(e) =>
                                handleFieldOverride(
                                  item.id,
                                  'translation',
                                  e.target.value
                                )
                              }
                              className="w-full bg-transparent border border-transparent hover:border-slate-300 dark:hover:border-slate-700 focus:border-indigo-500 focus:bg-white dark:focus:bg-slate-900 rounded px-2 py-1 text-emerald-700 dark:text-emerald-300 focus:outline-none"
                            />
                          </td>
                          <td className="py-2 px-3">
                            <input
                              type="text"
                              value={item.targetWord}
                              onChange={(e) =>
                                handleFieldOverride(
                                  item.id,
                                  'targetWord',
                                  e.target.value
                                )
                              }
                              className="w-full bg-transparent border border-transparent hover:border-slate-300 dark:hover:border-slate-700 focus:border-indigo-500 focus:bg-white dark:focus:bg-slate-900 rounded px-2 py-1 text-indigo-700 dark:text-indigo-300 focus:outline-none"
                            />
                          </td>
                          <td className="py-2 px-3">
                            <span className="inline-block px-2 py-0.5 rounded bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-500/30 text-[11px]">
                              Due Today
                            </span>
                          </td>
                          <td className="py-2 px-3 text-center">
                            <button
                              type="button"
                              onClick={() => handleRemoveRow(item.id)}
                              className="p-1 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 rounded transition"
                              title="Remove row"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between px-6 py-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/90">
          <span className="text-xs text-slate-500 dark:text-slate-400">
            Saves directly to{' '}
            <code className="text-indigo-600 dark:text-indigo-300">data/flashcards-db.json</code>
          </span>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 text-sm font-medium transition"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={isSubmitting || parsedDrafts.length === 0}
              onClick={() => void handleSave()}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 text-white text-sm font-semibold shadow-lg shadow-indigo-600/25 transition"
            >
              <Plus className="w-4 h-4" />
              {isSubmitting
                ? 'Saving to Disk...'
                : `Save to Deck (${parsedDrafts.length})`}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
