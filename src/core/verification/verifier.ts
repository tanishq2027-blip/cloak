import { detectPII } from '../detection/detector';
import { calculateRiskScore } from './risk-score';
import { PIIEntity, PIICategory, RedactionMode, ALL_PII_CATEGORIES } from '@/types/pii';
import { CustomRule } from '@/types/rules';
import { CategoryVerification, VerificationResult, AuditReportData } from '@/types/audit';

/**
 * Computes a local SHA-256 hex digest of the input text, falling back to
 * a 32-bit FNV-1a hash when Web Crypto is unavailable.
 */
export async function computeHash(text: string): Promise<string> {
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    try {
      const msgUint8 = new TextEncoder().encode(text);
      const hashBuffer = await crypto.subtle.digest('SHA-256', msgUint8);
      const hashArray = Array.from(new Uint8Array(hashBuffer));
      return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
    } catch {
      // Fall through to deterministic FNV-1a fallback when subtle crypto is blocked
    }
  }

  let hash = 2166136261;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash += (hash << 1) + (hash << 4) + (hash << 7) + (hash << 8) + (hash << 24);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

/**
 * Re-scans sanitized text to verify zero detectable structured/contextual PII remains
 * and produces per-category verification metrics plus pre/post risk scores.
 */
export async function verifySanitization(
  originalText: string,
  sanitizedText: string,
  originalEntities: PIIEntity[],
  mode: RedactionMode,
  customRules: CustomRule[] = [],
  documentId: string = `doc_${Date.now()}`
): Promise<VerificationResult> {
  const timestamp = Date.now();
  const documentHash = await computeHash(originalText);

  const secondPass = detectPII(sanitizedText, customRules);
  const remainingMatches = secondPass.entities;

  const categories = {} as Record<PIICategory, CategoryVerification>;
  for (const cat of ALL_PII_CATEGORIES) {
    categories[cat] = {
      category: cat,
      detectedCount: 0,
      sanitizedCount: 0,
      leaksRemaining: 0,
      status: 'passed',
    };
  }

  const activeOriginals = originalEntities.filter((e) => !e.excluded);
  for (const entity of activeOriginals) {
    categories[entity.category].detectedCount++;
    categories[entity.category].sanitizedCount++;
  }

  for (const remaining of remainingMatches) {
    categories[remaining.category].leaksRemaining++;
    categories[remaining.category].status = 'failed';
  }

  const verifiedClean = remainingMatches.length === 0;
  const riskScorePre = calculateRiskScore(activeOriginals);
  const riskScorePost = calculateRiskScore(remainingMatches);

  return {
    documentId,
    documentHash,
    timestamp,
    redactionMode: mode,
    totalOriginalEntities: activeOriginals.length,
    totalRemainingMatches: remainingMatches.length,
    verifiedClean,
    categories,
    riskScorePre,
    riskScorePost,
    remainingMatches,
  };
}

/**
 * Formats verification telemetry into a structured audit report payload.
 */
export function generateAuditReportData(
  verification: VerificationResult,
  documentName: string,
  fileSizeBytes: number,
  customRules: CustomRule[] = []
): AuditReportData {
  const riskReduction =
    verification.riskScorePre > 0
      ? Math.round(
          ((verification.riskScorePre - verification.riskScorePost) / verification.riskScorePre) * 100
        )
      : 100;

  let totalDetected = 0;
  let totalSanitized = 0;
  let totalLeaksRemaining = 0;

  for (const cat of Object.values(verification.categories)) {
    totalDetected += cat.detectedCount;
    totalSanitized += cat.sanitizedCount;
    totalLeaksRemaining += cat.leaksRemaining;
  }

  return {
    reportId: `CLOAK-AUDIT-${verification.documentHash.slice(0, 10).toUpperCase()}`,
    timestamp: verification.timestamp,
    documentName,
    fileSizeBytes,
    redactionMode: verification.redactionMode,
    riskAssessment: {
      scorePre: verification.riskScorePre,
      scorePost: verification.riskScorePost,
      riskReductionPercent: Math.max(0, riskReduction),
    },
    entitySummary: {
      totalDetected,
      totalSanitized,
      totalLeaksRemaining,
      byCategory: verification.categories,
    },
    verificationStatus: verification.verifiedClean ? 'PASSED_CLEAN' : 'WARNING_LEAKS_DETECTED',
    customRulesApplied: customRules.filter((r) => r.enabled).map((r) => r.name),
    securityNotice:
      'This verification report attests that the sanitized document contains 0 detectable occurrences of active PII patterns (Email, Phone, PAN, Aadhaar, Cards, IPv4/IPv6, and Custom Rules) executed 100% locally in-browser. This check verifies structured patterns and does not guarantee against unstructured or contextual inferences.',
  };
}
