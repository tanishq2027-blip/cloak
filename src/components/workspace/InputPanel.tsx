import React, { useRef } from 'react';
import { UploadCloud, FileText, Trash2, Sparkles, Shield } from 'lucide-react';
import { RedactionMode } from '@/types/pii';
import { Button } from '@/components/common/Button';
import { ENTERPRISE_SAMPLE_DOCUMENT } from '@/sample-data/enterprise-sample';

export interface InputPanelProps {
  text: string;
  onChangeText: (newText: string) => void;
  fileName?: string;
  onSelectFile: (file: File) => void;
  mode: RedactionMode;
  onChangeMode: (mode: RedactionMode) => void;
  onSanitize: () => void;
  isProcessing: boolean;
  onClear: () => void;
}

export const InputPanel: React.FC<InputPanelProps> = ({
  text,
  onChangeText,
  fileName,
  onSelectFile,
  mode,
  onChangeMode,
  onSanitize,
  isProcessing,
  onClear,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      onSelectFile(e.dataTransfer.files[0]);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      onSelectFile(e.target.files[0]);
    }
  };

  const modeDescriptions: Record<RedactionMode, { title: string; desc: string }> = {
    full_mask: {
      title: 'Full Mask',
      desc: 'Replaces with tags (e.g. [EMAIL_REDACTED])',
    },
    partial_mask: {
      title: 'Partial Mask',
      desc: 'Preserves context (e.g. j***@gmail.com)',
    },
    pseudonymize: {
      title: 'Pseudonymize',
      desc: 'Consistent namespace (e.g. [EMAIL_001])',
    },
  };

  return (
    <div className="flex flex-col h-full bg-white border border-[#E5E2DC] rounded-lg overflow-hidden">
      {/* Header */}
      <div className="px-4 py-3 border-b border-[#E5E2DC] bg-[#F3F1EC] flex items-center justify-between">
        <div className="flex items-center gap-2">
          <FileText className="w-4 h-4 text-[#C85A32]" />
          <span className="text-xs font-mono font-semibold uppercase tracking-wider text-[#1C1917]">
            Raw Input
          </span>
          {fileName && (
            <span className="text-xs font-mono text-[#57534E] bg-white px-2 py-0.5 rounded border border-[#E5E2DC] truncate max-w-[140px]">
              {fileName}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => onChangeText(ENTERPRISE_SAMPLE_DOCUMENT)}
            icon={<Sparkles className="w-3.5 h-3.5 text-[#C85A32]" />}
            className="text-xs font-mono bg-white"
            title="Load sample document with PAN, Aadhaar, Cards, IPs, and Emails"
          >
            Sample Data
          </Button>
          {text && (
            <button
              type="button"
              onClick={onClear}
              className="p-1.5 rounded-md text-[#57534E] hover:text-[#B9382C] hover:bg-[#FCEEEC] btn-tactile transition-colors"
              title="Clear text"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Editor & Dropzone */}
      <div className="flex-1 min-h-0 flex flex-col p-4 space-y-2 overflow-hidden">
        <div
          onDrop={handleDrop}
          onDragOver={handleDragOver}
          className="relative flex-1 min-h-0 rounded-md border border-dashed border-[#D1CCC2] hover:border-[#C85A32] transition-colors bg-[#FAF9F6] flex flex-col overflow-hidden"
        >
          <textarea
            value={text}
            onChange={(e) => onChangeText(e.target.value)}
            placeholder="Paste text, CSV logs, or drag & drop a .txt/.csv file here...&#10;&#10;All detection, checksums, and redaction execute 100% locally in your browser memory."
            className="flex-1 min-h-0 w-full p-3.5 bg-transparent resize-none text-xs font-mono leading-relaxed text-[#1C1917] placeholder-[#57534E]/50 focus:outline-none overflow-y-auto custom-scrollbar"
            spellCheck={false}
          />

          {!text && (
            <div className="absolute inset-0 pointer-events-none flex flex-col items-center justify-center p-6 text-center">
              <div className="w-10 h-10 rounded-md bg-white border border-[#E5E2DC] flex items-center justify-center text-[#57534E] mb-3">
                <UploadCloud className="w-5 h-5" />
              </div>
              <p className="text-sm font-medium text-[#1C1917]">
                Drag and drop a <span className="font-mono text-[#C85A32]">.txt</span> or{' '}
                <span className="font-mono text-[#C85A32]">.csv</span> file
              </p>
              <p className="text-xs text-[#57534E] mt-1">or paste text directly into this panel</p>
              <div className="mt-4 pointer-events-auto">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => fileInputRef.current?.click()}
                  icon={<UploadCloud className="w-3.5 h-3.5" />}
                  className="text-xs font-mono bg-white"
                >
                  Browse Files
                </Button>
              </div>
            </div>
          )}

          <input
            ref={fileInputRef}
            type="file"
            accept=".txt,.csv,.json,.log"
            onChange={handleFileChange}
            className="hidden"
          />
        </div>

        {/* Character & Byte Counter */}
        <div className="flex items-center justify-between text-[11px] font-mono text-[#57534E] px-1">
          <span>{text.length.toLocaleString()} characters</span>
          <span>{(new Blob([text]).size / 1024).toFixed(1)} KB</span>
        </div>
      </div>

      {/* Redaction Mode Selection & Primary CTA */}
      <div className="p-4 border-t border-[#E5E2DC] bg-[#FAF9F6] space-y-3">
        <div>
          <label className="text-[10px] font-mono font-semibold uppercase text-[#57534E] block mb-1.5 tracking-wider">
            Redaction Mode
          </label>
          <div className="grid grid-cols-3 gap-1.5 bg-[#F3F1EC] p-1 rounded-md border border-[#E5E2DC]">
            {(['full_mask', 'partial_mask', 'pseudonymize'] as RedactionMode[]).map((m) => {
              const active = mode === m;
              const info = modeDescriptions[m];
              return (
                <button
                  key={m}
                  type="button"
                  onClick={() => onChangeMode(m)}
                  className={`p-2 rounded text-left btn-tactile transition-colors ${
                    active
                      ? 'bg-white border border-[#E5E2DC] border-b-2 border-b-[#C85A32] text-[#1C1917] shadow-card'
                      : 'border border-transparent text-[#57534E] hover:text-[#1C1917] hover:bg-white/60'
                  }`}
                >
                  <div className="text-xs font-semibold text-[#1C1917] tracking-tight">{info.title}</div>
                  <div className="text-[10px] text-[#57534E] line-clamp-1 mt-0.5 leading-tight">{info.desc}</div>
                </button>
              );
            })}
          </div>
        </div>

        <Button
          variant="primary"
          size="lg"
          onClick={onSanitize}
          disabled={!text.trim() || isProcessing}
          loading={isProcessing}
          className="w-full justify-center py-2.5 text-xs uppercase font-semibold tracking-wider"
          icon={<Shield className="w-4 h-4 stroke-[2.2]" />}
        >
          {isProcessing ? 'Sanitizing Locally...' : 'Sanitize & Verify Document'}
        </Button>
      </div>
    </div>
  );
};
