import { PIICategory, RedactionMode } from '@/types/pii';

export interface DocumentHistoryEntry {
  id: string;
  documentHash: string;
  documentName: string;
  fileSizeBytes: number;
  timestamp: number;
  redactionMode: RedactionMode;
  totalEntitiesDetected: number;
  totalEntitiesSanitized: number;
  leaksRemaining: number;
  verificationStatus: 'passed' | 'failed';
  categories: Record<PIICategory, number>;
  riskScorePre: number;
  riskScorePost: number;
}

export interface UserPreferences {
  theme: 'dark' | 'light';
  defaultRedactionMode: RedactionMode;
  autoCopySanitized: boolean;
  geminiApiKey?: string;
  showConfidenceBadges: boolean;
}

export const DEFAULT_PREFERENCES: UserPreferences = {
  theme: 'dark',
  defaultRedactionMode: 'full_mask',
  autoCopySanitized: false,
  showConfidenceBadges: true,
};
