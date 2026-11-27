import { SanitizationResult } from '@/types/audit';
import { CustomRule } from '@/types/rules';
import { AIChatMessage, SanitizedAIPayload } from '@/types/ai';

/**
 * Constructs a strictly Zero-PII payload from current sanitization state and
 * recent sanitized conversation turns prior to Zod schema validation.
 */
export function buildSanitizedAIPayload(params: {
  prompt: string;
  messages: AIChatMessage[];
  result: SanitizationResult | null;
  customRules: CustomRule[];
}): SanitizedAIPayload {
  const { prompt, messages, result, customRules } = params;

  const recentHistory = messages
    .filter((m) => m.id !== 'welcome' && !m.id.startsWith('msg_err_'))
    .slice(-8)
    .map((m) => ({
      role: m.sender,
      text: m.text.slice(0, 1800),
    }));

  const categoryCounts: Record<string, number> = {};
  result?.entities.forEach((entity) => {
    if (!entity.excluded) {
      categoryCounts[entity.category] = (categoryCounts[entity.category] || 0) + 1;
    }
  });

  const sanitizedSnippet = result?.sanitizedText
    ? result.sanitizedText.slice(0, 800)
    : undefined;

  const heatmapSummary = result?.heatmap
    ? {
        overallRiskLevel: result.heatmap.overallRiskLevel,
        overallScore: result.heatmap.overallScore,
        severityCounts: result.heatmap.severityCounts,
        topRiskSections: result.heatmap.sections
          .filter((s) => s.entityCount > 0)
          .sort((a, b) => b.riskScore - a.riskScore)
          .slice(0, 5)
          .map((s) => ({
            title: s.title.slice(0, 100),
            riskLevel: s.riskLevel,
            entityCount: s.entityCount,
            rationale: s.rationale.slice(0, 220),
          })),
      }
    : undefined;

  const reidentificationSummary =
    result?.reidentificationPre && result?.reidentificationPost
      ? {
          preRiskLevel: result.reidentificationPre.riskLevel,
          postRiskLevel: result.reidentificationPost.riskLevel,
          combinationCount: result.reidentificationPost.combinationCount,
          findings: result.reidentificationPost.findings.slice(0, 8).map((f) => ({
            title: f.title.slice(0, 100),
            severity: f.severity,
            redactedEvidence: f.redactedEvidence.slice(0, 220),
            recommendation: f.recommendation.slice(0, 220),
          })),
        }
      : undefined;

  const assessmentSummary = result?.assessment
    ? {
        finalStatus: result.assessment.finalStatus,
        classificationReasons: result.assessment.classificationReasons.slice(0, 5),
        remainingDetectablePII: result.assessment.sanitizedSummary.remainingDetectablePII,
        remainingContextualFindings: result.assessment.sanitizedSummary.remainingContextualFindings,
        redactionRecommendations: result.assessment.redactionRecommendations.slice(0, 5),
      }
    : undefined;

  return {
    userPrompt: prompt,
    conversationHistory: recentHistory,
    context: {
      activeRedactionMode: result?.redactionMode || 'full_mask',
      detectedCategoryCounts: categoryCounts,
      totalEntitiesDetected: result?.entities.filter((e) => !e.excluded).length || 0,
      sanitizedSnippet,
      verificationStatus: result?.verification.verifiedClean ? 'passed' : 'pending',
      activeCustomRuleNames: customRules.filter((r) => r.enabled).map((r) => r.name),
      heatmapSummary,
      reidentificationSummary,
      assessmentSummary,
    },
  };
}
