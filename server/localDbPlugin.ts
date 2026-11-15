import type { Plugin, Connect } from 'vite';
import type { IncomingMessage, ServerResponse } from 'node:http';
import fs from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import type { FlashcardsDatabase } from '../src/types/flashcards';

export const DB_DIR = path.resolve(process.cwd(), 'data');
export const DB_FILE = path.join(DB_DIR, 'flashcards-db.json');

const DEFAULT_DATABASE: FlashcardsDatabase = {
  version: 1,
  updatedAt: new Date().toISOString(),
  stats: {
    streak: 1,
    lastStudyDate: null,
    totalReviews: 0,
    dailyReviews: {},
  },
  decks: [
    {
      id: 'deck-spanish-core',
      name: 'Essential Spanish Conversations',
      description: 'High-frequency everyday Spanish sentences, travel expressions, and conversational patterns.',
      languageCode: 'es-ES',
      languageName: 'Spanish (Spain)',
      createdAt: new Date().toISOString(),
    },
  ],
  cards: [],
};

async function ensureDatabaseFile(): Promise<void> {
  await fs.mkdir(DB_DIR, { recursive: true });
  if (!existsSync(DB_FILE)) {
    const initialJson = JSON.stringify(DEFAULT_DATABASE, null, 2);
    await atomicWriteJson(DB_FILE, initialJson);
  }
}

export async function atomicWriteJson(filePath: string, content: string): Promise<void> {
  const dir = path.dirname(filePath);
  await fs.mkdir(dir, { recursive: true });
  const tmpFile = `${filePath}.${process.pid}.${Date.now()}.${Math.random().toString(36).slice(2, 8)}.tmp`;
  const fileHandle = await fs.open(tmpFile, 'w');
  try {
    await fileHandle.writeFile(content, 'utf-8');
    await fileHandle.sync();
  } finally {
    await fileHandle.close();
  }
  await fs.rename(tmpFile, filePath);
}

export function localJsonDbPlugin(): Plugin {
  let writeQueue: Promise<void> = Promise.resolve();

  return {
    name: 'local-json-db-middleware',
    configureServer(server) {
      server.middlewares.use(
        '/api/data',
        async (req: IncomingMessage, res: ServerResponse, next: Connect.NextFunction) => {
          try {
            const urlPath = (req.url || '/').split('?')[0];
            if (urlPath !== '/' && urlPath !== '') {
              next();
              return;
            }

            if (req.method === 'GET') {
              await ensureDatabaseFile();
              const raw = await fs.readFile(DB_FILE, 'utf-8');
              res.statusCode = 200;
              res.setHeader('Content-Type', 'application/json; charset=utf-8');
              res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
              res.end(raw);
              return;
            }

            if (req.method === 'POST') {
              const chunks: Buffer[] = [];
              for await (const chunk of req) {
                chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
              }
              const bodyStr = Buffer.concat(chunks).toString('utf-8');
              const parsed = JSON.parse(bodyStr) as FlashcardsDatabase;

              if (
                !parsed ||
                typeof parsed !== 'object' ||
                !Array.isArray(parsed.decks) ||
                !Array.isArray(parsed.cards) ||
                !parsed.stats
              ) {
                res.statusCode = 400;
                res.setHeader('Content-Type', 'application/json; charset=utf-8');
                res.end(JSON.stringify({ error: 'Invalid FlashcardsDatabase schema payload' }));
                return;
              }

              parsed.updatedAt = new Date().toISOString();
              const serialized = JSON.stringify(parsed, null, 2) + '\n';

              const currentWrite = writeQueue.then(async () => {
                await atomicWriteJson(DB_FILE, serialized);
              });
              // Prevent unhandled rejection from poisoning future writes in the queue
              writeQueue = currentWrite.catch(() => {});
              await currentWrite;

              res.statusCode = 200;
              res.setHeader('Content-Type', 'application/json; charset=utf-8');
              res.end(
                JSON.stringify({
                  ok: true,
                  file: 'data/flashcards-db.json',
                  updatedAt: parsed.updatedAt,
                })
              );
              return;
            }

            next();
          } catch (error) {
            const message = error instanceof Error ? error.message : 'Unexpected server error';
            res.statusCode = 500;
            res.setHeader('Content-Type', 'application/json; charset=utf-8');
            res.end(JSON.stringify({ error: message }));
          }
        }
      );
    },
  };
}
