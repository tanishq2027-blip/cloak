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
import { PIICategory } from '@/types/pii';
import { Button } from '@/components/common/Button';
import {
  SeverityGroupedBarChart,
  ConfidenceLineChart,
  CategoryDonutChart,
  SeverityBucket,
  ConfidencePoint,
  DonutSlice,
} from './OverviewCharts';

export interface OverviewDashboardProps {
  history: DocumentHistoryEntry[];
  onNewSanitization: () => void;
  onClearHistory: () => void;
  onNavigateToSection?: (section: 'workspace' | 'diff' | 'audit' | 'rules' | 'ai' | 'express') => void;
  customRulesCount?: number;
}

const BASELINE_SEVERITY_BUCKETS: SeverityBucket[] = [
  { label: '0:00', critical: 48, high: 38, medium: 42, low: 12 },
  { label: '4:00', critical: 54, high: 41, medium: 49, low: 15 },
  { label: '8:00', critical: 46, high: 34, medium: 22, low: 10 },
  { label: '12:00', critical: 44, high: 36, medium: 31, low: 25 },
];

const BASELINE_HISTORICAL_BUCKETS: SeverityBucket[] = [
  { label: 'Mon', critical: 32, high: 28, medium: 19, low: 14 },
  { label: 'Tue', critical: 41, high: 35, medium: 26, low: 18 },
  { label: 'Wed', critical: 29, high: 24, medium: 21, low: 11 },
  { label: 'Thu', critical: 52, high: 43, medium: 33, low: 22 },
];

const BASELINE_CONFIDENCE_POINTS: ConfidencePoint[] = [
  { label: '0:00', riskIndex: 28, falsePositives: 54, accuracy: 96 },
  { label: '4:00', riskIndex: 20, falsePositives: 58, accuracy: 86 },
  { label: '8:00', riskIndex: 31, falsePositives: 52, accuracy: 94 },
  { label: '12:00', riskIndex: 18, falsePositives: 49, accuracy: 98 },
];

