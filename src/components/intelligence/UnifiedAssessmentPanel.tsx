import React from 'react';
import {
  ShieldCheck,
  ShieldAlert,
  AlertTriangle,
  CheckCircle2,
  FileWarning,
} from 'lucide-react';
import { UnifiedPrivacyAssessment } from '@/types/audit';

export interface UnifiedAssessmentPanelProps {
  assessment: UnifiedPrivacyAssessment;
}

export const UnifiedAssessmentPanel: React.FC<UnifiedAssessmentPanelProps> = ({
  assessment,
}) => {
  const statusStyles = {
    'LOW RESIDUAL RISK': {
      bg: 'bg-[#EDF5F0]',
      text: 'text-[#3D7A5A]',
      border: 'border-[#3D7A5A]/30',
      icon: <ShieldCheck className="w-6 h-6 text-[#3D7A5A]" />,
    },
    'MODERATE RESIDUAL RISK': {
      bg: 'bg-[#FDF6E9]',
      text: 'text-[#B4690E]',
      border: 'border-[#B4690E]/30',
      icon: <AlertTriangle className="w-6 h-6 text-[#B4690E]" />,
    },
    'HIGH RESIDUAL RISK': {
      bg: 'bg-[#FCEEEC]',
      text: 'text-[#B9382C]',
      border: 'border-[#B9382C]/30',
      icon: <ShieldAlert className="w-6 h-6 text-[#B9382C]" />,
    },
  }[assessment.finalStatus];

  return (
    <div className="bg-white border border-[#E5E2DC] rounded-lg overflow-hidden">
      {/* Header Status Banner */}
      <div className={`px-5 py-4 border-b border-[#E5E2DC] ${statusStyles.bg} flex flex-wrap items-center justify-between gap-4`}>
        <div className="flex items-center gap-3">
          <div className={`p-2 rounded-md bg-white border ${statusStyles.border}`}>
            {statusStyles.icon}
          </div>
          <div>
            <div className="text-[11px] font-mono uppercase tracking-wider text-[#57534E]">
              Unified Privacy Assessment Verdict
            </div>
            <h3 className={`text-lg font-mono font-bold tracking-tight ${statusStyles.text}`}>
              {assessment.finalStatus}
            </h3>
          </div>
        </div>

        <span className="text-xs font-mono text-[#57534E] bg-white px-3 py-1 rounded-full border border-[#E5E2DC]">
          Regex-Zero Does Not Equal Safe Without Context Check
        </span>
      </div>

      <div className="p-5 space-y-5">
        {/* Side-by-Side Original vs Sanitized Comparison */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* ORIGINAL DOCUMENT */}
          <div className="bg-[#FAF9F6] border border-[#E5E2DC] rounded-lg p-4 space-y-3">
            <div className="flex items-center justify-between border-b border-[#E5E2DC] pb-2">
              <span className="text-xs font-mono font-semibold uppercase text-[#B9382C]">
                Original Document
              </span>
              <span className="text-[11px] font-mono uppercase px-2 py-0.5 rounded bg-white border border-[#E5E2DC] text-[#1C1917]">
                Risk: {assessment.originalSummary.overallRiskLevel}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="p-2.5 bg-white border border-[#E5E2DC] rounded">
                <div className="text-[#57534E] text-[11px]">Total Detected Entities</div>
                <div className="text-xl font-mono font-semibold text-[#1C1917] mt-0.5">
                  {assessment.originalSummary.totalDetectedEntities}
                </div>
              </div>
              <div className="p-2.5 bg-white border border-[#E5E2DC] rounded">
                <div className="text-[#57534E] text-[11px]">Critical Findings</div>
                <div className="text-xl font-mono font-semibold text-[#B9382C] mt-0.5">
                  {assessment.originalSummary.criticalFindings}
                </div>
              </div>
              <div className="p-2.5 bg-white border border-[#E5E2DC] rounded">
                <div className="text-[#57534E] text-[11px]">High-Risk Sections</div>
                <div className="text-xl font-mono font-semibold text-[#C85A32] mt-0.5">
                  {assessment.originalSummary.highRiskSections}
                </div>
              </div>
              <div className="p-2.5 bg-white border border-[#E5E2DC] rounded">
                <div className="text-[#57534E] text-[11px]">Re-id Indicators</div>
                <div className="text-xl font-mono font-semibold text-[#B4690E] mt-0.5">
                  {assessment.originalSummary.reidentificationIndicators}
                </div>
              </div>
            </div>
          </div>

          {/* SANITIZED DOCUMENT */}
          <div className="bg-[#FAF9F6] border border-[#E5E2DC] rounded-lg p-4 space-y-3">
            <div className="flex items-center justify-between border-b border-[#E5E2DC] pb-2">
              <span className="text-xs font-mono font-semibold uppercase text-[#3D7A5A]">
                Sanitized Document
              </span>
              <span className="text-[11px] font-mono uppercase px-2 py-0.5 rounded bg-white border border-[#E5E2DC] text-[#1C1917]">
                Indirect Risk: {assessment.sanitizedSummary.reidentificationRiskPost}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="p-2.5 bg-white border border-[#E5E2DC] rounded">
                <div className="text-[#57534E] text-[11px]">Entities Sanitized</div>
                <div className="text-xl font-mono font-semibold text-[#3D7A5A] mt-0.5">
                  {assessment.sanitizedSummary.entitiesSanitized}
                </div>
              </div>
              <div className="p-2.5 bg-white border border-[#E5E2DC] rounded">
                <div className="text-[#57534E] text-[11px]">Remaining Detectable PII</div>
                <div className="text-xl font-mono font-semibold text-[#1C1917] mt-0.5">
                  {assessment.sanitizedSummary.remainingDetectablePII}
                </div>
              </div>
              <div className="p-2.5 bg-white border border-[#E5E2DC] rounded">
                <div className="text-[#57534E] text-[11px]">Remaining Contextual Findings</div>
                <div className="text-xl font-mono font-semibold text-[#B4690E] mt-0.5">
                  {assessment.sanitizedSummary.remainingContextualFindings}
                </div>
              </div>
              <div className="p-2.5 bg-white border border-[#E5E2DC] rounded">
                <div className="text-[#57534E] text-[11px]">Residual Risk Indicators</div>
                <div className="text-xl font-mono font-semibold text-[#C85A32] mt-0.5">
                  {assessment.sanitizedSummary.residualRiskIndicators}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Classification Explanation + Recommendations */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="p-4 bg-[#FAF9F6] border border-[#E5E2DC] rounded-md space-y-2">
            <div className="text-xs font-semibold text-[#1C1917] flex items-center gap-1.5">
              <FileWarning className="w-4 h-4 text-[#C85A32]" />
              <span>Why This Document Received "{assessment.finalStatus}"</span>
            </div>
            <ul className="space-y-1.5 text-xs text-[#57534E]">
              {assessment.classificationReasons.map((reason, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  <span className="text-[#C85A32] font-bold">•</span>
                  <span>{reason}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="p-4 bg-[#EDF5F0]/50 border border-[#3D7A5A]/20 rounded-md space-y-2">
            <div className="text-xs font-semibold text-[#1C1917] flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-[#3D7A5A]" />
              <span>Recommended Next Actions</span>
            </div>
            <ul className="space-y-1.5 text-xs text-[#1C1917]">
              {assessment.redactionRecommendations.map((rec, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#3D7A5A] shrink-0 mt-0.5" />
                  <span>{rec}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
};
