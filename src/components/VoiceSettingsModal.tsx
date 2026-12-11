import React, { useState, useEffect, useMemo } from 'react';
import { X, Volume2, Check, Play, Sparkles, Wifi, HardDrive } from 'lucide-react';
import {
  SUPPORTED_LANGUAGES,
  type Deck,
} from '../types/flashcards';
import {
  getVoicesForLanguage,
  subscribeToVoicesChanged,
  speakText,
  stopSpeech,
  isSpeechSupported,
  type VoiceInfo,
} from '../utils/speech';

interface VoiceSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  decks: Deck[];
  initialLanguageCode?: string;
  voicePreferences: Record<string, string>;
  onSelectVoice: (languageCode: string, voiceURI: string | null) => Promise<void>;
}

const SAMPLE_SENTENCES: Record<string, string> = {
  en: 'Hello! This is how I sound when reading your flashcards.',
  es: '¡Hola! Así es como sueno al leer tus tarjetas.',
  fr: 'Bonjour ! Voici comment je sonne en lisant vos cartes.',
  de: 'Hallo! So klinge ich beim Vorlesen deiner Lernkarten.',
  it: 'Ciao! Ecco come suono quando leggo le tue schede.',
  pt: 'Olá! É assim que eu soo ao ler os seus cartões.',
  ja: 'こんにちは！フラッシュカードを読み上げるときの声です。',
  ko: '안녕하세요! 플래시카드를 읽을 때의 목소리입니다.',
  zh: '你好！这是我朗读抽认卡时的声音。',
};

function getSampleSentence(langCode: string): string {
  const base = langCode.toLowerCase().split('-')[0];
  return (
    SAMPLE_SENTENCES[base] ||
    'Hello! This is a voice preview for your flashcards.'
  );
}

