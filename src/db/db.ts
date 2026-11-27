import { openDB, DBSchema, IDBPDatabase } from 'idb';
import { DocumentHistoryEntry } from './schema';
import { CustomRule } from '@/types/rules';
import { AIActivityLogEntry } from '@/types/ai';

interface CloakDB extends DBSchema {
  history: {
    key: string;
    value: DocumentHistoryEntry;
    indexes: { 'by-timestamp': number };
  };
  rules: {
    key: string;
    value: CustomRule;
    indexes: { 'by-created': number };
  };
  ai_logs: {
    key: string;
    value: AIActivityLogEntry;
    indexes: { 'by-timestamp': number };
  };
  preferences: {
    key: string;
    value: any;
  };
}

const DB_NAME = 'cloak_privacy_db';
const DB_VERSION = 1;

let dbPromise: Promise<IDBPDatabase<CloakDB>> | null = null;

export function getDB(): Promise<IDBPDatabase<CloakDB>> {
  if (!dbPromise) {
    dbPromise = openDB<CloakDB>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        // Document History Store (Metadata only!)
        if (!db.objectStoreNames.contains('history')) {
          const historyStore = db.createObjectStore('history', { keyPath: 'id' });
          historyStore.createIndex('by-timestamp', 'timestamp');
        }

        // Custom Rules Store
        if (!db.objectStoreNames.contains('rules')) {
          const rulesStore = db.createObjectStore('rules', { keyPath: 'id' });
          rulesStore.createIndex('by-created', 'createdAt');
        }

        // AI Activity Logs Store
        if (!db.objectStoreNames.contains('ai_logs')) {
          const aiLogsStore = db.createObjectStore('ai_logs', { keyPath: 'id' });
          aiLogsStore.createIndex('by-timestamp', 'timestamp');
        }

        // User Preferences Store
        if (!db.objectStoreNames.contains('preferences')) {
          db.createObjectStore('preferences');
        }
      },
    });
  }
  return dbPromise;
}
