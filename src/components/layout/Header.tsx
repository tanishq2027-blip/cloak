import React from 'react';
import {
  Shield,
  Download,
  Home,
  Check,
  Plus,
} from 'lucide-react';
import { SanitizationResult } from '@/types/audit';
import { downloadCloakedFile } from '@/utils/download';

export interface HeaderProps {
  activeView: string;
  onSelectSection: (section: 'overview' | 'express' | 'workspace' | 'intelligence' | 'diff' | 'audit' | 'rules' | 'ai') => void;
  onGoToLanding: () => void;
  currentResult: SanitizationResult | null;
}

const VIEW_LABELS: Record<string, string> = {
  overview: 'Overview',
  express: 'Express Sanitize',
  workspace: 'Workspace',
  intelligence: 'Risk & Heatmap',
  diff: 'Diff Viewer',
  audit: 'Audit & Export',
  rules: 'Custom Rules',
  ai: 'CLOAK AI',
};

export const Header: React.FC<HeaderProps> = ({
  activeView,
  onSelectSection,
  onGoToLanding,
  currentResult,
}) => {
  const pipelineSteps: {
    id: 'express' | 'workspace' | 'diff' | 'audit';
    label: string;
    stepNumber: string;
  }[] = [
    { id: 'express', label: 'Express', stepNumber: '1' },
    { id: 'workspace', label: 'Workspace', stepNumber: '2' },
    { id: 'diff', label: 'Diff Viewer', stepNumber: '3' },
    { id: 'audit', label: 'Audit & Export', stepNumber: '4' },
  ];

  const handleDownloadCloaked = () => {
    if (!currentResult) return;
    downloadCloakedFile({
      text: currentResult.sanitizedText,
      originalFileName: currentResult.fileName,
      metadata: currentResult,
    });
  };

  return (
    <header className="h-14 px-6 border-b border-[#E5E2DC] bg-white flex items-center justify-between sticky top-0 z-30">
      {/* Left: Brand Breadcrumb & Home Link */}
      <div className="flex items-center gap-3">
        <div
          className="flex items-center gap-2.5 cursor-pointer group"
          onClick={onGoToLanding}
          title="Return to Landing Page"
        >
          <div className="w-7 h-7 rounded-md bg-[#C85A32] flex items-center justify-center text-white">
            <Shield className="w-4 h-4 stroke-[2.2]" />
          </div>
          <span className="text-base font-semibold tracking-tight text-[#1C1917]">
            CLOAK
          </span>
        </div>

        <span className="text-[#D1CCC2] text-sm">/</span>

        <span className="text-sm font-medium text-[#57534E]">
          {VIEW_LABELS[activeView] || activeView}
        </span>

        <button
          type="button"
          onClick={onGoToLanding}
          className="hidden md:inline-flex items-center gap-1 ml-2 px-2.5 py-1 rounded-md text-xs font-medium text-[#57534E] hover:text-[#1C1917] bg-[#F3F1EC] hover:bg-[#E5E2DC] border border-[#E5E2DC] btn-tactile"
          title="Back to Landing Page"
        >
          <Home className="w-3 h-3" />
          <span>Home</span>
        </button>
      </div>

      {/* Center: Connected Workflow Stepper */}
      <div className="hidden lg:flex items-center bg-[#F3F1EC] p-0.5 rounded-md border border-[#E5E2DC] text-xs">
        {pipelineSteps.map((step, idx) => {
          const isActive = activeView === step.id;
          const isDone =
            Boolean(currentResult) &&
            (step.id === 'express' ||
              (step.id === 'workspace' && ['diff', 'audit'].includes(activeView)) ||
              (step.id === 'diff' && activeView === 'audit'));

          return (
            <React.Fragment key={step.id}>
              <button
                type="button"
                onClick={() => onSelectSection(step.id)}
                className={`px-3 py-1 rounded text-xs font-medium transition-colors flex items-center gap-1.5 btn-tactile ${
                  isActive
                    ? 'bg-white text-[#1C1917] font-semibold border border-[#E5E2DC] shadow-card'
                    : isDone
                    ? 'text-[#1C1917] hover:bg-white/60'
                    : 'text-[#57534E] hover:text-[#1C1917]'
                }`}
              >
                <span
                  className={`w-4 h-4 rounded-full flex items-center justify-center text-[10px] font-mono ${
                    isActive
                      ? 'bg-[#C85A32] text-white font-bold'
                      : isDone
                      ? 'bg-[#3D7A5A] text-white font-bold'
                      : 'bg-[#E5E2DC] text-[#57534E]'
                  }`}
                >
                  {isDone && !isActive ? <Check className="w-2.5 h-2.5 stroke-[3]" /> : step.stepNumber}
                </span>
                <span>{step.label}</span>
              </button>
              {idx < pipelineSteps.length - 1 && (
                <span className="text-[#D1CCC2] text-xs px-1">→</span>
              )}
            </React.Fragment>
          );
        })}
      </div>

      {/* Right Controls: Status Badge + Download / New Sanitization */}
      <div className="flex items-center gap-2.5">
        <div className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#EDF5F0] border border-[#3D7A5A]/20 text-[11px] font-mono font-medium text-[#3D7A5A]">
          <span className="w-1.5 h-1.5 rounded-full bg-[#3D7A5A]" />
          <span>LOCAL PROCESSING ACTIVE</span>
        </div>

        {currentResult ? (
          <button
            type="button"
            onClick={handleDownloadCloaked}
            className="px-3.5 py-1.5 rounded-md bg-[#C85A32] hover:bg-[#B24C26] text-white text-xs font-semibold btn-tactile flex items-center gap-1.5"
            title="Download the sanitized cloaked document"
          >
            <Download className="w-3.5 h-3.5 stroke-[2.2]" />
            <span className="hidden sm:inline">Download Cloaked File</span>
            <span className="sm:hidden">Cloaked</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={() => onSelectSection('workspace')}
            className="px-3.5 py-1.5 rounded-md bg-[#C85A32] hover:bg-[#B24C26] text-white text-xs font-semibold btn-tactile flex items-center gap-1.5"
          >
            <Plus className="w-3.5 h-3.5 stroke-[2.2]" />
            <span className="hidden sm:inline">New Sanitization</span>
          </button>
        )}
      </div>
    </header>
  );
};
