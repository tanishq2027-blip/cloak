import React, { useState, useRef } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Copy,
  Check,
  X,
  FileText,
  Download,
} from 'lucide-react';
import { SanitizationResult } from '@/types/audit';
import { PIIEntity, PIICategory } from '@/types/pii';
import { Button } from '@/components/common/Button';
import { CategoryBadge, ConfidenceBadge } from '@/components/common/Badge';
import { downloadCloakedFile } from '@/utils/download';

export interface DiffViewerProps {
  result: SanitizationResult | null;
  onNavigateToWorkspace: () => void;
}

export const DiffViewer: React.FC<DiffViewerProps> = ({
  result,
  onNavigateToWorkspace,
}) => {
  const [selectedEntity, setSelectedEntity] = useState<PIIEntity | null>(null);
  const [activeCategoryFilter, setActiveCategoryFilter] = useState<PIICategory | 'all'>('all');
  const [currentIndex, setCurrentIndex] = useState<number>(0);
  const [copied, setCopied] = useState(false);

  const leftPanelRef = useRef<HTMLDivElement>(null);
  const rightPanelRef = useRef<HTMLDivElement>(null);
  const isSyncingScroll = useRef<boolean>(false);

  const entities = result?.entities.filter((e) => !e.excluded) || [];
  const categoriesPresent = Array.from(new Set(entities.map((e) => e.category)));

  const filteredEntities = entities.filter(
    (e) => activeCategoryFilter === 'all' || e.category === activeCategoryFilter
  );

  // Synchronized scrolling
  const handleScroll = (source: 'left' | 'right') => {
    if (isSyncingScroll.current) return;
    isSyncingScroll.current = true;

    const sourceEl = source === 'left' ? leftPanelRef.current : rightPanelRef.current;
    const targetEl = source === 'left' ? rightPanelRef.current : leftPanelRef.current;

    if (sourceEl && targetEl) {
      const scrollPercentage =
        sourceEl.scrollTop / (sourceEl.scrollHeight - sourceEl.clientHeight);
      targetEl.scrollTop =
        scrollPercentage * (targetEl.scrollHeight - targetEl.clientHeight);
    }

    requestAnimationFrame(() => {
      isSyncingScroll.current = false;
    });
  };

  // Jump to entity
  const jumpToEntity = (idx: number) => {
    if (idx < 0 || idx >= filteredEntities.length) return;
    setCurrentIndex(idx);
    const target = filteredEntities[idx];
    setSelectedEntity(target);

    const el = document.getElementById(`diff_entity_${target.id}`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  };

  const handleCopy = () => {
    if (!result?.sanitizedText) return;
    navigator.clipboard.writeText(result.sanitizedText);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  if (!result) {
    return (
      <div className="h-full flex flex-col items-center justify-center p-12 text-center bg-white border border-[#E5E2DC] rounded-lg">
        <FileText className="w-12 h-12 text-[#D1CCC2] mb-4" />
        <h3 className="text-xl font-semibold tracking-tight text-[#1C1917]">No Document Sanitized Yet</h3>
        <p className="text-sm text-[#57534E] mt-1 max-w-sm">
          Run sanitization on a document in the Workspace to view token-aware synchronized diffs and entity inspection proofs.
        </p>
        <div className="mt-6">
          <Button variant="primary" size="md" onClick={onNavigateToWorkspace} className="px-6">
            Open Workspace
          </Button>
        </div>
      </div>
    );
  }

  // Render tokens for original document with subtle earthy highlights
  const renderOriginalTextWithSpans = () => {
    const text = result.originalText;
    const sorted = [...entities].sort((a, b) => a.startIndex - b.startIndex);
    const elements: React.ReactNode[] = [];
    let lastIndex = 0;

    sorted.forEach((entity) => {
      if (entity.startIndex > lastIndex) {
        elements.push(
          <span key={`text_${lastIndex}`}>
            {text.slice(lastIndex, entity.startIndex)}
          </span>
        );
      }

      const isCurrent = selectedEntity?.id === entity.id;

      elements.push(
        <mark
          key={entity.id}
          id={`diff_entity_${entity.id}`}
          onClick={() => {
            setSelectedEntity(entity);
            const foundIdx = filteredEntities.findIndex((e) => e.id === entity.id);
            if (foundIdx !== -1) setCurrentIndex(foundIdx);
          }}
          className={`cursor-pointer px-1.5 py-0.5 rounded transition-colors font-mono text-xs ${
            isCurrent
              ? 'ring-2 ring-[#C85A32] bg-[#C85A32] text-white font-semibold'
              : 'bg-[#FDF0EB] text-[#B9382C] border border-[#C85A32]/30 hover:bg-[#fae2d9]'
          }`}
          title={`Click to inspect ${entity.category.toUpperCase()}: ${entity.ruleName}`}
        >
          {text.slice(entity.startIndex, entity.endIndex)}
        </mark>
      );

      lastIndex = entity.endIndex;
    });

    if (lastIndex < text.length) {
      elements.push(<span key={`text_end`}>{text.slice(lastIndex)}</span>);
    }

    return elements;
  };

  return (
    <div className="flex flex-col h-full bg-white border border-[#E5E2DC] rounded-lg overflow-hidden">
      {/* Toolbar */}
      <div className="px-6 py-3.5 border-b border-[#E5E2DC] bg-[#F3F1EC] flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <span className="text-xs font-mono font-semibold uppercase tracking-wider text-[#1C1917]">
            Token Diff Inspector
          </span>
          <span className="text-xs font-mono px-2.5 py-0.5 rounded-full bg-white text-[#57534E] border border-[#E5E2DC]">
            {filteredEntities.length} Entities
          </span>

          {/* Category Filter Pills */}
          <div className="hidden sm:flex items-center gap-1.5 ml-3 border-l border-[#E5E2DC] pl-3 text-xs font-mono">
            <button
              type="button"
              onClick={() => {
                setActiveCategoryFilter('all');
                setCurrentIndex(0);
              }}
              className={`px-2.5 py-1 rounded-full text-[11px] btn-tactile transition-colors ${
                activeCategoryFilter === 'all'
                  ? 'bg-[#C85A32] text-white font-semibold'
                  : 'text-[#57534E] hover:text-[#1C1917] hover:bg-white'
              }`}
            >
              All
            </button>
            {categoriesPresent.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => {
                  setActiveCategoryFilter(cat);
                  setCurrentIndex(0);
                }}
                className={`px-2.5 py-1 rounded-full text-[11px] uppercase btn-tactile transition-colors ${
                  activeCategoryFilter === cat
                    ? 'bg-[#1C1917] text-white font-semibold'
                    : 'text-[#57534E] hover:text-[#1C1917] hover:bg-white'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        {/* Prev / Next Entity Jump & Download */}
        <div className="flex items-center gap-2.5">
          <div className="flex items-center bg-white border border-[#E5E2DC] rounded-md p-0.5 font-mono text-xs">
            <button
              type="button"
              onClick={() => jumpToEntity(currentIndex - 1)}
              disabled={currentIndex <= 0}
              className="p-1 text-[#57534E] hover:text-[#1C1917] disabled:opacity-30 btn-tactile rounded"
              title="Previous entity"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="px-2.5 text-[#1C1917] font-medium">
              {filteredEntities.length > 0 ? currentIndex + 1 : 0} of {filteredEntities.length}
            </span>
            <button
              type="button"
              onClick={() => jumpToEntity(currentIndex + 1)}
              disabled={currentIndex >= filteredEntities.length - 1}
              className="p-1 text-[#57534E] hover:text-[#1C1917] disabled:opacity-30 btn-tactile rounded"
              title="Next entity"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <Button
            variant="secondary"
            size="sm"
            onClick={handleCopy}
            icon={copied ? <Check className="w-3.5 h-3.5 text-[#3D7A5A]" /> : <Copy className="w-3.5 h-3.5" />}
            className="text-xs font-mono bg-white"
          >
            {copied ? 'Copied' : 'Copy'}
          </Button>

          <Button
            variant="primary"
            size="sm"
            onClick={() => {
              downloadCloakedFile({
                text: result.sanitizedText,
                originalFileName: result.fileName,
                metadata: result,
              });
            }}
            icon={<Download className="w-3.5 h-3.5 stroke-[2.2]" />}
            className="text-xs font-semibold"
          >
            Download Cloaked File
          </Button>
        </div>
      </div>

      {/* Synchronized Dual Panels */}
      <div className="flex-1 grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-[#E5E2DC] min-h-[460px] overflow-hidden">
        {/* Left: Original with Highlighted Spans */}
        <div className="flex flex-col h-full bg-white overflow-hidden">
          <div className="px-5 py-2.5 border-b border-[#E5E2DC] bg-[#F3F1EC]/60 flex items-center justify-between text-xs font-mono text-[#57534E]">
            <span className="flex items-center gap-2 text-[#B9382C] font-semibold">
              <span className="w-2 h-2 rounded-full bg-[#B9382C]" />
              ORIGINAL RAW DOCUMENT
            </span>
            <span>{result.entities.length} PII Identified</span>
          </div>

          <div
            ref={leftPanelRef}
            onScroll={() => handleScroll('left')}
            className="flex-1 min-h-0 p-5 overflow-y-auto font-mono text-xs leading-relaxed text-[#1C1917] whitespace-pre-wrap select-text custom-scrollbar"
          >
            {renderOriginalTextWithSpans()}
          </div>
        </div>

        {/* Right: Sanitized Document */}
        <div className="flex flex-col h-full bg-[#FAF9F6] overflow-hidden">
          <div className="px-5 py-2.5 border-b border-[#E5E2DC] bg-[#F3F1EC]/60 flex items-center justify-between text-xs font-mono text-[#57534E]">
            <span className="flex items-center gap-2 text-[#3D7A5A] font-semibold">
              <span className="w-2 h-2 rounded-full bg-[#3D7A5A]" />
              SANITIZED CLEAN OUTPUT
            </span>
            <span className="capitalize">{result.redactionMode.replace('_', ' ')}</span>
          </div>

          <div
            ref={rightPanelRef}
            onScroll={() => handleScroll('right')}
            className="flex-1 min-h-0 p-5 overflow-y-auto font-mono text-xs leading-relaxed text-[#1C1917] whitespace-pre-wrap select-text custom-scrollbar"
          >
            <pre className="whitespace-pre-wrap font-mono">{result.sanitizedText}</pre>
          </div>
        </div>
      </div>

      {/* Interactive Entity Inspector Bar */}
      {selectedEntity && (
        <div className="px-6 py-4 border-t border-[#E5E2DC] bg-[#F3F1EC] flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <CategoryBadge category={selectedEntity.category} />
            <ConfidenceBadge confidence={selectedEntity.confidence} />
            <span className="text-xs font-mono text-[#57534E]">
              Rule: <strong className="text-[#1C1917]">{selectedEntity.ruleName}</strong>
            </span>
          </div>

          <div className="flex items-center gap-4 text-xs font-mono">
            <div className="text-[#57534E]">
              Raw Value: <span className="text-[#B9382C] font-semibold">{selectedEntity.value}</span>
            </div>
            <div className="text-[#57534E]">
              Replacement:{' '}
              <span className="text-[#3D7A5A] font-semibold">
                {selectedEntity.replacement || '[REDACTED]'}
              </span>
            </div>
            {selectedEntity.validationDetails?.algorithm && (
              <span className="px-2.5 py-0.5 rounded-full bg-[#EDF5F0] border border-[#3D7A5A]/20 text-[#3D7A5A] text-[10px] font-semibold">
                Algorithm: {selectedEntity.validationDetails.algorithm.toUpperCase()} Passed
              </span>
            )}
            <button
              type="button"
              onClick={() => setSelectedEntity(null)}
              className="p-1 rounded-md text-[#57534E] hover:text-[#1C1917] hover:bg-white"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
