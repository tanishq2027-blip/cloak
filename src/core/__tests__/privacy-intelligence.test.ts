import test from 'node:test';
import assert from 'node:assert/strict';
import { detectPII } from '../detection/detector';
import { sanitizeDocument } from '../sanitization/redactor';
import { verifySanitization } from '../verification/verifier';
import { generatePrivacyHeatmap } from '../analysis/heatmap';
import { analyzeReidentificationRisk } from '../analysis/reidentification';
import { buildUnifiedPrivacyAssessment } from '../verification/assessment';
import { SanitizedAIPayloadSchema } from '../../types/ai';
import { ALL_PII_CATEGORIES, createEmptyCategoryCounts } from '../../types/pii';
import { buildSanitizedAIPayload } from '../../ai/payload-builder';
import { ENTERPRISE_SAMPLE_DOCUMENT } from '../../sample-data/enterprise-sample';

test('Scenario 1: Direct PII detection (Email, Phone, PAN, Aadhaar, Credit Card, IPv4, IPv6)', () => {
  const detection = detectPII(ENTERPRISE_SAMPLE_DOCUMENT);
  const categories = new Set(detection.entities.map((e) => e.category));

  assert.ok(categories.has('email'), 'Should detect email');
  assert.ok(categories.has('phone'), 'Should detect phone');
  assert.ok(categories.has('pan'), 'Should detect valid PAN');
  assert.ok(categories.has('aadhaar'), 'Should detect Verhoeff-valid Aadhaar');
  assert.ok(categories.has('credit_card'), 'Should detect Luhn-valid credit card');
  assert.ok(categories.has('ipv4'), 'Should detect IPv4');
  assert.ok(categories.has('ipv6'), 'Should detect IPv6');
});

test('Scenario 2: Context-Aware PII Detection across English, Hinglish, and Hindi', () => {
  const englishSample = [
    'My name is Rahul.',
    'I live at MG Road, Pune.',
    'I work at Google.',
    'My DOB is 12/04/2007.',
    'Diagnosed with diabetes.',
    'My ID is EMP1024.',
    'My passport number is K1234567.',
    "My father's name is Amit.",
    'Studying at XYZ College.',
  ].join('\n');

  const enResult = detectPII(englishSample);
  const findCat = (cat: string) => enResult.entities.find((e) => e.category === cat);

  assert.equal(findCat('person')?.value, 'Rahul');
  assert.ok(findCat('address')?.value.includes('MG Road, Pune'));
  assert.equal(findCat('organization')?.value, 'Google');
  assert.equal(findCat('dob')?.value, '12/04/2007');
  assert.equal(findCat('medical_info')?.value, 'diabetes');
  assert.equal(findCat('employee_id')?.value, 'EMP1024');
  assert.equal(findCat('passport')?.value, 'K1234567');
  assert.equal(findCat('family_info')?.value, 'Amit');
  assert.equal(findCat('education')?.value, 'XYZ College');

  // Hinglish test
  const hinglishText = 'Mera naam Rahul hai aur mera mobile number 9876543210 hai.';
  const hiEngResult = detectPII(hinglishText);
  assert.equal(hiEngResult.entities.find((e) => e.category === 'person')?.value, 'Rahul');
  assert.equal(hiEngResult.entities.find((e) => e.category === 'phone')?.value, '9876543210');

  // Hindi Devanagari test
  const hindiText = 'मेरा नाम राहुल है और जन्म तिथि 12/04/2007 है।';
  const hiResult = detectPII(hindiText);
  assert.equal(hiResult.entities.find((e) => e.category === 'person')?.value, 'राहुल');
  assert.equal(hiResult.entities.find((e) => e.category === 'dob')?.value, '12/04/2007');
});

test('Scenario 3: Re-identification Risk Analyzer detects indirect attribute combinations', () => {
  const sample =
    'A 19-year-old from a small village is the only student selected for the summit while studying at XYZ College in the Department of Computer Science. Another record mentions the CEO of a small startup and the only neurosurgeon in a small town with DOB 12/04/2007.';

  const detection = detectPII(sample);
  const reid = analyzeReidentificationRisk(sample, detection.entities);
  const types = new Set(reid.findings.map((f) => f.factorType));

  assert.ok(types.has('age_location'), 'Should flag Age + Location');
  assert.ok(types.has('employer_title'), 'Should flag Employer + Job Title');
  assert.ok(types.has('rare_occupation'), 'Should flag Rare Occupation');
  assert.ok(types.has('exact_dob'), 'Should flag Exact DOB');
  assert.ok(types.has('unique_event'), 'Should flag Unique Personal Event');
  assert.ok(types.has('combined_attributes'), 'Should flag multi-attribute cluster');
  assert.equal(reid.riskLevel, 'high');
});

test('Scenario 4: False Positives Guard rejects invalid numbers, ordinary dates, and non-name words', () => {
  const benignText = [
    'Order tracking reference: 1234 5678 9012 3456 (non-Luhn random 16 digits).',
    'Invalid PAN code: ABCDZ1234F.',
    'Invalid Aadhaar sequence: 2345 6789 0123.',
    'Generated Date: 2025-05-14. Scheduled maintenance on 12/04/2025.',
    'I am confidential and security protocol is active.',
  ].join('\n');

  const detection = detectPII(benignText);
  assert.equal(detection.entities.length, 0, `Unexpected entities flagged: ${JSON.stringify(detection.entities)}`);
});

