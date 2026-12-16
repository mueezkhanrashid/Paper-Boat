import * as SQLite from 'expo-sqlite';
import {
  KINDS,
  VESSELS,
  isVesselId,
  type NoteKind,
  type VesselId,
  type VesselMeta,
} from './theme';

export type JournalFilter = 'all' | 'wish' | 'joy' | 'worry' | 'released';

export interface Note {
  id: number;
  kind: NoteKind;
  vessel: VesselId | null;
  title: string;
  body: string;
  created_at: number;
  fulfilled_at: number | null;
  released_at: number | null;
  pinned?: number;
}

export interface Stats {
  active: number;
  total: number;
  wishes: number;
  joys: number;
  worries: number;
  fulfilled: number;
  released: number;
}

export function getNoteVesselId(note: Note): VesselId {
  if (isVesselId(note.vessel)) return note.vessel;
  return KINDS[note.kind]?.defaultVessel ?? 'bottle';
}

export function getNoteVessel(note: Note): VesselMeta {
  const id = getNoteVesselId(note);
  if (note.kind === 'wish' && note.fulfilled_at !== null && id === 'bottle') {
    return VESSELS.lantern;
  }
  return VESSELS[id] ?? VESSELS.bottle;
}

export function getNoteSprite(note: Note) {
  return getNoteVessel(note).sprite;
}

const DB_NAME = 'paperboat.db';
let dbPromise: Promise<SQLite.SQLiteDatabase> | null = null;

function getDb(): Promise<SQLite.SQLiteDatabase> {
  if (!dbPromise) dbPromise = initDb();
  return dbPromise;
}

async function initDb(): Promise<SQLite.SQLiteDatabase> {
  const db = await SQLite.openDatabaseAsync(DB_NAME);

  await db.execAsync(`
    CREATE TABLE IF NOT EXISTS notes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      kind TEXT NOT NULL,
      vessel TEXT,
      title TEXT NOT NULL,
      body TEXT NOT NULL,
      created_at INTEGER NOT NULL,
      fulfilled_at INTEGER,
      released_at INTEGER,
      pinned INTEGER NOT NULL DEFAULT 0
    );
    CREATE TABLE IF NOT EXISTS meta (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );
  `);

  // Safe migrations for existing paperboat.db databases
  const cols = await db.getAllAsync<{ name: string }>('PRAGMA table_info(notes)');
  if (!cols.some((c) => c.name === 'vessel')) {
    await db.execAsync('ALTER TABLE notes ADD COLUMN vessel TEXT');
  }
  if (!cols.some((c) => c.name === 'pinned')) {
    await db.execAsync('ALTER TABLE notes ADD COLUMN pinned INTEGER NOT NULL DEFAULT 0');
  }

  const seeded = await db.getFirstAsync<{ value: string }>(
    'SELECT value FROM meta WHERE key = ?',
    'seeded'
  );

  if (!seeded) {
    const now = Date.now();
    const day = 86_400_000;
    const samples: Omit<Note, 'id'>[] = [
      {
        kind: 'joy',
        vessel: 'teacup',
        title: 'Warm chai after rain',
        body: 'The whole street smelled like wet earth and cardamom right as the afternoon clouds opened up.',
        created_at: now - 1 * day,
        fulfilled_at: null,
        released_at: null,
      },
      {
        kind: 'wish',
        vessel: 'bottle',
        title: 'Learn to swim well',
        body: 'This summer I want to float past the shallow end without glancing back for the edge.',
        created_at: now - 3 * day,
        fulfilled_at: null,
        released_at: null,
      },
      {
        kind: 'worry',
        vessel: 'boat',
        title: 'Tomorrow’s big talk',
        body: 'I practiced enough. Even if I stumble on a line, people are quietly rooting for me.',
        created_at: now - 5 * 3_600_000,
        fulfilled_at: null,
        released_at: null,
      },
      {
        kind: 'joy',
        vessel: 'lantern',
        title: 'Cat napped on my book',
        body: 'Lost my page and twenty minutes, gained the calmest afternoon all week.',
        created_at: now - 5 * day,
        fulfilled_at: null,
        released_at: null,
      },
      {
        kind: 'worry',
        vessel: 'crane',
        title: 'That awkward message',
        body: 'Nobody even remembered it by Tuesday. Letting it drift quietly past the horizon.',
        created_at: now - 7 * day,
        fulfilled_at: null,
        released_at: now - 6 * day,
      },
    ];

    for (const s of samples) {
      await db.runAsync(
        'INSERT INTO notes (kind, vessel, title, body, created_at, fulfilled_at, released_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
        s.kind,
        s.vessel,
        s.title,
        s.body,
        s.created_at,
        s.fulfilled_at,
        s.released_at
      );
    }

    await db.runAsync('INSERT INTO meta (key, value) VALUES (?, ?)', 'seeded', '1');
  }

  return db;
}

