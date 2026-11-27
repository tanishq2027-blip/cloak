import { GoogleGenerativeAI } from '@google/generative-ai';
import { SanitizedAIPayload, SanitizedAIPayloadSchema, ProposedRule } from '@/types/ai';

const SYSTEM_INSTRUCTION = `You are CLOAK AI, an expert enterprise privacy engineer and data sanitization assistant.
CORE PRIVACY INVARIANT: You NEVER see or process raw sensitive documents or unredacted PII. You only receive sanitized snippets, metadata counts, Privacy Risk Heatmap summaries, Re-identification Risk summaries, Unified Privacy Assessments, and active rule configurations.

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
5. Privacy Assessment: Compare original vs sanitized assessments honestly. Never claim certainty of re-identification or claim zero residual risk merely because regex matches are 0.`;

export interface ModelCandidate {
  model: string;
  apiVersion?: 'v1' | 'v1beta';
}

export class CloakAIClient {
  private genAI: GoogleGenerativeAI | null = null;
  private apiKey: string = '';
  private activeWorkingModel: string | null = null;
  private activeWorkingApiVersion: 'v1' | 'v1beta' | null = null;
  private userSelectedModel: string = 'auto';

  constructor(apiKey?: string) {
    if (apiKey) {
      this.setApiKey(apiKey);
    }
  }

  public setApiKey(apiKey: string): void {
    this.apiKey = apiKey.trim();
    if (this.apiKey) {
      this.genAI = new GoogleGenerativeAI(this.apiKey);
    } else {
      this.genAI = null;
    }
    // Reset working model when key changes to re-verify
    this.activeWorkingModel = null;
    this.activeWorkingApiVersion = null;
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
    return this.activeWorkingModel || (this.userSelectedModel !== 'auto' ? this.userSelectedModel : 'gemini-1.5-flash (v1)');
  }

  /**
   * Returns prioritized list of candidate models and endpoints to try
   */
  private getCandidateModels(): ModelCandidate[] {
    const list: ModelCandidate[] = [];

    // If user specified a specific model, prioritize it
    if (this.userSelectedModel && this.userSelectedModel !== 'auto') {
      list.push({ model: this.userSelectedModel, apiVersion: 'v1' });
      list.push({ model: this.userSelectedModel, apiVersion: 'v1beta' });
    }

    // If we already verified a working model, prioritize it
    if (this.activeWorkingModel) {
      list.push({
        model: this.activeWorkingModel,
        apiVersion: this.activeWorkingApiVersion || 'v1',
      });
    }

    // Standard robust fallback chain:
    // Notice: gemini-1.5-flash with apiVersion: 'v1' is placed first because v1 is the stable endpoint
    // that resolves the 404 issue on v1beta!
    const defaultCandidates: ModelCandidate[] = [
      { model: 'gemini-1.5-flash', apiVersion: 'v1' },
      { model: 'gemini-2.0-flash', apiVersion: 'v1' },
      { model: 'gemini-2.0-flash', apiVersion: 'v1beta' },
      { model: 'gemini-1.5-flash-latest', apiVersion: 'v1beta' },
      { model: 'gemini-1.5-flash', apiVersion: 'v1beta' },
      { model: 'gemini-2.5-flash', apiVersion: 'v1beta' },
      { model: 'gemini-1.5-pro', apiVersion: 'v1' },
      { model: 'gemini-1.5-pro', apiVersion: 'v1beta' },
      { model: 'gemini-pro', apiVersion: 'v1' },
    ];

    for (const c of defaultCandidates) {
      if (!list.some((existing) => existing.model === c.model && existing.apiVersion === c.apiVersion)) {
        list.push(c);
      }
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

    const candidates = this.getCandidateModels();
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
          this.activeWorkingApiVersion = cand.apiVersion || 'v1';
          return {
            success: true,
            model: `${cand.model} (${cand.apiVersion || 'v1'})`,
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
   * Uses resilient auto-fallback across model versions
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
        'Gemini API key is not configured. Please add your key in the settings tab or header to enable Privacy Intelligence.'
      );
    }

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

USER QUESTION:
${validated.userPrompt}
`;

    const candidates = this.getCandidateModels();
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
        this.activeWorkingApiVersion = candidate.apiVersion || 'v1';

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
          modelUsed: `${candidate.model} (${candidate.apiVersion || 'v1'})`,
        };
      } catch (err: any) {
        lastError = err;
        const msg = String(err?.message || '');

        // If API key itself is invalid, stop immediately
        if (msg.includes('API_KEY_INVALID') || msg.includes('API key not valid')) {
          throw new Error('Invalid Google Gemini API key. Please verify your API key in Google AI Studio.');
        }

        // If it's a 404 / unsupported model error, continue to next candidate in chain
        if (
          msg.includes('404') ||
          msg.includes('not found') ||
          msg.includes('is not supported') ||
          msg.includes('Resource has been exhausted')
        ) {
          console.warn(`[CLOAK AI] Model ${candidate.model} (${candidate.apiVersion || 'default'}) unavailable: ${msg}. Trying next candidate...`);
          continue;
        }

        // For other network/connection hiccups, try next candidate as well
        continue;
      }
    }

    // If all candidates were exhausted
    const errorDetails = lastError instanceof Error ? lastError.message : String(lastError);
    throw new Error(
      `Failed to connect to Google Gemini models. Details: ${errorDetails}. Please ensure your API key is active in Google AI Studio.`
    );
  }
}

export const cloakAIClient = new CloakAIClient();
