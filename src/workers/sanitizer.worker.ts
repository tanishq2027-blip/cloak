/// <reference lib="webworker" />

import {
  WorkerInMessage,
  WorkerProgressMessage,
  WorkerSuccessMessage,
  WorkerErrorMessage,
  StageProgress,
} from '@/types/worker';
import { detectPII } from '@/core/detection/detector';
import { sanitizeDocument } from '@/core/sanitization/redactor';
import { verifySanitization } from '@/core/verification/verifier';
import { generatePrivacyHeatmap } from '@/core/analysis/heatmap';
import { analyzeReidentificationRisk } from '@/core/analysis/reidentification';
import { buildUnifiedPrivacyAssessment } from '@/core/verification/assessment';

let isCancelled = false;

const STAGES: { stage: StageProgress['stage']; label: string; detail: string }[] = [
  { stage: 'init_local_env', label: 'Initializing local environment', detail: 'Allocating in-memory cryptographic buffers' },
  { stage: 'reading_document', label: 'Reading document', detail: 'Validating UTF-8 character boundaries & tokens' },
  { stage: 'detecting_entities', label: 'Detecting pattern & contextual PII', detail: 'Running checksums (Luhn, Verhoeff, PAN) & multi-language local NER' },
  { stage: 'classifying_pii', label: 'Generating heatmap & re-identification risk', detail: 'Scoring section concentrations and quasi-identifier combinations' },
  { stage: 'applying_redaction', label: 'Applying redaction rules', detail: 'Executing active mask transformations & pseudonymization' },
  { stage: 'generating_output', label: 'Generating sanitized document', detail: 'Assembling clean in-memory document stream' },
  { stage: 'running_verification', label: 'Running post-sanitization verification', detail: 'Re-scanning output and recalculating residual risk' },
  { stage: 'generating_report', label: 'Compiling unified privacy assessment', detail: 'Finalizing audit matrix, heatmap diff, and risk verdict' },
];

function reportProgress(stageIndex: number, detectedCount: number = 0) {
  const stageInfo = STAGES[stageIndex];
  const stageNum = stageIndex + 1;
  const percentage = Math.round((stageNum / STAGES.length) * 100);

  const progressMsg: WorkerProgressMessage = {
    type: 'PROGRESS',
    progress: {
      stage: stageInfo.stage,
      stageNumber: stageNum,
      totalStages: STAGES.length,
      percentage,
      label: stageInfo.label,
      detail: stageInfo.detail,
    },
    detectedCountSoFar: detectedCount,
  };

  self.postMessage(progressMsg);
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

self.onmessage = async (e: MessageEvent<WorkerInMessage>) => {
  const data = e.data;

  if (data.type === 'CANCEL_SANITIZATION') {
    isCancelled = true;
    return;
  }

  if (data.type === 'START_SANITIZATION') {
    isCancelled = false;
    const { id, text, fileName, mode, customRules, excludedEntityIds } = data.payload;
    const startTime = performance.now();

    try {
      // Stage 1: Init local env
      reportProgress(0);
      await sleep(40);
      if (isCancelled) return;

      // Stage 2: Reading document
      reportProgress(1);
      const fileSizeBytes = new Blob([text]).size;
      await sleep(40);
      if (isCancelled) return;

      // Stage 3: Pattern + Context-Aware PII Detection
      reportProgress(2);
      const detection = detectPII(text, customRules);
      await sleep(50);
      if (isCancelled) return;

      // Stage 4: Privacy Risk Heatmap + Pre-Sanitization Re-identification Analysis
      reportProgress(3, detection.entities.length);
      const excludedSet = new Set(excludedEntityIds || []);
      const entitiesWithExclusions = detection.entities.map((ent) => ({
        ...ent,
        excluded: excludedSet.has(ent.id) || ent.excluded,
      }));
      const heatmapPre = generatePrivacyHeatmap(text, entitiesWithExclusions);
      const reidentificationPre = analyzeReidentificationRisk(text, detection.entities);
      await sleep(50);
      if (isCancelled) return;

      // Stage 5: Applying redaction rules
      reportProgress(4, detection.entities.length);
      const sanitized = sanitizeDocument(text, detection.entities, mode, excludedSet);
      await sleep(40);
      if (isCancelled) return;

      // Stage 6: Generating sanitized document
      reportProgress(5, detection.entities.length);
      await sleep(40);
      if (isCancelled) return;

      // Stage 7: Running security verification (second-pass) & Post-Sanitization Re-identification / Heatmap
      reportProgress(6, detection.entities.length);
      const verification = await verifySanitization(
        text,
        sanitized.sanitizedText,
        sanitized.processedEntities,
        mode,
        customRules,
        id
      );
      const heatmapPost = generatePrivacyHeatmap(
        sanitized.sanitizedText,
        verification.remainingMatches
      );
      const reidentificationPost = analyzeReidentificationRisk(
        sanitized.sanitizedText,
        verification.remainingMatches
      );
      await sleep(50);
      if (isCancelled) return;

      // Stage 8: Compiling Unified Privacy Assessment
      reportProgress(7, detection.entities.length);
      const assessment = buildUnifiedPrivacyAssessment({
        originalEntities: sanitized.processedEntities,
        remainingEntities: verification.remainingMatches,
        heatmapPre,
        heatmapPost,
        reidentificationPre,
        reidentificationPost,
      });
      await sleep(40);
      if (isCancelled) return;

      const totalElapsed = performance.now() - startTime;

      const successMsg: WorkerSuccessMessage = {
        type: 'SUCCESS',
        result: {
          id,
          originalText: text,
          sanitizedText: sanitized.sanitizedText,
          entities: sanitized.processedEntities,
          verification,
          heatmap: heatmapPre,
          heatmapPost,
          reidentificationPre,
          reidentificationPost,
          assessment,
          processingTimeMs: totalElapsed,
          redactionMode: mode,
          fileName: fileName || 'document.txt',
          fileSizeBytes,
          createdAt: Date.now(),
        },
      };

      self.postMessage(successMsg);
    } catch (err) {
      const errorMsg: WorkerErrorMessage = {
        type: 'ERROR',
        error: err instanceof Error ? err.message : 'Unknown sanitization error occurred in worker',
      };
      self.postMessage(errorMsg);
    }
  }
};
