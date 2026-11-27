import { PIIEntity } from '@/types/pii';
import {
  ReidentificationAnalysisResult,
  ReidentificationRiskFactor,
} from '@/types/audit';

const REIDENTIFICATION_DISCLAIMER =
  'These findings highlight potential indirect identification risks derived from quasi-identifier combinations. They are heuristic indicators, not proof or certainty of re-identification.';

interface ExtractedSignal {
  present: boolean;
  label: string;
  snippet?: string;
  redactedHint?: string;
  startOffset?: number;
  endOffset?: number;
}

function findSignal(
  text: string,
  regex: RegExp,
  label: string,
  redactedHint: string
): ExtractedSignal {
  regex.lastIndex = 0;
  const m = regex.exec(text);
  if (!m) return { present: false, label };
  return {
    present: true,
    label,
    snippet: m[0].trim(),
    redactedHint,
    startOffset: m.index,
    endOffset: m.index + m[0].length,
  };
}

/**
 * Analyzes indirect identification / quasi-identifier risks in raw OR sanitized text.
 * Runs 100% locally with explainable heuristic scoring (never uses arbitrary probability %).
 */
export function analyzeReidentificationRisk(
  text: string,
  entities: PIIEntity[] = []
): ReidentificationAnalysisResult {
  const activeEntities = entities.filter((e) => !e.excluded);
  const findings: ReidentificationRiskFactor[] = [];

  if (!text || !text.trim()) {
    return {
      riskLevel: 'low',
      combinationCount: 0,
      heuristicScore: 0,
      findings: [],
      disclaimer: REIDENTIFICATION_DISCLAIMER,
    };
  }

  // Extract individual quasi-identifier signals present in text (including remaining unredacted ones)
  const ageSignal = findSignal(
    text,
    /\b(?:(?:\d{1,2})[-\s]?year[-\s]?old|aged\s+\d{1,2}|age\s*[:\-]?\s*\d{1,2}|\d{1,2}\s+saal\s+ka)\b/i,
    'Exact Age',
    '[AGE_INDICATOR]'
  );

  const smallLocationSignal = findSignal(
    text,
    /\b(?:small\s+village|small\s+town|remote\s+village|rural\s+district|hometown\s*[:\-]?\s*[A-Za-z\s]{2,25}|from\s+[A-Z][a-z]{2,20}(?:\s+village|\s+town)?)\b/i,
    'Specific Locality / Hometown',
    '[SPECIFIC_LOCATION]'
  );

  const addressOrLocationEntity = activeEntities.find(
    (e) => e.category === 'address' || e.category === 'ipv4'
  );
  const hasLocationSignal = smallLocationSignal.present || Boolean(addressOrLocationEntity);

  const executiveTitleSignal = findSignal(
    text,
    /\b(?:CEO|CTO|CFO|COO|Founder|Co-founder|Managing\s+Director|Vice\s+President|Dean|Principal|Chief\s+[A-Z][a-z]+)\b/,
    'Executive / Leadership Title',
    '[EXECUTIVE_ROLE]'
  );

  const employerContextSignal = findSignal(
    text,
    /\b(?:of\s+a\s+(?:small|local|early-stage|stealth)\s+(?:startup|firm|company)|startup|works\s+at\s+[A-Za-z0-9\s]{2,30}|employed\s+at\s+[A-Za-z0-9\s]{2,30}|\[ORGANIZATION(?:_\d+)?\])\b/i,
    'Employer / Organization Context',
    '[EMPLOYER_CONTEXT]'
  );
  const orgEntity = activeEntities.find((e) => e.category === 'organization');
  const hasEmployerSignal = employerContextSignal.present || Boolean(orgEntity);

  const workplaceSpecificSignal = findSignal(
    text,
    /\b(?:lives\s+near\b[^.\n]{0,40}|residing\s+near\b[^.\n]{0,40})|\b(?:hospital|clinic|medical\s+center|university|campus|plant|branch)\b/i,
    'Workplace / Proximity Detail',
    '[WORKPLACE_PROXIMITY]'
  );
  const livesNearAndWorksSignal = findSignal(
    text,
    /\blives\s+near\b[^.\n]{0,60}\b(?:works\s+at|hospital|clinic|office)\b|\bworks\s+at\b[^.\n]{0,60}\bhospital\b/i,
    'Residential Proximity + Workplace',
    '[RESIDENCE_WORKPLACE_PAIR]'
  );

  const rareOccupationSignal = findSignal(
    text,
    /\b(?:only\s+(?:neurosurgeon|cardiologist|oncologist|surgeon|specialist|judge|pilot|scientist|doctor|engineer)\b[^.\n]{0,45}|sole\s+(?:specialist|practitioner|architect|lead)\b[^.\n]{0,45}|neurosurgeon\s+in\s+a\s+small\s+town)\b/i,
    'Rare / Unique Occupation',
    '[RARE_OCCUPATION]'
  );

  const dobEntity = activeEntities.find((e) => e.category === 'dob');
  const exactDobSignal = findSignal(
    text,
    /\b(?:dob|date\s+of\s+birth|d\.o\.b\.?|born\s+on|janam\s+tithi)\s*(?:is|[:\-=])?\s*(?:\d{1,2}[\/\-\.]\d{1,2}[\/\-\.]\d{2,4}|\d{4}[\/\-]\d{1,2}[\/\-]\d{1,2}|\d{1,2}\s+[A-Za-z]{3,9}\s+\d{4})\b/i,
    'Exact Date of Birth',
    '[EXACT_DOB]'
  );

  const uniqueEventSignal = findSignal(
    text,
    /\b(?:only\s+student\s+selected|sole\s+(?:winner|recipient|finalist|candidate)|first\s+(?:student|person|woman|man)\s+(?:to|from|in)|only\s+employee\s+who|valedictorian)\b[^.\n]{0,50}/i,
    'Unique Personal Event / Distinction',
    '[UNIQUE_EVENT]'
  );

  const educationSignal = findSignal(
    text,
    /\b(?:college|university|institute|school|department\s+of\s+[A-Za-z\s]{2,30}|studying\s+at|\[EDUCATION(?:_\d+)?\])\b/i,
    'College / Academic Affiliation',
    '[EDUCATION_CONTEXT]'
  );

  const departmentSignal = findSignal(
    text,
    /\b(?:department\s+of\s+[A-Za-z\s]{2,30}|computer\s+science\s+department|electrical\s+department|department\s*[:\-]\s*[A-Za-z\s]{2,25})\b/i,
    'Department',
    '[DEPARTMENT]'
  );

  // 1. Age + Location
  if (ageSignal.present && hasLocationSignal) {
    findings.push({
      id: 'reid_age_location',
      factorType: 'age_location',
      title: 'Age + Specific Location Combination',
      severity: 'high',
      attributesMatched: ['Exact Age', 'Specific Location'],
      redactedEvidence: 'Exact age paired with small locality/hometown reference.',
      localContextSnippet: `${ageSignal.snippet || 'Age'} + ${smallLocationSignal.snippet || addressOrLocationEntity?.value || 'Location'}`,
      startOffset: ageSignal.startOffset,
      endOffset: ageSignal.endOffset,
      explanation:
        'Combining an exact age with a small town, village, or specific residential area significantly narrows the candidate pool.',
      recommendation:
        'Generalize the location to the city or state level and replace exact age with a 10-year age bracket.',
    });
  }

  // 2. Employer + Job Title
  if (executiveTitleSignal.present && hasEmployerSignal) {
    findings.push({
      id: 'reid_employer_title',
      factorType: 'employer_title',
      title: 'Employer + Distinct Job Title',
      severity: 'high',
      attributesMatched: ['Leadership/Specific Title', 'Employer/Organization'],
      redactedEvidence: 'Distinct executive or leadership role paired with an organization/startup reference.',
      localContextSnippet: `${executiveTitleSignal.snippet} + ${orgEntity?.value || employerContextSignal.snippet || 'Organization'}`,
      startOffset: executiveTitleSignal.startOffset,
      endOffset: executiveTitleSignal.endOffset,
      explanation:
        'Even if a name is redacted, an executive title (e.g. CEO/Founder) paired with an employer or small startup often identifies a single person.',
      recommendation:
        'Replace the specific title with a broader role category (e.g., "Executive" or "Staff") and generalize the employer description.',
    });
  }

  // 3. Location + Workplace
  if (livesNearAndWorksSignal.present || (hasLocationSignal && workplaceSpecificSignal.present)) {
    findings.push({
      id: 'reid_location_workplace',
      factorType: 'location_workplace',
      title: 'Residential Location + Specific Workplace',
      severity: 'high',
      attributesMatched: ['Residential Proximity', 'Specific Workplace'],
      redactedEvidence: 'Residential area or proximity combined with a named workplace or facility.',
      localContextSnippet:
        livesNearAndWorksSignal.snippet ||
        `${smallLocationSignal.snippet || addressOrLocationEntity?.value || 'Location'} + ${workplaceSpecificSignal.snippet || 'Workplace'}`,
      startOffset: livesNearAndWorksSignal.startOffset ?? workplaceSpecificSignal.startOffset,
      endOffset: livesNearAndWorksSignal.endOffset ?? workplaceSpecificSignal.endOffset,
      explanation:
        'Pairing where someone lives (or commutes near) with a specific workplace (e.g., a hospital or branch) creates a narrow geographic intersection.',
      recommendation:
        'Generalize both the residential neighborhood and the specific workplace facility to regional categories.',
    });
  }

  // 4. Rare Occupation
  if (rareOccupationSignal.present) {
    findings.push({
      id: 'reid_rare_occupation',
      factorType: 'rare_occupation',
      title: 'Rare Occupation / Singular Specialty',
      severity: 'high',
      attributesMatched: ['Rare Occupation'],
      redactedEvidence: 'Highly specialized or singular profession descriptor in a localized area.',
      localContextSnippet: rareOccupationSignal.snippet || 'Rare occupation indicator',
      startOffset: rareOccupationSignal.startOffset,
      endOffset: rareOccupationSignal.endOffset,
      explanation:
        'Phrases such as "only neurosurgeon in a small town" uniquely single out an individual without needing their name.',
      recommendation:
        'Replace the rare professional designation with a broader professional category (e.g., "Healthcare Specialist").',
    });
  }

  // 5. Exact DOB
  if (exactDobSignal.present || Boolean(dobEntity)) {
    findings.push({
      id: 'reid_exact_dob',
      factorType: 'exact_dob',
      title: 'Exact Date of Birth Present',
      severity: 'medium',
      attributesMatched: ['Exact DOB (Day/Month/Year)'],
      redactedEvidence: 'Full day-month-year birth date detected in birth context.',
      localContextSnippet: exactDobSignal.snippet || dobEntity?.value || 'Exact DOB',
      startOffset: exactDobSignal.startOffset ?? dobEntity?.startIndex,
      endOffset: exactDobSignal.endOffset ?? dobEntity?.endIndex,
      explanation:
        'An exact birth date combined with gender or region uniquely identifies a high proportion of individuals in population datasets.',
      recommendation:
        'Mask the full date or retain only the birth year / decade.',
    });
  }

  // 6. Unique Personal Events
  if (uniqueEventSignal.present) {
    findings.push({
      id: 'reid_unique_event',
      factorType: 'unique_event',
      title: 'Unique Personal Event / Public Distinction',
      severity: 'medium',
      attributesMatched: ['Unique Event / Distinction'],
      redactedEvidence: 'Singular personal achievement or selection event traceable via public records.',
      localContextSnippet: uniqueEventSignal.snippet || 'Unique event reference',
      startOffset: uniqueEventSignal.startOffset,
      endOffset: uniqueEventSignal.endOffset,
      explanation:
        'Unique milestones (e.g., "only student selected for…") can be cross-referenced with public announcements or rosters.',
      recommendation:
        'Generalize the achievement description and remove event-specific qualifiers.',
    });
  }

  // 7. Combined Quasi-Identifier Attributes (3+ attributes co-occurring, e.g. Age + College + Department + Hometown)
  const presentQuasiAttrs: string[] = [];
  if (ageSignal.present || exactDobSignal.present || dobEntity) presentQuasiAttrs.push('Age/DOB');
  if (educationSignal.present || activeEntities.some((e) => e.category === 'education')) {
    presentQuasiAttrs.push('Education/College');
  }
  if (departmentSignal.present) presentQuasiAttrs.push('Department');
  if (hasLocationSignal) presentQuasiAttrs.push('Location/Hometown');
  if (hasEmployerSignal || executiveTitleSignal.present) presentQuasiAttrs.push('Employment/Role');

  if (presentQuasiAttrs.length >= 3) {
    findings.push({
      id: 'reid_combined_attributes',
      factorType: 'combined_attributes',
      title: 'Multi-Attribute Quasi-Identifier Cluster',
      severity: presentQuasiAttrs.length >= 4 ? 'high' : 'medium',
      attributesMatched: presentQuasiAttrs,
      redactedEvidence: `${presentQuasiAttrs.length} co-occurring quasi-identifiers (${presentQuasiAttrs.join(' + ')}).`,
      localContextSnippet: presentQuasiAttrs.join(' + '),
      explanation:
        'Simultaneous presence of multiple demographic, academic, and geographic attributes increases linkage risk across auxiliary datasets.',
      recommendation:
        'Remove exact age or generalize educational, departmental, and hometown details to reduce attribute uniqueness.',
    });
  }

  const highCount = findings.filter((f) => f.severity === 'high').length;
  const medCount = findings.filter((f) => f.severity === 'medium').length;
  const heuristicScore = Math.min(100, highCount * 24 + medCount * 12);

  let riskLevel: ReidentificationAnalysisResult['riskLevel'] = 'low';
  if (highCount >= 2 || heuristicScore >= 40) {
    riskLevel = 'high';
  } else if (highCount >= 1 || medCount >= 1) {
    riskLevel = 'moderate';
  }

  return {
    riskLevel,
    combinationCount: findings.length,
    heuristicScore,
    findings,
    disclaimer: REIDENTIFICATION_DISCLAIMER,
  };
}
