import { PIICategory, ConfidenceScore } from './pii';

export interface BuiltinRule {
  id: string;
  name: string;
  category: PIICategory;
  description: string;
  enabled: boolean;
}

export interface CustomRule {
  id: string;
  name: string;
  description: string;
  pattern: string; // Regex string e.g. "EMP-\\d{4,6}"
  flags?: string;
  category: 'custom';
  confidence: ConfidenceScore;
  enabled: boolean;
  createdAt: number;
}

export interface RuleValidationResult {
  valid: boolean;
  error?: string;
  isSafeFromReDoS: boolean;
  sampleMatches?: string[];
}