export const VoiceSettingsModal: React.FC<VoiceSettingsModalProps> = ({
  isOpen,
  onClose,
  decks,
  initialLanguageCode,
  voicePreferences,
  onSelectVoice,
}) => {
  const languageOptions = useMemo(() => {
    const seen = new Set<string>();
    const options: { code: string; name: string; flag: string; hasDeck: boolean }[] = [];

    for (const d of decks) {
      if (seen.has(d.languageCode)) continue;
      seen.add(d.languageCode);
      const found = SUPPORTED_LANGUAGES.find((l) => l.code === d.languageCode);
      options.push({
        code: d.languageCode,
        name: found?.name || d.languageName,
        flag: found?.flag || '🌐',
        hasDeck: true,
      });
    }

    for (const l of SUPPORTED_LANGUAGES) {
      if (seen.has(l.code)) continue;
      seen.add(l.code);
      options.push({
        code: l.code,
        name: l.name,
        flag: l.flag,
        hasDeck: false,
      });
    }

    return options;
  }, [decks]);

  const [selectedLang, setSelectedLang] = useState<string>(
    initialLanguageCode || languageOptions[0]?.code || 'en-US'
  );
  const [voicesVersion, setVoicesVersion] = useState<number>(0);
  const [previewingURI, setPreviewingURI] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState<boolean>(false);

  useEffect(() => {
    if (isOpen && initialLanguageCode) {
      setSelectedLang(initialLanguageCode);
    }
  }, [isOpen, initialLanguageCode]);

  useEffect(() => {
    const unsubscribe = subscribeToVoicesChanged(() => {
      setVoicesVersion((v) => v + 1);
    });
    return unsubscribe;
  }, []);

  useEffect(() => {
    if (!isOpen) {
      stopSpeech();
      setPreviewingURI(null);
      return;
    }
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  const availableVoices: VoiceInfo[] = useMemo(() => {
    void voicesVersion;
    return getVoicesForLanguage(selectedLang);
  }, [selectedLang, voicesVersion]);

  if (!isOpen) return null;

  const activeVoiceURI = voicePreferences[selectedLang] || '';
  const speechSupported = isSpeechSupported();

  const handlePreview = (voiceURI?: string) => {
    const key = voiceURI || '__auto__';
    setPreviewingURI(key);
    speakText(
      getSampleSentence(selectedLang),
      selectedLang,
      0.95,
      () => setPreviewingURI((curr) => (curr === key ? null : curr)),
      voiceURI
    );
  };

  const handleChoose = async (voiceURI: string | null) => {
    if (isSaving) return;
    try {
      setIsSaving(true);
      await onSelectVoice(selectedLang, voiceURI);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 dark:bg-slate-950/80 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="voice-settings-modal-title"
      onClick={onClose}
    >
      <div
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl w-full max-w-2xl max-h-[85vh] flex flex-col shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-indigo-50 dark:bg-indigo-500/20 border border-indigo-200 dark:border-indigo-500/40 flex items-center justify-center text-indigo-600 dark:text-indigo-400">
              <Volume2 className="w-5 h-5" />
            </div>
            <div>
              <h2
                id="voice-settings-modal-title"
                className="text-lg font-bold text-slate-900 dark:text-white"
              >
                Voice Options
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Choose and preview pronunciation voices for each language
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
            aria-label="Close voice settings"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Language Selector */}
        <div className="px-6 py-3 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40">
          <div className="flex flex-wrap items-center gap-2">
            {languageOptions.map((lang) => {
              const isSelected = lang.code === selectedLang;
              const hasCustom = Boolean(voicePreferences[lang.code]);
              return (
                <button
                  key={lang.code}
                  type="button"
                  onClick={() => {
                    stopSpeech();
                    setPreviewingURI(null);
                    setSelectedLang(lang.code);
                  }}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium border transition ${
                    isSelected
                      ? 'bg-indigo-600 text-white border-indigo-500 shadow-sm'
                      : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:border-indigo-300 dark:hover:border-slate-700'
                  }`}
                >
                  <span>{lang.flag}</span>
                  <span>{lang.name}</span>
                  {hasCustom && (
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        isSelected ? 'bg-cyan-300' : 'bg-indigo-500'
                      }`}
                      title="Custom voice selected"
                    />
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Voices List */}
        <div className="flex-1 overflow-y-auto p-6 space-y-2.5">
          {!speechSupported ? (
            <div className="p-6 text-center rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-sm text-slate-600 dark:text-slate-400">
              Web Speech API is not supported in this browser.
            </div>
          ) : (
            <>
              {/* Auto Option */}
              <div
                onClick={() => void handleChoose(null)}
                className={`flex items-center justify-between gap-3 p-3.5 rounded-2xl border cursor-pointer transition ${
                  !activeVoiceURI
                    ? 'bg-indigo-50/80 dark:bg-indigo-950/40 border-indigo-400 dark:border-indigo-500'
                    : 'bg-white dark:bg-slate-900/60 border-slate-200 dark:border-slate-800 hover:border-indigo-300 dark:hover:border-slate-700'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`w-5 h-5 rounded-full flex items-center justify-center border shrink-0 ${
                      !activeVoiceURI
                        ? 'bg-indigo-600 border-indigo-600 text-white'
                        : 'border-slate-300 dark:border-slate-700'
                    }`}
                  >
                    {!activeVoiceURI && <Check className="w-3 h-3" />}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <Sparkles className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                      <span className="text-sm font-semibold text-slate-900 dark:text-white">
                        Auto (Best Available Voice)
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      Automatically picks the best offline or matching voice for {selectedLang}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handlePreview(undefined);
                  }}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium border transition shrink-0 ${
                    previewingURI === '__auto__'
                      ? 'bg-indigo-600 text-white border-indigo-500 animate-pulse'
                      : 'bg-slate-100 dark:bg-slate-800 hover:bg-indigo-50 dark:hover:bg-indigo-600/30 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700'
                  }`}
                >
                  <Play className="w-3.5 h-3.5" />
                  Test
                </button>
              </div>

              {availableVoices.length === 0 ? (
                <div className="p-6 text-center rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                  No voices found for <strong>{selectedLang}</strong> in this browser yet.
                </div>
              ) : (
                availableVoices.map((voice) => {
                  const isSelected = activeVoiceURI === voice.voiceURI;
                  const isPreviewing = previewingURI === voice.voiceURI;
                  return (
                    <div
                      key={voice.voiceURI}
                      onClick={() => void handleChoose(voice.voiceURI)}
                      className={`flex items-center justify-between gap-3 p-3.5 rounded-2xl border cursor-pointer transition ${
                        isSelected
                          ? 'bg-indigo-50/80 dark:bg-indigo-950/40 border-indigo-400 dark:border-indigo-500'
                          : 'bg-white dark:bg-slate-900/60 border-slate-200 dark:border-slate-800 hover:border-indigo-300 dark:hover:border-slate-700'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className={`w-5 h-5 rounded-full flex items-center justify-center border shrink-0 ${
                            isSelected
                              ? 'bg-indigo-600 border-indigo-600 text-white'
                              : 'border-slate-300 dark:border-slate-700'
                          }`}
                        >
                          {isSelected && <Check className="w-3 h-3" />}
                        </div>
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                            {voice.name}
                          </div>
                          <div className="flex items-center gap-2 mt-1">
                            <span className="text-[11px] font-mono px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                              {voice.lang}
                            </span>
                            {voice.localService ? (
                              <span className="inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/50">
                                <HardDrive className="w-3 h-3" />
                                Offline
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-md bg-sky-50 dark:bg-sky-950/50 text-sky-700 dark:text-sky-300 border border-sky-200 dark:border-sky-800/50">
                                <Wifi className="w-3 h-3" />
                                Online
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handlePreview(voice.voiceURI);
                        }}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium border transition shrink-0 ${
                          isPreviewing
                            ? 'bg-indigo-600 text-white border-indigo-500 animate-pulse'
                            : 'bg-slate-100 dark:bg-slate-800 hover:bg-indigo-50 dark:hover:bg-indigo-600/30 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700'
                        }`}
                      >
                        <Play className="w-3.5 h-3.5" />
                        Test
                      </button>
                    </div>
                  );
                })
              )}
            </>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
          <span>
            {availableVoices.length}{' '}
            {availableVoices.length === 1 ? 'voice' : 'voices'} available for{' '}
            <strong className="text-slate-700 dark:text-slate-200">{selectedLang}</strong>
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-semibold transition"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
