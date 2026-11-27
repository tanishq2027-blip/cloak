import { z } from 'zod';

export const SanitizedHeatmapSummarySchema = z.object({
  overallRiskLevel: z.enum(['critical', 'high', 'medium', 'low']),
  overallScore: z.number(),
  severityCounts: z.object({
    critical: z.number(),
    high: z.number(),
    medium: z.number(),
    low: z.number(),
  }),
  topRiskSections: z
    .array(
      z.object({
        title: z.string().max(120),
        riskLevel: z.enum(['critical', 'high', 'medium', 'low']),
        entityCount: z.number(),
        rationale: z.string().max(240),
      })
    )
    .max(6),
});

export const SanitizedReidentificationSummarySchema = z.object({
  preRiskLevel: z.enum(['high', 'moderate', 'low']),
  postRiskLevel: z.enum(['high', 'moderate', 'low']),
  combinationCount: z.number(),
  findings: z
    .array(
      z.object({
        title: z.string().max(120),
        severity: z.enum(['high', 'medium', 'low']),
        redactedEvidence: z.string().max(240),
        recommendation: z.string().max(240),
      })
    )
    .max(10),
});

export const SanitizedAssessmentSummarySchema = z.object({
  finalStatus: z.enum(['LOW RESIDUAL RISK', 'MODERATE RESIDUAL RISK', 'HIGH RESIDUAL RISK']),
  classificationReasons: z.array(z.string().max(240)).max(6),
  remainingDetectablePII: z.number(),
  remainingContextualFindings: z.number(),
  redactionRecommendations: z.array(z.string().max(240)).max(6),
});

export const SanitizedChatTurnSchema = z.object({
  role: z.enum(['user', 'assistant']),
  text: z.string().min(1).max(2000),
});

export const SanitizedAIPayloadSchema = z.object({
  userPrompt: z.string().min(1).max(2000),
  conversationHistory: z.array(SanitizedChatTurnSchema).max(10).optional(),
  context: z.object({
    activeRedactionMode: z.enum(['full_mask', 'partial_mask', 'pseudonymize']),
    detectedCategoryCounts: z.record(z.string(), z.number()),
    totalEntitiesDetected: z.number(),
    sanitizedSnippet: z.string().max(1000).optional(),
    verificationStatus: z.enum(['passed', 'failed', 'pending']),
    activeCustomRuleNames: z.array(z.string()),
    heatmapSummary: SanitizedHeatmapSummarySchema.optional(),
    reidentificationSummary: SanitizedReidentificationSummarySchema.optional(),
    assessmentSummary: SanitizedAssessmentSummarySchema.optional(),
  }),
});

export type SanitizedAIPayload = z.infer<typeof SanitizedAIPayloadSchema>;

export interface ProposedRule {
  name: string;
  description: string;
  pattern: string;
  sampleMatch: string;
  explanation: string;
}

export interface AIChatMessage {
  id: string;
  sender: 'user' | 'assistant';
  text: string;
  timestamp: number;
  proposedRule?: ProposedRule;
  modelUsed?: string;
}

export interface AIActivityLogEntry {
  id: string;
  timestamp: number;
  userRequest: string;
  aiActionType: 'explain_detection' | 'recommend_mode' | 'propose_rule' | 'privacy_audit';
  status: 'proposed' | 'approved' | 'declined' | 'completed';
  proposedRule?: ProposedRule;
  aiResponseSummary: string;
}
