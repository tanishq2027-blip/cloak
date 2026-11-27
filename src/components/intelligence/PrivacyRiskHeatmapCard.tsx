import React, { useState } from 'react';
import {
  Flame,
  AlertTriangle,
  CheckCircle2,
  Info,
  ArrowUpRight,
  Layers,
} from 'lucide-react';
import { PrivacyHeatmapResult, HeatmapSection, RiskLevel } from '@/types/audit';

export interface PrivacyRiskHeatmapCardProps {
  heatmap: PrivacyHeatmapResult;
  originalText: string;
  onJumpToSection?: (section: HeatmapSection) => void;
  onOpenWorkspace?: () => void;
}

const RISK_STYLES: Record<
  RiskLevel,
  { label: string; bg: string; text: string; border: string; bar: string; tile: string }
> = {
  critical: {
    label: 'Critical',
    bg: 'bg-[#FCEEEC]',
    text: 'text-[#B9382C]',
    border: 'border-[#B9382C]/30',
    bar: 'bg-[#B9382C]',
    tile: 'bg-[#FCEEEC] border-[#B9382C]/40 hover:border-[#B9382C]',
  },
  high: {
    label: 'High',
    bg: 'bg-[#FDF0EB]',
    text: 'text-[#C85A32]',
    border: 'border-[#C85A32]/30',
    bar: 'bg-[#C85A32]',
    tile: 'bg-[#FDF0EB] border-[#C85A32]/40 hover:border-[#C85A32]',
  },
  medium: {
    label: 'Medium',
    bg: 'bg-[#FDF6E9]',
    text: 'text-[#B4690E]',
    border: 'border-[#B4690E]/30',
    bar: 'bg-[#B4690E]',
    tile: 'bg-[#FDF6E9] border-[#B4690E]/40 hover:border-[#B4690E]',
  },
  low: {
    label: 'Low',
    bg: 'bg-[#EDF5F0]',
    text: 'text-[#3D7A5A]',
    border: 'border-[#3D7A5A]/25',
    bar: 'bg-[#3D7A5A]',
    tile: 'bg-[#EDF5F0] border-[#3D7A5A]/30 hover:border-[#3D7A5A]',
  },
};

