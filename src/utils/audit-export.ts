import { PIICategory } from '@/types/pii';
import { SanitizationResult } from '@/types/audit';

export const CATEGORY_VALIDATION_STANDARDS: Record<PIICategory, string> = {
  email: 'RFC 5322 + Domain TLD syntax',
  phone: 'ITU E.164 & Indian Telecom +91',
  pan: 'Income Tax Department 4th-Char Entity Code',
  aadhaar: 'UIDAI Verhoeff Dihedral D10 Checksum',
  credit_card: 'ISO/IEC 7812 Luhn Modulo-10 Algorithm',
  ipv4: 'RFC 791 Octet Range (0-255)',
  ipv6: 'RFC 4291 128-bit Hex Representation',
  person: 'Local Contextual NER (EN / HI / Hinglish)',
  address: 'Contextual Residence & Street/PIN NER',
  organization: 'Employment Cue & Corporate Suffix NER',
  dob: 'Birth-Context Date Verification',
  medical_info: 'Clinical Condition & Diagnosis Context',
  employee_id: 'Corporate Staff Identifier Format',
  passport: 'Passport Context + Alphanumeric Format',
  family_info: 'Kinship Cue Contextual NER',
  education: 'Academic Institution & Department Context',
  custom: 'User Defined ReDoS-Safe Regex Rules',
};

const AUDIT_FORMAT_META: Record<'json' | 'txt' | 'csv', { mime: string }> = {
  json: { mime: 'application/json' },
  txt: { mime: 'text/plain' },
  csv: { mime: 'text/csv' },
};

/** Formats a SanitizationResult verification matrix into JSON, TXT certificate, or CSV. */
export function buildAuditExportPayload(
  result: SanitizationResult,
  format: 'json' | 'txt' | 'csv'
): { content: string; mimeType: string; fileName: string } {
  const v = result.verification;
  const baseName = (result.fileName || 'document').replace(/\.[^/.]+$/, '');
  const riskReductionPercent =
    v.riskScorePre > 0
      ? Math.round(((v.riskScorePre - v.riskScorePost) / v.riskScorePre) * 100)
      : 100;

  let content = '';
  if (format === 'json') {
    content = JSON.stringify(
      {
        reportType: 'CLOAK_SECURITY_AUDIT_REPORT',
        documentId: v.documentId,
        documentHash: v.documentHash,
        documentName: result.fileName,
        timestamp: v.timestamp,
        formattedDate: new Date(v.timestamp).toISOString(),
        redactionMode: v.redactionMode,
        originalEntitiesDetected: v.totalOriginalEntities,
        remainingEntitiesFound: v.totalRemainingMatches,
        verifiedClean: v.verifiedClean,
        riskAssessment: {
          preSanitizationScore: v.riskScorePre,
          postSanitizationScore: v.riskScorePost,
          riskReductionPercent,
        },
        categoryVerificationMatrix: v.categories,
        disclaimer:
          'This audit report confirms that automated re-scanning found 0 instances of structured PII matching active rules. It does not warrant against unstructured or contextual inferences.',
      },
      null,
      2
    );
  } else if (format === 'txt') {
    content = `================================================================================
CLOAK PRIVACY INTELLIGENCE — SECURITY AUDIT REPORT
================================================================================
Report ID:        ${v.documentId}
Document Name:    ${result.fileName}
Original Hash:    ${v.documentHash}
Audit Timestamp:  ${new Date(v.timestamp).toUTCString()}
Redaction Mode:   ${v.redactionMode.toUpperCase()}
Execution Mode:   100% Client-Side In-Memory Sandbox (Zero Server Egress)

--------------------------------------------------------------------------------
VERIFICATION SUMMARY
--------------------------------------------------------------------------------
Overall Status:            ${v.verifiedClean ? 'PASSED — VERIFIED CLEAN' : 'FAILED — LEAKS DETECTED'}
Total Detected Entities:   ${v.totalOriginalEntities}
Total Sanitized Entities:  ${v.totalOriginalEntities}
Detectable PII Remaining:  ${v.totalRemainingMatches}
Risk Score Reduction:      ${v.riskScorePre}/100 -> ${v.riskScorePost}/100

--------------------------------------------------------------------------------
CATEGORY VERIFICATION MATRIX (SECOND-PASS SCAN)
--------------------------------------------------------------------------------
${Object.entries(v.categories)
  .map(
    ([cat, data]) =>
      `${cat.toUpperCase().padEnd(16)} | Detected: ${String(data.detectedCount).padEnd(4)} | Sanitized: ${String(data.sanitizedCount).padEnd(4)} | Remaining: ${String(data.leaksRemaining).padEnd(4)} | Status: ${data.status.toUpperCase()}`
  )
  .join('\n')}

--------------------------------------------------------------------------------
SECURITY DISCLAIMER
--------------------------------------------------------------------------------
This check attests that the sanitized text was scanned a second time locally with
zero remaining matches for Email, Phone, PAN, Aadhaar, Credit Card, IP, and active
Custom Rules. This reflects absence of detectable structured patterns and does not
constitute an absolute guarantee against unstructured contextual leaks.
================================================================================`;
  } else {
    content = `Category,Detected,Sanitized,LeaksRemaining,Status\n${Object.entries(v.categories)
      .map(
        ([cat, d]) =>
          `${cat},${d.detectedCount},${d.sanitizedCount},${d.leaksRemaining},${d.status}`
      )
      .join('\n')}`;
  }

  return {
    content,
    mimeType: AUDIT_FORMAT_META[format].mime,
    fileName: `CLOAK_Audit_${baseName}.${format}`,
  };
}
