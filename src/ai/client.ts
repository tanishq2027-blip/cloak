import { GoogleGenerativeAI } from '@google/generative-ai';
import { SanitizedAIPayload, SanitizedAIPayloadSchema, ProposedRule } from '@/types/ai';

const SYSTEM_INSTRUCTION = `You are CLOAK AI, an expert enterprise privacy engineer and data sanitization assistant.
CORE PRIVACY INVARIANT: You NEVER see or process raw sensitive documents or unredacted PII. You only receive sanitized snippets, metadata counts, Privacy Risk Heatmap summaries, Re-identification Risk summaries, Unified Privacy Assessments, recent sanitized chat turns, and active rule configurations.

YOUR CAPABILITIES:
1. Explain Detections & Heatmap Risk: Clarify why certain categories/patterns or contextual NER spans (Person, Address, Organization, DOB, Medical, Education, Hinglish/Hindi phrases) were flagged, and explain which document sections carry the highest concentration of risk.
2. Re-identification Mitigation: Explain indirect identification risks (quasi-identifier combinations like Age + Location, Employer + Title, Exact DOB) and recommend generalization strategies.
3. Recommend Redaction Modes: Explain trade-offs between Full Mask, Partial Mask, and Pseudonymization.
4. Propose Custom Detection Rules: When requested, output a JSON block matching:
\`\`\`json
{
  "name": "Rule Name",
  "pattern": "regex_pattern",
  "description": "Rule explanation",
  "sampleMatch": "Example string"
}
\`\`\`
5. Privacy Assessment & Follow-ups: Reference prior turns in the conversation accurately when answering follow-up questions. Never claim certainty of re-identification or claim zero residual risk merely because regex matches are 0.`;

export interface ModelCandidate {
  model: string;
  apiVersion?: 'v1' | 'v1beta';
}

const PREFERRED_MODEL_ORDER = [
  'gemini-2.5-flash',
  'gemini-2.5-flash-lite',
  'gemini-2.0-flash',
  'gemini-2.0-flash-lite',
  'gemini-2.5-pro',
  'gemini-1.5-flash',
  'gemini-1.5-flash-8b',
  'gemini-1.5-pro',
];

const STATIC_FALLBACK_CANDIDATES: ModelCandidate[] = [
  { model: 'gemini-2.5-flash', apiVersion: 'v1beta' },
  { model: 'gemini-2.0-flash', apiVersion: 'v1beta' },
  { model: 'gemini-2.0-flash', apiVersion: 'v1' },
  { model: 'gemini-2.5-flash-lite', apiVersion: 'v1beta' },
  { model: 'gemini-2.0-flash-lite', apiVersion: 'v1beta' },
  { model: 'gemini-2.5-pro', apiVersion: 'v1beta' },
  { model: 'gemini-1.5-flash', apiVersion: 'v1' },
  { model: 'gemini-1.5-flash-latest', apiVersion: 'v1beta' },
  { model: 'gemini-1.5-pro', apiVersion: 'v1' },
];

class InvalidApiKeyError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'InvalidApiKeyError';
  }
}

function extractErrorMessage(err: unknown): string {
  if (err instanceof Error) return err.message;
  if (typeof err === 'object' && err !== null && 'message' in err) {
    return String((err as { message: unknown }).message);
  }
  return String(err);
}

function isInvalidApiKeyMessage(message: string): boolean {
  return message.includes('API_KEY_INVALID') || message.includes('API key not valid');
}

function isRecoverableModelError(message: string): boolean {
  return (
    message.includes('404') ||
    message.includes('429') ||
    message.includes('not found') ||
    message.includes('is not supported') ||
    message.includes('Resource has been exhausted') ||
    message.includes('quota')
  );
}

function parseProposedRule(rawText: string): ProposedRule | undefined {
  const jsonMatch = rawText.match(/```json\s*([\s\S]*?)\s*```/);
  if (!jsonMatch?.[1]) return undefined;

  try {
    const parsed = JSON.parse(jsonMatch[1]) as Partial<Record<string, unknown>>;
    if (parsed.name && parsed.pattern) {
      return {
        name: String(parsed.name),
        description: String(parsed.description || 'Custom rule proposed by CLOAK AI'),
        pattern: String(parsed.pattern),
        sampleMatch: String(parsed.sampleMatch || ''),
        explanation: 'Review the proposed regular expression pattern before applying.',
      };
    }
  } catch {
    // Non-JSON or partial markdown block: treat as conversational text only
  }
  return undefined;
}

