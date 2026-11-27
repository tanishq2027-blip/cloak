import { PIIEntity, PIICategory } from '@/types/pii';
import {
  PrivacyHeatmapResult,
  ReidentificationAnalysisResult,
  ResidualRiskStatus,
  UnifiedPrivacyAssessment,
} from '@/types/audit';

const CONTEXTUAL_CATEGORIES = new Set<PIICategory>([
  'person',
  'address',
  'organization',
  'dob',
  'medical_info',
  'employee_id',
  'passport',
  'family_info',
  'education',
]);

/**
 * Computes the unified Before-vs-After Privacy Assessment.
 * Never marks a document LOW RESIDUAL RISK merely because regex returns 0 matches;
 * accounts for remaining contextual entities and indirect re-identification risk.
 */
export function buildUnifiedPrivacyAssessment(params: {
  originalEntities: PIIEntity[];
  remainingEntities: PIIEntity[];
  heatmapPre: PrivacyHeatmapResult;
  heatmapPost: PrivacyHeatmapResult;
  reidentificationPre: ReidentificationAnalysisResult;
  reidentificationPost: ReidentificationAnalysisResult;
}): UnifiedPrivacyAssessment {
  const {
    originalEntities,
    remainingEntities,
    heatmapPre,
    reidentificationPre,
    reidentificationPost,
  } = params;

  const activeOriginal = originalEntities.filter((e) => !e.excluded);
  const excludedCount = originalEntities.filter((e) => e.excluded).length;

  const remainingDetectablePII = remainingEntities.filter(
    (e) => !CONTEXTUAL_CATEGORIES.has(e.category)
  ).length;
  const remainingContextualFindings = remainingEntities.filter((e) =>
    CONTEXTUAL_CATEGORIES.has(e.category)
  ).length;

  const criticalPre =
    heatmapPre.severityCounts.critical;
  const highRiskSectionsPre = heatmapPre.highRiskSectionIndices.length;

  const classificationReasons: string[] = [];
  let finalStatus: ResidualRiskStatus = 'LOW RESIDUAL RISK';

  if (
    remainingDetectablePII > 0 ||
    reidentificationPost.riskLevel === 'high' ||
    excludedCount > 0 && activeOriginal.length === 0
  ) {
    finalStatus = 'HIGH RESIDUAL RISK';
  } else if (
    remainingContextualFindings > 0 ||
    reidentificationPost.riskLevel === 'moderate' ||
    excludedCount > 0
  ) {
    finalStatus = 'MODERATE RESIDUAL RISK';
  } else {
    finalStatus = 'LOW RESIDUAL RISK';
  }

  if (remainingDetectablePII > 0) {
    classificationReasons.push(
      `${remainingDetectablePII} structured/direct PII item${remainingDetectablePII === 1 ? '' : 's'} remain detectable in the sanitized output.`
    );
  } else {
    classificationReasons.push(
      'Second-pass pattern scan found 0 remaining structured PII (Email, Phone, PAN, Aadhaar, Cards, IPs).'
    );
  }

  if (remainingContextualFindings > 0) {
    classificationReasons.push(
      `${remainingContextualFindings} contextual finding${remainingContextualFindings === 1 ? '' : 's'} (names, locations, orgs, medical, or educational details) remain in sanitized text.`
    );
  }

  if (excludedCount > 0) {
    classificationReasons.push(
      `${excludedCount} detected item${excludedCount === 1 ? ' was' : 's were'} manually excluded from redaction by the user.`
    );
  }

  if (reidentificationPost.combinationCount > 0) {
    classificationReasons.push(
      `Re-identification analyzer detected ${reidentificationPost.combinationCount} surviving indirect attribute combination${reidentificationPost.combinationCount === 1 ? '' : 's'} (${reidentificationPost.riskLevel.toUpperCase()} indirect risk).`
    );
  } else {
    classificationReasons.push(
      'No high-risk quasi-identifier combinations survived sanitization.'
    );
  }

  const redactionRecommendations = Array.from(
    new Set([
      ...reidentificationPost.findings.map((f) => f.recommendation),
      ...heatmapPre.recommendedActions,
    ])
  ).slice(0, 5);

  return {
    originalSummary: {
      totalDetectedEntities: originalEntities.length,
      criticalFindings: criticalPre,
      highRiskSections: highRiskSectionsPre,
      reidentificationIndicators: reidentificationPre.combinationCount,
      overallRiskLevel: heatmapPre.overallRiskLevel,
    },
    sanitizedSummary: {
      entitiesSanitized: activeOriginal.length,
      remainingDetectablePII,
      remainingContextualFindings,
      residualRiskIndicators:
        remainingEntities.length + reidentificationPost.combinationCount,
      reidentificationRiskPost: reidentificationPost.riskLevel,
    },
    finalStatus,
    classificationReasons,
    redactionRecommendations,
  };
}
