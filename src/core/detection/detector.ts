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
import { PIIEntity, DetectionStats, createEmptyCategoryCounts } from '@/types/pii';
import { CustomRule } from '@/types/rules';

export interface DetectionResult {
  entities: PIIEntity[];
  stats: DetectionStats;
}

export interface DetectPIIOptions {
  enableContextual?: boolean;
}

const PATTERN_EXTRACTORS = [
  extractEmailMatches,
  extractPANMatches,
  extractAadhaarMatches,
  extractCreditCardMatches,
  extractPhoneMatches,
  extractIPv4Matches,
  extractIPv6Matches,
];

/** Executes enabled user-defined custom regex rules with zero-width match guards. */
function extractCustomRuleMatches(text: string, customRules: CustomRule[]): RawMatch[] {
  const matches: RawMatch[] = [];

  for (const rule of customRules) {
    if (!rule.enabled) continue;

    try {
      const flags = rule.flags && rule.flags.includes('g') ? rule.flags : `${rule.flags || ''}g`;
      const regex = new RegExp(rule.pattern, flags);
      let match: RegExpExecArray | null;

      while ((match = regex.exec(text)) !== null) {
        const value = match[0];
        if (value.length > 0) {
          matches.push({
            category: 'custom',
            ruleName: rule.name,
            value,
            startIndex: match.index,
            endIndex: match.index + value.length,
            confidence: rule.confidence,
            detectionSource: 'custom',
            reason: rule.description || `Matched custom organization rule '${rule.name}'`,
            validationDetails: { algorithm: 'regex', checksumPassed: true },
          });
        }
        // Prevent infinite loop when a custom pattern matches an empty string
        if (match.index === regex.lastIndex) {
          regex.lastIndex++;
        }
      }
    } catch (err) {
      console.warn(`Failed to execute custom rule '${rule.name}':`, err);
    }
  }

  return matches;
}

/**
 * Runs the full client-side PII detection pipeline:
 * deterministic patterns/checksums, contextual NER, and custom regex rules,
 * followed by overlap resolution and category statistics aggregation.
 */
export function detectPII(
  text: string,
  customRules: CustomRule[] = [],
  options: DetectPIIOptions = { enableContextual: true }
): DetectionResult {
  const startTime = performance.now();
  const rawMatches: RawMatch[] = [];

  for (const extractor of PATTERN_EXTRACTORS) {
    for (const match of extractor(text)) {
      rawMatches.push({ ...match, detectionSource: 'pattern' });
    }
  }

  if (options.enableContextual !== false) {
    rawMatches.push(...extractContextualPII(text));
  }

  if (customRules.length > 0) {
    rawMatches.push(...extractCustomRuleMatches(text, customRules));
  }

  const resolvedEntities = resolveOverlappingSpans(rawMatches);
  const elapsed = performance.now() - startTime;

  const byCategory = createEmptyCategoryCounts();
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
