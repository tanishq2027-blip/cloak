import React from 'react';
import { motion } from 'framer-motion';
import { Check, ShieldCheck, Cpu, XCircle } from 'lucide-react';
import { StageProgress } from '@/types/worker';
import { Button } from '@/components/common/Button';

export interface ProcessingModalProps {
  isOpen: boolean;
  progress: StageProgress | null;
  detectedCount: number;
  fileSizeBytes: number;
  onCancel: () => void;
  isComplete: boolean;
  completionSummary?: {
    detected: number;
    sanitized: number;
    remaining: number;
    elapsedMs: number;
  };
  onViewResults: () => void;
}

const STAGES = [
  { stage: 'init_local_env', label: 'Initializing local environment' },
  { stage: 'reading_document', label: 'Reading document' },
  { stage: 'detecting_entities', label: 'Detecting sensitive entities' },
  { stage: 'classifying_pii', label: 'Classifying PII' },
  { stage: 'applying_redaction', label: 'Applying redaction rules' },
  { stage: 'generating_output', label: 'Generating sanitized document' },
  { stage: 'running_verification', label: 'Running security verification' },
  { stage: 'generating_report', label: 'Generating audit report' },
];

export const ProcessingModal: React.FC<ProcessingModalProps> = ({
  isOpen,
  progress,
  detectedCount,
  fileSizeBytes,
  onCancel,
  isComplete,
  completionSummary,
  onViewResults,
}) => {
  if (!isOpen) return null;

  const currentStageNum = progress ? progress.stageNumber : 1;
  const percentage = progress ? progress.percentage : 0;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-6 bg-black/20">
      <motion.div
        initial={{ opacity: 0, scale: 0.97 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.97 }}
        transition={{ type: 'spring', duration: 0.24, bounce: 0 }}
        className="w-full max-w-xl bg-white border border-[#E5E2DC] rounded-lg shadow-elevated overflow-hidden"
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-[#E5E2DC] bg-[#FAF9F6] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Cpu className="w-5 h-5 text-[#C85A32]" />
            <span className="text-base font-semibold tracking-tight text-[#1C1917]">
              CLOAK Processing Engine
            </span>
          </div>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 text-[10px] font-mono font-semibold rounded-full bg-[#EDF5F0] text-[#3D7A5A] border border-[#3D7A5A]/20">
            <span className="w-1.5 h-1.5 rounded-full bg-[#3D7A5A]" />
            LOCAL PROCESSING ACTIVE
          </span>
        </div>

        {/* Content Body */}
        <div className="p-6 space-y-5">
          {/* Progress Bar & Percentage */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs font-mono">
              <span className="text-[#57534E]">
                {isComplete ? 'SANITIZATION COMPLETE' : progress?.label || 'Processing in worker...'}
              </span>
              <span className="font-bold text-[#C85A32]">
                {isComplete ? '100%' : `${percentage}%`}
              </span>
            </div>
            <div className="h-2 w-full bg-[#F3F1EC] rounded-full overflow-hidden border border-[#E5E2DC]">
              <motion.div
                className="h-full bg-[#C85A32] rounded-full"
                initial={{ width: 0 }}
                animate={{ width: isComplete ? '100%' : `${percentage}%` }}
                transition={{ duration: 0.2, ease: 'easeOut' }}
              />
            </div>
          </div>

          {/* 8-Stage Checklist */}
          <div className="space-y-1.5 border border-[#E5E2DC] bg-[#FAF9F6] rounded-lg p-3.5 max-h-64 overflow-y-auto custom-scrollbar">
            {STAGES.map((s, idx) => {
              const stageIndex = idx + 1;
              const isPast = stageIndex < currentStageNum || isComplete;
              const isCurrent = stageIndex === currentStageNum && !isComplete;

              return (
                <div
                  key={s.stage}
                  className={`flex items-center justify-between px-3 py-1.5 rounded text-xs font-mono transition-colors ${
                    isCurrent
                      ? 'bg-[#FDF0EB] text-[#1C1917] font-semibold border border-[#C85A32]/30'
                      : isPast
                      ? 'text-[#1C1917]'
                      : 'text-[#57534E]/60'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <span className="text-[10px] w-4 text-[#57534E]">0{stageIndex}</span>
                    <span>{s.label}</span>
                  </div>

                  {isPast ? (
                    <motion.div
                      initial={{ scale: 0.8, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      className="text-[#3D7A5A] bg-[#EDF5F0] p-0.5 rounded-full"
                    >
                      <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                    </motion.div>
                  ) : isCurrent ? (
                    <svg className="animate-spin h-3.5 w-3.5 text-[#C85A32]" viewBox="0 0 24 24" fill="none">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                    </svg>
                  ) : (
                    <span className="w-3.5 h-3.5 rounded-full border border-[#D1CCC2] block" />
                  )}
                </div>
              );
            })}
          </div>

          {/* Live Telemetry Bar */}
          <div className="grid grid-cols-3 gap-4 p-3.5 bg-[#F3F1EC] rounded-lg border border-[#E5E2DC] text-center font-mono">
            <div>
              <div className="text-[10px] text-[#57534E] uppercase">Entities Found</div>
              <div className="text-base font-bold text-[#1C1917] mt-0.5">{detectedCount}</div>
            </div>
            <div>
              <div className="text-[10px] text-[#57534E] uppercase">File Size</div>
              <div className="text-base font-bold text-[#1C1917] mt-0.5">
                {(fileSizeBytes / 1024).toFixed(1)} KB
              </div>
            </div>
            <div>
              <div className="text-[10px] text-[#57534E] uppercase">Network Outflow</div>
              <div className="text-base font-bold text-[#3D7A5A] mt-0.5">0 KB (Local)</div>
            </div>
          </div>

          {/* Completion Summary or Cancel Action */}
          {isComplete && completionSummary ? (
            <div className="p-4 bg-[#EDF5F0] border border-[#3D7A5A]/25 rounded-lg space-y-3">
              <div className="flex items-center gap-2 text-[#3D7A5A] text-xs font-mono font-semibold">
                <ShieldCheck className="w-4 h-4 shrink-0" />
                <span>
                  {completionSummary.detected} entities detected • {completionSummary.sanitized} sanitized • {completionSummary.remaining} detectable PII remaining
                </span>
              </div>
              <div className="flex justify-end gap-3">
                <Button
                  variant="primary"
                  size="md"
                  onClick={onViewResults}
                  className="px-5 text-xs font-semibold"
                >
                  Inspect Sanitized Document
                </Button>
              </div>
            </div>
          ) : (
            <div className="flex items-center justify-between pt-1">
              <span className="text-xs text-[#57534E] flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-[#3D7A5A]" />
                Zero bytes leave your browser sandbox
              </span>
              <Button
                variant="outline"
                size="sm"
                onClick={onCancel}
                icon={<XCircle className="w-4 h-4 text-[#B9382C]" />}
                className="text-xs"
              >
                Abort Processing
              </Button>
            </div>
          )}
        </div>
      </motion.div>
    </div>
  );
};
