import { PIIEntity, PIICategory } from '@/types/pii';
import {
  HeatmapCategory,
  HeatmapSection,
  PrivacyHeatmapResult,
  RiskLevel,
} from '@/types/audit';

export const HEATMAP_SCORING_FORMULA_DOC =
  'Deterministic Score = Σ(Severity Weight × Confidence Factor) + Co-occurrence Bonus (+3 per additional sensitive category in section). Weights: Critical=10, High=6, Medium=3, Low=1.';

const CATEGORY_MAP: Record<PIICategory, { heatmapCategory: HeatmapCategory; severity: RiskLevel }> = {
  pan: { heatmapCategory: 'identity', severity: 'critical' },
  aadhaar: { heatmapCategory: 'identity', severity: 'critical' },
  person: { heatmapCategory: 'identity', severity: 'critical' },
  passport: { heatmapCategory: 'identity', severity: 'critical' },
  family_info: { heatmapCategory: 'identity', severity: 'critical' },
  credit_card: { heatmapCategory: 'financial', severity: 'critical' },
  email: { heatmapCategory: 'contact', severity: 'high' },
  phone: { heatmapCategory: 'contact', severity: 'high' },
  address: { heatmapCategory: 'location', severity: 'high' },
  ipv4: { heatmapCategory: 'location', severity: 'high' },
  ipv6: { heatmapCategory: 'location', severity: 'high' },
  employee_id: { heatmapCategory: 'employment', severity: 'medium' },
  organization: { heatmapCategory: 'employment', severity: 'medium' },
  dob: { heatmapCategory: 'personal', severity: 'medium' },
  medical_info: { heatmapCategory: 'personal', severity: 'medium' },
  education: { heatmapCategory: 'personal', severity: 'medium' },
  custom: { heatmapCategory: 'general', severity: 'low' },
};

const SEVERITY_WEIGHT: Record<RiskLevel, number> = {
  critical: 10,
  high: 6,
  medium: 3,
  low: 1,
};

export function mapEntityToHeatmapMeta(entity: PIIEntity): {
  heatmapCategory: HeatmapCategory;
  severity: RiskLevel;
} {
  if (entity.category === 'custom' && entity.confidence === 'high') {
    return { heatmapCategory: 'general', severity: 'medium' };
  }
  return CATEGORY_MAP[entity.category] || { heatmapCategory: 'general', severity: 'low' };
}

interface TextSegment {
  title: string;
  startOffset: number;
  endOffset: number;
  text: string;
}

/**
 * Splits a document into logical sections by headings, blank-line paragraphs, or bounded line blocks.
 */