test('Scenario 5: Post-sanitization verification, heatmap recalculation, pseudonymization consistency & honest residual risk', async () => {
  const text = [
    '1. IDENTITY & INDIRECT RISK',
    'My name is Rahul. Contact Email: rahul@example.com. Backup: rahul@example.com.',
    'He is a 19-year-old from a small village and the only neurosurgeon in a small town.',
  ].join('\n\n');

  const detection = detectPII(text);
  const heatmapPre = generatePrivacyHeatmap(text, detection.entities);
  const reidPre = analyzeReidentificationRisk(text, detection.entities);

  assert.ok(heatmapPre.sections.length >= 2);
  assert.equal(heatmapPre.overallRiskLevel, 'critical');

  // Test Full Mask tags
  const fullMasked = sanitizeDocument(text, detection.entities, 'full_mask');
  assert.ok(fullMasked.sanitizedText.includes('[PERSON]'));
  assert.ok(fullMasked.sanitizedText.includes('[EMAIL_REDACTED]'));
  assert.ok(!fullMasked.sanitizedText.includes('Rahul'));
  assert.ok(!fullMasked.sanitizedText.includes('rahul@example.com'));

  // Test Pseudonymization consistency
  const pseudo = sanitizeDocument(text, detection.entities, 'pseudonymize');
  const emailTags = pseudo.sanitizedText.match(/\[EMAIL_\d{3}\]/g) || [];
  assert.equal(emailTags.length, 2);
  assert.equal(emailTags[0], emailTags[1], 'Repeated emails must receive identical pseudonyms');

  // Post-sanitization re-scan + assessment
  const verification = await verifySanitization(
    text,
    fullMasked.sanitizedText,
    fullMasked.processedEntities,
    'full_mask'
  );
  assert.equal(verification.totalRemainingMatches, 0);

  const heatmapPost = generatePrivacyHeatmap(fullMasked.sanitizedText, verification.remainingMatches);
  const reidPost = analyzeReidentificationRisk(fullMasked.sanitizedText, verification.remainingMatches);

  const assessment = buildUnifiedPrivacyAssessment({
    originalEntities: fullMasked.processedEntities,
    remainingEntities: verification.remainingMatches,
    heatmapPre,
    heatmapPost,
    reidentificationPre: reidPre,
    reidentificationPost: reidPost,
  });

  // Crucial requirement: regex = 0 must NOT claim LOW RESIDUAL RISK when indirect re-id risk survives!
  assert.notEqual(assessment.finalStatus, 'LOW RESIDUAL RISK');
  assert.equal(assessment.finalStatus, 'HIGH RESIDUAL RISK');

  // Validate Zod AI boundary schema accepts summarized intelligence without raw PII
  const aiPayload = SanitizedAIPayloadSchema.parse({
    userPrompt: 'Compare original and sanitized privacy assessments',
    context: {
      activeRedactionMode: 'full_mask',
      detectedCategoryCounts: { person: 1, email: 2 },
      totalEntitiesDetected: 3,
      sanitizedSnippet: fullMasked.sanitizedText.slice(0, 500),
      verificationStatus: 'passed',
      activeCustomRuleNames: [],
      heatmapSummary: {
        overallRiskLevel: heatmapPre.overallRiskLevel,
        overallScore: heatmapPre.overallScore,
        severityCounts: heatmapPre.severityCounts,
        topRiskSections: heatmapPre.sections.map((s) => ({
          title: s.title,
          riskLevel: s.riskLevel,
          entityCount: s.entityCount,
          rationale: s.rationale,
        })),
      },
      reidentificationSummary: {
        preRiskLevel: reidPre.riskLevel,
        postRiskLevel: reidPost.riskLevel,
        combinationCount: reidPost.combinationCount,
        findings: reidPost.findings.map((f) => ({
          title: f.title,
          severity: f.severity,
          redactedEvidence: f.redactedEvidence,
          recommendation: f.recommendation,
        })),
      },
      assessmentSummary: {
        finalStatus: assessment.finalStatus,
        classificationReasons: assessment.classificationReasons,
        remainingDetectablePII: assessment.sanitizedSummary.remainingDetectablePII,
        remainingContextualFindings: assessment.sanitizedSummary.remainingContextualFindings,
        redactionRecommendations: assessment.redactionRecommendations,
      },
    },
  });
  assert.equal(aiPayload.context.assessmentSummary?.finalStatus, 'HIGH RESIDUAL RISK');
});

test('Scenario 6: Canonical category initialization & Zero-PII AI payload builder', () => {
  const counts = createEmptyCategoryCounts();
  assert.equal(Object.keys(counts).length, ALL_PII_CATEGORIES.length);
  for (const cat of ALL_PII_CATEGORIES) {
    assert.equal(counts[cat], 0);
  }

  const payload = buildSanitizedAIPayload({
    prompt: 'Summarize risk',
    messages: [
      { id: 'welcome', sender: 'assistant', text: 'Welcome', timestamp: 1 },
      { id: 'msg_err_1', sender: 'assistant', text: '⚠️ Error: rate limited', timestamp: 2 },
      { id: 'msg_user_1', sender: 'user', text: 'Why is risk high?', timestamp: 3 },
      { id: 'msg_ai_1', sender: 'assistant', text: 'Multiple critical entities detected.', timestamp: 4 },
    ],
    result: null,
    customRules: [
      {
        id: 'r1',
        name: 'Internal ID',
        description: 'Matches EMP IDs',
        pattern: 'EMP-\\d+',
        category: 'custom',
        confidence: 'high',
        enabled: true,
        createdAt: 100,
      },
    ],
  });

  const validated = SanitizedAIPayloadSchema.parse(payload);
  assert.equal(validated.conversationHistory?.length, 2);
  assert.deepEqual(validated.context.activeCustomRuleNames, ['Internal ID']);
  assert.throws(() =>
    SanitizedAIPayloadSchema.parse({
      ...payload,
      userPrompt: '',
    })
  );
});
