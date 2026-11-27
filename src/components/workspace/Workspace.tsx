import React, { useState, useEffect } from 'react';
import { AlertTriangle } from 'lucide-react';
import { InputPanel } from './InputPanel';
import { DetectionPanel } from './DetectionPanel';
import { OutputPanel } from './OutputPanel';
import { ProcessingModal } from './ProcessingModal';
import { SanitizationResult } from '@/types/audit';
import { RedactionMode, PIIEntity } from '@/types/pii';
import { CustomRule } from '@/types/rules';
import { StageProgress } from '@/types/worker';
import { sanitizerWorkerClient } from '@/workers/worker-client';
import { detectPII } from '@/core/detection/detector';
import { readFileAsText } from '@/utils/download';
import { ENTERPRISE_SAMPLE_DOCUMENT } from '@/sample-data/enterprise-sample';

export interface WorkspaceProps {
  customRules: CustomRule[];
  onSanitizationComplete: (result: SanitizationResult) => void;
  onNavigateToDiff: () => void;
  onNavigateToAudit: () => void;
  onNavigateToIntelligence?: () => void;
  currentResult: SanitizationResult | null;
}

export const Workspace: React.FC<WorkspaceProps> = ({
  customRules,
  onSanitizationComplete,
  onNavigateToDiff,
  onNavigateToAudit,
  onNavigateToIntelligence,
  currentResult,
}) => {
  const [inputText, setInputText] = useState(
    currentResult?.originalText || ENTERPRISE_SAMPLE_DOCUMENT
  );
  const [fileName, setFileName] = useState<string | undefined>(
    currentResult?.fileName || 'incident_report.txt'
  );
  const [mode, setMode] = useState<RedactionMode>(currentResult?.redactionMode || 'full_mask');
  const [liveEntities, setLiveEntities] = useState<PIIEntity[]>(currentResult?.entities || []);
  const [excludedEntityIds, setExcludedEntityIds] = useState<Set<string>>(new Set());
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState<StageProgress | null>(null);
  const [workerResult, setWorkerResult] = useState<SanitizationResult | null>(currentResult);
  const [isComplete, setIsComplete] = useState(false);

  useEffect(() => {
    if (currentResult) {
      setWorkerResult(currentResult);
      setInputText(currentResult.originalText);
      setFileName(currentResult.fileName);
      setMode(currentResult.redactionMode);
      setLiveEntities(currentResult.entities);
    }
  }, [currentResult]);

  useEffect(() => {
    if (!inputText.trim()) {
      setLiveEntities([]);
      return;
    }

    const timer = setTimeout(() => {
      const quickDetection = detectPII(inputText, customRules);
      setLiveEntities(quickDetection.entities);
    }, 250);

    return () => clearTimeout(timer);
  }, [inputText, customRules]);

  const handleSelectFile = async (file: File) => {
    setFileName(file.name);
    setErrorMessage(null);
    try {
      const content = await readFileAsText(file);
      if (content) {
        setInputText(content);
        setWorkerResult(null);
      } else {
        setErrorMessage(`File "${file.name}" is empty.`);
      }
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to read file');
    }
  };

  const handleToggleExclude = (entityId: string) => {
    setExcludedEntityIds((prev) => {
      const next = new Set(prev);
      if (next.has(entityId)) {
        next.delete(entityId);
      } else {
        next.add(entityId);
      }
      return next;
    });
  };

  const handleTriggerSanitize = async (modeOverride?: RedactionMode) => {
    if (!inputText.trim() || isProcessing) return;

    const activeMode = modeOverride ?? mode;
    setIsProcessing(true);
    setIsComplete(false);
    setProgress(null);
    setErrorMessage(null);

    try {
      const result = await sanitizerWorkerClient.runSanitization({
        id: `san_${Date.now()}`,
        text: inputText,
        fileName,
        mode: activeMode,
        customRules,
        excludedEntityIds: Array.from(excludedEntityIds),
        onProgress: (p) => {
          setProgress(p);
        },
      });

      setWorkerResult(result);
      setIsComplete(true);
      onSanitizationComplete(result);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Unexpected sanitization worker error'
      );
      setIsProcessing(false);
    }
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
        if (inputText.trim() && !isProcessing) {
          void handleTriggerSanitize();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [inputText, isProcessing, mode, customRules, excludedEntityIds]);

  const handleCancel = () => {
    sanitizerWorkerClient.cancel();
    setIsProcessing(false);
    setProgress(null);
  };

  const handleClear = () => {
    setInputText('');
    setFileName(undefined);
    setLiveEntities([]);
    setWorkerResult(null);
    setExcludedEntityIds(new Set());
    setErrorMessage(null);
  };

  return (
    <div className="h-[calc(100vh-84px)] min-h-[540px] flex flex-col overflow-hidden gap-3">
      {errorMessage && (
        <div
          role="alert"
          className="px-4 py-2 rounded-md bg-[#FCEEEC] border border-[#B9382C]/25 text-xs text-[#B9382C] flex items-center justify-between gap-3 shrink-0"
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

      {/* 3-Panel Balanced Layout: Input (4) | Detections (4) | Output (4) */}
      <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-5 overflow-hidden">
        <div className="lg:col-span-4 h-full min-h-0 overflow-hidden">
          <InputPanel
            text={inputText}
            onChangeText={setInputText}
            fileName={fileName}
            onSelectFile={handleSelectFile}
            mode={mode}
            onChangeMode={setMode}
            onSanitize={() => void handleTriggerSanitize()}
            isProcessing={isProcessing}
            onClear={handleClear}
          />
        </div>

        <div className="lg:col-span-4 h-full min-h-0 overflow-hidden">
          <DetectionPanel
            entities={workerResult ? workerResult.entities : liveEntities}
            onToggleExcludeEntity={handleToggleExclude}
            excludedEntityIds={excludedEntityIds}
          />
        </div>

        <div className="lg:col-span-4 h-full min-h-0 overflow-hidden">
          <OutputPanel
            result={workerResult}
            onNavigateToDiff={onNavigateToDiff}
            onNavigateToAudit={onNavigateToAudit}
            onNavigateToIntelligence={onNavigateToIntelligence}
            onChangeMode={(newMode) => {
              setMode(newMode);
              void handleTriggerSanitize(newMode);
            }}
          />
        </div>
      </div>

      <ProcessingModal
        isOpen={isProcessing}
        progress={progress}
        detectedCount={liveEntities.length}
        fileSizeBytes={new Blob([inputText]).size}
        onCancel={handleCancel}
        isComplete={isComplete}
        completionSummary={
          workerResult
            ? {
                detected: workerResult.entities.length,
                sanitized: workerResult.entities.filter((e) => !e.excluded).length,
                remaining: workerResult.verification.totalRemainingMatches,
                elapsedMs: workerResult.processingTimeMs,
              }
            : undefined
        }
        onViewResults={() => {
          setIsProcessing(false);
        }}
      />
    </div>
  );
};
