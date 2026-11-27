import React, { useState, useRef } from 'react';
import {
  UploadCloud,
  Download,
  Copy,
  Check,
  ShieldCheck,
  ShieldAlert,
  Sparkles,
  GitCompare,
  FileCheck2,
  Sliders,
  RotateCcw,
  Bot,
  Flame,
  AlertTriangle,
} from 'lucide-react';
import { RedactionMode } from '@/types/pii';
import { CustomRule } from '@/types/rules';
import { SanitizationResult } from '@/types/audit';
import { sanitizerWorkerClient } from '@/workers/worker-client';
import { downloadCloakedFile, readFileAsText } from '@/utils/download';
import { ENTERPRISE_SAMPLE_DOCUMENT } from '@/sample-data/enterprise-sample';
import { Button } from '@/components/common/Button';

export interface ExpressDropzoneProps {
  customRules: CustomRule[];
  onSanitizationComplete: (result: SanitizationResult) => void;
  onNavigateToView: (view: 'workspace' | 'diff' | 'audit' | 'ai' | 'intelligence') => void;
  initialResult?: SanitizationResult | null;
  className?: string;
}

const MODE_LABELS: Record<RedactionMode, string> = {
  full_mask: 'Full Mask',
  partial_mask: 'Partial Mask',
  pseudonymize: 'Pseudonymize',
};

