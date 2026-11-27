import {
  WorkerOutMessage,
  WorkerStartPayload,
  StageProgress,
} from '@/types/worker';
import { SanitizationResult } from '@/types/audit';
import { RedactionMode } from '@/types/pii';
import { CustomRule } from '@/types/rules';

export interface RunSanitizationOptions {
  id: string;
  text: string;
  fileName?: string;
  mode: RedactionMode;
  customRules: CustomRule[];
  excludedEntityIds?: string[];
  onProgress?: (progress: StageProgress, detectedCount: number) => void;
}

export class SanitizerWorkerClient {
  private worker: Worker | null = null;
  private isProcessing = false;

  private initWorker(): Worker {
    if (!this.worker) {
      this.worker = new Worker(
        new URL('./sanitizer.worker.ts', import.meta.url),
        { type: 'module' }
      );
    }
    return this.worker;
  }

  public runSanitization(options: RunSanitizationOptions): Promise<SanitizationResult> {
    if (this.isProcessing) {
      this.cancel();
    }

    const worker = this.initWorker();
    this.isProcessing = true;

    return new Promise((resolve, reject) => {
      const handleMessage = (e: MessageEvent<WorkerOutMessage>) => {
        const msg = e.data;

        if (msg.type === 'PROGRESS') {
          options.onProgress?.(msg.progress, msg.detectedCountSoFar || 0);
        } else if (msg.type === 'SUCCESS') {
          this.isProcessing = false;
          worker.removeEventListener('message', handleMessage);
          resolve(msg.result);
        } else if (msg.type === 'ERROR') {
          this.isProcessing = false;
          worker.removeEventListener('message', handleMessage);
          reject(new Error(msg.error));
        }
      };

      worker.addEventListener('message', handleMessage);

      const payload: WorkerStartPayload = {
        type: 'START_SANITIZATION',
        payload: {
          id: options.id,
          text: options.text,
          fileName: options.fileName,
          mode: options.mode,
          customRules: options.customRules,
          excludedEntityIds: options.excludedEntityIds,
        },
      };

      worker.postMessage(payload);
    });
  }

  public cancel(): void {
    if (this.worker && this.isProcessing) {
      this.worker.postMessage({ type: 'CANCEL_SANITIZATION' });
      this.worker.terminate();
      this.worker = null;
      this.isProcessing = false;
    }
  }

  public terminate(): void {
    if (this.worker) {
      this.worker.terminate();
      this.worker = null;
      this.isProcessing = false;
    }
  }
}

export const sanitizerWorkerClient = new SanitizerWorkerClient();