function formatPromptContext(validated: SanitizedAIPayload): string {
  const historySection =
    validated.conversationHistory && validated.conversationHistory.length > 0
      ? `\nRECENT SANITIZED CONVERSATION HISTORY:\n${validated.conversationHistory
          .map((t) => `${t.role === 'user' ? 'User' : 'CLOAK AI'}: ${t.text}`)
          .join('\n')}\n`
      : '';

  const { context } = validated;
  return `
ACTIVE REDACTION CONTEXT (METADATA ONLY — ZERO RAW PII):
- Active Mode: ${context.activeRedactionMode}
- Total Detected Entities: ${context.totalEntitiesDetected}
- Category Breakdown: ${JSON.stringify(context.detectedCategoryCounts)}
- Verification Cleanliness: ${context.verificationStatus}
- Active Custom Rules: [${context.activeCustomRuleNames.join(', ')}]
${context.heatmapSummary ? `- Privacy Heatmap Summary: ${JSON.stringify(context.heatmapSummary)}` : ''}
${context.reidentificationSummary ? `- Re-identification Risk Summary: ${JSON.stringify(context.reidentificationSummary)}` : ''}
${context.assessmentSummary ? `- Unified Privacy Assessment: ${JSON.stringify(context.assessmentSummary)}` : ''}
${context.sanitizedSnippet ? `- Sanitized Excerpt: "${context.sanitizedSnippet}"` : ''}
${historySection}
USER QUESTION:
${validated.userPrompt}
`;
}

/**
 * Client-side Gemini wrapper that enforces the Zod Zero-PII boundary
 * and automatically discovers & falls back across enabled Gemini models.
 */
export class CloakAIClient {
  private genAI: GoogleGenerativeAI | null = null;
  private apiKey: string = '';
  private activeWorkingModel: string | null = null;
  private activeWorkingApiVersion: 'v1' | 'v1beta' | null = null;
  private userSelectedModel: string = 'auto';
  private discoveredCandidates: ModelCandidate[] | null = null;
  private discoveredForKey: string = '';

  constructor(apiKey?: string) {
    if (apiKey) {
      this.setApiKey(apiKey);
    }
  }

  public setApiKey(apiKey: string): void {
    const trimmed = apiKey.trim();
    if (trimmed === this.apiKey && this.genAI) {
      return;
    }
    this.apiKey = trimmed;
    this.genAI = this.apiKey ? new GoogleGenerativeAI(this.apiKey) : null;
    this.activeWorkingModel = null;
    this.activeWorkingApiVersion = null;
    this.discoveredCandidates = null;
    this.discoveredForKey = '';
  }

  public hasApiKey(): boolean {
    return Boolean(this.apiKey && this.apiKey.length > 0);
  }

  public setSelectedModel(model: string): void {
    this.userSelectedModel = model;
    this.activeWorkingModel = null;
    this.activeWorkingApiVersion = null;
  }

  public getSelectedModel(): string {
    return this.userSelectedModel;
  }

  public getActiveWorkingModel(): string {
    if (this.activeWorkingModel) {
      return `${this.activeWorkingModel} (${this.activeWorkingApiVersion || 'v1beta'})`;
    }
    return this.userSelectedModel !== 'auto' ? this.userSelectedModel : 'Auto-Detect (Gemini Flash)';
  }