const BASELINE_HISTORICAL_CONFIDENCE: ConfidencePoint[] = [
  { label: 'Mon', riskIndex: 34, falsePositives: 44, accuracy: 91 },
  { label: 'Tue', riskIndex: 26, falsePositives: 38, accuracy: 95 },
  { label: 'Wed', riskIndex: 22, falsePositives: 31, accuracy: 97 },
  { label: 'Thu', riskIndex: 14, falsePositives: 24, accuracy: 99 },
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

  // Compute real aggregated metrics from IndexedDB history
  const metrics = useMemo(() => {
    const categoryCounts: Partial<Record<PIICategory, number>> = {
      email: 0,
      phone: 0,
      pan: 0,
      aadhaar: 0,
      credit_card: 0,
      ipv4: 0,
      ipv6: 0,
      person: 0,
      address: 0,
      organization: 0,
      dob: 0,
      medical_info: 0,
      employee_id: 0,
      passport: 0,
      family_info: 0,
      education: 0,
      custom: 0,
    };

    let totalBytes = 0;
    let totalDetected = 0;
    let totalSanitized = 0;
    let totalLeaks = 0;
    let passedCount = 0;

    history.forEach((entry) => {
      totalBytes += entry.fileSizeBytes || 0;
      totalDetected += entry.totalEntitiesDetected || 0;
      totalSanitized += entry.totalEntitiesSanitized || 0;
      totalLeaks += entry.leaksRemaining || 0;
      if (entry.verificationStatus === 'passed') passedCount += 1;

      if (entry.categories) {
        Object.entries(entry.categories).forEach(([cat, count]) => {
          const c = cat as PIICategory;
          categoryCounts[c] = (categoryCounts[c] || 0) + (count || 0);
        });
      }
    });

    if (showBaseline) {
      return {
        critical: 7,
        high: 5,
        medium: 5,
        low: 20,
        criticalDelta: '+2 new',
        highDelta: '+2 new',
        mediumDelta: '+12 new',
        lowDelta: '+8 new',
        totalBytes: 1540 * 1024,
        totalDetected: 37,
        totalSanitized: 37,
        totalDocs: 8,
        passedCount: 8,
        checksumValidations: 18,
        categoryCounts: {
          email: 12,
          phone: 8,
          aadhaar: 5,
          pan: 4,
          credit_card: 5,
          ipv4: 3,
          ipv6: 0,
          custom: 0,
        } as Record<PIICategory, number>,
      };
    }

    const critical =
      (categoryCounts.credit_card || 0) +
      (categoryCounts.aadhaar || 0) +
      (categoryCounts.pan || 0) +
      (categoryCounts.person || 0) +
      (categoryCounts.passport || 0) +
      (categoryCounts.family_info || 0);
    const high =
      (categoryCounts.email || 0) +
      (categoryCounts.phone || 0) +
      (categoryCounts.address || 0) +
      (categoryCounts.ipv4 || 0) +
      (categoryCounts.ipv6 || 0);
    const medium =
      (categoryCounts.employee_id || 0) +
      (categoryCounts.organization || 0) +
      (categoryCounts.dob || 0) +
      (categoryCounts.medical_info || 0) +
      (categoryCounts.education || 0);
    const low = categoryCounts.custom || 0;

    return {
      critical,
      high,
      medium,
      low,
      criticalDelta: `${critical} redacted`,
      highDelta: `${high} redacted`,
      mediumDelta: `${medium} redacted`,
      lowDelta: `${totalLeaks} leaks`,
      totalBytes,
      totalDetected,
      totalSanitized,
      totalDocs: history.length,
      passedCount,
      checksumValidations:
        (categoryCounts.credit_card || 0) +
        (categoryCounts.aadhaar || 0) +
        (categoryCounts.pan || 0),
      categoryCounts,
    };
  }, [history, showBaseline]);

  // Build chart series dynamically from live history or baseline
  const barBuckets: SeverityBucket[] = useMemo(() => {
    if (showBaseline) {
      return mapMode === 'realtime' ? BASELINE_SEVERITY_BUCKETS : BASELINE_HISTORICAL_BUCKETS;
    }
    if (!hasLiveHistory) {
      return [
        { label: 'Scan 1', critical: 0, high: 0, medium: 0, low: 0 },
        { label: 'Scan 2', critical: 0, high: 0, medium: 0, low: 0 },
        { label: 'Scan 3', critical: 0, high: 0, medium: 0, low: 0 },
        { label: 'Scan 4', critical: 0, high: 0, medium: 0, low: 0 },
      ];
    }

    const slice = history.slice(0, 4).reverse();
    return slice.map((h, i) => {
      const cats = h.categories || ({} as Partial<Record<PIICategory, number>>);
      return {
        label: mapMode === 'realtime'
          ? new Date(h.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
          : `Run #${i + 1}`,
        critical:
          (cats.credit_card || 0) +
          (cats.aadhaar || 0) +
          (cats.pan || 0) +
          (cats.person || 0) +
          (cats.passport || 0),
        high: (cats.email || 0) + (cats.phone || 0) + (cats.address || 0) + (cats.ipv4 || 0),
        medium:
          (cats.organization || 0) +
          (cats.employee_id || 0) +
          (cats.dob || 0) +
          (cats.medical_info || 0) +
          (cats.education || 0),
        low: cats.custom || 0,
      };
    });
  }, [history, hasLiveHistory, showBaseline, mapMode]);

  const confidencePoints: ConfidencePoint[] = useMemo(() => {
    if (showBaseline) {
      return mapMode === 'realtime' ? BASELINE_CONFIDENCE_POINTS : BASELINE_HISTORICAL_CONFIDENCE;
    }
    if (!hasLiveHistory) {
      return [
        { label: 'T1', riskIndex: 0, falsePositives: 0, accuracy: 100 },
        { label: 'T2', riskIndex: 0, falsePositives: 0, accuracy: 100 },
      ];
    }
    return history.slice(0, 5).reverse().map((h) => ({
      label: new Date(h.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      riskIndex: h.riskScorePost,
      falsePositives: h.leaksRemaining > 0 ? Math.min(100, h.leaksRemaining * 5) : 0,
      accuracy: h.verificationStatus === 'passed' ? 99 : 84,
    }));
  }, [history, hasLiveHistory, showBaseline, mapMode]);

  const donutSlices: DonutSlice[] = [
    { key: 'email', label: 'Email / Phone', count: (metrics.categoryCounts.email || 0) + (metrics.categoryCounts.phone || 0), color: '#4A6B82' },
    {
      key: 'identity',
      label: 'Identity / NER',
      count:
        (metrics.categoryCounts.person || 0) +
        (metrics.categoryCounts.family_info || 0) +
        (metrics.categoryCounts.passport || 0),
      color: '#C85A32',
    },
    { key: 'aadhaar_pan', label: 'Aadhaar / PAN', count: (metrics.categoryCounts.aadhaar || 0) + (metrics.categoryCounts.pan || 0), color: '#3D7A5A' },
    { key: 'credit_card', label: 'Payment Card', count: metrics.categoryCounts.credit_card || 0, color: '#B9382C' },
    {
      key: 'location',
      label: 'Address / IP',
      count: (metrics.categoryCounts.address || 0) + (metrics.categoryCounts.ipv4 || 0) + (metrics.categoryCounts.ipv6 || 0),
      color: '#B4690E',
    },
    {
      key: 'contextual',
      label: 'Org / Med / Edu',
      count:
        (metrics.categoryCounts.organization || 0) +
        (metrics.categoryCounts.employee_id || 0) +
        (metrics.categoryCounts.dob || 0) +
        (metrics.categoryCounts.medical_info || 0) +
        (metrics.categoryCounts.education || 0) +
        (metrics.categoryCounts.custom || 0),
      color: '#7D6B5D',
    },
  ];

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

  const formatDataVolume = (bytes: number) => {
    if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
    return `${(bytes / 1024).toFixed(1)} KB`;
  };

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
              {showBaseline ? 'Sample Telemetry Preview (Click to view 0-state)' : 'Empty Local State (Click for Preview)'}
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
        {/* LEFT COLUMN (25%) — Violations/PII Summary + Sanitization Timeline */}
        <div className="lg:col-span-3 flex flex-col gap-4">
          {/* PII Summary */}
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

          {/* Sanitization Timeline */}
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

        {/* CENTER COLUMN (50%) — Live Sanitization Map (2 Charts) + Deterministic Engine Coverage */}
        <div className="lg:col-span-6 flex flex-col gap-4">
          <div className="bg-white border border-[#E5E2DC] rounded-lg p-4 flex-1 flex flex-col justify-between space-y-3">
            {/* Map Header & Mode Switcher */}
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

            {/* Side-by-Side Interactive Charts */}
            <div className="flex-1 grid grid-cols-1 md:grid-cols-2 gap-3.5">
              <SeverityGroupedBarChart
                buckets={barBuckets}
                timeframe={timeframe}
                onChangeTimeframe={setTimeframe}
              />
              <ConfidenceLineChart points={confidencePoints} />
            </div>
          </div>

          {/* Validator Coverage Widget + Compact Toggle */}
          <div className="flex flex-col gap-2.5">
            {showExtraWidget && (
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
                  {[
                    { name: 'UIDAI Verhoeff', spec: '12-digit Aadhaar' },
                    { name: 'ISO 7812 Luhn', spec: 'Payment Cards' },
                    { name: 'PAN 4th-Char', spec: 'Tax Entity Code' },
                    { name: 'RFC 5322 Email', spec: 'Domain + Syntax' },
                    { name: 'RFC 791 / 4291', spec: 'IPv4 & IPv6' },
                    { name: 'Custom Regex', spec: `${customRulesCount} Rules Loaded` },
                  ].map((v) => (
                    <div key={v.name} className="p-2 rounded-md bg-[#FAF9F6] border border-[#E5E2DC]">
                      <div className="font-semibold text-[#1C1917] flex items-center justify-between text-[11px]">
                        <span>{v.name}</span>
                        <CheckCircle2 className="w-3.5 h-3.5 text-[#3D7A5A] shrink-0" />
                      </div>
                      <div className="text-[10px] text-[#57534E] mt-0.5">{v.spec}</div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {!showExtraWidget && (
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

        {/* RIGHT COLUMN (25%) — PII by Category Donut + Event Types */}
        <div className="lg:col-span-3 flex flex-col gap-4">
          {/* Risk / PII by Category Donut Card */}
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

          {/* Event Types */}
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

        <button
          type="button"
          onClick={() => navigateTarget('workspace')}
          className="bg-white border border-[#E5E2DC] hover:border-[#D1CCC2] rounded-lg px-4 py-3 flex items-center justify-between gap-2 text-left transition-colors"
        >
          <div>
            <span className="text-xl font-semibold font-mono text-[#1C1917]">
              {metrics.totalSanitized.toLocaleString()}
            </span>
            <span className="text-xs text-[#57534E] ml-2">Entities Redacted</span>
          </div>
          <Plus className="w-3.5 h-3.5 text-[#C85A32] shrink-0" />
        </button>

        <button
          type="button"
          onClick={() => navigateTarget('diff')}
          className="bg-white border border-[#E5E2DC] hover:border-[#D1CCC2] rounded-lg px-4 py-3 flex items-center justify-between gap-2 text-left transition-colors"
        >
          <div>
            <span className="text-xl font-semibold font-mono text-[#1C1917]">
              {metrics.totalDocs}
            </span>
            <span className="text-xs text-[#57534E] ml-2">Documents Scanned</span>
          </div>
          <Plus className="w-3.5 h-3.5 text-[#C85A32] shrink-0" />
        </button>

        <button
          type="button"
          onClick={() => navigateTarget('rules')}
          className="bg-white border border-[#E5E2DC] hover:border-[#D1CCC2] rounded-lg px-4 py-3 flex items-center justify-between gap-2 text-left transition-colors"
        >
          <div>
            <span className="text-xl font-semibold font-mono text-[#1C1917]">
              {7 + customRulesCount}
            </span>
            <span className="text-xs text-[#57534E] ml-2">Active Detectors</span>
          </div>
          <Plus className="w-3.5 h-3.5 text-[#C85A32] shrink-0" />
        </button>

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
