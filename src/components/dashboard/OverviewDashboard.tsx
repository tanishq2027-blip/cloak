import React, { useState, useMemo } from 'react';
import {
  AlertTriangle,
  Globe,
  Activity,
  History as HistoryIcon,
  PieChart,
  FileText,
  Clock,
  GripHorizontal,
  Plus,
  Trash2,
  Info,
  TrendingUp,
  MessageSquare,
  CheckCircle2,
  Database,
  ShieldCheck,
} from 'lucide-react';
import { DocumentHistoryEntry } from '@/db/schema';
import { Button } from '@/components/common/Button';
import {
  SeverityGroupedBarChart,
  ConfidenceLineChart,
  CategoryDonutChart,
} from './OverviewCharts';
import {
  computeDashboardMetrics,
  buildSeverityBuckets,
  buildConfidencePoints,
  buildDonutSlices,
  formatDataVolume,
} from './overview-metrics';

export interface OverviewDashboardProps {
  history: DocumentHistoryEntry[];
  onNewSanitization: () => void;
  onClearHistory: () => void;
  onNavigateToSection?: (section: 'workspace' | 'diff' | 'audit' | 'rules' | 'ai' | 'express') => void;
  customRulesCount?: number;
}

const VALIDATOR_SPECS = [
  { name: 'UIDAI Verhoeff', spec: '12-digit Aadhaar' },
  { name: 'ISO 7812 Luhn', spec: 'Payment Cards' },
  { name: 'PAN 4th-Char', spec: 'Tax Entity Code' },
  { name: 'RFC 5322 Email', spec: 'Domain + Syntax' },
  { name: 'RFC 791 / 4291', spec: 'IPv4 & IPv6' },
];