  private async discoverAvailableModels(): Promise<ModelCandidate[]> {
    if (!this.apiKey) return [];
    if (this.discoveredCandidates && this.discoveredForKey === this.apiKey) {
      return this.discoveredCandidates;
    }

    const found: ModelCandidate[] = [];
    const versions: ('v1beta' | 'v1')[] = ['v1beta', 'v1'];

    for (const ver of versions) {
      try {
        const resp = await fetch(
          `https://generativelanguage.googleapis.com/${ver}/models?key=${encodeURIComponent(this.apiKey)}`
        );
        if (!resp.ok) continue;

        const data = (await resp.json()) as {
          models?: Array<{ name?: string; supportedGenerationMethods?: string[] }>;
        };
        if (!Array.isArray(data.models)) continue;

        for (const m of data.models) {
          if (
            m.name &&
            Array.isArray(m.supportedGenerationMethods) &&
            m.supportedGenerationMethods.includes('generateContent')
          ) {
            const cleanName = m.name.replace(/^models\//, '');
            if (
              cleanName.includes('gemini') &&
              !cleanName.includes('embedding') &&
              !cleanName.includes('imagen') &&
              !cleanName.includes('tts') &&
              !cleanName.includes('audio')
            ) {
              found.push({ model: cleanName, apiVersion: ver });
            }
          }
        }
      } catch {
        // Network failures fall back to static candidate chain
      }
    }

    found.sort((a, b) => {
      const idxA = PREFERRED_MODEL_ORDER.findIndex((p) => a.model.startsWith(p));
      const idxB = PREFERRED_MODEL_ORDER.findIndex((p) => b.model.startsWith(p));
      const rankA = idxA === -1 ? 99 : idxA;
      const rankB = idxB === -1 ? 99 : idxB;
      if (rankA !== rankB) return rankA - rankB;
      return (a.apiVersion === 'v1beta' ? 0 : 1) - (b.apiVersion === 'v1beta' ? 0 : 1);
    });

    this.discoveredCandidates = found;
    this.discoveredForKey = this.apiKey;
    return found;
  }

  private async getCandidateModels(): Promise<ModelCandidate[]> {
    const list: ModelCandidate[] = [];
    const pushUnique = (cand: ModelCandidate) => {
      if (!list.some((existing) => existing.model === cand.model && existing.apiVersion === cand.apiVersion)) {
        list.push(cand);
      }
    };

    if (this.userSelectedModel && this.userSelectedModel !== 'auto') {
      pushUnique({ model: this.userSelectedModel, apiVersion: 'v1beta' });
      pushUnique({ model: this.userSelectedModel, apiVersion: 'v1' });
    }

    if (this.activeWorkingModel) {
      pushUnique({
        model: this.activeWorkingModel,
        apiVersion: this.activeWorkingApiVersion || 'v1beta',
      });
    }

    const discovered = await this.discoverAvailableModels();
    for (const d of discovered.slice(0, 8)) {
      pushUnique(d);
    }

    for (const c of STATIC_FALLBACK_CANDIDATES) {
      pushUnique(c);
    }

    return list;
  }

  private async executeWithModelFallback<T>(
    runCandidate: (client: GoogleGenerativeAI, candidate: ModelCandidate) => Promise<T | null>
  ): Promise<{ result: T; candidate: ModelCandidate }> {
    if (!this.genAI || !this.apiKey) {
      throw new Error(
        'Gemini API key is not configured. Please add your key in the banner above to enable Privacy Intelligence.'
      );
    }

    const candidates = await this.getCandidateModels();
    let lastError: unknown = null;

    for (const candidate of candidates) {
      try {
        const result = await runCandidate(this.genAI, candidate);
        if (result !== null) {
          this.activeWorkingModel = candidate.model;
          this.activeWorkingApiVersion = candidate.apiVersion || 'v1beta';
          return { result, candidate };
        }
      } catch (err: unknown) {
        lastError = err;
        const msg = extractErrorMessage(err);

        if (isInvalidApiKeyMessage(msg)) {
          throw new InvalidApiKeyError(
            'Invalid Google Gemini API key. Please verify your API key in Google AI Studio.'
          );
        }

        if (isRecoverableModelError(msg)) {
          console.warn(
            `[CLOAK AI] Model ${candidate.model} (${candidate.apiVersion || 'default'}) unavailable: ${msg}. Trying next candidate...`
          );
        }
      }
    }

    throw lastError instanceof Error
      ? lastError
      : new Error(lastError ? extractErrorMessage(lastError) : 'Failed to reach any Gemini model.');
  }

  /** Verifies that the configured Gemini API key can reach at least one active model. */
  public async testConnection(): Promise<{ success: boolean; model: string; message: string }> {
    if (!this.genAI || !this.apiKey) {
      return { success: false, model: '', message: 'No API key provided.' };
    }

    try {
      const { candidate } = await this.executeWithModelFallback(async (client, cand) => {
        const model = client.getGenerativeModel(
          { model: cand.model },
          cand.apiVersion ? { apiVersion: cand.apiVersion } : undefined
        );
        const res = await model.generateContent('Reply with the word "Connected"');
        return res.response.text() || null;
      });

      return {
        success: true,
        model: `${candidate.model} (${candidate.apiVersion || 'v1beta'})`,
        message: 'Connection verified successfully.',
      };
    } catch (err: unknown) {
      return {
        success: false,
        model: '',
        message: extractErrorMessage(err),
      };
    }
  }

  /**
   * Sends a strictly Zod-validated sanitized metadata payload and recent redacted
   * conversation turns to Gemini, never exposing raw documents or PII.
   */
  public async queryPrivacyIntelligence(payload: SanitizedAIPayload): Promise<{
    text: string;
    proposedRule?: ProposedRule;
    modelUsed?: string;
  }> {
    const validated = SanitizedAIPayloadSchema.parse(payload);
    const promptContext = formatPromptContext(validated);

    try {
      const { result: rawText, candidate } = await this.executeWithModelFallback(
        async (client, cand) => {
          const supportsSystemInstruction = cand.model !== 'gemini-pro';
          const model = client.getGenerativeModel(
            {
              model: cand.model,
              systemInstruction: supportsSystemInstruction ? SYSTEM_INSTRUCTION : undefined,
            },
            cand.apiVersion ? { apiVersion: cand.apiVersion } : undefined
          );

          const promptToSend = supportsSystemInstruction
            ? promptContext
            : `${SYSTEM_INSTRUCTION}\n\n${promptContext}`;

          const response = await model.generateContent(promptToSend);
          return response.response.text();
        }
      );

      return {
        text: rawText,
        proposedRule: parseProposedRule(rawText),
        modelUsed: `${candidate.model} (${candidate.apiVersion || 'v1beta'})`,
      };
    } catch (err: unknown) {
      if (err instanceof InvalidApiKeyError) {
        throw err;
      }
      const errorDetails = extractErrorMessage(err);
      throw new Error(
        `Failed to connect to Google Gemini models. Details: ${errorDetails}. Please ensure your API key is active in Google AI Studio.`
      );
    }
  }
}

export const cloakAIClient = new CloakAIClient();
