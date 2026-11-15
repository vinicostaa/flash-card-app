# AGENTS.md

This file provides context, architectural overview, and development guidelines for AI coding agents working in this repository.

## Project Overview

**LingoPulse** (`local-flashcards-app`) is an offline-first spaced repetition flashcard web application for language learning. It combines the **SuperMemo-2 (SM-2)** algorithm, native browser **Web Speech API** pronunciation, a multi-format bulk sentence importer, and atomic local disk persistence (`data/flashcards-db.json`) served via a custom Vite middleware plugin.

## Tech Stack

- **Frontend**: React 18, TypeScript 5 (strict mode), Vite 5
- **Styling**: Tailwind CSS 3 (`darkMode: 'class'`), `lucide-react` icons, custom 3D flip utilities in `src/index.css`
- **Backend / Persistence**: Custom Vite Connect middleware (`server/localDbPlugin.ts`) exposing `GET /api/data` and `POST /api/data`
- **Database**: Local JSON file at `data/flashcards-db.json` (written atomically via temporary file + `fsync` + `rename`)
- **Testing**: Vitest (`src/__tests__/`)

## Common Commands

- **Start development server**:
  ```bash
  npm run dev
  ```
  Runs on `http://localhost:5173` (`strictPort: true`).
- **Typecheck**:
  ```bash
  npm run typecheck
  ```
- **Run unit tests**:
  ```bash
  npm test
  ```
- **Production build**:
  ```bash
  npm run build
  ```
- **macOS Launchers**:
  - `./start-lingopulse.sh`, `./start-lingopulse.command`, and `LingoPulse.app` check if port `5173` is active, start `npm run dev` in the background (logging to `data/server.log`), and open `http://localhost:5173` in Google Chrome.

## Repository Structure

```text
├── data/
│   ├── flashcards-db.json        # Local JSON database (decks, cards, stats, theme)
│   └── server.log                # Background dev server log (created by launcher scripts)
├── server/
│   └── localDbPlugin.ts          # Vite middleware plugin for GET/POST /api/data with atomic writes
├── src/
│   ├── __tests__/
│   │   └── sm2-and-parser.test.ts # Unit tests for SM-2 scheduling and sentence parser
│   ├── components/
│   │   ├── Dashboard.tsx         # Study stats, deck grid, due counts, and deck actions
│   │   ├── StudySession.tsx      # 3D flip card view, SM-2 rating buttons, audio & keyboard shortcuts
│   │   ├── ImportModal.tsx       # Bulk sentence/CSV/TSV/pipe/dash importer with live preview
│   │   ├── NewDeckModal.tsx      # Modal to create a deck with BCP-47 language tag
│   │   └── DeckCardsModal.tsx    # Modal to inspect, search, and delete cards in a deck
│   ├── types/
│   │   └── flashcards.ts         # Core TypeScript interfaces and SUPPORTED_LANGUAGES
│   ├── utils/
│   │   ├── api.ts                # Client fetch helpers (fetchDatabaseFromDisk, saveDatabaseToDisk)
│   │   ├── parser.ts             # Multi-delimiter sentence parser (TSV, Pipe, Dash, CSV)
│   │   ├── sm2.ts                # SM-2 spaced repetition algorithm & study streak logic
│   │   └── speech.ts             # Web Speech API wrapper (sentence + focus word TTS)
│   ├── App.tsx                   # Root state container, theme sync, and disk persistence handlers
│   ├── index.css                 # Tailwind directives, 3D card flip CSS utilities, scrollbars
│   └── main.tsx                  # React DOM entry point
├── LingoPulse.app/               # macOS application bundle wrapper
├── start-lingopulse.command      # Finder double-clickable launcher script
├── start-lingopulse.sh           # Shell launcher script
└── vite.config.js                # Vite config registering localJsonDbPlugin and ignoring **/data/**
```

## Key Architectural Details

### 1. Local Disk Persistence (`server/localDbPlugin.ts` & `src/utils/api.ts`)
- All application state (`decks`, `cards`, `stats`, and `theme`) is stored in `data/flashcards-db.json`.
- Writes to `/api/data` are queued sequentially in memory and written atomically to disk (`atomicWriteJson`) using a `.tmp` file, `fileHandle.sync()`, and `fs.rename()` to prevent corruption.
- `vite.config.js` configures `server.watch.ignored: ['**/data/**']` so saving to `data/flashcards-db.json` does not trigger Vite full-page reloads during study sessions.

### 2. SM-2 Spaced Repetition (`src/utils/sm2.ts`)
- **Grades (`RatingGrade`)**:
  - `again` (Key `1`): Resets `repetitions = 0`, `interval = 0` (re-queued in active session and due immediately), `easeFactor - 0.20` (clamped to minimum `1.3`), increments `lapses`.
  - `hard` (Key `2`): Slower interval growth (`1.2x`), `easeFactor - 0.15` (min `1.3`).
  - `good` (Key `3`): Standard SM-2 progression (`1d` -> `6d` -> `round(interval * easeFactor)`), `easeFactor` unchanged.
  - `easy` (Key `4`): Accelerated progression (`4d` -> `10d` -> `round(interval * easeFactor * 1.3)`), `easeFactor + 0.15`.
- Future due dates are scheduled at `04:00:00` local time (`addDays`) so cards become due at the start of the target day (`isCardDueToday` checks up to `23:59:59.999` local time).
- A card is considered **Mastered** (`isCardMastered`) when `repetitions >= 3` or `interval >= 21`.

### 3. Study Session UX & Shortcuts (`src/components/StudySession.tsx`)
- **Keyboard Shortcuts**:
  - `Space`: Flip card between front (target sentence) and back (translation, key expression, notes).
  - `1`, `2`, `3`, `4`: Grade card (`again`, `hard`, `good`, `easy`). Pressing `1-4` while on the front flips the card first.
  - `R`: Replay sentence and target word pronunciation.
  - `Cmd+C` / `Ctrl+C`: When the card is flipped and no custom text is selected, copies `<targetSentence>\n<translation>` to the clipboard.
- **Text Selection Guard**: Clicking on the card when the user has highlighted/selected text (`window.getSelection()`) does **not** flip the card, allowing users to select words freely.

### 4. Sentence Importer (`src/utils/parser.ts`)
- `parseSentenceInput` parses multi-line text supporting Tab (`\t`), Pipe (`|`), spaced Dash (` - `, ` – `, ` — `), CSV (`,`), or fallback hyphen (`-`).
- Format: `Target Sentence <sep> Translation [<sep> Target Word <sep> Notes]`.
- Automatically skips `#` comment lines and common CSV/TSV header rows, and infers `targetWord` (longest word in the sentence) when omitted.

## Coding Conventions & Agent Guidelines

1. **Preserve User Data**: Do not overwrite or delete `data/flashcards-db.json` with mock data unless explicitly requested by the user.
2. **Persist State via `/api/data`**: Any new persistent state fields should be added to `FlashcardsDatabase` in `src/types/flashcards.ts` and persisted through `persistDatabase` in `src/App.tsx` (do not scatter state across `localStorage`).
3. **Light & Dark Theme Parity**: The app supports both Light (`White Theme`) and Dark (`Dark Theme`) modes toggled via the `<html class="dark">` class. Always provide both light and `dark:` Tailwind classes for backgrounds, borders, and text contrast.
4. **Verify Changes**: After modifying code, always run:
   ```bash
   npm run typecheck && npm test
   ```
   When changing SM-2 math or parser behavior, add or update unit tests in `src/__tests__/sm2-and-parser.test.ts`.