export const OverviewDashboard: React.FC<OverviewDashboardProps> = ({
  history,
  onNewSanitization,
  onClearHistory,
  onNavigateToSection,
  customRulesCount = 0,
}) => {
  const [mapMode, setMapMode] = useState<'realtime' | 'historical'>('realtime');
  const [timeframe, setTimeframe] = useState<string>('24h');
  const [showExtraWidget, setShowExtraWidget] = useState(true);
  const [useBaselinePreview, setUseBaselinePreview] = useState(true);

  const hasLiveHistory = history.length > 0;
  const showBaseline = !hasLiveHistory && useBaselinePreview;

  const metrics = useMemo(
    () => computeDashboardMetrics(history, showBaseline),
    [history, showBaseline]
  );

  const barBuckets = useMemo(
    () => buildSeverityBuckets(history, showBaseline, mapMode),
    [history, showBaseline, mapMode]
  );

  const confidencePoints = useMemo(
    () => buildConfidencePoints(history, showBaseline, mapMode),
    [history, showBaseline, mapMode]
  );

  const donutSlices = useMemo(
    () => buildDonutSlices(metrics.categoryCounts),
    [metrics.categoryCounts]
  );

  const timelineRows = useMemo(() => {
    if (showBaseline) {
      return [
        { id: 'demo-1', name: 'enterprise_incident.txt', time: '2 mins', status: 'Verified' },
        { id: 'demo-2', name: 'billing_export.csv', time: '5 mins', status: 'Contained' },
        { id: 'demo-3', name: 'support_ticket_log.txt', time: '12 mins', status: 'Contained' },
      ];
    }
    return history.slice(0, 4).map((h) => ({
      id: h.id,
      name: h.documentName,
      time: new Date(h.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      status: h.verificationStatus === 'passed' ? 'Contained' : 'Review',
    }));
  }, [history, showBaseline]);

  const navigateTarget = (section: 'workspace' | 'diff' | 'audit' | 'rules' | 'ai' | 'express') => {
    if (onNavigateToSection) {
      onNavigateToSection(section);
    } else {
      onNewSanitization();
    }
  };

  const severityRows = [
    { label: 'Critical', count: metrics.critical, delta: metrics.criticalDelta, barColor: '#B9382C', deltaColor: 'text-[#B9382C]' },
    { label: 'High', count: metrics.high, delta: metrics.highDelta, barColor: '#C85A32', deltaColor: 'text-[#C85A32]' },
    { label: 'Medium', count: metrics.medium, delta: metrics.mediumDelta, barColor: '#B4690E', deltaColor: 'text-[#B4690E]' },
    { label: 'Low', count: metrics.low, delta: metrics.lowDelta, barColor: '#3D7A5A', deltaColor: 'text-[#3D7A5A]' },
  ];

  const eventTypeRows = [
    {
      label: 'Sanitization Runs',
      count: metrics.totalDocs,
      trend: '100%',
      positive: true,
      target: 'workspace' as const,
    },
    {
      label: 'Discovery Detections',
      count: metrics.totalDetected,
      trend: `${metrics.totalDetected > 0 ? '98%' : '0%'}`,
      positive: true,
      target: 'diff' as const,
    },
    {
      label: 'Checksum Validations',
      count: metrics.checksumValidations,
      trend: 'Luhn/Verhoeff',
      positive: false,
      target: 'audit' as const,
    },
    {
      label: 'Verified Clean Passes',
      count: metrics.passedCount,
      trend: '0 Leaks',
      positive: true,
      target: 'audit' as const,
    },
  ];

  const kpiCards = [
    {
      value: metrics.totalSanitized.toLocaleString(),
      label: 'Entities Redacted',
      target: 'workspace' as const,
    },
    {
      value: metrics.totalDocs,
      label: 'Documents Scanned',
      target: 'diff' as const,
    },
    {
      value: 7 + customRulesCount,
      label: 'Active Detectors',
      target: 'rules' as const,
    },
  ];

  return (
    <div className="min-h-full flex flex-col justify-between gap-4">
      {/* Compact Header Control Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <h1 className="text-lg font-semibold tracking-tight text-[#1C1917]">
            Security Operations Overview
          </h1>
          {hasLiveHistory ? (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-mono font-medium bg-[#EDF5F0] text-[#3D7A5A] border border-[#3D7A5A]/20">
              <span className="w-1.5 h-1.5 rounded-full bg-[#3D7A5A]" />
              Live IndexedDB Telemetry ({history.length} docs)
            </span>
          ) : (
            <button
              type="button"
              onClick={() => setUseBaselinePreview(!useBaselinePreview)}
              className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-mono font-medium bg-[#FDF6E9] text-[#B4690E] border border-[#B4690E]/20 hover:bg-[#faeccf] transition-colors"
              title="Toggle sample telemetry preview vs empty IndexedDB state"
            >
              <Database className="w-3 h-3" />
              {showBaseline
                ? 'Sample Telemetry Preview (Click to view 0-state)'
                : 'Empty Local State (Click for Preview)'}
            </button>
          )}
        </div>

        <div className="flex items-center gap-2">
          {hasLiveHistory && (
            <button
              type="button"
              onClick={onClearHistory}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-mono text-[#57534E] hover:text-[#B9382C] bg-white border border-[#E5E2DC] hover:border-[#B9382C]/30 transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Clear History</span>
            </button>
          )}
          <Button
            variant="primary"
            size="sm"
            onClick={onNewSanitization}
            icon={<Plus className="w-3.5 h-3.5 stroke-[2.5]" />}
          >
            New Sanitization
          </Button>
        </div>
      </div>

      {/* 3-Column Bento Grid filling available height */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        {/* LEFT COLUMN (25%) */}
        <div className="lg:col-span-3 flex flex-col gap-4">
          <div className="bg-white border border-[#E5E2DC] rounded-lg p-3.5 space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#1C1917]">
                <AlertTriangle className="w-4 h-4 text-[#C85A32]" />
                <span>PII Summary</span>
              </div>
              <GripHorizontal className="w-4 h-4 text-[#D1CCC2]" />
            </div>

            <div className="space-y-2">
              {severityRows.map((row) => (
                <div
                  key={row.label}
                  className="bg-[#FAF9F6] border border-[#E5E2DC] rounded-md px-3 py-2 flex items-center justify-between hover:border-[#D1CCC2] transition-colors"
                >
                  <div>
                    <div className="flex items-center gap-1.5 text-[11px] font-medium text-[#57534E]">
                      <span
                        className="w-1 h-3 rounded-full"
                        style={{ backgroundColor: row.barColor }}
                      />
                      <span>{row.label}</span>
                    </div>
                    <div className="flex items-baseline gap-1.5 mt-0.5">
                      <span className="text-lg font-semibold font-mono text-[#1C1917]">
                        {row.count}
                      </span>
                      <span className={`text-[10px] font-mono font-medium ${row.deltaColor}`}>
                        {row.delta}
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => navigateTarget('workspace')}
                    className="px-2.5 py-1 rounded text-[11px] font-medium bg-white hover:bg-[#F3F1EC] text-[#1C1917] border border-[#E5E2DC] transition-colors btn-tactile"
                  >
                    View
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white border border-[#E5E2DC] rounded-lg p-3.5 flex-1 flex flex-col">
            <div className="flex items-center justify-between mb-2.5">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#1C1917]">
                <Clock className="w-4 h-4 text-[#C85A32]" />
                <span>Sanitization Timeline</span>
              </div>
              <GripHorizontal className="w-4 h-4 text-[#D1CCC2]" />
            </div>

            {timelineRows.length === 0 ? (
              <div className="flex-1 flex flex-col items-center justify-center py-6 text-center text-xs text-[#57534E]">
                No scans logged yet.
              </div>
            ) : (
              <div className="overflow-x-auto flex-1">
                <table className="w-full text-left text-[11px]">
                  <thead>
                    <tr className="text-[#57534E] border-b border-[#E5E2DC] font-mono">
                      <th className="pb-2 font-medium">Document</th>
                      <th className="pb-2 font-medium">Time</th>
                      <th className="pb-2 font-medium text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E5E2DC]">
                    {timelineRows.map((item) => (
                      <tr key={item.id} className="hover:bg-[#FAF9F6]">
                        <td className="py-2 pr-2 font-medium text-[#1C1917] max-w-[115px] truncate">
                          {item.name}
                        </td>
                        <td className="py-2 pr-2 font-mono text-[#57534E] whitespace-nowrap">
                          {item.time}
                        </td>
                        <td className="py-2 text-right whitespace-nowrap">
                          <span
                            className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-mono font-medium border ${
                              item.status === 'Review'
                                ? 'bg-[#FDF6E9] text-[#B4690E] border-[#B4690E]/20'
                                : 'bg-[#EDF5F0] text-[#3D7A5A] border-[#3D7A5A]/20'
                            }`}
                          >
                            {item.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

        {/* CENTER COLUMN (50%) */}
        <div className="lg:col-span-6 flex flex-col gap-4">
          <div className="bg-white border border-[#E5E2DC] rounded-lg p-4 flex-1 flex flex-col justify-between space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-sm font-semibold text-[#1C1917]">
                <Globe className="w-4 h-4 text-[#C85A32]" />
                <span>Live Sanitization Map</span>
              </div>

              <div className="flex items-center gap-2.5">
                <div className="flex items-center bg-[#F3F1EC] p-0.5 rounded-md border border-[#E5E2DC] text-xs">
                  <button
                    type="button"
                    onClick={() => setMapMode('realtime')}
                    className={`flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-medium transition-colors ${
                      mapMode === 'realtime'
                        ? 'bg-white text-[#1C1917] font-semibold border border-[#E5E2DC] shadow-card'
                        : 'text-[#57534E] hover:text-[#1C1917]'
                    }`}
                  >
                    <Activity className="w-3.5 h-3.5 text-[#C85A32]" />
                    <span>Real-time Scans</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setMapMode('historical')}
                    className={`flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-medium transition-colors ${
                      mapMode === 'historical'
                        ? 'bg-white text-[#1C1917] font-semibold border border-[#E5E2DC] shadow-card'
                        : 'text-[#57534E] hover:text-[#1C1917]'
                    }`}
                  >
                    <HistoryIcon className="w-3.5 h-3.5 text-[#3D7A5A]" />
                    <span>Historical Audits</span>
                  </button>
                </div>
                <GripHorizontal className="w-4 h-4 text-[#D1CCC2] hidden sm:block" />
              </div>
            </div>

            <div className="flex-1 grid grid-cols-1 md:grid-cols-2 gap-3.5">
              <SeverityGroupedBarChart
                buckets={barBuckets}
                timeframe={timeframe}
                onChangeTimeframe={setTimeframe}
              />
              <ConfidenceLineChart points={confidencePoints} />
            </div>
          </div>

          <div className="flex flex-col gap-2.5">
            {showExtraWidget ? (
              <div className="bg-white border border-[#E5E2DC] rounded-lg p-4 space-y-2.5 animate-fade-in">
                <div className="flex items-center justify-between border-b border-[#E5E2DC] pb-2">
                  <div className="flex items-center gap-2 text-xs font-semibold text-[#1C1917]">
                    <ShieldCheck className="w-4 h-4 text-[#3D7A5A]" />
                    <span>Deterministic Engine Coverage</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-mono text-[#3D7A5A] bg-[#EDF5F0] px-2 py-0.5 rounded-full border border-[#3D7A5A]/20">
                      All Validators Active
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowExtraWidget(false)}
                      className="text-[11px] font-mono text-[#57534E] hover:text-[#1C1917]"
                    >
                      Hide
                    </button>
                  </div>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs font-mono">
                  {[...VALIDATOR_SPECS, { name: 'Custom Regex', spec: `${customRulesCount} Rules Loaded` }].map(
                    (v) => (
                      <div key={v.name} className="p-2 rounded-md bg-[#FAF9F6] border border-[#E5E2DC]">
                        <div className="font-semibold text-[#1C1917] flex items-center justify-between text-[11px]">
                          <span>{v.name}</span>
                          <CheckCircle2 className="w-3.5 h-3.5 text-[#3D7A5A] shrink-0" />
                        </div>
                        <div className="text-[10px] text-[#57534E] mt-0.5">{v.spec}</div>
                      </div>
                    )
                  )}
                </div>
              </div>
            ) : (
              <div>
                <button
                  type="button"
                  onClick={() => setShowExtraWidget(true)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md bg-white hover:bg-[#F3F1EC] border border-[#E5E2DC] text-xs font-medium text-[#1C1917] transition-colors btn-tactile"
                >
                  <Plus className="w-3.5 h-3.5 text-[#C85A32]" />
                  <span>Add Widget</span>
                </button>
              </div>
            )}
          </div>
        </div>

        {/* RIGHT COLUMN (25%) */}
        <div className="lg:col-span-3 flex flex-col gap-4">
          <div className="bg-white border border-[#E5E2DC] rounded-lg p-3.5 space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#1C1917]">
                <PieChart className="w-4 h-4 text-[#C85A32]" />
                <span>PII by Category</span>
              </div>
              <GripHorizontal className="w-4 h-4 text-[#D1CCC2]" />
            </div>

            <CategoryDonutChart slices={donutSlices} />

            <div className="pt-2 border-t border-[#E5E2DC] flex items-center justify-between">
              <button
                type="button"
                onClick={() => navigateTarget('audit')}
                className="text-xs font-medium text-[#57534E] hover:text-[#C85A32] transition-colors"
              >
                View all →
              </button>
              <span className="text-[10px] font-mono text-[#57534E]">Local Sandbox</span>
            </div>
          </div>

          <div className="bg-white border border-[#E5E2DC] rounded-lg p-3.5 flex-1 flex flex-col justify-between space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#1C1917]">
                <FileText className="w-4 h-4 text-[#C85A32]" />
                <span>Pipeline Events</span>
              </div>
              <GripHorizontal className="w-4 h-4 text-[#D1CCC2]" />
            </div>

            <div className="space-y-2 flex-1 flex flex-col justify-between">
              {eventTypeRows.map((evt) => (
                <div
                  key={evt.label}
                  className="bg-[#FAF9F6] border border-[#E5E2DC] rounded-md px-3 py-2 space-y-1 hover:border-[#D1CCC2] transition-colors"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-medium text-[#57534E] flex items-center gap-1">
                      {evt.label}
                      <Info className="w-3 h-3 text-[#D1CCC2]" />
                    </span>
                    <button
                      type="button"
                      onClick={() => navigateTarget(evt.target)}
                      className="px-2 py-0.5 rounded text-[10px] font-medium bg-white hover:bg-[#F3F1EC] text-[#1C1917] border border-[#E5E2DC] transition-colors"
                    >
                      View
                    </button>
                  </div>

                  <div className="flex items-center justify-between">
                    <span className="text-lg font-semibold font-mono text-[#1C1917]">
                      {evt.count}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-mono font-semibold border ${
                        evt.positive
                          ? 'bg-[#EDF5F0] text-[#3D7A5A] border-[#3D7A5A]/20'
                          : 'bg-[#FDF0EB] text-[#C85A32] border-[#C85A32]/20'
                      }`}
                    >
                      <TrendingUp className="w-2.5 h-2.5" />
                      {evt.trend}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Telemetry Bar */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4 items-stretch">
        <div className="bg-white border border-[#E5E2DC] rounded-lg px-4 py-3 flex items-baseline justify-between gap-2">
          <span className="text-xl font-semibold font-mono text-[#1C1917]">
            {formatDataVolume(metrics.totalBytes)}
          </span>
          <span className="text-xs text-[#57534E] truncate">Data Volume</span>
        </div>

        {kpiCards.map((card) => (
          <button
            key={card.label}
            type="button"
            onClick={() => navigateTarget(card.target)}
            className="bg-white border border-[#E5E2DC] hover:border-[#D1CCC2] rounded-lg px-4 py-3 flex items-center justify-between gap-2 text-left transition-colors"
          >
            <div>
              <span className="text-xl font-semibold font-mono text-[#1C1917]">{card.value}</span>
              <span className="text-xs text-[#57534E] ml-2">{card.label}</span>
            </div>
            <Plus className="w-3.5 h-3.5 text-[#C85A32] shrink-0" />
          </button>
        ))}

        <button
          type="button"
          onClick={() => navigateTarget('ai')}
          className="col-span-2 lg:col-span-1 bg-[#C85A32] hover:bg-[#B24C26] text-white rounded-lg px-4 py-3 flex items-center justify-center gap-2 text-sm font-semibold btn-tactile shadow-card"
        >
          <MessageSquare className="w-4 h-4" />
          <span>Security Query</span>
        </button>
      </div>
    </div>
  );
};
