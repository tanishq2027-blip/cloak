import React, { useState } from 'react';
import { Copy, Check, Download, GitCompare, FileCheck, ShieldCheck, Flame } from 'lucide-react';
import { SanitizationResult } from '@/types/audit';
import { RedactionMode } from '@/types/pii';
import { Button } from '@/components/common/Button';
import { downloadCloakedFile } from '@/utils/download';

export interface OutputPanelProps {
  result: SanitizationResult | null;
  onNavigateToDiff: () => void;
  onNavigateToAudit: () => void;
  onNavigateToIntelligence?: () => void;
  onChangeMode: (mode: RedactionMode) => void;
}

export const OutputPanel: React.FC<OutputPanelProps> = ({
  result,
  onNavigateToDiff,
  onNavigateToAudit,
  onNavigateToIntelligence,
  onChangeMode,
}) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    if (!result?.sanitizedText) return;
    navigator.clipboard.writeText(result.sanitizedText);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownload = (format: 'txt' | 'json' | 'csv') => {
    if (!result?.sanitizedText) return;
    downloadCloakedFile({
      text: result.sanitizedText,
      originalFileName: result.fileName,
      format,
      metadata: result,
    });
  };

  return (
    <div className="flex flex-col h-full bg-white border border-[#E5E2DC] rounded-lg overflow-hidden">
      {/* Header */}
      <div className="px-4 py-3 border-b border-[#E5E2DC] bg-[#F3F1EC] flex items-center justify-between">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-[#3D7A5A]" />
          <span className="text-xs font-mono font-semibold uppercase tracking-wider text-[#1C1917]">
            Sanitized Stream
          </span>
          {result?.verification.verifiedClean && (
            <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-[#EDF5F0] text-[#3D7A5A] border border-[#3D7A5A]/20 font-semibold">
              0 Leaks
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          <Button
            variant="ghost"
            size="sm"
            onClick={handleCopy}
            disabled={!result}
            icon={copied ? <Check className="w-3.5 h-3.5 text-[#3D7A5A]" /> : <Copy className="w-3.5 h-3.5" />}
            className="text-xs"
          >
            {copied ? 'Copied' : 'Copy'}
          </Button>

          <div className="relative group">
            <Button
              variant="secondary"
              size="sm"
              disabled={!result}
              icon={<Download className="w-3.5 h-3.5" />}
              className="text-xs font-mono bg-white"
            >
              Export
            </Button>
            {result && (
              <div className="absolute right-0 top-full mt-1 w-36 bg-white border border-[#E5E2DC] rounded-md shadow-elevated py-1 z-20 hidden group-hover:block text-xs font-mono">
                <button
                  type="button"
                  onClick={() => handleDownload('txt')}
                  className="w-full text-left px-3 py-1.5 hover:bg-[#F3F1EC] text-[#1C1917] transition-colors"
                >
                  As .TXT
                </button>
                <button
                  type="button"
                  onClick={() => handleDownload('csv')}
                  className="w-full text-left px-3 py-1.5 hover:bg-[#F3F1EC] text-[#1C1917] transition-colors"
                >
                  As .CSV
                </button>
                <button
                  type="button"
                  onClick={() => handleDownload('json')}
                  className="w-full text-left px-3 py-1.5 hover:bg-[#F3F1EC] text-[#1C1917] transition-colors"
                >
                  As .JSON (Audit)
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Sanitized Text Viewer */}
      <div className="flex-1 min-h-0 flex flex-col p-4 space-y-2.5 overflow-hidden">
        <div className="flex-1 min-h-0 rounded-md border border-[#E5E2DC] bg-[#FAF9F6] p-3.5 overflow-y-auto custom-scrollbar">
          {result ? (
            <pre className="font-mono text-xs leading-relaxed text-[#1C1917] whitespace-pre-wrap select-all">
              {result.sanitizedText}
            </pre>
          ) : (
            <div className="h-full flex flex-col items-center justify-center text-center text-[#57534E] p-6">
              <FileCheck className="w-10 h-10 mb-3 text-[#D1CCC2]" />
              <p className="text-xs font-mono font-medium text-[#1C1917]">Output pending sanitization</p>
              <p className="text-xs text-[#57534E] mt-1 max-w-[200px]">
                Click "Sanitize & Verify" to generate clean output and proofs.
              </p>
            </div>
          )}
        </div>

        {/* Quick Mode Switcher & Verification Summary */}
        {result && (
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs font-mono bg-[#F3F1EC] p-2 rounded-md border border-[#E5E2DC]">
              <span className="text-[11px] text-[#57534E] uppercase">Mode:</span>
              <div className="flex items-center gap-1">
                {(['full_mask', 'partial_mask', 'pseudonymize'] as RedactionMode[]).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => onChangeMode(m)}
                    className={`px-2.5 py-1 rounded text-[10px] uppercase font-mono btn-tactile transition-colors ${
                      result.redactionMode === m
                        ? 'bg-[#C85A32] text-white font-semibold'
                        : 'text-[#57534E] hover:text-[#1C1917] hover:bg-white'
                    }`}
                  >
                    {m === 'full_mask' ? 'Full' : m === 'partial_mask' ? 'Partial' : 'Pseudo'}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between p-2.5 bg-[#EDF5F0] border border-[#3D7A5A]/20 rounded-md text-xs font-mono">
              <span className="text-[#3D7A5A] font-semibold flex items-center gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-[#3D7A5A]" />
                {result.entities.filter((e) => !e.excluded).length} sanitized ({result.processingTimeMs.toFixed(1)}ms)
              </span>
              <span className="text-[#57534E]">
                Risk: {result.verification.riskScorePre} → {result.verification.riskScorePost}
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Prominent Download Cloaked File Action */}
      {result && (
        <div className="px-4 py-2.5 border-t border-[#E5E2DC] bg-[#FAF9F6]">
          <Button
            variant="primary"
            size="md"
            onClick={() => handleDownload('txt')}
            icon={<Download className="w-4 h-4 stroke-[2.2]" />}
            className="w-full justify-center text-xs uppercase font-semibold tracking-wider py-2"
          >
            Download Cloaked File
          </Button>
        </div>
      )}

      {/* Navigation Quick Links to Diff, Risk Heatmap & Audit */}
      <div className="p-3.5 border-t border-[#E5E2DC] bg-[#F3F1EC] flex items-center justify-between gap-2">
        {onNavigateToIntelligence && (
          <Button
            variant="secondary"
            size="sm"
            disabled={!result}
            onClick={onNavigateToIntelligence}
            icon={<Flame className="w-3.5 h-3.5 text-[#C85A32]" />}
            className="flex-1 justify-center bg-white text-xs font-medium"
          >
            Risk & Heatmap
          </Button>
        )}

        <Button
          variant="secondary"
          size="sm"
          disabled={!result}
          onClick={onNavigateToDiff}
          icon={<GitCompare className="w-3.5 h-3.5 text-[#C85A32]" />}
          className="flex-1 justify-center bg-white text-xs font-medium"
        >
          Diff
        </Button>

        <Button
          variant="secondary"
          size="sm"
          disabled={!result}
          onClick={onNavigateToAudit}
          icon={<FileCheck className="w-3.5 h-3.5 text-[#3D7A5A]" />}
          className="flex-1 justify-center bg-white text-xs font-medium"
        >
          Audit
        </Button>
      </div>
    </div>
  );
};
