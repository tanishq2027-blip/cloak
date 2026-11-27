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
    if (this.apiKey) {
      this.genAI = new GoogleGenerativeAI(this.apiKey);
    } else {
      this.genAI = null;
    }
    // Reset cached routing when key changes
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

  /**
   * Dynamically queries Google AI's ListModels API to discover models enabled for the active key.
   */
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
            // Skip embedding, tts, image-only, or experimental robotics models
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
        // Ignore network/fetch errors and rely on static fallback list
      }
    }

    // Sort discovered models by preferred fast/reliable order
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

  /**
   * Returns prioritized list of candidate models and endpoints to try
   */
  private async getCandidateModels(): Promise<ModelCandidate[]> {
    const list: ModelCandidate[] = [];
    const pushUnique = (cand: ModelCandidate) => {
      if (!list.some((existing) => existing.model === cand.model && existing.apiVersion === cand.apiVersion)) {
        list.push(cand);
      }
    };

    // 1. User-selected model first
    if (this.userSelectedModel && this.userSelectedModel !== 'auto') {
      pushUnique({ model: this.userSelectedModel, apiVersion: 'v1beta' });
      pushUnique({ model: this.userSelectedModel, apiVersion: 'v1' });
    }

    // 2. Previously verified working model
    if (this.activeWorkingModel) {
      pushUnique({
        model: this.activeWorkingModel,
        apiVersion: this.activeWorkingApiVersion || 'v1beta',
      });
    }

    // 3. Dynamically discovered models from the user's API key
    const discovered = await this.discoverAvailableModels();
    for (const d of discovered.slice(0, 8)) {
      pushUnique(d);
    }

    // 4. Static fallback chain covering modern 2.5 / 2.0 / 1.5 releases
    const defaultCandidates: ModelCandidate[] = [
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

    for (const c of defaultCandidates) {
      pushUnique(c);
    }

    return list;
  }

  /**
   * Tests the connection with a lightweight prompt
   */
  public async testConnection(): Promise<{ success: boolean; model: string; message: string }> {
    if (!this.genAI || !this.apiKey) {
      return { success: false, model: '', message: 'No API key provided.' };
    }

    const candidates = await this.getCandidateModels();
    let lastError: any = null;

    for (const cand of candidates) {
      try {
        const model = this.genAI.getGenerativeModel(
          { model: cand.model },
          cand.apiVersion ? { apiVersion: cand.apiVersion } : undefined
        );

        const res = await model.generateContent('Reply with the word "Connected"');
        const text = res.response.text();
        if (text) {
          this.activeWorkingModel = cand.model;
          this.activeWorkingApiVersion = cand.apiVersion || 'v1beta';
          return {
            success: true,
            model: `${cand.model} (${cand.apiVersion || 'v1beta'})`,
            message: 'Connection verified successfully.',
          };
        }
      } catch (err: any) {
        lastError = err;
        const msg = String(err?.message || '');
        if (msg.includes('API_KEY_INVALID') || msg.includes('API key not valid')) {
          return {
            success: false,
            model: cand.model,
            message: 'Invalid Google Gemini API key. Please check your credentials.',
          };
        }
        continue;
      }
    }

    return {
      success: false,
      model: '',
      message: lastError ? String(lastError.message || lastError) : 'Failed to reach any Gemini model.',
    };
  }

  /**
   * Generates response strictly enforcing the zero-PII boundary with Zod validation
   * Uses dynamic model discovery + resilient fallback + multi-turn sanitized chat recall
   */
  public async queryPrivacyIntelligence(payload: SanitizedAIPayload): Promise<{
    text: string;
    proposedRule?: ProposedRule;
    modelUsed?: string;
  }> {
    // 1. Enforce strict Zod boundary validation before making any network request
    const validated = SanitizedAIPayloadSchema.parse(payload);

    if (!this.genAI) {
      throw new Error(
        'Gemini API key is not configured. Please add your key in the banner above to enable Privacy Intelligence.'
      );
    }

    const historySection =
      validated.conversationHistory && validated.conversationHistory.length > 0
        ? `\nRECENT SANITIZED CONVERSATION HISTORY:\n${validated.conversationHistory
            .map((t) => `${t.role === 'user' ? 'User' : 'CLOAK AI'}: ${t.text}`)
            .join('\n')}\n`
        : '';

    const promptContext = `
ACTIVE REDACTION CONTEXT (METADATA ONLY — ZERO RAW PII):
- Active Mode: ${validated.context.activeRedactionMode}
- Total Detected Entities: ${validated.context.totalEntitiesDetected}
- Category Breakdown: ${JSON.stringify(validated.context.detectedCategoryCounts)}
- Verification Cleanliness: ${validated.context.verificationStatus}
- Active Custom Rules: [${validated.context.activeCustomRuleNames.join(', ')}]
${validated.context.heatmapSummary ? `- Privacy Heatmap Summary: ${JSON.stringify(validated.context.heatmapSummary)}` : ''}
${validated.context.reidentificationSummary ? `- Re-identification Risk Summary: ${JSON.stringify(validated.context.reidentificationSummary)}` : ''}
${validated.context.assessmentSummary ? `- Unified Privacy Assessment: ${JSON.stringify(validated.context.assessmentSummary)}` : ''}
${validated.context.sanitizedSnippet ? `- Sanitized Excerpt: "${validated.context.sanitizedSnippet}"` : ''}
${historySection}
USER QUESTION:
${validated.userPrompt}
`;

    const candidates = await this.getCandidateModels();
    let lastError: any = null;

    for (const candidate of candidates) {
      try {
        const supportsSystemInstruction = candidate.model !== 'gemini-pro';

        const model = this.genAI.getGenerativeModel(
          {
            model: candidate.model,
            systemInstruction: supportsSystemInstruction ? SYSTEM_INSTRUCTION : undefined,
          },
          candidate.apiVersion ? { apiVersion: candidate.apiVersion } : undefined
        );

        const promptToSend = supportsSystemInstruction
          ? promptContext
          : `${SYSTEM_INSTRUCTION}\n\n${promptContext}`;

        const response = await model.generateContent(promptToSend);
        const rawText = response.response.text();

        // Remember verified working configuration
        this.activeWorkingModel = candidate.model;
        this.activeWorkingApiVersion = candidate.apiVersion || 'v1beta';

        // Check if the AI proposed a structured custom rule in JSON
        let proposedRule: ProposedRule | undefined;
        const jsonMatch = rawText.match(/```json\s*([\s\S]*?)\s*```/);

        if (jsonMatch && jsonMatch[1]) {
          try {
            const parsed = JSON.parse(jsonMatch[1]);
            if (parsed.name && parsed.pattern) {
              proposedRule = {
                name: String(parsed.name),
                description: String(parsed.description || 'Custom rule proposed by CLOAK AI'),
                pattern: String(parsed.pattern),
                sampleMatch: String(parsed.sampleMatch || ''),
                explanation: 'Review the proposed regular expression pattern before applying.',
              };
            }
          } catch {
            // Fallback: regular message without structured rule
          }
        }

        return {
          text: rawText,
          proposedRule,
          modelUsed: `${candidate.model} (${candidate.apiVersion || 'v1beta'})`,
        };
      } catch (err: any) {
        lastError = err;
        const msg = String(err?.message || '');

        // If API key itself is invalid, stop immediately
        if (msg.includes('API_KEY_INVALID') || msg.includes('API key not valid')) {
          throw new Error('Invalid Google Gemini API key. Please verify your API key in Google AI Studio.');
        }

        // Continue through fallback chain for 404 / unsupported / 429 quota limits
        if (
          msg.includes('404') ||
          msg.includes('429') ||
          msg.includes('not found') ||
          msg.includes('is not supported') ||
          msg.includes('Resource has been exhausted') ||
          msg.includes('quota')
        ) {
          console.warn(
            `[CLOAK AI] Model ${candidate.model} (${candidate.apiVersion || 'default'}) unavailable: ${msg}. Trying next candidate...`
          );
          continue;
        }

        continue;
      }
    }

    const errorDetails = lastError instanceof Error ? lastError.message : String(lastError);
    throw new Error(
      `Failed to connect to Google Gemini models. Details: ${errorDetails}. Please ensure your API key is active in Google AI Studio.`
    );
  }
}

export const cloakAIClient = new CloakAIClient();
