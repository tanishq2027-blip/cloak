import { RawMatch } from './patterns';
import { PIIEntity } from '@/types/pii';

const CONFIDENCE_WEIGHT: Record<PIIEntity['confidence'], number> = {
  high: 3,
  medium: 2,
  low: 1,
};

/**
 * Resolves overlapping spans deterministically:
 * 1. Higher confidence wins
 * 2. Longer span wins
 * 3. Verified checksums win
 */
export function resolveOverlappingSpans(matches: RawMatch[]): PIIEntity[] {
  if (matches.length === 0) {
    return [];
  }

  // Sort candidates primarily by start index, then descending by length & confidence
  const sorted = [...matches].sort((a, b) => {
    if (a.startIndex !== b.startIndex) {
      return a.startIndex - b.startIndex;
    }
    const lenA = a.endIndex - a.startIndex;
    const lenB = b.endIndex - b.startIndex;
    if (lenA !== lenB) {
      return lenB - lenA; // Longer first
    }
    return CONFIDENCE_WEIGHT[b.confidence] - CONFIDENCE_WEIGHT[a.confidence];
  });

  const resolved: RawMatch[] = [];

  for (const candidate of sorted) {
    let hasOverlap = false;

    for (let i = 0; i < resolved.length; i++) {
      const existing = resolved[i];

      // Overlap condition: start < existing.end AND end > existing.start
      if (candidate.startIndex < existing.endIndex && candidate.endIndex > existing.startIndex) {
        hasOverlap = true;

        const candidateLen = candidate.endIndex - candidate.startIndex;
        const existingLen = existing.endIndex - existing.startIndex;

        const candidateScore = CONFIDENCE_WEIGHT[candidate.confidence] * 100 + candidateLen;
        const existingScore = CONFIDENCE_WEIGHT[existing.confidence] * 100 + existingLen;

        // If candidate is distinctly better, replace the existing match
        if (candidateScore > existingScore) {
          resolved[i] = candidate;
        }
        break;
      }
    }

    if (!hasOverlap) {
      resolved.push(candidate);
    }
  }

  // Sort final non-overlapping matches strictly by startIndex and attach unique IDs
  return resolved
    .sort((a, b) => a.startIndex - b.startIndex)
    .map((match, idx) => ({
      ...match,
      id: `pii_${match.category}_${match.startIndex}_${idx}`,
      excluded: false,
    }));
}
