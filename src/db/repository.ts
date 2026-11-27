import { getDB } from './db';
import { DocumentHistoryEntry, UserPreferences, DEFAULT_PREFERENCES } from './schema';
import { CustomRule } from '@/types/rules';
import { AIActivityLogEntry } from '@/types/ai';

export async function saveDocumentHistory(entry: DocumentHistoryEntry): Promise<void> {
  const db = await getDB();
  await db.put('history', entry);
}

export async function getAllDocumentHistory(): Promise<DocumentHistoryEntry[]> {
  const db = await getDB();
  const list = await db.getAllFromIndex('history', 'by-timestamp');
  return list.reverse(); // Most recent first
}

export async function clearDocumentHistory(): Promise<void> {
  const db = await getDB();
  await db.clear('history');
}

export async function saveCustomRule(rule: CustomRule): Promise<void> {
  const db = await getDB();
  await db.put('rules', rule);
}

export async function deleteCustomRule(ruleId: string): Promise<void> {
  const db = await getDB();
  await db.delete('rules', ruleId);
}

export async function getAllCustomRules(): Promise<CustomRule[]> {
  const db = await getDB();
  return db.getAllFromIndex('rules', 'by-created');
}

export async function saveAILog(entry: AIActivityLogEntry): Promise<void> {
  const db = await getDB();
  await db.put('ai_logs', entry);
}

export async function getAllAILogs(): Promise<AIActivityLogEntry[]> {
  const db = await getDB();
  const logs = await db.getAllFromIndex('ai_logs', 'by-timestamp');
  return logs.reverse();
}

export async function getPreferences(): Promise<UserPreferences> {
  const db = await getDB();
  const stored = await db.get('preferences', 'user_prefs');
  return { ...DEFAULT_PREFERENCES, ...stored };
}

export async function savePreferences(prefs: Partial<UserPreferences>): Promise<UserPreferences> {
  const db = await getDB();
  const current = await getPreferences();
  const updated = { ...current, ...prefs };
  await db.put('preferences', updated, 'user_prefs');
  return updated;
}
