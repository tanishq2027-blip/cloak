import React, { useState } from 'react';
import { Eye, EyeOff, CheckCircle2, ShieldAlert } from 'lucide-react';
import { PIIEntity, PIICategory } from '@/types/pii';
import { CategoryBadge, ConfidenceBadge } from '@/components/common/Badge';

export interface DetectionPanelProps {
  entities: PIIEntity[];
  onToggleExcludeEntity: (entityId: string) => void;
  excludedEntityIds: Set<string>;
}

export const DetectionPanel: React.FC<DetectionPanelProps> = ({
  entities,
  onToggleExcludeEntity,
  excludedEntityIds,
}) => {
  const [selectedCategory, setSelectedCategory] = useState<PIICategory | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const filtered = entities.filter((e) => {
    const matchesCategory = selectedCategory === 'all' || e.category === selectedCategory;
    const matchesQuery =
      !searchQuery ||
      e.value.toLowerCase().includes(searchQuery.toLowerCase()) ||
      e.ruleName.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCategory && matchesQuery;
  });

  const categoriesPresent = Array.from(new Set(entities.map((e) => e.category)));

  return (
    <div className="flex flex-col h-full bg-white border border-[#E5E2DC] rounded-lg overflow-hidden">
      {/* Header */}
      <div className="px-4 py-3 border-b border-[#E5E2DC] bg-[#F3F1EC] flex items-center justify-between">
        <div className="flex items-center gap-2">
          <ShieldAlert className="w-4 h-4 text-[#C85A32]" />
          <span className="text-xs font-mono font-semibold uppercase tracking-wider text-[#1C1917]">
            Detections ({entities.length})
          </span>
        </div>

        {entities.length > 0 && (
          <span className="text-[11px] font-mono font-medium text-[#3D7A5A] bg-[#EDF5F0] px-2.5 py-0.5 rounded-full border border-[#3D7A5A]/20">
            {entities.length - excludedEntityIds.size} Active
          </span>
        )}
      </div>

      {/* Filter and Search Bar */}
      <div className="p-3 border-b border-[#E5E2DC] bg-[#FAF9F6] space-y-2.5">
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Filter detected entities..."
          className="w-full px-3 py-1.5 text-xs bg-white border border-[#E5E2DC] rounded-md text-[#1C1917] placeholder-[#57534E]/50 focus:outline-none focus:border-[#C85A32] transition-colors"
        />

        {/* Category Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-xs custom-scrollbar">
          <button
            type="button"
            onClick={() => setSelectedCategory('all')}
            className={`px-2.5 py-1 rounded-full text-[11px] font-mono transition-colors btn-tactile ${
              selectedCategory === 'all'
                ? 'bg-[#C85A32] text-white font-semibold'
                : 'bg-white text-[#57534E] hover:text-[#1C1917] border border-[#E5E2DC]'
            }`}
          >
            All ({entities.length})
          </button>
          {categoriesPresent.map((cat) => {
            const count = entities.filter((e) => e.category === cat).length;
            const active = selectedCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`px-2.5 py-1 rounded-full text-[11px] font-mono transition-colors whitespace-nowrap btn-tactile ${
                  active
                    ? 'bg-[#1C1917] text-white font-semibold'
                    : 'bg-white text-[#57534E] hover:text-[#1C1917] border border-[#E5E2DC]'
                }`}
              >
                {cat.toUpperCase()} ({count})
              </button>
            );
          })}
        </div>
      </div>

      {/* Entity List */}
      <div className="flex-1 min-h-0 p-3.5 overflow-y-auto space-y-2.5 custom-scrollbar bg-white">
        {filtered.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center p-6 text-center text-[#57534E]">
            <CheckCircle2 className="w-8 h-8 text-[#3D7A5A]/70 mb-2" />
            <p className="text-xs font-mono font-medium text-[#1C1917]">No entities to display</p>
            <p className="text-xs text-[#57534E] mt-1 max-w-[200px]">
              {entities.length === 0
                ? 'Load sample data or paste a document to run local detection.'
                : 'No entities match the active filter.'}
            </p>
          </div>
        ) : (
          filtered.map((entity) => {
            const isExcluded = excludedEntityIds.has(entity.id) || entity.excluded;

            return (
              <div
                key={entity.id}
                className={`p-3 rounded-lg border transition-colors ${
                  isExcluded
                    ? 'opacity-45 bg-[#FAF9F6] border-[#E5E2DC]'
                    : 'bg-white border-[#E5E2DC] hover:border-[#D1CCC2]'
                }`}
              >
                <div className="flex items-center justify-between gap-2 mb-2">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <CategoryBadge category={entity.category} size="sm" />
                    <ConfidenceBadge confidence={entity.confidence} />
                    {entity.detectionSource === 'context_ner' && (
                      <span className="text-[9px] font-mono text-[#C85A32] bg-[#FDF0EB] px-2 py-0.5 rounded-full border border-[#C85A32]/20 font-medium">
                        {entity.languageHint ? `NER (${entity.languageHint.toUpperCase()})` : 'CONTEXT NER'}
                      </span>
                    )}
                    {entity.needsReview && (
                      <span className="text-[9px] font-mono text-[#B4690E] bg-[#FDF6E9] px-2 py-0.5 rounded-full border border-[#B4690E]/25 font-medium">
                        Review
                      </span>
                    )}
                    {entity.validationDetails?.checksumPassed && entity.detectionSource !== 'context_ner' && (
                      <span className="text-[9px] font-mono text-[#3D7A5A] bg-[#EDF5F0] px-2 py-0.5 rounded-full border border-[#3D7A5A]/20 font-medium">
                        {entity.validationDetails.algorithm?.toUpperCase() || 'CHECKSUM'}
                      </span>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => onToggleExcludeEntity(entity.id)}
                    className="p-1 rounded-md hover:bg-[#F3F1EC] text-[#57534E] hover:text-[#1C1917] transition-colors btn-tactile"
                    title={isExcluded ? 'Include in sanitization' : 'Exclude from redaction'}
                  >
                    {isExcluded ? (
                      <EyeOff className="w-4 h-4 text-[#57534E]/60" />
                    ) : (
                      <Eye className="w-4 h-4 text-[#C85A32]" />
                    )}
                  </button>
                </div>

                <div className="font-mono text-xs text-[#1C1917] break-all select-all font-medium py-1.5 px-2.5 bg-[#F3F1EC] rounded border border-[#E5E2DC]">
                  {entity.value}
                </div>

                <div className="mt-2 flex items-center justify-between text-[10px] text-[#57534E] font-mono">
                  <span className="truncate pr-2">{entity.reason}</span>
                  <span className="text-[#57534E]/70 shrink-0">
                    {entity.startIndex}–{entity.endIndex}
                  </span>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