export function splitDocumentIntoSections(text: string): TextSegment[] {
  if (!text.trim()) return [];

  const lines = text.split('\n');
  const rawBlocks: { title?: string; start: number; end: number }[] = [];

  let offset = 0;
  let currentStart = 0;
  let currentTitle: string | undefined;
  let currentLineCount = 0;
  let justHeading = false;

  const isHeadingLine = (line: string) => {
    const trimmed = line.trim();
    if (!trimmed) return false;
    if (/^#{1,4}\s+/.test(trimmed)) return true;
    if (/^\d+\.\s+[A-Z0-9][A-Z0-9\s&/-]{3,}$/.test(trimmed)) return true;
    if (/^[A-Z][A-Z0-9\s&/-]{6,60}$/.test(trimmed) && !trimmed.includes(':')) return true;
    return false;
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const lineLenWithNewline = line.length + (i < lines.length - 1 ? 1 : 0);
    const trimmed = line.trim();

    if (isHeadingLine(line) && offset > currentStart && currentLineCount > 0) {
      rawBlocks.push({
        title: currentTitle,
        start: currentStart,
        end: offset,
      });
      currentStart = offset;
      currentTitle = trimmed.replace(/^#+\s*/, '').slice(0, 48);
      currentLineCount = 1;
      justHeading = true;
    } else if (trimmed === '' && currentLineCount >= 1 && !justHeading) {
      rawBlocks.push({
        title: currentTitle,
        start: currentStart,
        end: offset,
      });
      currentStart = offset + lineLenWithNewline;
      currentTitle = undefined;
      currentLineCount = 0;
      justHeading = false;
    } else {
      if (!currentTitle && trimmed && isHeadingLine(line)) {
        currentTitle = trimmed.replace(/^#+\s*/, '').slice(0, 48);
        justHeading = true;
      } else if (trimmed) {
        justHeading = false;
      }
      if (trimmed || currentLineCount > 0) {
        currentLineCount++;
      }
      if (currentLineCount >= 10) {
        rawBlocks.push({
          title: currentTitle,
          start: currentStart,
          end: offset + lineLenWithNewline,
        });
        currentStart = offset + lineLenWithNewline;
        currentTitle = undefined;
        currentLineCount = 0;
        justHeading = false;
      }
    }

    offset += lineLenWithNewline;
  }

  if (currentStart < text.length) {
    const tail = text.slice(currentStart).trim();
    if (tail.length > 0) {
      rawBlocks.push({
        title: currentTitle,
        start: currentStart,
        end: text.length,
      });
    }
  }

  if (rawBlocks.length === 0) {
    return [
      {
        title: 'Section 1',
        startOffset: 0,
        endOffset: text.length,
        text,
      },
    ];
  }

  return rawBlocks.map((b, idx) => {
    const slice = text.slice(b.start, b.end);
    const firstNonEmpty = slice
      .split('\n')
      .map((l) => l.trim())
      .find((l) => l.length > 0 && !/^[=\-]{4,}$/.test(l));
    const derivedTitle =
      b.title ||
      (firstNonEmpty ? firstNonEmpty.slice(0, 42) + (firstNonEmpty.length > 42 ? '…' : '') : `Section ${idx + 1}`);
    return {
      title: derivedTitle,
      startOffset: b.start,
      endOffset: b.end,
      text: slice,
    };
  });
}

function classifyScore(counts: Record<RiskLevel, number>, score: number): RiskLevel {
  if (counts.critical >= 1 || score >= 18) return 'critical';
  if (counts.high >= 1 || score >= 9) return 'high';
  if (counts.medium >= 1 || score >= 3) return 'medium';
  return 'low';
}

/**
 * Computes a deterministic, explainable Privacy Risk Heatmap for a document and its active entities.
 */
export function generatePrivacyHeatmap(
  text: string,
  entities: PIIEntity[]
): PrivacyHeatmapResult {
  const activeEntities = entities.filter((e) => !e.excluded);
  const segments = splitDocumentIntoSections(text);

  const totalSeverityCounts: Record<RiskLevel, number> = {
    critical: 0,
    high: 0,
    medium: 0,
    low: 0,
  };

  const totalCategoryCounts: Record<HeatmapCategory, number> = {
    identity: 0,
    financial: 0,
    contact: 0,
    location: 0,
    employment: 0,
    personal: 0,
    general: 0,
  };

  const sections: HeatmapSection[] = segments.map((seg, idx) => {
    const segEntities = activeEntities.filter(
      (e) => e.startIndex < seg.endOffset && e.endIndex > seg.startOffset
    );

    const countsBySeverity: Record<RiskLevel, number> = {
      critical: 0,
      high: 0,
      medium: 0,
      low: 0,
    };
    const countsByHeatmapCategory: Partial<Record<HeatmapCategory, number>> = {};
    const distinctCategories = new Set<HeatmapCategory>();
    let baseScore = 0;

    for (const ent of segEntities) {
      const meta = mapEntityToHeatmapMeta(ent);
      countsBySeverity[meta.severity]++;
      totalSeverityCounts[meta.severity]++;
      countsByHeatmapCategory[meta.heatmapCategory] =
        (countsByHeatmapCategory[meta.heatmapCategory] || 0) + 1;
      totalCategoryCounts[meta.heatmapCategory]++;
      distinctCategories.add(meta.heatmapCategory);

      const confMult = ent.confidence === 'high' ? 1.0 : ent.confidence === 'medium' ? 0.75 : 0.5;
      baseScore += SEVERITY_WEIGHT[meta.severity] * confMult;
    }

    const concentrationBonus =
      distinctCategories.size > 1 ? (distinctCategories.size - 1) * 3 : 0;
    const sectionScore = Math.round(baseScore + concentrationBonus);
    const riskLevel = classifyScore(countsBySeverity, sectionScore);

    let rationale = 'No structured or contextual PII detected in this section.';
    if (segEntities.length > 0) {
      const parts: string[] = [];
      if (countsBySeverity.critical > 0) parts.push(`${countsBySeverity.critical} Critical`);
      if (countsBySeverity.high > 0) parts.push(`${countsBySeverity.high} High`);
      if (countsBySeverity.medium > 0) parts.push(`${countsBySeverity.medium} Medium`);
      if (countsBySeverity.low > 0) parts.push(`${countsBySeverity.low} Low`);

      const catList = Array.from(distinctCategories).join(', ');
      rationale = `Contains ${segEntities.length} sensitive item${segEntities.length === 1 ? '' : 's'} (${parts.join(', ')}) spanning ${catList}${concentrationBonus > 0 ? ` with +${concentrationBonus} co-occurrence concentration` : ''}.`;
    }

    return {
      sectionIndex: idx,
      title: seg.title,
      startOffset: seg.startOffset,
      endOffset: seg.endOffset,
      excerpt: seg.text.trim().slice(0, 140),
      entityCount: segEntities.length,
      countsBySeverity,
      countsByHeatmapCategory,
      riskScore: sectionScore,
      riskLevel,
      rationale,
      entityIds: segEntities.map((e) => e.id),
    };
  });

  const overallScore = sections.reduce((sum, s) => sum + s.riskScore, 0);
  const highRiskSectionIndices = sections
    .filter((s) => s.riskLevel === 'critical' || s.riskLevel === 'high')
    .map((s) => s.sectionIndex);

  let overallRiskLevel: RiskLevel = 'low';
  if (totalSeverityCounts.critical > 0 || sections.some((s) => s.riskLevel === 'critical')) {
    overallRiskLevel = 'critical';
  } else if (totalSeverityCounts.high > 0 || overallScore >= 12) {
    overallRiskLevel = 'high';
  } else if (totalSeverityCounts.medium > 0 || overallScore >= 3) {
    overallRiskLevel = 'medium';
  }

  const recommendedActions: string[] = [];
  if (totalCategoryCounts.identity > 0 || totalCategoryCounts.financial > 0) {
    recommendedActions.push(
      'Apply Full Mask or Pseudonymization to Critical Identity (PAN/Aadhaar/Person/Passport) and Financial (Card) fields.'
    );
  }
  if (highRiskSectionIndices.length > 0) {
    recommendedActions.push(
      `Review ${highRiskSectionIndices.length} Critical/High concentration section${highRiskSectionIndices.length === 1 ? '' : 's'} where multiple attribute types co-occur.`
    );
  }
  if (totalCategoryCounts.location > 0 || totalCategoryCounts.contact > 0) {
    recommendedActions.push(
      'Mask exact residential addresses, IPs, and direct phone/email identifiers before external sharing.'
    );
  }
  if (recommendedActions.length === 0) {
    recommendedActions.push(
      'No critical or high-risk PII concentrations detected under active rules. Verify contextual nuances manually.'
    );
  }

  return {
    overallRiskLevel,
    overallScore,
    scoringFormulaDoc: HEATMAP_SCORING_FORMULA_DOC,
    severityCounts: totalSeverityCounts,
    categoryCounts: totalCategoryCounts,
    sections,
    highRiskSectionIndices,
    recommendedActions,
  };
}
