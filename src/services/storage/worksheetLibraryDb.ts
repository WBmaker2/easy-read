import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import {
  DEFAULT_SUPPORT_PROFILE,
  type EasyReadProject,
  type SupportProfile,
} from '../../types/easyRead';
import { DEFAULT_GEMINI_MODEL } from '../gemini/geminiClient';

const DB_NAME = 'easy-read-library-db';
const DB_VERSION = 1;
const STORE_NAME = 'projects';

const API_KEY_STORAGE_KEY = 'easy_read_gemini_api_key';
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

export async function getLibraryProject(id: string): Promise<EasyReadProject | undefined> {
  const db = await getDb();
  return db.get(STORE_NAME, id);
}

export async function deleteLibraryProject(id: string): Promise<void> {
  const db = await getDb();
  await db.delete(STORE_NAME, id);
}

/* ---------------- localStorage helpers (API Key, Model, Preset) ---------------- */

export function loadSavedApiKey(): string {
  try {
    return localStorage.getItem(API_KEY_STORAGE_KEY) ?? '';
  } catch {
    return '';
  }
}

export function saveApiKey(key: string): void {
  try {
    const trimmed = key.trim();
    if (trimmed) {
      localStorage.setItem(API_KEY_STORAGE_KEY, trimmed);
    } else {
      localStorage.removeItem(API_KEY_STORAGE_KEY);
    }
  } catch {
    // ignore quota/private-mode storage errors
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
