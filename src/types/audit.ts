import { PIICategory, RedactionMode, PIIEntity } from './pii';

export interface CategoryVerification {
  category: PIICategory;
  detectedCount: number;
  sanitizedCount: number;
  leaksRemaining: number;
  status: 'passed' | 'failed';
}

export type RiskLevel = 'critical' | 'high' | 'medium' | 'low';

export type HeatmapCategory =
  | 'identity'
  | 'financial'
  | 'contact'
  | 'location'
  | 'employment'
  | 'personal'
  | 'general';

export interface HeatmapSection {
  sectionIndex: number;
  title: string;
  startOffset: number;
  endOffset: number;
  excerpt: string;
  entityCount: number;
  countsBySeverity: Record<RiskLevel, number>;
  countsByHeatmapCategory: Partial<Record<HeatmapCategory, number>>;
  riskScore: number;
  riskLevel: RiskLevel;
  rationale: string;
  entityIds: string[];
}

export interface PrivacyHeatmapResult {
  overallRiskLevel: RiskLevel;
  overallScore: number;
  scoringFormulaDoc: string;
  severityCounts: Record<RiskLevel, number>;
  categoryCounts: Record<HeatmapCategory, number>;
  sections: HeatmapSection[];
  highRiskSectionIndices: number[];
  recommendedActions: string[];
}

export type ReidentificationFactorType =
  | 'age_location'
  | 'employer_title'
  | 'location_workplace'
  | 'rare_occupation'
  | 'exact_dob'
  | 'unique_event'
  | 'combined_attributes';

export interface ReidentificationRiskFactor {
  id: string;
  factorType: ReidentificationFactorType;
  title: string;
  severity: 'high' | 'medium' | 'low';
  attributesMatched: string[];
  /** Sanitized, non-PII description safe for logging or AI context */
  redactedEvidence: string;
  /** Local preview snippet for on-screen user inspection only */
  localContextSnippet: string;
  startOffset?: number;
  endOffset?: number;
  explanation: string;
  recommendation: string;
}

export interface ReidentificationAnalysisResult {
  riskLevel: 'high' | 'moderate' | 'low';
  combinationCount: number;
  heuristicScore: number;
  findings: ReidentificationRiskFactor[];
  disclaimer: string;
}

export type ResidualRiskStatus =
  | 'LOW RESIDUAL RISK'
  | 'MODERATE RESIDUAL RISK'
  | 'HIGH RESIDUAL RISK';

export interface UnifiedPrivacyAssessment {
  originalSummary: {
    totalDetectedEntities: number;
    criticalFindings: number;
    highRiskSections: number;
    reidentificationIndicators: number;
    overallRiskLevel: RiskLevel;
  };
  sanitizedSummary: {
    entitiesSanitized: number;
    remainingDetectablePII: number;
    remainingContextualFindings: number;
    residualRiskIndicators: number;
    reidentificationRiskPost: 'high' | 'moderate' | 'low';
  };
  finalStatus: ResidualRiskStatus;
  classificationReasons: string[];
  redactionRecommendations: string[];
}

export interface VerificationResult {
  documentId: string;
  documentHash: string;
  timestamp: number;
  redactionMode: RedactionMode;
  totalOriginalEntities: number;
  totalRemainingMatches: number;
  verifiedClean: boolean;
  categories: Record<PIICategory, CategoryVerification>;
  riskScorePre: number; // 0 - 100
  riskScorePost: number; // 0 - 100
  remainingMatches: PIIEntity[];
}

export interface SanitizationResult {
  id: string;
  originalText: string;
  sanitizedText: string;
  entities: PIIEntity[];
  verification: VerificationResult;
  heatmap?: PrivacyHeatmapResult;
  heatmapPost?: PrivacyHeatmapResult;
  reidentificationPre?: ReidentificationAnalysisResult;
  reidentificationPost?: ReidentificationAnalysisResult;
  assessment?: UnifiedPrivacyAssessment;
  processingTimeMs: number;
  redactionMode: RedactionMode;
  fileName?: string;
  fileSizeBytes: number;
  createdAt: number;
}

export interface AuditReportData {
  reportId: string;
  timestamp: number;
  documentName: string;
  fileSizeBytes: number;
  redactionMode: RedactionMode;
  riskAssessment: {
    scorePre: number;
    scorePost: number;
    riskReductionPercent: number;
  };
  entitySummary: {
    totalDetected: number;
    totalSanitized: number;
    totalLeaksRemaining: number;
    byCategory: Record<PIICategory, CategoryVerification>;
  };
  verificationStatus: 'PASSED_CLEAN' | 'WARNING_LEAKS_DETECTED';
  customRulesApplied: string[];
  securityNotice: string;
}
