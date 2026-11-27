import { RawMatch } from './patterns';

/**
 * Words that frequently follow cue verbs in prose/logs/Hinglish and are NOT person names.
 */
const NON_PERSON_WORDS = new Set([
  'is', 'am', 'are', 'was', 'were', 'be', 'been', 'being',
  'here', 'there', 'available', 'unavailable', 'unknown', 'none', 'null', 'na', 'n/a',
  'confidential', 'private', 'secret', 'classified', 'restricted', 'internal', 'public',
  'resident', 'individual', 'corporate', 'enterprise', 'account', 'user', 'admin', 'guest',
  'student', 'employee', 'staff', 'worker', 'manager', 'director', 'engineer', 'doctor',
  'lead', 'officer', 'analyst', 'investigator', 'applicant', 'patient', 'customer', 'client',
  'system', 'server', 'service', 'database', 'report', 'document', 'protocol', 'assessment',
  'security', 'active', 'passed', 'failed', 'verified', 'redacted', 'sanitized', 'pending',
  'hai', 'hoon', 'ho', 'aur', 'mera', 'meri', 'mere', 'naam', 'ka', 'ki', 'ke', 'se', 'ko',
  'me', 'mein', 'par', 'from', 'with', 'for', 'the', 'and', 'but', 'not', 'only', 'year',
  'years', 'old', 'living', 'working', 'studying', 'diagnosed', 'suffering',
  'good', 'fine', 'okay', 'ok', 'sorry', 'happy', 'ready', 'sure', 'looking', 'trying',
]);

/**
 * Common everyday English words that should not trigger standalone name detection.
 */
const COMMON_ENGLISH_NOUNS = new Set([
  'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday',
  'january', 'february', 'march', 'april', 'may', 'june', 'july', 'august',
  'september', 'october', 'november', 'december', 'today', 'tomorrow', 'yesterday',
  'section', 'summary', 'recommendations', 'recommendation', 'status', 'entity', 'details',
  'india', 'indian', 'english', 'hindi', 'hinglish', 'visa', 'mastercard', 'platinum',
  'commercial', 'scheduled', 'unauthorized', 'following', 'primary', 'secondary',
]);

function isPlaceholderSpan(text: string, start: number, end: number): boolean {
  const before = text[start - 1];
  const after = text[end];
  const slice = text.slice(start, end);
  if (before === '[' || after === ']' || slice.includes('[') || slice.includes(']')) {
    return true;
  }
  if (/^X{3,}/i.test(slice) || /\*{3,}/.test(slice)) {
    return true;
  }
  return false;
}

