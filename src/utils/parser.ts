import type { Flashcard, ParsedFlashcardDraft } from '../types/flashcards';
import { createInitialFlashcard, extractDefaultTargetWord } from './sm2';

function splitCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    const next = line[i + 1];

    if (ch === '"') {
      if (inQuotes && next === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

function isLikelyHeaderRow(col1: string, col2: string): boolean {
  const a = col1.toLowerCase().trim();
  const b = col2.toLowerCase().trim();
  const headerKeywordsA = ['sentence', 'target', 'target sentence', 'front', 'phrase', 'spanish', 'french', 'german', 'foreign'];
  const headerKeywordsB = ['translation', 'english', 'meaning', 'back', 'definition'];
  return headerKeywordsA.includes(a) && headerKeywordsB.includes(b);
}

/**
 * Parses multi-line text or CSV/TXT content into structured flashcard drafts.
 * Supports:
 * - "Target Sentence \t Translation [\t Target Word \t Notes]" (TSV)
 * - "Target Sentence | Translation [| Target Word | Notes]" (Pipe)
 * - "Target Sentence - Translation [ - Target Word]" (Dash / En-dash / Em-dash)
 * - "Target Sentence, Translation [, Target Word]" (CSV)
 */
export function parseSentenceInput(rawText: string): ParsedFlashcardDraft[] {
  if (!rawText || !rawText.trim()) return [];

  const lines = rawText
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.length > 0 && !line.startsWith('#'));

  const drafts: ParsedFlashcardDraft[] = [];

  lines.forEach((line, index) => {
    let parts: string[] = [];
    let separatorUsed = '';

    if (line.includes('\t')) {
      parts = line.split('\t').map((p) => p.trim());
      separatorUsed = 'Tab (\\t)';
    } else if (line.includes('|')) {
      parts = line.split('|').map((p) => p.trim());
      separatorUsed = 'Pipe (|)';
    } else if (/\s+[-–—]\s+/.test(line)) {
      parts = line.split(/\s+[-–—]\s+/).map((p) => p.trim());
      separatorUsed = 'Dash (-)';
    } else if (line.includes(',')) {
      const csvParts = splitCsvLine(line);
      if (csvParts.length >= 2) {
        parts = csvParts;
        separatorUsed = 'CSV (,)';
      }
    } else if (line.includes('-')) {
      const dashIdx = line.indexOf('-');
      if (dashIdx > 0 && dashIdx < line.length - 1) {
        parts = [line.slice(0, dashIdx).trim(), line.slice(dashIdx + 1).trim()];
        separatorUsed = 'Dash (-)';
      }
    }

    if (parts.length < 2) return;

    const cleanPart = (val: string): string =>
      val.replace(/^["']|["']$/g, '').trim();

    const targetSentence = cleanPart(parts[0] || '');
    const translation = cleanPart(parts[1] || '');
    const rawTargetWord = parts[2] ? cleanPart(parts[2]) : '';
    const notes = parts[3] ? cleanPart(parts[3]) : '';

    if (!targetSentence || !translation) return;
    if (index === 0 && isLikelyHeaderRow(targetSentence, translation)) return;

    const targetWord =
      rawTargetWord.length > 0
        ? rawTargetWord
        : extractDefaultTargetWord(targetSentence);

    drafts.push({
      id: `draft-${index}-${Math.random().toString(36).slice(2, 7)}`,
      targetSentence,
      targetWord,
      translation,
      notes,
      separatorUsed,
    });
  });

  return drafts;
}

export function convertDraftsToFlashcards(
  drafts: ParsedFlashcardDraft[],
  deckId: string,
  now: Date = new Date()
): Flashcard[] {
  return drafts.map((draft, idx) =>
    createInitialFlashcard({
      id: `card-${now.getTime()}-${idx}-${Math.random().toString(36).slice(2, 7)}`,
      deckId,
      targetSentence: draft.targetSentence,
      targetWord: draft.targetWord,
      translation: draft.translation,
      notes: draft.notes,
      now,
    })
  );
}