export async function listActive(limit = 6, offset = 0): Promise<Note[]> {
  const db = await getDb();
  return db.getAllAsync<Note>(
    'SELECT * FROM notes WHERE released_at IS NULL ORDER BY COALESCE(pinned, 0) DESC, created_at DESC LIMIT ? OFFSET ?',
    limit,
    offset
  );
}

export async function listJournal(
  filter: JournalFilter,
  search = '',
  oldestFirst = false
): Promise<Note[]> {
  const db = await getDb();
  const q = search.trim().toLowerCase();
  const hasQ = q.length > 0;
  const like = `%${q}%`;
  const whereSearch = hasQ ? ' AND (LOWER(title) LIKE ? OR LOWER(body) LIKE ?)' : '';
  const searchArgs = hasQ ? [like, like] : [];
  const dir = oldestFirst ? 'ASC' : 'DESC';

  if (filter === 'released') {
    return db.getAllAsync<Note>(
      `SELECT * FROM notes WHERE released_at IS NOT NULL${whereSearch} ORDER BY released_at ${dir}`,
      ...searchArgs
    );
  }
  if (filter === 'wish' || filter === 'joy' || filter === 'worry') {
    return db.getAllAsync<Note>(
      `SELECT * FROM notes WHERE released_at IS NULL AND kind = ?${whereSearch} ORDER BY COALESCE(pinned, 0) DESC, created_at ${dir}`,
      filter,
      ...searchArgs
    );
  }
  if (hasQ) {
    return db.getAllAsync<Note>(
      `SELECT * FROM notes WHERE LOWER(title) LIKE ? OR LOWER(body) LIKE ? ORDER BY COALESCE(pinned, 0) DESC, created_at ${dir}`,
      like,
      like
    );
  }
  return db.getAllAsync<Note>(
    `SELECT * FROM notes ORDER BY CASE WHEN released_at IS NULL THEN COALESCE(pinned, 0) ELSE 0 END DESC, created_at ${dir}`
  );
}

export async function listAllNotes(): Promise<Note[]> {
  const db = await getDb();
  return db.getAllAsync<Note>('SELECT * FROM notes ORDER BY created_at DESC');
}

export async function getStats(): Promise<Stats> {
  const db = await getDb();
  const row = await db.getFirstAsync<Stats>(`
    SELECT
      COUNT(*) AS total,
      COALESCE(SUM(CASE WHEN released_at IS NULL THEN 1 ELSE 0 END), 0) AS active,
      COALESCE(SUM(CASE WHEN released_at IS NULL AND kind = 'wish' THEN 1 ELSE 0 END), 0) AS wishes,
      COALESCE(SUM(CASE WHEN released_at IS NULL AND kind = 'joy' THEN 1 ELSE 0 END), 0) AS joys,
      COALESCE(SUM(CASE WHEN released_at IS NULL AND kind = 'worry' THEN 1 ELSE 0 END), 0) AS worries,
      COALESCE(SUM(CASE WHEN fulfilled_at IS NOT NULL THEN 1 ELSE 0 END), 0) AS fulfilled,
      COALESCE(SUM(CASE WHEN released_at IS NOT NULL THEN 1 ELSE 0 END), 0) AS released
    FROM notes
  `);
  return row ?? { active: 0, total: 0, wishes: 0, joys: 0, worries: 0, fulfilled: 0, released: 0 };
}