function isPlausiblePersonName(candidate: string): boolean {
  const trimmed = candidate.trim();
  if (trimmed.length < 2 || trimmed.length > 45) return false;
  if (/[0-9@#$%^&*=+<>[\]{}]/.test(trimmed)) return false;

  const words = trimmed.split(/\s+/).filter(Boolean);
  if (words.length === 0 || words.length > 4) return false;

  // Every token must be either Title Case (Latin) or Devanagari script, and not in stopword lists
  for (const w of words) {
    const clean = w.replace(/[.,]/g, '');
    if (!clean) return false;
    const lower = clean.toLowerCase();
    if (NON_PERSON_WORDS.has(lower) || COMMON_ENGLISH_NOUNS.has(lower)) {
      return false;
    }
    const isDevanagari = /^[\u0900-\u097F]+$/.test(clean);
    const isLatinNameToken = /^[A-Z][a-z]{1,20}$/.test(clean) || /^[a-z]{3,15}$/.test(clean);
    if (!isDevanagari && !isLatinNameToken) {
      return false;
    }
  }

  // Require at least one capitalized token for Latin text unless Hinglish cue explicitly confirmed it
  const hasDevanagari = words.some((w) => /[\u0900-\u097F]/.test(w));
  const hasCapitalized = words.some((w) => /^[A-Z]/.test(w));
  if (!hasDevanagari && !hasCapitalized) {
    return false;
  }

  return true;
}

function trimTrailingStopwords(raw: string, stopwords: string[]): string {
  let result = raw.trim().replace(/[,;:.]+$/, '').trim();
  const lower = result.toLowerCase();
  for (const sw of stopwords) {
    const suffix = ` ${sw}`;
    if (lower.endsWith(suffix)) {
      result = result.slice(0, result.length - suffix.length).trim();
    }
  }
  return result.replace(/[,;:.]+$/, '').trim();
}

function pushEntityMatch(
  matches: RawMatch[],
  text: string,
  fullMatchStart: number,
  fullMatchStr: string,
  capturedValue: string,
  config: Omit<RawMatch, 'value' | 'startIndex' | 'endIndex'>
): void {
  const cleaned = capturedValue.trim();
  if (!cleaned) return;
  const localIdx = fullMatchStr.indexOf(cleaned);
  if (localIdx === -1) return;

  const startIndex = fullMatchStart + localIdx;
  const endIndex = startIndex + cleaned.length;

  if (isPlaceholderSpan(text, startIndex, endIndex)) return;

  matches.push({
    ...config,
    value: cleaned,
    startIndex,
    endIndex,
  });
}

/**
 * Local Context-Aware NER & Multi-Language (English / Hindi / Hinglish) Extractor.
 * Pure TypeScript, zero network egress, safe for Web Worker execution.
 */
export function extractContextualPII(text: string): RawMatch[] {
  if (!text || text.length < 3) return [];
  const matches: RawMatch[] = [];

  // -------------------------------------------------------------------------
  // 1. PERSON NAMES (English, Hinglish, Hindi)
  // -------------------------------------------------------------------------
  // 1a. English explicit intro/label cues (case-insensitive cue, Title Case name)
  const enPersonCue =
    /\b(?:[Mm]y\s+name\s+is|[Ii]\s+am|[Nn]ame\s*[:\-]|[Aa]ccount\s+[Hh]older\s*[:\-]|[Pp]rimary\s+[Ii]nvestigator\s*[:\-]|[Ii]nvestigator\s*[:\-]|[Ee]mployee\s+[Nn]ame\s*[:\-]|[Pp]atient\s+[Nn]ame\s*[:\-]|[Aa]pplicant\s*[:\-]|[Cc]ontact\s+[Pp]erson\s*[:\-]|[Ss]igned\s+by\s*[:\-]?)[ \t]+([A-Z][a-z]{1,20}(?:[ \t]+[A-Z][a-z]{1,20}){0,2})\b/g;
  let m: RegExpExecArray | null;
  while ((m = enPersonCue.exec(text)) !== null) {
    const candidate = trimTrailingStopwords(m[1], ['and', 'is', 'from', 'at', 'who', 'in']);
    if (isPlausiblePersonName(candidate)) {
      pushEntityMatch(matches, text, m.index, m[0], candidate, {
        category: 'person',
        ruleName: 'Contextual Person Name (EN)',
        confidence: 'high',
        reason: 'Person name identified via explicit identity cue phrase',
        detectionSource: 'context_ner',
        languageHint: 'en',
        validationDetails: { algorithm: 'context_ner', checksumPassed: true },
      });
    }
  }

  // 1b. Title-prefixed names (Mr., Ms., Mrs., Dr., Prof.)
  const titlePersonRegex =
    /\b(?:Mr|Mrs|Ms|Dr|Prof)\.?\s+([A-Z][a-z]{1,20}(?:\s+[A-Z][a-z]{1,20}){0,2})\b/g;
  while ((m = titlePersonRegex.exec(text)) !== null) {
    const candidate = trimTrailingStopwords(m[1], ['and', 'is', 'from', 'at', 'who']);
    if (isPlausiblePersonName(candidate)) {
      pushEntityMatch(matches, text, m.index, m[0], candidate, {
        category: 'person',
        ruleName: 'Titled Person Name',
        confidence: 'medium',
        needsReview: candidate.split(/\s+/).length === 1,
        reason: 'Person name preceded by honorific/professional title',
        detectionSource: 'context_ner',
        languageHint: 'en',
        validationDetails: { algorithm: 'context_ner', checksumPassed: true },
      });
    }
  }

  // 1c. Hinglish person cues: "Mera naam Rahul hai", "Naam: Rahul", "Main Rahul hoon"
  const hinglishPersonCue =
    /\b(?:mera\s+naam|naam\s*[:\-]|unka\s+naam|hamara\s+naam)\s+([A-Za-z]{2,20}(?:\s+[A-Za-z]{2,20}){0,2})(?=\s+(?:hai|hoon|aur|se|ko|ka|ki|ke|rehta|kaam)\b|[.,;!\n]|$)/gi;
  while ((m = hinglishPersonCue.exec(text)) !== null) {
    const rawName = trimTrailingStopwords(m[1], ['hai', 'hoon', 'aur']);
    // Require not in stopwords; allow lowercase in Hinglish ("mera naam rahul hai")
    const tokens = rawName.split(/\s+/).filter(Boolean);
    const validTokens =
      tokens.length > 0 &&
      tokens.length <= 3 &&
      tokens.every((t) => !NON_PERSON_WORDS.has(t.toLowerCase()) && !/[0-9]/.test(t));
    if (validTokens) {
      pushEntityMatch(matches, text, m.index, m[0], rawName, {
        category: 'person',
        ruleName: 'Contextual Person Name (Hinglish)',
        confidence: 'high',
        reason: 'Person name identified via Hinglish identity phrase ("mera naam / naam")',
        detectionSource: 'context_ner',
        languageHint: 'hinglish',
        validationDetails: { algorithm: 'context_ner', checksumPassed: true },
      });
    }
  }

  // 1d. Hindi Devanagari person cues: "मेरा नाम राहुल है"
  const hindiPersonCue =
    /(?:मेरा\s+नाम|नाम\s*[:\-])\s*([\u0900-\u097F]{2,20}(?:\s+[\u0900-\u097F]{2,20}){0,2}?)(?=\s+(?:है|हूँ|और)(?=\s|[।,.\n]|$)|[।,.\n]|$)/g;
  while ((m = hindiPersonCue.exec(text)) !== null) {
    const candidate = m[1].trim();
    if (candidate.length >= 2) {
      pushEntityMatch(matches, text, m.index, m[0], candidate, {
        category: 'person',
        ruleName: 'Contextual Person Name (Hindi)',
        confidence: 'high',
        reason: 'Person name identified via Hindi phrase ("मेरा नाम")',
        detectionSource: 'context_ner',
        languageHint: 'hi',
        validationDetails: { algorithm: 'context_ner', checksumPassed: true },
      });
    }
  }

  // -------------------------------------------------------------------------
  // 2. FAMILY INFORMATION ([FAMILY_INFO])
  // -------------------------------------------------------------------------
  const familyCue =
    /\b(?:my\s+(?:father|mother|dad|mom|husband|wife|spouse|brother|sister|son|daughter)(?:'s)?\s+name\s+is|(?:father|mother|spouse|guardian)(?:'s)?\s+name\s*[:\-]|(?:son|daughter|wife)\s+of|mere\s+(?:pita|papa|mata|mummy|bhai|behen)\s+(?:ka\s+naam|ji\s+ka\s+naam)\s*(?:is|hai)?)\s+([A-Za-z\u0900-\u097F]{2,20}(?:\s+[A-Za-z\u0900-\u097F]{2,20}){0,2}?)(?=\s+(?:hai|hoon|and|who|lives|works)\b|[.,;!\n]|$)/gi;
  while ((m = familyCue.exec(text)) !== null) {
    const candidate = trimTrailingStopwords(m[1], ['hai', 'and', 'is']);
    if (candidate && !NON_PERSON_WORDS.has(candidate.toLowerCase()) && !isPlaceholderSpan(text, m.index, m.index + m[0].length)) {
      pushEntityMatch(matches, text, m.index, m[0], candidate, {
        category: 'family_info',
        ruleName: 'Family Member Information',
        confidence: 'high',
        reason: 'Family member identity detected from kinship relationship cue',
        detectionSource: 'context_ner',
        languageHint: /mere\s+/i.test(m[0]) ? 'hinglish' : 'en',
        validationDetails: { algorithm: 'keyword_context', checksumPassed: true },
      });
    }
  }

  const hindiFamilyCue =
    /(?:पिता\s+का\s+नाम|माता\s+का\s+नाम)\s*[:\-]?\s*([\u0900-\u097F]{2,20}(?:\s+[\u0900-\u097F]{2,20}){0,2}?)(?=\s+(?:है|और)(?=\s|[।,.\n]|$)|[।,.\n]|$)/g;
  while ((m = hindiFamilyCue.exec(text)) !== null) {
    pushEntityMatch(matches, text, m.index, m[0], m[1], {
      category: 'family_info',
      ruleName: 'Family Member Information (Hindi)',
      confidence: 'high',
      reason: 'Family member name detected via Hindi kinship phrase',
      detectionSource: 'context_ner',
      languageHint: 'hi',
      validationDetails: { algorithm: 'keyword_context', checksumPassed: true },
    });
  }

  // -------------------------------------------------------------------------
  // 3. RESIDENTIAL ADDRESS ([ADDRESS])
  // -------------------------------------------------------------------------
  const addressCue =
    /\b(?:i\s+live\s+at|lives\s+at|living\s+at|residing\s+at|located\s+at|(?:residential|permanent|home|mailing)\s+address\s*[:\-]|address\s*[:\-]|mera\s+pata\s*(?:hai)?\s*[:\-]?|pata\s*[:\-])\s+([^\n.;!?]{4,90}?)(?=\s+(?:and\s+(?:my|i|work|born)|aur\s+mera)\b|[.;!\n]|$)/gi;
  while ((m = addressCue.exec(text)) !== null) {
    const candidate = m[1].trim();
    if (candidate.length >= 4 && !/^\s*\[/.test(candidate)) {
      pushEntityMatch(matches, text, m.index, m[0], candidate, {
        category: 'address',
        ruleName: 'Residential Address (Contextual)',
        confidence: 'high',
        reason: 'Residential address detected via location/residence cue phrase',
        detectionSource: 'context_ner',
        languageHint: /pata/i.test(m[0]) ? 'hinglish' : 'en',
        validationDetails: { algorithm: 'context_ner', checksumPassed: true },
      });
    }
  }

  // Hinglish residence: "Main MG Road, Pune me rehta hoon"
  const hinglishAddressCue =
    /\b(?:main|mai|hum)\s+([A-Za-z0-9,\-\s]{4,60}?)\s+(?:mein|me)\s+(?:rehta|rehti|rehte)\s+(?:hoon|hu|hai|hain)\b/gi;
  while ((m = hinglishAddressCue.exec(text)) !== null) {
    const candidate = m[1].trim();
    if (candidate.length >= 3) {
      pushEntityMatch(matches, text, m.index, m[0], candidate, {
        category: 'address',
        ruleName: 'Residential Address (Hinglish)',
        confidence: 'medium',
        reason: 'Location detected via Hinglish residence verb ("mein rehta hoon")',
        detectionSource: 'context_ner',
        languageHint: 'hinglish',
        validationDetails: { algorithm: 'context_ner', checksumPassed: true },
      });
    }
  }

  // Structured street address pattern without cue (e.g. "Flat 402, MG Road, Pune 411001")
  const streetPattern =
    /\b(?:(?:Flat|House|Plot|Door|H\.?\s*No\.?)\s*#?[A-Za-z0-9\-\/]+,\s*)?[A-Z][A-Za-z0-9\s]{1,25}\s+(?:Road|Rd|Street|St|Lane|Marg|Nagar|Colony|Vihar|Chowk|Avenue|Ave|Layout)(?:,\s*[A-Z][A-Za-z\s]{2,25}){0,2}(?:\s*[-–]?\s*\d{6})?\b/g;
  while ((m = streetPattern.exec(text)) !== null) {
    const candidate = m[0].trim();
    if (candidate.length >= 6) {
      pushEntityMatch(matches, text, m.index, m[0], candidate, {
        category: 'address',
        ruleName: 'Street / Locality Address',
        confidence: 'medium',
        needsReview: !candidate.includes(','),
        reason: 'Structured street/locality pattern detected',
        detectionSource: 'context_ner',
        languageHint: 'en',
        validationDetails: { algorithm: 'keyword_context', checksumPassed: true },
      });
    }
  }

  // -------------------------------------------------------------------------
  // 4. COMPANY / ORGANIZATION ([ORGANIZATION])
  // -------------------------------------------------------------------------
  const orgCue =
    /\b(?:i\s+work\s+at|works\s+at|working\s+at|employed\s+(?:at|by|with)|joined|ceo\s+of|cto\s+of|founder\s+of|co-founder\s+of|president\s+of|director\s+(?:at|of)|enterprise\s+account\s*[:\-]|company(?:\s+name)?\s*[:\-]|employer\s*[:\-]|organization\s*[:\-])\s+(?:a\s+|the\s+)?([A-Z0-9][A-Za-z0-9&.,'\-\s]{1,50}?)(?=\s+(?:as\s+a|since|from|and|in|where|who|which|hai|mein)\b|[.;!\n]|$)/gi;
  while ((m = orgCue.exec(text)) !== null) {
    const candidate = trimTrailingStopwords(m[1], ['and', 'in', 'as', 'hai']);
    // Avoid catching generic descriptive phrases like "a small startup" unless it has proper nouns or company terms
    const isGenericPhrase = /^(?:a\s+)?(?:small|local|large|private|tech|startup)\s+(?:company|startup|firm|hospital)$/i.test(
      candidate
    );
    if (candidate.length >= 2 && !isGenericPhrase) {
      pushEntityMatch(matches, text, m.index, m[0], candidate, {
        category: 'organization',
        ruleName: 'Organization / Employer',
        confidence: /^[A-Z]/.test(candidate) ? 'high' : 'medium',
        needsReview: !/^[A-Z]/.test(candidate),
        reason: 'Organization/company identified via employment or corporate cue',
        detectionSource: 'context_ner',
        languageHint: 'en',
        validationDetails: { algorithm: 'context_ner', checksumPassed: true },
      });
    }
  }

  // Corporate suffixes (Pvt Ltd, LLP, Inc, Corp)
  const corpSuffixRegex =
    /\b([A-Z][A-Za-z0-9&'\-]+(?:\s+[A-Z][A-Za-z0-9&'\-]+){0,3}\s+(?:Pvt\.?\s*Ltd\.?|LLP|Inc\.?|Corp\.?|Technologies|Solutions|Systems))\b/g;
  while ((m = corpSuffixRegex.exec(text)) !== null) {
    pushEntityMatch(matches, text, m.index, m[0], m[1], {
      category: 'organization',
      ruleName: 'Registered Corporate Entity',
      confidence: 'high',
      reason: 'Organization detected via legal corporate suffix',
      detectionSource: 'context_ner',
      languageHint: 'en',
      validationDetails: { algorithm: 'keyword_context', checksumPassed: true },
    });
  }

  // -------------------------------------------------------------------------
  // 5. DATE OF BIRTH ([DOB]) — Strictly requires DOB context (no ordinary dates!)
  // -------------------------------------------------------------------------
  const dobCue =
    /\b(?:my\s+dob\s+is|dob|date\s+of\s+birth|d\.o\.b\.?|born\s+on|birth\s*date|janam\s+tithi)\s*(?:is|[:\-=])?\s*(\d{1,2}[\/\-\.]\d{1,2}[\/\-\.]\d{2,4}|\d{4}[\/\-]\d{1,2}[\/\-]\d{1,2}|\d{1,2}\s+(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\s+\d{4})\b/gi;
  while ((m = dobCue.exec(text)) !== null) {
    pushEntityMatch(matches, text, m.index, m[0], m[1], {
      category: 'dob',
      ruleName: 'Date of Birth (Contextual)',
      confidence: 'high',
      reason: 'Exact birth date identified via explicit DOB/birth context',
      detectionSource: 'context_ner',
      languageHint: /janam/i.test(m[0]) ? 'hinglish' : 'en',
      validationDetails: { algorithm: 'keyword_context', checksumPassed: true },
    });
  }

  const hindiDobCue =
    /(?:जन्म\s*तिथि)\s*(?:है|[:\-=])?\s*(\d{1,2}[\/\-\.]\d{1,2}[\/\-\.]\d{2,4}|\d{4}[\/\-]\d{1,2}[\/\-]\d{1,2})/g;
  while ((m = hindiDobCue.exec(text)) !== null) {
    pushEntityMatch(matches, text, m.index, m[0], m[1], {
      category: 'dob',
      ruleName: 'Date of Birth (Hindi)',
      confidence: 'high',
      reason: 'Date of birth identified via Hindi cue ("जन्म तिथि")',
      detectionSource: 'context_ner',
      languageHint: 'hi',
      validationDetails: { algorithm: 'keyword_context', checksumPassed: true },
    });
  }

  // -------------------------------------------------------------------------
  // 6. MEDICAL INFORMATION ([MEDICAL_INFO])
  // -------------------------------------------------------------------------
  const medicalCue =
    /\b(?:diagnosed\s+with|suffering\s+from|history\s+of|treated\s+for|treatment\s+for|medical\s+condition\s*[:\-]?|medical\s+history\s*[:\-]?|diagnosis\s*[:\-]?|prescribed|allergic\s+to|blood\s+group\s*(?:is|[:\-])?)\s+([A-Za-z0-9\+\-\s,]{2,45}?)(?=\s+(?:and|since|from|at|in|by|for|who|hai)\b|[.;!\n]|$)/gi;
  while ((m = medicalCue.exec(text)) !== null) {
    const candidate = trimTrailingStopwords(m[1], ['and', 'since', 'for', 'hai']);
    if (candidate.length >= 2) {
      pushEntityMatch(matches, text, m.index, m[0], candidate, {
        category: 'medical_info',
        ruleName: 'Protected Medical Information',
        confidence: 'high',
        reason: 'Medical diagnosis, treatment, or clinical attribute detected in context',
        detectionSource: 'context_ner',
        languageHint: 'en',
        validationDetails: { algorithm: 'keyword_context', checksumPassed: true },
      });
    }
  }

  // -------------------------------------------------------------------------
  // 7. EMPLOYEE ID ([EMPLOYEE_ID])
  // -------------------------------------------------------------------------
  const structuredEmpId = /\b(?:EMP|STAFF|ECODE)[-_]?\d{3,7}\b/g;
  while ((m = structuredEmpId.exec(text)) !== null) {
    pushEntityMatch(matches, text, m.index, m[0], m[0], {
      category: 'employee_id',
      ruleName: 'Corporate Employee ID',
      confidence: 'high',
      reason: 'Standard employee identifier prefix and numeric code detected',
      detectionSource: 'context_ner',
      languageHint: 'en',
      validationDetails: { algorithm: 'keyword_context', checksumPassed: true },
    });
  }

  const empIdCue =
    /\b(?:my\s+(?:employee\s+)?id\s+is|employee\s+id\s*[:\-]|emp\s+id\s*[:\-]|staff\s+id\s*[:\-])\s*([A-Z0-9\-_]{3,16})\b/gi;
  while ((m = empIdCue.exec(text)) !== null) {
    pushEntityMatch(matches, text, m.index, m[0], m[1], {
      category: 'employee_id',
      ruleName: 'Employee ID (Contextual)',
      confidence: 'high',
      reason: 'Employee identifier matched via explicit ID label',
      detectionSource: 'context_ner',
      languageHint: 'en',
      validationDetails: { algorithm: 'keyword_context', checksumPassed: true },
    });
  }

  // -------------------------------------------------------------------------
  // 8. PASSPORT NUMBER ([PASSPORT]) — Requires passport cue to avoid FPs
  // -------------------------------------------------------------------------
  const passportCue =
    /\b(?:my\s+passport\s+(?:number|no\.?|#)\s*(?:is|[:\-])?|passport\s+(?:number|no\.?|#)\s*(?:is|[:\-])?|passport\s*[:\-])\s*([A-Z]{1,2}[0-9]{6,8})\b/gi;
  while ((m = passportCue.exec(text)) !== null) {
    pushEntityMatch(matches, text, m.index, m[0], m[1], {
      category: 'passport',
      ruleName: 'Passport Number (Contextual)',
      confidence: 'high',
      reason: 'Passport number validated with explicit passport context and format',
      detectionSource: 'context_ner',
      languageHint: 'en',
      validationDetails: { algorithm: 'keyword_context', checksumPassed: true },
    });
  }

  // -------------------------------------------------------------------------
  // 9. EDUCATIONAL DETAILS ([EDUCATION])
  // -------------------------------------------------------------------------
  const educationCue =
    /\b(?:studying\s+at|student\s+(?:at|of)|graduated\s+from|enrolled\s+(?:at|in)|pursuing\s+[A-Za-z.\s]{2,25}\s+at|college\s*[:\-]|university\s*[:\-]|institute\s*[:\-]|school\s*[:\-])\s+([A-Z0-9][A-Za-z0-9&.,'\-\s]{2,55}?)(?=\s+(?:in\s+the|since|from|and|for|hai)\b|[.;!\n]|$)/gi;
  while ((m = educationCue.exec(text)) !== null) {
    const candidate = trimTrailingStopwords(m[1], ['and', 'in', 'for', 'hai']);
    if (candidate.length >= 3) {
      pushEntityMatch(matches, text, m.index, m[0], candidate, {
        category: 'education',
        ruleName: 'Educational Institution / Details',
        confidence: 'high',
        reason: 'Educational institution or academic affiliation detected in context',
        detectionSource: 'context_ner',
        languageHint: 'en',
        validationDetails: { algorithm: 'context_ner', checksumPassed: true },
      });
    }
  }

  // Department mentions paired with academic context
  const deptCue =
    /\b(Department\s+of\s+[A-Z][A-Za-z\s]{2,35}?)(?=\s+(?:at|in|from|and|,)\b|[.;!\n]|$)/g;
  while ((m = deptCue.exec(text)) !== null) {
    pushEntityMatch(matches, text, m.index, m[0], m[1], {
      category: 'education',
      ruleName: 'Academic / Organizational Department',
      confidence: 'medium',
      needsReview: true,
      reason: 'Specific department detail that narrows institutional attribution',
      detectionSource: 'context_ner',
      languageHint: 'en',
      validationDetails: { algorithm: 'keyword_context', checksumPassed: true },
    });
  }

  return matches;
}
