import { CustomRule } from './rules';
import { RedactionMode } from './pii';
import { SanitizationResult } from './audit';

export type ProcessingStage =
  | 'init_local_env'
  | 'reading_document'
  | 'detecting_entities'
  | 'classifying_pii'
  | 'applying_redaction'
  | 'generating_output'
  | 'running_verification'
  | 'generating_report'
  | 'completed';

export interface StageProgress {
  stage: ProcessingStage;
  stageNumber: number; // 1 to 8
  totalStages: number;
  percentage: number;  // 0 - 100
  label: string;
  detail?: string;
}

export interface WorkerStartPayload {
  type: 'START_SANITIZATION';
  payload: {
    id: string;
    text: string;
    fileName?: string;
    mode: RedactionMode;
    customRules: CustomRule[];
    excludedEntityIds?: string[];
  };
}

export interface WorkerCancelPayload {
  type: 'CANCEL_SANITIZATION';
}

export type WorkerInMessage = WorkerStartPayload | WorkerCancelPayload;

export interface WorkerProgressMessage {
  type: 'PROGRESS';
  progress: StageProgress;
  detectedCountSoFar?: number;
}

export interface WorkerSuccessMessage {
  type: 'SUCCESS';
  result: SanitizationResult;
}

export interface WorkerErrorMessage {
  type: 'ERROR';
  error: string;
}

export type WorkerOutMessage =
  | WorkerProgressMessage
  | WorkerSuccessMessage
  | WorkerErrorMessage;
