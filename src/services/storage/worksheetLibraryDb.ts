import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import { easyReadProjectFileSchema } from '../../schemas/easyReadSchemas';
import {
  DEFAULT_SUPPORT_PROFILE,
  type EasyReadProject,
  type SupportProfile,
} from '../../types/easyRead';
import { DEFAULT_GEMINI_MODEL } from '../gemini/geminiClient';
import { triggerBlobDownload } from '../hwpx/easyReadHwpxBuilder';
import { sanitizeFileName } from '../hwpx/xmlEscape';

const DB_NAME = 'easy-read-library-db';
const DB_VERSION = 1;
const STORE_NAME = 'projects';

const API_KEY_STORAGE_KEY = 'easy_read_gemini_api_key';
const SESSION_ONLY_FLAG_KEY = 'easy_read_session_only_key';
const MODEL_STORAGE_KEY = 'easy_read_gemini_model';
const PROFILE_STORAGE_KEY = 'easy_read_support_profile';

interface EasyReadDbSchema extends DBSchema {
  projects: {
    key: string;
    value: EasyReadProject;
    indexes: { 'by-updatedAt': string };
  };
}

let dbPromise: Promise<IDBPDatabase<EasyReadDbSchema>> | null = null;

function getDb(): Promise<IDBPDatabase<EasyReadDbSchema>> {
  if (!dbPromise) {
    dbPromise = openDB<EasyReadDbSchema>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          const store = db.createObjectStore(STORE_NAME, { keyPath: 'id' });
          store.createIndex('by-updatedAt', 'updatedAt');
        }
      },
    });
  }
  return dbPromise;
}

export async function saveProjectToLibrary(project: EasyReadProject): Promise<void> {
  const db = await getDb();
  const updated: EasyReadProject = {
    ...project,
    updatedAt: new Date().toISOString(),
  };
  await db.put(STORE_NAME, updated);
}

export async function listLibraryProjects(): Promise<EasyReadProject[]> {
  const db = await getDb();
  const all = await db.getAllFromIndex(STORE_NAME, 'by-updatedAt');
  return all.reverse();
}

export async function deleteLibraryProject(id: string): Promise<void> {
  const db = await getDb();
  await db.delete(STORE_NAME, id);
}

/* ---------------- `.easyread.json` backup / share helpers ---------------- */

export function exportProjectAsJsonFile(project: EasyReadProject): void {
  const payload = JSON.stringify(project, null, 2);
  const blob = new Blob([payload], { type: 'application/json;charset=utf-8' });
  const name = sanitizeFileName(project.diagnosis.documentTitle);
  triggerBlobDownload(blob, `${name}.easyread.json`);
}

export async function parseImportedProjectJson(file: File): Promise<EasyReadProject> {
  const text = await file.text();
  const parsedJson: unknown = JSON.parse(text);
  const validated = easyReadProjectFileSchema.parse(parsedJson);
  const now = new Date().toISOString();
  return {
    ...(validated as unknown as EasyReadProject),
    id: `er-imp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    isDemo: false,
    updatedAt: now,
  };
}

/* ---------------- Storage helpers (API Key w/ Session-only mode) ---------------- */

export function loadSessionOnlyKeyMode(): boolean {
  try {
    return localStorage.getItem(SESSION_ONLY_FLAG_KEY) === 'true';
  } catch {
    return false;
  }
}

export function loadSavedApiKey(): string {
  try {
    const sessionKey = sessionStorage.getItem(API_KEY_STORAGE_KEY);
    if (sessionKey) return sessionKey;
    return localStorage.getItem(API_KEY_STORAGE_KEY) ?? '';
  } catch {
    return '';
  }
}

export function saveApiKey(key: string, sessionOnly = false): void {
  try {
    const trimmed = key.trim();
    localStorage.setItem(SESSION_ONLY_FLAG_KEY, sessionOnly ? 'true' : 'false');
    if (!trimmed) {
      localStorage.removeItem(API_KEY_STORAGE_KEY);
      sessionStorage.removeItem(API_KEY_STORAGE_KEY);
      return;
    }
    if (sessionOnly) {
      sessionStorage.setItem(API_KEY_STORAGE_KEY, trimmed);
      localStorage.removeItem(API_KEY_STORAGE_KEY);
    } else {
      localStorage.setItem(API_KEY_STORAGE_KEY, trimmed);
      sessionStorage.removeItem(API_KEY_STORAGE_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

export function loadSavedModel(): string {
  try {
    return localStorage.getItem(MODEL_STORAGE_KEY) || DEFAULT_GEMINI_MODEL;
  } catch {
    return DEFAULT_GEMINI_MODEL;
  }
}

export function saveModel(model: string): void {
  try {
    localStorage.setItem(MODEL_STORAGE_KEY, model);
  } catch {
    // ignore
  }
}

export function loadSavedSupportProfile(): SupportProfile {
  try {
    const raw = localStorage.getItem(PROFILE_STORAGE_KEY);
    if (!raw) return DEFAULT_SUPPORT_PROFILE;
    const parsed = JSON.parse(raw) as Partial<SupportProfile>;
    return { ...DEFAULT_SUPPORT_PROFILE, ...parsed };
  } catch {
    return DEFAULT_SUPPORT_PROFILE;
  }
}

export function saveSupportProfile(profile: SupportProfile): void {
  try {
    localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(profile));
  } catch {
    // ignore
  }
}
