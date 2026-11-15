import type { FlashcardsDatabase } from '../types/flashcards';

export interface SaveDatabaseResponse {
  ok: boolean;
  file: string;
  updatedAt: string;
}

export async function fetchDatabaseFromDisk(): Promise<FlashcardsDatabase> {
  const response = await fetch('/api/data', {
    method: 'GET',
    headers: {
      Accept: 'application/json',
    },
    cache: 'no-store',
  });

  if (!response.ok) {
    throw new Error(`Failed to load database from /api/data (HTTP ${response.status})`);
  }

  return (await response.json()) as FlashcardsDatabase;
}

export async function saveDatabaseToDisk(
  db: FlashcardsDatabase
): Promise<SaveDatabaseResponse> {
  const response = await fetch('/api/data', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(db),
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => 'Unknown error');
    throw new Error(`Failed to save database to disk (HTTP ${response.status}): ${errText}`);
  }

  return (await response.json()) as SaveDatabaseResponse;
}
