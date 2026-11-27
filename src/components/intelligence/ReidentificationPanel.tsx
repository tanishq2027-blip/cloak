import React, { useState } from 'react';
import {
  Users,
  AlertTriangle,
  ShieldAlert,
  ArrowRight,
  CheckCircle2,
  Info,
} from 'lucide-react';
import { ReidentificationAnalysisResult } from '@/types/audit';

export interface ReidentificationPanelProps {
  preAnalysis: ReidentificationAnalysisResult;
  postAnalysis: ReidentificationAnalysisResult;
}

const LEVEL_STYLES: Record<
  'high' | 'moderate' | 'low',
  { label: string; bg: string; text: string; border: string }
> = {
  high: {
    label: 'HIGH RISK',
    bg: 'bg-[#FCEEEC]',
    text: 'text-[#B9382C]',
    border: 'border-[#B9382C]/30',
  },
  moderate: {
    label: 'MODERATE RISK',
    bg: 'bg-[#FDF6E9]',
    text: 'text-[#B4690E]',
    border: 'border-[#B4690E]/30',
  },
  low: {
    label: 'LOW RISK',
    bg: 'bg-[#EDF5F0]',
    text: 'text-[#3D7A5A]',
    border: 'border-[#3D7A5A]/25',
  },
};

export const ReidentificationPanel: React.FC<ReidentificationPanelProps> = ({
  preAnalysis,
  postAnalysis,
}) => {
  const [viewMode, setViewMode] = useState<'post' | 'pre'>('post');
  const active = viewMode === 'post' ? postAnalysis : preAnalysis;

  const preStyle = LEVEL_STYLES[preAnalysis.riskLevel];
  const postStyle = LEVEL_STYLES[postAnalysis.riskLevel];

  return (
    <div className="bg-white border border-[#E5E2DC] rounded-lg overflow-hidden">
      {/* Header */}
      <div className="px-5 py-3.5 border-b border-[#E5E2DC] bg-[#F3F1EC] flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <Users className="w-4 h-4 text-[#C85A32]" />
          <span className="text-xs font-mono font-semibold uppercase tracking-wider text-[#1C1917]">
            Re-identification Risk Analyzer
          </span>
        </div>

        <div className="flex items-center bg-white p-0.5 rounded-md border border-[#E5E2DC] text-xs">
          <button
            type="button"
            onClick={() => setViewMode('pre')}
            className={`px-3 py-1 rounded text-xs font-medium transition-colors ${
              viewMode === 'pre'
                ? 'bg-[#C85A32] text-white font-semibold'
                : 'text-[#57534E] hover:text-[#1C1917]'
            }`}
          >
            Original ({preAnalysis.combinationCount})
          </button>
          <button
            type="button"
            onClick={() => setViewMode('post')}
            className={`px-3 py-1 rounded text-xs font-medium transition-colors ${
              viewMode === 'post'
                ? 'bg-[#C85A32] text-white font-semibold'
                : 'text-[#57534E] hover:text-[#1C1917]'
            }`}
          >
            Post-Sanitization ({postAnalysis.combinationCount})
          </button>
        </div>
      </div>

      <div className="p-5 space-y-5">
        {/* Before-and-After Risk Comparison Bar */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-[#FAF9F6] border border-[#E5E2DC] rounded-md p-4 space-y-1.5">
            <div className="text-[11px] font-mono uppercase text-[#57534E]">
              Before Sanitization
            </div>
            <div className="flex items-center justify-between">
              <span
                className={`px-2.5 py-0.5 rounded-full text-xs font-mono font-semibold border ${preStyle.bg} ${preStyle.text} ${preStyle.border}`}
              >
                {preStyle.label}
              </span>
              <span className="text-sm font-mono font-semibold text-[#1C1917]">
                {preAnalysis.combinationCount} combinations
              </span>
            </div>
            <div className="text-[11px] text-[#57534E]">
              Heuristic Index: <span className="font-mono font-medium">{preAnalysis.heuristicScore}</span>
            </div>
          </div>

          <div className="bg-[#FAF9F6] border border-[#E5E2DC] rounded-md p-4 space-y-1.5">
            <div className="text-[11px] font-mono uppercase text-[#57534E] flex items-center gap-1.5">
              <span>After Sanitization</span>
              <ArrowRight className="w-3 h-3 text-[#C85A32]" />
            </div>
            <div className="flex items-center justify-between">
              <span
                className={`px-2.5 py-0.5 rounded-full text-xs font-mono font-semibold border ${postStyle.bg} ${postStyle.text} ${postStyle.border}`}
              >
                {postStyle.label}
              </span>
              <span className="text-sm font-mono font-semibold text-[#1C1917]">
                {postAnalysis.combinationCount} remaining
              </span>
            </div>
            <div className="text-[11px] text-[#57534E]">
              Residual Heuristic Index:{' '}
              <span className="font-mono font-medium">{postAnalysis.heuristicScore}</span>
            </div>
          </div>

          <div className="bg-[#FAF9F6] border border-[#E5E2DC] rounded-md p-4 space-y-1.5">
            <div className="text-[11px] font-mono uppercase text-[#57534E]">
              High-Risk Factors ({viewMode === 'post' ? 'Sanitized' : 'Original'})
            </div>
            <div className="text-2xl font-mono font-semibold text-[#1C1917]">
              {active.findings.filter((f) => f.severity === 'high').length}
            </div>
            <div className="text-[11px] text-[#57534E]">
              Indirect linkage triggers detected
            </div>
          </div>
        </div>

        {/* Findings List */}
        {active.findings.length === 0 ? (
          <div className="p-6 bg-[#EDF5F0] border border-[#3D7A5A]/20 rounded-md flex items-center gap-3 text-xs text-[#3D7A5A]">
            <CheckCircle2 className="w-5 h-5 shrink-0" />
            <div>
              <strong className="font-semibold">No high-risk quasi-identifier combinations detected</strong>{' '}
              in the {viewMode === 'post' ? 'sanitized output' : 'original document'}.
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            {active.findings.map((finding) => {
              const isHigh = finding.severity === 'high';
              return (
                <div
                  key={finding.id}
                  className="p-4 bg-[#FAF9F6] border border-[#E5E2DC] rounded-md space-y-2.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      {isHigh ? (
                        <ShieldAlert className="w-4 h-4 text-[#B9382C]" />
                      ) : (
                        <AlertTriangle className="w-4 h-4 text-[#B4690E]" />
                      )}
                      <span className="text-sm font-semibold text-[#1C1917]">{finding.title}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      {finding.attributesMatched.map((attr) => (
                        <span
                          key={attr}
                          className="px-2 py-0.5 rounded bg-white border border-[#E5E2DC] text-[10px] font-mono text-[#57534E]"
                        >
                          {attr}
                        </span>
                      ))}
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-semibold uppercase border ${
                          isHigh
                            ? 'bg-[#FCEEEC] text-[#B9382C] border-[#B9382C]/25'
                            : 'bg-[#FDF6E9] text-[#B4690E] border-[#B4690E]/25'
                        }`}
                      >
                        {finding.severity}
                      </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                    <div className="p-2.5 bg-white border border-[#E5E2DC] rounded">
                      <span className="font-mono text-[10px] uppercase text-[#57534E] block mb-1">
                        Contextual Evidence
                      </span>
                      <span className="font-mono text-[#1C1917] break-words">
                        {finding.localContextSnippet}
                      </span>
                      <p className="text-[#57534E] mt-1 font-sans">{finding.explanation}</p>
                    </div>

                    <div className="p-2.5 bg-[#EDF5F0]/60 border border-[#3D7A5A]/20 rounded">
                      <span className="font-mono text-[10px] uppercase text-[#3D7A5A] font-semibold block mb-1">
                        Recommended Modification
                      </span>
                      <p className="text-[#1C1917] leading-relaxed">{finding.recommendation}</p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Non-Certainty Disclaimer */}
        <div className="p-3.5 bg-[#F3F1EC] border border-[#E5E2DC] rounded-md flex items-start gap-2.5 text-xs text-[#57534E]">
          <Info className="w-4 h-4 text-[#57534E] shrink-0 mt-0.5" />
          <span>{active.disclaimer}</span>
        </div>
      </div>
    </div>
  );
};
