import React from 'react';
import {
  ShieldAlert,
  Sparkles,
  Download,
  GitCompare,
} from 'lucide-react';
import { SanitizationResult } from '@/types/audit';
import { generatePrivacyHeatmap } from '@/core/analysis/heatmap';
import { analyzeReidentificationRisk } from '@/core/analysis/reidentification';
import { buildUnifiedPrivacyAssessment } from '@/core/verification/assessment';
import { Button } from '@/components/common/Button';
import { downloadCloakedFile } from '@/utils/download';
import { PrivacyRiskHeatmapCard } from './PrivacyRiskHeatmapCard';
import { ReidentificationPanel } from './ReidentificationPanel';
import { UnifiedAssessmentPanel } from './UnifiedAssessmentPanel';

export interface PrivacyIntelligenceViewProps {
  result: SanitizationResult | null;
  onNavigateToWorkspace: () => void;
  onNavigateToDiff: () => void;
  onNavigateToAI: () => void;
}

export const PrivacyIntelligenceView: React.FC<PrivacyIntelligenceViewProps> = ({
  result,
  onNavigateToWorkspace,
  onNavigateToDiff,
  onNavigateToAI,
}) => {
  if (!result) {
    return (
      <div className="h-full flex flex-col items-center justify-center p-12 text-center bg-white border border-[#E5E2DC] rounded-lg">
        <ShieldAlert className="w-12 h-12 text-[#D1CCC2] mb-4" />
        <h3 className="text-xl font-semibold tracking-tight text-[#1C1917]">
          No Active Privacy Assessment
        </h3>
        <p className="text-sm text-[#57534E] mt-1 max-w-md">
          Run sanitization on any document in Express Mode or Full Workspace to generate the Privacy Risk Heatmap, Re-identification Risk Analyzer, and Unified Assessment.
        </p>
        <div className="mt-6">
          <Button variant="primary" size="md" onClick={onNavigateToWorkspace}>
            Open Workspace
          </Button>
        </div>
      </div>
    );
  }

  // Compute on the fly if loading older saved result that lacked fields
  const heatmapPre =
    result.heatmap || generatePrivacyHeatmap(result.originalText, result.entities);
  const heatmapPost =
    result.heatmapPost ||
    generatePrivacyHeatmap(result.sanitizedText, result.verification.remainingMatches);
  const reidPre =
    result.reidentificationPre ||
    analyzeReidentificationRisk(result.originalText, result.entities);
  const reidPost =
    result.reidentificationPost ||
    analyzeReidentificationRisk(result.sanitizedText, result.verification.remainingMatches);
  const assessment =
    result.assessment ||
    buildUnifiedPrivacyAssessment({
      originalEntities: result.entities,
      remainingEntities: result.verification.remainingMatches,
      heatmapPre,
      heatmapPost,
      reidentificationPre: reidPre,
      reidentificationPost: reidPost,
    });

  return (
    <div className="space-y-5 pb-6">
      {/* Top Action Header */}
      <div className="bg-white border border-[#E5E2DC] rounded-lg px-5 py-4 flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="text-[11px] font-mono uppercase tracking-wider text-[#C85A32] font-semibold">
            Advanced Privacy Intelligence
          </span>
          <h1 className="text-xl font-semibold tracking-tight text-[#1C1917]">
            Risk Heatmap, Re-identification & Unified Assessment
          </h1>
          <p className="text-xs text-[#57534E] mt-0.5">
            Document: <span className="font-mono text-[#1C1917]">{result.fileName || 'document.txt'}</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            variant="secondary"
            size="sm"
            onClick={onNavigateToDiff}
            icon={<GitCompare className="w-3.5 h-3.5 text-[#C85A32]" />}
          >
            Diff Viewer
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={onNavigateToAI}
            icon={<Sparkles className="w-3.5 h-3.5 text-[#C85A32]" />}
          >
            Ask CLOAK AI
          </Button>
          <Button
            variant="primary"
            size="sm"
            onClick={() =>
              downloadCloakedFile({
                text: result.sanitizedText,
                originalFileName: result.fileName,
                metadata: result,
              })
            }
            icon={<Download className="w-3.5 h-3.5 stroke-[2.2]" />}
          >
            Download Cloaked File
          </Button>
        </div>
      </div>

      {/* 1. Unified Privacy Assessment */}
      <UnifiedAssessmentPanel assessment={assessment} />

      {/* 2. Privacy Risk Heatmap */}
      <PrivacyRiskHeatmapCard
        heatmap={heatmapPre}
        originalText={result.originalText}
        onOpenWorkspace={onNavigateToWorkspace}
      />

      {/* 3. Re-identification Risk Analyzer */}
      <ReidentificationPanel preAnalysis={reidPre} postAnalysis={reidPost} />
    </div>
  );
};
