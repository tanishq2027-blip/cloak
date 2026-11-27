import { SanitizationResult } from '@/types/audit';

export interface DownloadCloakedFileOptions {
  text: string;
  originalFileName?: string;
  format?: 'txt' | 'csv' | 'json';
  metadata?: SanitizationResult | null;
}

/**
 * Downloads the cloaked (sanitized) file to the user's device locally
 * Preserves the original file extension and appends '_cloaked'
 */
export function downloadCloakedFile({
  text,
  originalFileName,
  format = 'txt',
  metadata,
}: DownloadCloakedFileOptions): void {
  if (!text) {
    alert('No sanitized text available to download.');
    return;
  }

  // Derive target filename
  let baseName = 'document';
  let ext = format;

  if (originalFileName) {
    const match = originalFileName.match(/^(.+?)(\.[^.]+)?$/);
    if (match) {
      baseName = match[1];
      if (match[2] && format === 'txt') {
        // If user didn't explicitly override format, keep original extension
        const origExt = match[2].slice(1).toLowerCase();
        if (['txt', 'csv', 'json', 'log'].includes(origExt)) {
          ext = origExt as 'txt' | 'csv' | 'json';
        }
      }
    }
  }

  const finalFileName = `${baseName}_cloaked.${ext}`;

  let contentToDownload = text;
  let mimeType = 'text/plain';

  if (ext === 'json') {
    mimeType = 'application/json';
    if (metadata) {
      contentToDownload = JSON.stringify(
        {
          id: metadata.id,
          fileName: finalFileName,
          sanitizedText: text,
          redactionMode: metadata.redactionMode,
          totalSanitizedEntities: metadata.entities.filter((e) => !e.excluded).length,
          verification: metadata.verification,
          createdAt: metadata.createdAt,
        },
        null,
        2
      );
    }
  } else if (ext === 'csv') {
    mimeType = 'text/csv';
  }

  const blob = new Blob([contentToDownload], { type: `${mimeType};charset=utf-8;` });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = finalFileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Downloads a structured privacy audit report in JSON, CSV, or Markdown
 */
export function downloadAuditReport(
  result: SanitizationResult,
  format: 'json' | 'csv' | 'markdown'
): void {
  const baseName = (result.fileName || 'sanitization_audit').replace(/\.[^/.]+$/, '');
  let content = '';
  let mime = 'text/plain';
  let ext = 'txt';

  if (format === 'json') {
    content = JSON.stringify(result, null, 2);
    mime = 'application/json';
    ext = 'json';
  } else if (format === 'csv') {
    const rows = [
      ['Entity ID', 'Category', 'Rule Name', 'Confidence', 'Original Value', 'Start', 'End', 'Excluded'],
      ...result.entities.map((e) => [
        e.id,
        e.category,
        e.ruleName,
        e.confidence,
        `"${e.value.replace(/"/g, '""')}"`,
        e.startIndex,
        e.endIndex,
        e.excluded ? 'YES' : 'NO',
      ]),
    ];
    content = rows.map((r) => r.join(',')).join('\n');
    mime = 'text/csv';
    ext = 'csv';
  } else {
    // Markdown report
    content = `# CLOAK — Privacy Sanitization Audit Report
**Document:** ${result.fileName || 'Untitled Document'}
**Audit ID:** ${result.id}
**Timestamp:** ${new Date(result.createdAt).toISOString()}
**Redaction Mode:** ${result.redactionMode}
**Status:** ${result.verification.verifiedClean ? 'VERIFIED CLEAN (0 PII Leaks Remaining)' : 'WARNING (Remaining PII Detected)'}

---

## Verification Telemetry
- **SHA-256 Hash:** \`${result.verification.documentHash}\`
- **Total Entities Detected:** ${result.entities.length}
- **Total Entities Redacted:** ${result.entities.filter((e) => !e.excluded).length}
- **Remaining PII Matches:** ${result.verification.totalRemainingMatches}
- **Processing Time:** ${result.processingTimeMs.toFixed(1)} ms
- **Pre-Sanitization Risk Score:** ${result.verification.riskScorePre} / 100
- **Post-Sanitization Risk Score:** ${result.verification.riskScorePost} / 100

---

## Detected Entity Breakdown
${result.entities
  .map(
    (e, idx) =>
      `${idx + 1}. **[${e.category.toUpperCase()}]** \`${e.value}\` — Confidence: ${e.confidence} (${e.reason})${
        e.excluded ? ' *(EXCLUDED BY USER)*' : ''
      }`
  )
  .join('\n')}

---
*Generated client-side by CLOAK (Zero Server Exposure).*
`;
    mime = 'text/markdown';
    ext = 'md';
  }

  const blob = new Blob([content], { type: `${mime};charset=utf-8;` });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${baseName}_audit_report.${ext}`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
