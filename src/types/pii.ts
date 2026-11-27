export type PIICategory =
  | 'email'
  | 'phone'
  | 'ipv4'
  | 'ipv6'
  | 'pan'
  | 'aadhaar'
  | 'credit_card'
  | 'person'
  | 'address'
  | 'organization'
  | 'dob'
  | 'medical_info'
  | 'employee_id'
  | 'passport'
  | 'family_info'
  | 'education'
  | 'custom';

export type ConfidenceScore = 'high' | 'medium' | 'low';

export type RedactionMode = 'full_mask' | 'partial_mask' | 'pseudonymize';

export type DetectionSource = 'pattern' | 'context_ner' | 'custom';

export interface PIIEntity {
  id: string;
  category: PIICategory;
  ruleName: string;
  value: string;
  startIndex: number;
  endIndex: number;
  confidence: ConfidenceScore;
  reason: string;
  detectionSource?: DetectionSource;
  languageHint?: 'en' | 'hi' | 'hinglish';
  needsReview?: boolean;
  validationDetails?: {
    algorithm?:
      | 'luhn'
      | 'verhoeff'
      | 'pan_structure'
      | 'ipv4_range'
      | 'ipv6_structure'
      | 'rfc_email'
      | 'phone_format'
      | 'context_ner'
      | 'keyword_context'
      | 'regex';
    checksumPassed?: boolean;
    entityTypeHint?: string;
  };
  replacement?: string;
  excluded?: boolean;
}

export interface DetectionStats {
  totalEntities: number;
  byCategory: Record<PIICategory, number>;
  byConfidence: Record<ConfidenceScore, number>;
  processingTimeMs: number;
}
