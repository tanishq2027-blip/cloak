import {
  extractEmailMatches,
  extractPANMatches,
  extractAadhaarMatches,
  extractCreditCardMatches,
  extractPhoneMatches,
  extractIPv4Matches,
  extractIPv6Matches,
  RawMatch,
} from './patterns';
import { extractContextualPII } from './context-ner';
import { resolveOverlappingSpans } from './overlap';
import { PIIEntity, DetectionStats, PIICategory } from '@/types/pii';
import { CustomRule } from '@/types/rules';

export interface DetectionResult {
  entities: PIIEntity[];
  stats: DetectionStats;
}

export interface DetectPIIOptions {
  enableContextual?: boolean;
}

export function detectPII(
  text: string,
  customRules: CustomRule[] = [],
  options: DetectPIIOptions = { enableContextual: true }
): DetectionResult {
  const startTime = performance.now();
  const rawMatches: RawMatch[] = [];

  // 1. Mandatory Core Pattern + Checksum Categories
  rawMatches.push(
    ...extractEmailMatches(text).map((m) => ({ ...m, detectionSource: 'pattern' as const })),
    ...extractPANMatches(text).map((m) => ({ ...m, detectionSource: 'pattern' as const })),
    ...extractAadhaarMatches(text).map((m) => ({ ...m, detectionSource: 'pattern' as const })),
    ...extractCreditCardMatches(text).map((m) => ({ ...m, detectionSource: 'pattern' as const })),
    ...extractPhoneMatches(text).map((m) => ({ ...m, detectionSource: 'pattern' as const })),
    ...extractIPv4Matches(text).map((m) => ({ ...m, detectionSource: 'pattern' as const })),
    ...extractIPv6Matches(text).map((m) => ({ ...m, detectionSource: 'pattern' as const }))
  );

  // 2. Context-Aware Local NER & Multi-Language Detection (EN / HI / Hinglish)
  if (options.enableContextual !== false) {
    rawMatches.push(...extractContextualPII(text));
  }

  // 3. Custom User-Defined Rules
  for (const rule of customRules) {
    if (!rule.enabled) continue;

    try {
      const flags = rule.flags && rule.flags.includes('g') ? rule.flags : `${rule.flags || ''}g`;
      const regex = new RegExp(rule.pattern, flags);
      let match: RegExpExecArray | null;

      while ((match = regex.exec(text)) !== null) {
        const val = match[0];
        if (val.length > 0) {
          rawMatches.push({
            category: 'custom',
            ruleName: rule.name,
            value: val,
            startIndex: match.index,
            endIndex: match.index + val.length,
            confidence: rule.confidence,
            detectionSource: 'custom',
            reason: rule.description || `Matched custom organization rule '${rule.name}'`,
            validationDetails: { algorithm: 'regex', checksumPassed: true },
          });
        }
        if (match.index === regex.lastIndex) {
          regex.lastIndex++;
        }
      }
    } catch (e) {
      console.warn(`Failed to execute custom rule '${rule.name}':`, e);
    }
  }

  // 4. Resolve overlapping spans (verified pattern / higher confidence / longest span wins)
  const resolvedEntities = resolveOverlappingSpans(rawMatches);
  const elapsed = performance.now() - startTime;

  // 5. Compute comprehensive stats
  const byCategory: Record<PIICategory, number> = {
    email: 0,
    phone: 0,
    ipv4: 0,
    ipv6: 0,
    pan: 0,
    aadhaar: 0,
    credit_card: 0,
    person: 0,
    address: 0,
    organization: 0,
    dob: 0,
    medical_info: 0,
    employee_id: 0,
    passport: 0,
    family_info: 0,
    education: 0,
    custom: 0,
  };

  const byConfidence: DetectionStats['byConfidence'] = {
    high: 0,
    medium: 0,
    low: 0,
  };

  for (const entity of resolvedEntities) {
    byCategory[entity.category] = (byCategory[entity.category] || 0) + 1;
    byConfidence[entity.confidence] = (byConfidence[entity.confidence] || 0) + 1;
  }

  return {
    entities: resolvedEntities,
    stats: {
      totalEntities: resolvedEntities.length,
      byCategory,
      byConfidence,
      processingTimeMs: elapsed,
    },
  };
}