export const PrivacyRiskHeatmapCard: React.FC<PrivacyRiskHeatmapCardProps> = ({
  heatmap,
  originalText,
  onJumpToSection,
  onOpenWorkspace,
}) => {
  const [selectedSectionIdx, setSelectedSectionIdx] = useState<number>(
    heatmap.highRiskSectionIndices[0] ?? 0
  );

  const selectedSection =
    heatmap.sections.find((s) => s.sectionIndex === selectedSectionIdx) ||
    heatmap.sections[0];

  const overallStyle = RISK_STYLES[heatmap.overallRiskLevel];

  const handleSelectSection = (sec: HeatmapSection) => {
    setSelectedSectionIdx(sec.sectionIndex);
    onJumpToSection?.(sec);
  };

  return (
    <div className="bg-white border border-[#E5E2DC] rounded-lg overflow-hidden">
      {/* Header */}
      <div className="px-5 py-3.5 border-b border-[#E5E2DC] bg-[#F3F1EC] flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <Flame className="w-4 h-4 text-[#C85A32]" />
          <span className="text-xs font-mono font-semibold uppercase tracking-wider text-[#1C1917]">
            Privacy Risk Heatmap
          </span>
          <span className="text-[11px] font-mono text-[#57534E]">
            ({heatmap.sections.length} Document Sections)
          </span>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs font-mono text-[#57534E]">
            Risk Score: <strong className="text-[#1C1917]">{heatmap.overallScore}</strong>
          </span>
          <span
            className={`px-2.5 py-0.5 rounded-full text-[11px] font-mono font-semibold uppercase border ${overallStyle.bg} ${overallStyle.text} ${overallStyle.border}`}
          >
            Overall: {overallStyle.label}
          </span>
        </div>
      </div>

      <div className="p-5 space-y-5">
        {/* Top Row: Severity Counts + Heatmap Categories */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {(['critical', 'high', 'medium', 'low'] as RiskLevel[]).map((level) => {
            const st = RISK_STYLES[level];
            return (
              <div
                key={level}
                className="bg-[#FAF9F6] border border-[#E5E2DC] rounded-md px-3.5 py-2.5 flex items-center justify-between"
              >
                <div>
                  <div className="flex items-center gap-1.5 text-[11px] font-medium text-[#57534E]">
                    <span className={`w-2 h-2 rounded-full ${st.bar}`} />
                    <span>{st.label} Findings</span>
                  </div>
                  <div className={`text-xl font-semibold font-mono mt-0.5 ${st.text}`}>
                    {heatmap.severityCounts[level]}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Visual Interactive Section Strip (Heatmap Blocks) */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-[#1C1917] flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5 text-[#C85A32]" />
              Interactive Section Intensity Map (Click a section to inspect text)
            </span>
            <span className="text-[11px] font-mono text-[#57534E]">
              {heatmap.highRiskSectionIndices.length} High/Critical Section(s)
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2.5">
            {heatmap.sections.map((sec) => {
              const st = RISK_STYLES[sec.riskLevel];
              const isSelected = selectedSection?.sectionIndex === sec.sectionIndex;
              return (
                <button
                  key={sec.sectionIndex}
                  type="button"
                  onClick={() => handleSelectSection(sec)}
                  className={`p-2.5 rounded-md border text-left transition-all btn-tactile ${st.tile} ${
                    isSelected ? 'ring-2 ring-[#1C1917]' : ''
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-[10px] font-mono font-semibold text-[#1C1917]">
                      Sec {sec.sectionIndex + 1}
                    </span>
                    <span className={`text-[10px] font-mono font-bold uppercase ${st.text}`}>
                      {sec.riskLevel}
                    </span>
                  </div>
                  <div className="text-[11px] font-medium text-[#1C1917] truncate mt-1">
                    {sec.title}
                  </div>
                  <div className="flex items-center justify-between text-[10px] font-mono text-[#57534E] mt-1.5">
                    <span>{sec.entityCount} PII</span>
                    <span>Score: {sec.riskScore}</span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Split: Section-wise Breakdown + Selected Text Navigator */}
        {selectedSection && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 pt-1">
            {/* Section Rationale & Category Breakdown */}
            <div className="lg:col-span-5 bg-[#FAF9F6] border border-[#E5E2DC] rounded-lg p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-mono font-semibold uppercase text-[#1C1917]">
                  Section {selectedSection.sectionIndex + 1}: {selectedSection.title}
                </span>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-semibold uppercase border ${
                    RISK_STYLES[selectedSection.riskLevel].bg
                  } ${RISK_STYLES[selectedSection.riskLevel].text} ${
                    RISK_STYLES[selectedSection.riskLevel].border
                  }`}
                >
                  {selectedSection.riskLevel} ({selectedSection.riskScore} pts)
                </span>
              </div>

              <div className="p-2.5 bg-white border border-[#E5E2DC] rounded text-xs text-[#1C1917] leading-relaxed">
                <strong className="font-semibold">Why classified {selectedSection.riskLevel.toUpperCase()}:</strong>{' '}
                {selectedSection.rationale}
              </div>

              {/* Category Chips in Section */}
              <div className="flex flex-wrap gap-1.5">
                {Object.entries(selectedSection.countsByHeatmapCategory).map(([cat, cnt]) => (
                  <span
                    key={cat}
                    className="px-2 py-0.5 rounded bg-white border border-[#E5E2DC] text-[10px] font-mono text-[#57534E] capitalize"
                  >
                    {cat}: <strong className="text-[#1C1917]">{cnt}</strong>
                  </span>
                ))}
              </div>

              {onOpenWorkspace && (
                <button
                  type="button"
                  onClick={onOpenWorkspace}
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#C85A32] hover:underline"
                >
                  <span>Edit rules & exclusions in Workspace</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* Corresponding Document Text Excerpt */}
            <div className="lg:col-span-7 bg-[#FAF9F6] border border-[#E5E2DC] rounded-lg flex flex-col overflow-hidden">
              <div className="px-3.5 py-2 border-b border-[#E5E2DC] bg-[#F3F1EC] flex items-center justify-between text-[11px] font-mono text-[#57534E]">
                <span>Corresponding Section Text (Offsets {selectedSection.startOffset}–{selectedSection.endOffset})</span>
                <span>{selectedSection.entityCount} Entities</span>
              </div>
              <pre className="p-3.5 font-mono text-xs leading-relaxed text-[#1C1917] whitespace-pre-wrap max-h-44 overflow-y-auto custom-scrollbar">
                {originalText.slice(selectedSection.startOffset, selectedSection.endOffset)}
              </pre>
            </div>
          </div>
        )}

        {/* Recommended Actions + Documented Scoring System */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
          <div className="p-3.5 bg-[#FAF9F6] border border-[#E5E2DC] rounded-md space-y-1.5">
            <div className="text-xs font-semibold text-[#1C1917] flex items-center gap-1.5">
              <AlertTriangle className="w-3.5 h-3.5 text-[#C85A32]" />
              <span>Recommended Actions</span>
            </div>
            <ul className="space-y-1 text-xs text-[#57534E]">
              {heatmap.recommendedActions.map((act, i) => (
                <li key={i} className="flex items-start gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#3D7A5A] shrink-0 mt-0.5" />
                  <span>{act}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="p-3.5 bg-[#F3F1EC]/70 border border-[#E5E2DC] rounded-md space-y-1.5">
            <div className="text-xs font-semibold text-[#1C1917] flex items-center gap-1.5">
              <Info className="w-3.5 h-3.5 text-[#57534E]" />
              <span>Documented Scoring Formula</span>
            </div>
            <p className="text-[11px] font-mono text-[#57534E] leading-relaxed">
              {heatmap.scoringFormulaDoc}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
