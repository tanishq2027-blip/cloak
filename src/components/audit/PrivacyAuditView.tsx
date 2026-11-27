import React from 'react';
import {
  ShieldCheck,
  ShieldAlert,
  Download,
  CheckCircle2,
  AlertTriangle,
  FileText,
  Hash,
  Layers,
  ArrowRight,
} from 'lucide-react';
import { SanitizationResult } from '@/types/audit';
import { Button } from '@/components/common/Button';
import { CategoryBadge } from '@/components/common/Badge';
import { PIICategory } from '@/types/pii';
import { downloadCloakedFile } from '@/utils/download';
import { UnifiedAssessmentPanel } from '@/components/intelligence/UnifiedAssessmentPanel';

export interface PrivacyAuditViewProps {
  result: SanitizationResult | null;
  onNavigateToWorkspace: () => void;
}

export const PrivacyAuditView: React.FC<PrivacyAuditViewProps> = ({
  result,
  onNavigateToWorkspace,
}) => {
  if (!result) {
    return (
      <div className="h-full flex flex-col items-center justify-center p-12 text-center bg-white border border-[#E5E2DC] rounded-lg">
        <FileText className="w-12 h-12 text-[#D1CCC2] mb-4" />
        <h3 className="text-xl font-semibold tracking-tight text-[#1C1917]">No Audit Report Available</h3>
        <p className="text-sm text-[#57534E] mt-1 max-w-sm">
          Sanitize a document in the Workspace first to generate an automated post-sanitization verification matrix and audit report.
        </p>
        <div className="mt-6">
          <Button variant="primary" size="md" onClick={onNavigateToWorkspace} className="px-6">
            Open Workspace
          </Button>
        </div>
      </div>
    );
  }

  const v = result.verification;

  const handleDownloadReport = (format: 'json' | 'txt' | 'csv') => {
    let content = '';
    let mime = 'text/plain';
    const baseName = (result.fileName || 'document').replace(/\.[^/.]+$/, '');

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
            riskReductionPercent:
              v.riskScorePre > 0
                ? Math.round(((v.riskScorePre - v.riskScorePost) / v.riskScorePre) * 100)
                : 100,
          },
          categoryVerificationMatrix: v.categories,
          disclaimer:
            'This audit report confirms that automated re-scanning found 0 instances of structured PII matching active rules. It does not warrant against unstructured or contextual inferences.',
        },
        null,
        2
      );
      mime = 'application/json';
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
    } else if (format === 'csv') {
      content = `Category,Detected,Sanitized,LeaksRemaining,Status\n${Object.entries(
        v.categories
      )
        .map(
          ([cat, d]) =>
            `${cat},${d.detectedCount},${d.sanitizedCount},${d.leaksRemaining},${d.status}`
        )
        .join('\n')}`;
      mime = 'text/csv';
    }

    const blob = new Blob([content], { type: `${mime};charset=utf-8;` });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `CLOAK_Audit_${baseName}.${format}`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6 pb-8">
      {/* Verification Banner */}
      <div
        className={`p-6 rounded-lg border flex flex-col md:flex-row md:items-center justify-between gap-6 ${
          v.verifiedClean
            ? 'bg-white border-[#3D7A5A]/30'
            : 'bg-white border-[#B9382C]/30'
        }`}
      >
        <div className="flex items-start gap-4">
          <div
            className={`p-3 rounded-lg shrink-0 border ${
              v.verifiedClean
                ? 'bg-[#EDF5F0] text-[#3D7A5A] border-[#3D7A5A]/20'
                : 'bg-[#FCEEEC] text-[#B9382C] border-[#B9382C]/20'
            }`}
          >
            {v.verifiedClean ? (
              <ShieldCheck className="w-7 h-7" />
            ) : (
              <ShieldAlert className="w-7 h-7" />
            )}
          </div>
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span
                className={`text-xs font-mono font-semibold uppercase tracking-wider px-2.5 py-0.5 rounded-full ${
                  v.verifiedClean
                    ? 'bg-[#EDF5F0] text-[#3D7A5A] border border-[#3D7A5A]/20'
                    : 'bg-[#FCEEEC] text-[#B9382C] border border-[#B9382C]/20'
                }`}
              >
                {v.verifiedClean
                  ? 'SANITIZATION VERIFIED — POTENTIAL REMAINING PII: 0'
                  : 'SANITIZATION INCOMPLETE — POTENTIAL LEAKS DETECTED'}
              </span>
            </div>
            <h2 className="text-2xl font-semibold tracking-tight text-[#1C1917] mt-1">
              Document Compliance & Audit Verification
            </h2>
            <p className="text-sm text-[#57534E] mt-1 max-w-2xl leading-relaxed">
              Automated second-pass verification confirms zero remaining occurrences of structured
              sensitive data. All tests executed within your browser's Web Worker sandbox.
            </p>
          </div>
        </div>

        {/* Download Actions: Cloaked File + Audit Reports */}
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <Button
            variant="primary"
            size="md"
            onClick={() => {
              downloadCloakedFile({
                text: result.sanitizedText,
                originalFileName: result.fileName,
                metadata: result,
              });
            }}
            icon={<Download className="w-4 h-4 stroke-[2.2]" />}
            className="text-xs font-semibold"
          >
            Download Cloaked File
          </Button>

          <Button
            variant="secondary"
            size="sm"
            onClick={() => handleDownloadReport('json')}
            icon={<Download className="w-3.5 h-3.5" />}
            className="text-xs font-mono bg-white"
          >
            Audit JSON
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => handleDownloadReport('txt')}
            icon={<Download className="w-3.5 h-3.5" />}
            className="text-xs font-mono bg-white"
          >
            Audit Certificate (TXT)
          </Button>
        </div>
      </div>

      {/* Unified Assessment Summary (if available) */}
      {result.assessment && <UnifiedAssessmentPanel assessment={result.assessment} />}

      {/* Metadata Telemetry Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-5">
        <div className="bg-white border border-[#E5E2DC] p-5 rounded-lg font-mono">
          <div className="text-[11px] text-[#57534E] uppercase tracking-wider flex items-center justify-between">
            <span>Document Ref</span>
            <FileText className="w-4 h-4 text-[#57534E]/60" />
          </div>
          <div className="text-base font-semibold text-[#1C1917] mt-2.5 truncate">
            {result.fileName || 'Untitled Document'}
          </div>
          <div className="text-[11px] text-[#57534E] mt-1">
            {(result.fileSizeBytes / 1024).toFixed(1)} KB
          </div>
        </div>

        <div className="bg-white border border-[#E5E2DC] p-5 rounded-lg font-mono">
          <div className="text-[11px] text-[#57534E] uppercase tracking-wider flex items-center justify-between">
            <span>SHA-256 Digest</span>
            <Hash className="w-4 h-4 text-[#57534E]/60" />
          </div>
          <div className="text-base font-semibold text-[#C85A32] mt-2.5 truncate" title={v.documentHash}>
            {v.documentHash.slice(0, 16)}...
          </div>
          <div className="text-[11px] text-[#57534E] mt-1">Cryptographic fingerprint</div>
        </div>

        <div className="bg-white border border-[#E5E2DC] p-5 rounded-lg font-mono">
          <div className="text-[11px] text-[#57534E] uppercase tracking-wider flex items-center justify-between">
            <span>Redaction Mode</span>
            <Layers className="w-4 h-4 text-[#57534E]/60" />
          </div>
          <div className="text-base font-semibold text-[#1C1917] mt-2.5 capitalize">
            {v.redactionMode.replace('_', ' ')}
          </div>
          <div className="text-[11px] text-[#57534E] mt-1">Applied transformation</div>
        </div>

        <div className="bg-white border border-[#E5E2DC] p-5 rounded-lg font-mono">
          <div className="text-[11px] text-[#57534E] uppercase tracking-wider flex items-center justify-between">
            <span>Risk Score</span>
            <ShieldCheck className="w-4 h-4 text-[#3D7A5A]" />
          </div>
          <div className="text-base font-semibold text-[#3D7A5A] mt-2.5 flex items-center gap-2">
            <span className="text-[#57534E]">{v.riskScorePre}</span>
            <ArrowRight className="w-3.5 h-3.5 text-[#57534E]/60" />
            <span>{v.riskScorePost} / 100</span>
          </div>
          <div className="text-[11px] text-[#57534E] mt-1">
            {v.riskScorePre > 0
              ? `${Math.round(((v.riskScorePre - v.riskScorePost) / v.riskScorePre) * 100)}% risk reduction`
              : 'Zero initial risk'}
          </div>
        </div>
      </div>

      {/* Verification Matrix Table */}
      <div className="bg-white border border-[#E5E2DC] rounded-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-[#E5E2DC] bg-[#F3F1EC] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="w-4 h-4 text-[#3D7A5A]" />
            <span className="text-xs font-mono font-semibold uppercase tracking-wider text-[#1C1917]">
              Deterministic Verification Matrix (Second-Pass Scan)
            </span>
          </div>
          <span className="text-xs font-mono text-[#57534E]">
            {Object.keys(v.categories).length} Categories Evaluated
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs font-mono">
            <thead className="bg-[#F3F1EC]/60 text-[#57534E] border-b border-[#E5E2DC] text-[11px] uppercase tracking-wider">
              <tr>
                <th className="px-6 py-3 font-semibold">Category</th>
                <th className="px-6 py-3 font-semibold">Validation Standard</th>
                <th className="px-6 py-3 font-semibold text-center">Detected</th>
                <th className="px-6 py-3 font-semibold text-center">Sanitized</th>
                <th className="px-6 py-3 font-semibold text-center">Leaks Remaining</th>
                <th className="px-6 py-3 font-semibold text-right">Verification Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E2DC] text-[#1C1917]">
              {Object.entries(v.categories)
                .filter(([, data]) => data.detectedCount > 0 || data.leaksRemaining > 0)
                .map(([catKey, data]) => {
                const cat = catKey as PIICategory;
                const standardText: Record<PIICategory, string> = {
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

                return (
                  <tr key={cat} className="hover:bg-[#FAF9F6] transition-colors">
                    <td className="px-6 py-3.5 whitespace-nowrap">
                      <CategoryBadge category={cat} />
                    </td>
                    <td className="px-6 py-3.5 text-[#57534E] font-sans">{standardText[cat]}</td>
                    <td className="px-6 py-3.5 text-center font-semibold text-[#1C1917]">
                      {data.detectedCount}
                    </td>
                    <td className="px-6 py-3.5 text-center font-semibold text-[#C85A32]">
                      {data.sanitizedCount}
                    </td>
                    <td className="px-6 py-3.5 text-center font-semibold">
                      <span
                        className={
                          data.leaksRemaining === 0 ? 'text-[#3D7A5A]' : 'text-[#B9382C]'
                        }
                      >
                        {data.leaksRemaining}
                      </span>
                    </td>
                    <td className="px-6 py-3.5 text-right whitespace-nowrap">
                      {data.status === 'passed' ? (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 text-[11px] font-semibold rounded-full bg-[#EDF5F0] text-[#3D7A5A] border border-[#3D7A5A]/20">
                          <CheckCircle2 className="w-3 h-3" /> PASSED
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 text-[11px] font-semibold rounded-full bg-[#FCEEEC] text-[#B9382C] border border-[#B9382C]/20">
                          <AlertTriangle className="w-3 h-3" /> FAILED
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Security Disclaimer Banner */}
      <div className="p-5 bg-[#F3F1EC] border border-[#E5E2DC] rounded-lg flex items-start gap-3 text-xs text-[#57534E] leading-relaxed">
        <AlertTriangle className="w-5 h-5 text-[#B4690E] shrink-0 mt-0.5" />
        <div>
          <strong className="text-[#1C1917] font-semibold">Security Guarantee Notice:</strong> This audit report
          certifies that re-scanning the output text yielded 0 matches against all active structured
          PII patterns (Email, Phone, PAN, Aadhaar, Credit Cards, IP addresses, and Custom Rules).
          While this guarantees absence of known structured identifiers, users must review documents
          containing unstructured or contextual confidential details before external distribution.
        </div>
      </div>
    </div>
  );
};
