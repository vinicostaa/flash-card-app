# LingoPulse

An offline-first spaced repetition flashcard web application for language learning, built with React, TypeScript, Tailwind CSS, and Vite.

## Features

- **SuperMemo-2 (SM-2) Spaced Repetition**: Adaptive review scheduling with `Again`, `Hard`, `Good`, and `Easy` ratings, lapse tracking, daily due counts, and study streaks.
- **Native Text-to-Speech (TTS)**: Built-in pronunciation via the browser's Web Speech API for both full sentences and focus words, with customizable voice settings.
- **Multi-Format Bulk Importer**: Import flashcards from Tab-separated (TSV), Pipe (`|`), Dash (`-`), or CSV text with live preview, automatic header/comment skipping, and focus-word inference.
- **Atomic Local Persistence**: Stores decks, cards, study stats, and theme preferences in `data/flashcards-db.json` via a custom Vite middleware (`GET`/`POST /api/data`) using atomic `.tmp` + `fsync` + `rename` writes.
- **3D Flip Study Mode & Shortcuts**: Smooth 3D card flip animations, text-selection guard (highlighting text won't accidentally flip the card), and full keyboard navigation.
- **Light & Dark Themes**: Toggle between Light and Dark modes with full UI parity.

## Tech Stack

- **Frontend**: React 18, TypeScript 5, Vite 5, Tailwind CSS 3, Lucide Icons
- **Persistence**: Custom Vite Connect middleware (`server/localDbPlugin.ts`) + local JSON (`data/flashcards-db.json`)
- **Testing**: Vitest

## Getting Started

### Prerequisites

- Node.js 18+ and npm

### Installation & Running

```bash
npm install
npm run dev
```

The app runs at `http://localhost:5173`.

### macOS One-Click Launchers

You can also start the background dev server and open the app in Google Chrome using:
- `./start-lingopulse.sh`
- `./start-lingopulse.command` (double-clickable from Finder)
- `LingoPulse.app`

## Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start the Vite development server on port `5173` |
| `npm run build` | Typecheck and build for production |
| `npm run typecheck` | Run TypeScript type checking (`tsc --noEmit`) |
| `npm run preview` | Preview the production build on port `5173` |
| `npm test` | Run unit tests with Vitest |

## Study Session Shortcuts

| Key | Action |
| --- | --- |
| `Space` | Flip card |
| `1` / `2` / `3` / `4` | Rate card (`Again` / `Hard` / `Good` / `Easy`) |
| `R` | Replay pronunciation |
| `Cmd+C` / `Ctrl+C` | Copy sentence and translation (when flipped with no text selected) |

## Project Structure

```text
├── data/
│   └── flashcards-db.json        # Local JSON database (decks, cards, stats, theme)
├── server/
│   └── localDbPlugin.ts          # Vite middleware for atomic GET/POST /api/data
├── src/
│   ├── __tests__/                # Unit tests for SM-2 and sentence parser
│   ├── components/               # Dashboard, StudySession, and modals
│   ├── types/                    # TypeScript interfaces & supported languages
│   ├── utils/                    # SM-2 algorithm, parser, speech, and API helpers
│   ├── App.tsx                   # Root state and persistence handlers
│   └── main.tsx                  # Entry point
├── LingoPulse.app/               # macOS application bundle wrapper
└── vite.config.js                # Vite configuration
```