export const ExpressDropzone: React.FC<ExpressDropzoneProps> = ({
  customRules,
  onSanitizationComplete,
  onNavigateToView,
  initialResult = null,
  className = '',
}) => {
  const [mode, setMode] = useState<RedactionMode>(initialResult?.redactionMode || 'full_mask');
  const [result, setResult] = useState<SanitizationResult | null>(initialResult);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [copied, setCopied] = useState(false);
  const [format, setFormat] = useState<'txt' | 'csv' | 'json'>('txt');
  const [textInput, setTextInput] = useState('');
  const [showTextInput, setShowTextInput] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const processText = async (text: string, fileName?: string) => {
    if (!text.trim() || isProcessing) return;

    setIsProcessing(true);
    setErrorMessage(null);
    try {
      const sanitized = await sanitizerWorkerClient.runSanitization({
        id: `san_${Date.now()}`,
        text,
        fileName:
          fileName ||
          (text === ENTERPRISE_SAMPLE_DOCUMENT ? 'enterprise_incident.txt' : 'document.txt'),
        mode,
        customRules,
        excludedEntityIds: [],
      });

      setResult(sanitized);
      onSanitizationComplete(sanitized);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Sanitization processing failed');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleFileLoad = async (file: File) => {
    try {
      const content = await readFileAsText(file);
      if (content) {
        await processText(content, file.name);
      } else {
        setErrorMessage(`File "${file.name}" appears to be empty.`);
      }
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to read local file');
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      void handleFileLoad(file);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      void handleFileLoad(file);
    }
  };

  const handleLoadSample = () => {
    void processText(ENTERPRISE_SAMPLE_DOCUMENT, 'enterprise_incident.txt');
  };

  const handlePasteSubmit = () => {
    if (textInput.trim()) {
      void processText(textInput.trim(), 'pasted_document.txt');
      setTextInput('');
      setShowTextInput(false);
    }
  };

  const handleDownload = () => {
    if (!result) return;
    downloadCloakedFile({
      text: result.sanitizedText,
      originalFileName: result.fileName,
      format,
      metadata: result,
    });
  };

  const handleCopy = () => {
    if (!result) return;
    navigator.clipboard.writeText(result.sanitizedText);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleReset = () => {
    setResult(null);
    setTextInput('');
    setErrorMessage(null);
  };

  const redactedCount = result ? result.entities.filter((e) => !e.excluded).length : 0;

  return (
    <div className={`relative ${className}`}>
      {errorMessage && (
        <div
          role="alert"
          className="mb-3 px-4 py-2.5 rounded-md bg-[#FCEEEC] border border-[#B9382C]/25 text-xs text-[#B9382C] flex items-center justify-between gap-3"
        >
          <span className="flex items-center gap-2 font-medium">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            {errorMessage}
          </span>
          <button
            type="button"
            onClick={() => setErrorMessage(null)}
            className="text-[11px] font-mono underline hover:text-[#1C1917]"
          >
            Dismiss
          </button>
        </div>
      )}

      {!result ? (
        /* State 1: Clean Bordered Drop & Quick Run Zone */
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          className={`bg-white rounded-lg p-6 md:p-8 transition-colors border-2 border-dashed ${
            isDragging
              ? 'border-[#C85A32] bg-[#FDF0EB]/40'
              : 'border-[#D1CCC2] hover:border-[#C85A32]/60'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
            <div className="flex items-center gap-2.5">
              <span className="text-xs font-mono font-semibold uppercase tracking-wider text-[#57534E]">
                Mode:
              </span>
              <div className="flex bg-[#F3F1EC] p-0.5 rounded-md border border-[#E5E2DC] text-xs">
                {(['full_mask', 'partial_mask', 'pseudonymize'] as RedactionMode[]).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setMode(m)}
                    className={`px-3 py-1 rounded text-xs font-medium transition-colors ${
                      mode === m
                        ? 'bg-white text-[#1C1917] font-semibold border border-[#E5E2DC] shadow-card'
                        : 'text-[#57534E] hover:text-[#1C1917]'
                    }`}
                  >
                    {MODE_LABELS[m]}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={handleLoadSample}
              disabled={isProcessing}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#F3F1EC] hover:bg-[#E5E2DC] text-[#1C1917] border border-[#E5E2DC] text-xs font-mono transition-colors btn-tactile"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#C85A32]" />
              <span>Load Sample Data</span>
            </button>
          </div>

          {showTextInput ? (
            <div className="space-y-4">
              <textarea
                value={textInput}
                onChange={(e) => setTextInput(e.target.value)}
                placeholder="Paste sensitive text, customer records, server logs, or CSV data here..."
                rows={6}
                className="w-full p-4 rounded-md bg-[#FAF9F6] border border-[#E5E2DC] text-xs font-mono text-[#1C1917] placeholder-[#57534E]/50 focus:outline-none focus:border-[#C85A32]"
              />
              <div className="flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => setShowTextInput(false)}
                  className="text-xs text-[#57534E] hover:text-[#1C1917] hover:underline"
                >
                  ← Back to File Drop
                </button>
                <Button
                  variant="primary"
                  size="md"
                  onClick={handlePasteSubmit}
                  disabled={!textInput.trim() || isProcessing}
                  loading={isProcessing}
                >
                  Sanitize & Download
                </Button>
              </div>
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center py-8 text-center">
              <div className="w-12 h-12 rounded-lg bg-[#FDF0EB] border border-[#C85A32]/20 flex items-center justify-center text-[#C85A32] mb-4">
                {isProcessing ? (
                  <Sparkles className="w-6 h-6 animate-spin" />
                ) : (
                  <UploadCloud className="w-6 h-6" />
                )}
              </div>

              <h3 className="text-lg font-semibold tracking-tight text-[#1C1917] mb-1">
                {isProcessing ? 'Sanitizing locally in Web Worker...' : 'Drop your document here'}
              </h3>
              <p className="text-sm text-[#57534E] max-w-sm mb-5 leading-relaxed">
                Accepts <span className="font-mono font-medium text-[#1C1917]">.TXT</span>,{' '}
                <span className="font-mono font-medium text-[#1C1917]">.CSV</span>, or{' '}
                <span className="font-mono font-medium text-[#1C1917]">.JSON</span>. Processed 100% in-memory in your browser.
              </p>

              <div className="flex flex-wrap items-center justify-center gap-3">
                <Button
                  variant="primary"
                  size="md"
                  onClick={() => fileInputRef.current?.click()}
                  loading={isProcessing}
                  icon={<UploadCloud className="w-4 h-4" />}
                >
                  Select File
                </Button>

                <button
                  type="button"
                  onClick={() => setShowTextInput(true)}
                  className="px-4 py-2 rounded-md bg-[#F3F1EC] hover:bg-[#E5E2DC] text-sm font-medium text-[#1C1917] border border-[#E5E2DC] btn-tactile transition-colors"
                >
                  or Paste Raw Text
                </button>
              </div>

              <input
                ref={fileInputRef}
                type="file"
                accept=".txt,.csv,.json,.log"
                onChange={handleFileChange}
                className="hidden"
              />
            </div>
          )}

          <div className="mt-4 pt-4 border-t border-[#E5E2DC] flex items-center justify-between text-xs font-mono text-[#57534E]">
            <span className="flex items-center gap-1.5 text-[#3D7A5A]">
              <ShieldCheck className="w-4 h-4" />
              Zero Server Uploads
            </span>
            <span>Deterministic Checksums Active</span>
          </div>
        </div>
      ) : (
        /* State 2: Crisp One-Click Cloaked Result Card */
        <div className="bg-white rounded-lg p-6 md:p-8 space-y-6 border border-[#E5E2DC] shadow-card animate-fade-in">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div
                className={`w-10 h-10 rounded-md border flex items-center justify-center ${
                  result.verification.verifiedClean
                    ? 'bg-[#EDF5F0] border-[#3D7A5A]/20 text-[#3D7A5A]'
                    : 'bg-[#FCEEEC] border-[#B9382C]/20 text-[#B9382C]'
                }`}
              >
                {result.verification.verifiedClean ? (
                  <ShieldCheck className="w-6 h-6 stroke-[2.2]" />
                ) : (
                  <ShieldAlert className="w-6 h-6 stroke-[2.2]" />
                )}
              </div>
              <div>
                <span
                  className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-mono font-semibold border uppercase tracking-wide ${
                    result.verification.verifiedClean
                      ? 'bg-[#EDF5F0] text-[#3D7A5A] border-[#3D7A5A]/25'
                      : 'bg-[#FCEEEC] text-[#B9382C] border-[#B9382C]/25'
                  }`}
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      result.verification.verifiedClean ? 'bg-[#3D7A5A]' : 'bg-[#B9382C]'
                    }`}
                  />
                  {result.verification.verifiedClean
                    ? 'SANITIZATION VERIFIED • 0 PII REMAINING'
                    : `REVIEW NEEDED • ${result.verification.totalRemainingMatches} MATCHES REMAINING`}
                </span>
                <p className="text-xs text-[#57534E] mt-1">
                  {redactedCount} sensitive entities redacted in{' '}
                  <span className="font-mono font-medium text-[#1C1917]">
                    {result.processingTimeMs.toFixed(1)} ms
                  </span>
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#F3F1EC] hover:bg-[#E5E2DC] text-xs font-medium text-[#1C1917] border border-[#E5E2DC] transition-colors btn-tactile"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Sanitize Another</span>
            </button>
          </div>

          <div className="p-4 rounded-md bg-[#FAF9F6] border border-[#E5E2DC] space-y-2">
            <div className="flex items-center justify-between text-[11px] font-mono text-[#57534E]">
              <span>Preview: {result.fileName || 'sanitized_document'}</span>
              <span>Mode: {result.redactionMode}</span>
            </div>
            <pre className="text-xs font-mono leading-relaxed text-[#1C1917] overflow-x-auto max-h-36 select-all">
              {result.sanitizedText.slice(0, 450)}
              {result.sanitizedText.length > 450 ? '...' : ''}
            </pre>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <Button
              variant="primary"
              size="lg"
              onClick={handleDownload}
              icon={<Download className="w-4 h-4 stroke-[2.2]" />}
              className="flex-1 min-w-[220px] justify-center text-sm font-semibold py-2.5"
            >
              Download Cloaked File ({format.toUpperCase()})
            </Button>

            <select
              value={format}
              onChange={(e) => setFormat(e.target.value as 'txt' | 'csv' | 'json')}
              className="px-3.5 py-2.5 rounded-md bg-[#F3F1EC] border border-[#E5E2DC] text-xs font-mono text-[#1C1917] focus:outline-none focus:border-[#C85A32] cursor-pointer"
            >
              <option value="txt">.TXT Format</option>
              <option value="csv">.CSV Format</option>
              <option value="json">.JSON Audit</option>
            </select>

            <Button
              variant="secondary"
              size="lg"
              onClick={handleCopy}
              icon={copied ? <Check className="w-4 h-4 text-[#3D7A5A]" /> : <Copy className="w-4 h-4" />}
              className="px-4 py-2.5 text-xs font-mono"
            >
              {copied ? 'Copied!' : 'Copy Output'}
            </Button>
          </div>

          <div className="pt-4 border-t border-[#E5E2DC] flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs text-[#57534E]">Inspect or continue workflow:</span>
            <div className="flex flex-wrap items-center gap-4 text-xs font-medium">
              <button
                type="button"
                onClick={() => onNavigateToView('intelligence')}
                className="text-[#C85A32] hover:underline flex items-center gap-1"
              >
                <Flame className="w-3.5 h-3.5" />
                <span>Risk & Heatmap →</span>
              </button>

              <button
                type="button"
                onClick={() => onNavigateToView('diff')}
                className="text-[#C85A32] hover:underline flex items-center gap-1"
              >
                <GitCompare className="w-3.5 h-3.5" />
                <span>Diff Viewer →</span>
              </button>

              <button
                type="button"
                onClick={() => onNavigateToView('audit')}
                className="text-[#C85A32] hover:underline flex items-center gap-1"
              >
                <FileCheck2 className="w-3.5 h-3.5" />
                <span>View Audit Report →</span>
              </button>

              <button
                type="button"
                onClick={() => onNavigateToView('workspace')}
                className="text-[#C85A32] hover:underline flex items-center gap-1"
              >
                <Sliders className="w-3.5 h-3.5" />
                <span>Open in Workspace →</span>
              </button>

              <button
                type="button"
                onClick={() => onNavigateToView('ai')}
                className="text-[#57534E] hover:text-[#1C1917] hover:underline flex items-center gap-1"
              >
                <Bot className="w-3.5 h-3.5" />
                <span>Ask CLOAK AI →</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