export async function getRandomKeep(excludeId?: number): Promise<Note | null> {
  const db = await getDb();
  const row = await db.getFirstAsync<Note>(
    `SELECT * FROM notes
     WHERE released_at IS NULL AND kind IN ('joy', 'wish') AND id != ?
     ORDER BY RANDOM() LIMIT 1`,
    excludeId ?? -1
  );
  if (row) return row;
  return db.getFirstAsync<Note>(
    `SELECT * FROM notes
     WHERE released_at IS NULL AND kind IN ('joy', 'wish')
     ORDER BY RANDOM() LIMIT 1`
  );
}

export async function addNote(
  kind: NoteKind,
  title: string,
  body: string,
  vessel: VesselId
): Promise<number> {
  const db = await getDb();
  const res = await db.runAsync(
    'INSERT INTO notes (kind, vessel, title, body, created_at, fulfilled_at, released_at) VALUES (?, ?, ?, ?, ?, NULL, NULL)',
    kind,
    vessel,
    title.trim(),
    body.trim(),
    Date.now()
  );
  return res.lastInsertRowId;
}

export async function updateNote(
  id: number,
  title: string,
  body: string,
  kind?: NoteKind
): Promise<Note | null> {
  const db = await getDb();
  if (kind) {
    await db.runAsync(
      'UPDATE notes SET title = ?, body = ?, kind = ?, fulfilled_at = CASE WHEN ? = \'wish\' THEN fulfilled_at ELSE NULL END WHERE id = ?',
      title.trim(),
      body.trim(),
      kind,
      kind,
      id
    );
  } else {
    await db.runAsync('UPDATE notes SET title = ?, body = ? WHERE id = ?', title.trim(), body.trim(), id);
  }
  return db.getFirstAsync<Note>('SELECT * FROM notes WHERE id = ?', id);
}

export async function updateNoteVessel(id: number, vessel: VesselId): Promise<Note | null> {
  const db = await getDb();
  await db.runAsync('UPDATE notes SET vessel = ? WHERE id = ?', vessel, id);
  return db.getFirstAsync<Note>('SELECT * FROM notes WHERE id = ?', id);
}

export async function fulfillWish(id: number): Promise<Note | null> {
  const db = await getDb();
  await db.runAsync('UPDATE notes SET fulfilled_at = ? WHERE id = ?', Date.now(), id);
  return db.getFirstAsync<Note>('SELECT * FROM notes WHERE id = ?', id);
}

export async function releaseWorry(id: number): Promise<void> {
  const db = await getDb();
  await db.runAsync('UPDATE notes SET released_at = ?, pinned = 0 WHERE id = ?', Date.now(), id);
}

export async function unreleaseNote(id: number): Promise<Note | null> {
  const db = await getDb();
  await db.runAsync('UPDATE notes SET released_at = NULL WHERE id = ?', id);
  return db.getFirstAsync<Note>('SELECT * FROM notes WHERE id = ?', id);
}

export async function togglePin(id: number): Promise<Note | null> {
  const db = await getDb();
  await db.runAsync(
    'UPDATE notes SET pinned = CASE WHEN COALESCE(pinned, 0) = 1 THEN 0 ELSE 1 END WHERE id = ? AND released_at IS NULL',
    id
  );
  return db.getFirstAsync<Note>('SELECT * FROM notes WHERE id = ?', id);
}

export async function getPref(key: string): Promise<string | null> {
  const db = await getDb();
  const row = await db.getFirstAsync<{ value: string }>('SELECT value FROM meta WHERE key = ?', key);
  return row?.value ?? null;
}

export async function setPref(key: string, value: string): Promise<void> {
  const db = await getDb();
  await db.runAsync('INSERT OR REPLACE INTO meta (key, value) VALUES (?, ?)', key, value);
}

export async function deleteNote(id: number): Promise<void> {
  const db = await getDb();
  await db.runAsync('DELETE FROM notes WHERE id = ?', id);
}

export async function restoreNote(note: Note): Promise<number> {
  const db = await getDb();
  const res = await db.runAsync(
    'INSERT INTO notes (kind, vessel, title, body, created_at, fulfilled_at, released_at, pinned) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
    note.kind,
    note.vessel,
    note.title,
    note.body,
    note.created_at,
    note.fulfilled_at,
    note.released_at,
    note.pinned ? 1 : 0
  );
  return res.lastInsertRowId;
}

export async function clearReleased(): Promise<number> {
  const db = await getDb();
  const res = await db.runAsync('DELETE FROM notes WHERE released_at IS NOT NULL');
  return res.changes;
}
