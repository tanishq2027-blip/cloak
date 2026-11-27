import React from 'react';
import {
  LayoutDashboard,
  Zap,
  FileCode2,
  GitCompare,
  FileCheck2,
  Sliders,
  Sparkles,
  Home,
  Flame,
} from 'lucide-react';

export type ActiveNavSection =
  | 'landing'
  | 'overview'
  | 'express'
  | 'workspace'
  | 'diff'
  | 'intelligence'
  | 'audit'
  | 'rules'
  | 'ai';

export interface SidebarProps {
  activeSection: ActiveNavSection;
  onSelectSection: (section: ActiveNavSection) => void;
  detectedCount: number;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeSection,
  onSelectSection,
  detectedCount,
}) => {
  const navItems: {
    id: ActiveNavSection;
    label: string;
    icon: React.FC<{ className?: string }>;
  }[] = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'express', label: 'Express Sanitize', icon: Zap },
    { id: 'workspace', label: 'Workspace', icon: FileCode2 },
    { id: 'intelligence', label: 'Risk & Heatmap', icon: Flame },
    { id: 'diff', label: 'Diff Viewer', icon: GitCompare },
    { id: 'audit', label: 'Audit & Export', icon: FileCheck2 },
    { id: 'rules', label: 'Custom Rules', icon: Sliders },
    { id: 'ai', label: 'CLOAK AI', icon: Sparkles },
  ];

  return (
    <aside className="w-52 bg-[#F3F1EC] border-r border-[#E5E2DC] flex flex-col justify-between shrink-0 select-none">
      <div className="p-3 space-y-4">
        {/* Navigation list */}
        <div className="space-y-1">
          <div className="px-2.5 py-1 text-[10px] font-mono uppercase font-semibold text-[#57534E]/70 tracking-wider">
            Platform Modules
          </div>

          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeSection === item.id;

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectSection(item.id)}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-md text-left btn-tactile transition-colors ${
                  active
                    ? 'bg-white text-[#1C1917] font-semibold border border-[#E5E2DC] border-l-2 border-l-[#C85A32] shadow-card'
                    : 'text-[#57534E] hover:text-[#1C1917] hover:bg-white/70 border border-transparent'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <Icon
                    className={`w-4 h-4 ${
                      active ? 'text-[#C85A32]' : 'text-[#57534E]'
                    }`}
                  />
                  <span className="text-sm tracking-tight">{item.label}</span>
                </div>

                {item.id === 'workspace' && detectedCount > 0 ? (
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#C85A32]/10 text-[#C85A32] font-mono font-semibold border border-[#C85A32]/20">
                    {detectedCount}
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>

        {/* Home / Landing Page Jump */}
        <div className="pt-2 border-t border-[#E5E2DC]">
          <button
            type="button"
            onClick={() => onSelectSection('landing')}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-md text-xs font-medium text-[#57534E] hover:text-[#1C1917] hover:bg-white/70 border border-transparent btn-tactile transition-colors"
          >
            <Home className="w-3.5 h-3.5 text-[#C85A32]" />
            <span>Landing Page</span>
          </button>
        </div>
      </div>

      {/* Footer System Telemetry */}
      <div className="p-4 border-t border-[#E5E2DC] bg-[#EAE7E0]/50 text-[11px] font-mono text-[#57534E] space-y-2">
        <div className="flex items-center justify-between">
          <span>Local Engine</span>
          <span className="text-[#3D7A5A] font-semibold flex items-center gap-1.5 bg-[#EDF5F0] px-2 py-0.5 rounded-full border border-[#3D7A5A]/20">
            <span className="w-1.5 h-1.5 rounded-full bg-[#3D7A5A]" />
            Active
          </span>
        </div>
        <div className="flex items-center justify-between">
          <span>Worker Isolation</span>
          <span className="text-[#1C1917]">100% In-Memory</span>
        </div>
        <div className="flex items-center justify-between">
          <span>Persistence</span>
          <span className="text-[#1C1917]">IndexedDB</span>
        </div>
      </div>
    </aside>
  );
};
