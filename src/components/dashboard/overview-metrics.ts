import { DocumentHistoryEntry } from '@/db/schema';
import { PIICategory, createEmptyCategoryCounts } from '@/types/pii';
import { SeverityBucket, ConfidencePoint, DonutSlice } from './OverviewCharts';

export const BASELINE_SEVERITY_BUCKETS: SeverityBucket[] = [
  { label: '0:00', critical: 48, high: 38, medium: 42, low: 12 },
  { label: '4:00', critical: 54, high: 41, medium: 49, low: 15 },
  { label: '8:00', critical: 46, high: 34, medium: 22, low: 10 },
  { label: '12:00', critical: 44, high: 36, medium: 31, low: 25 },
];

export const BASELINE_HISTORICAL_BUCKETS: SeverityBucket[] = [
  { label: 'Mon', critical: 32, high: 28, medium: 19, low: 14 },
  { label: 'Tue', critical: 41, high: 35, medium: 26, low: 18 },
  { label: 'Wed', critical: 29, high: 24, medium: 21, low: 11 },
  { label: 'Thu', critical: 52, high: 43, medium: 33, low: 22 },
];

export const BASELINE_CONFIDENCE_POINTS: ConfidencePoint[] = [
  { label: '0:00', riskIndex: 28, falsePositives: 54, accuracy: 96 },
  { label: '4:00', riskIndex: 20, falsePositives: 58, accuracy: 86 },
  { label: '8:00', riskIndex: 31, falsePositives: 52, accuracy: 94 },
  { label: '12:00', riskIndex: 18, falsePositives: 49, accuracy: 98 },
];

export const BASELINE_HISTORICAL_CONFIDENCE: ConfidencePoint[] = [
  { label: 'Mon', riskIndex: 34, falsePositives: 44, accuracy: 91 },
  { label: 'Tue', riskIndex: 26, falsePositives: 38, accuracy: 95 },
  { label: 'Wed', riskIndex: 22, falsePositives: 31, accuracy: 97 },
  { label: 'Thu', riskIndex: 14, falsePositives: 24, accuracy: 99 },
];

export interface AggregatedDashboardMetrics {
  critical: number;
  high: number;
  medium: number;
  low: number;
  criticalDelta: string;
  highDelta: string;
  mediumDelta: string;
  lowDelta: string;
  totalBytes: number;
  totalDetected: number;
  totalSanitized: number;
  totalDocs: number;
  passedCount: number;
  checksumValidations: number;
  categoryCounts: Partial<Record<PIICategory, number>>;
}

/** Aggregates per-category PII counts into dashboard severity tiers uniformly. */
export function summarizeSeverityCounts(
  cats: Partial<Record<PIICategory, number>>
): { critical: number; high: number; medium: number; low: number } {
  const critical =
    (cats.credit_card || 0) +
    (cats.aadhaar || 0) +
    (cats.pan || 0) +
    (cats.person || 0) +
    (cats.passport || 0) +
    (cats.family_info || 0);
  const high =
    (cats.email || 0) +
    (cats.phone || 0) +
    (cats.address || 0) +
    (cats.ipv4 || 0) +
    (cats.ipv6 || 0);
  const medium =
    (cats.employee_id || 0) +
    (cats.organization || 0) +
    (cats.dob || 0) +
    (cats.medical_info || 0) +
    (cats.education || 0);
  const low = cats.custom || 0;

  return { critical, high, medium, low };
}

/** Computes aggregate telemetry from IndexedDB history or returns baseline demo metrics. */
export function computeDashboardMetrics(
  history: DocumentHistoryEntry[],
  showBaseline: boolean
): AggregatedDashboardMetrics {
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
      },
    };
  }

  const categoryCounts = createEmptyCategoryCounts();
  let totalBytes = 0;
  let totalDetected = 0;
  let totalSanitized = 0;
  let totalLeaks = 0;
  let passedCount = 0;

  for (const entry of history) {
    totalBytes += entry.fileSizeBytes || 0;
    totalDetected += entry.totalEntitiesDetected || 0;
    totalSanitized += entry.totalEntitiesSanitized || 0;
    totalLeaks += entry.leaksRemaining || 0;
    if (entry.verificationStatus === 'passed') passedCount += 1;

    if (entry.categories) {
      for (const [cat, count] of Object.entries(entry.categories)) {
        const key = cat as PIICategory;
        categoryCounts[key] = (categoryCounts[key] || 0) + (count || 0);
      }
    }
  }

  const { critical, high, medium, low } = summarizeSeverityCounts(categoryCounts);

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
      (categoryCounts.credit_card || 0) + (categoryCounts.aadhaar || 0) + (categoryCounts.pan || 0),
    categoryCounts,
  };
}

export function buildSeverityBuckets(
  history: DocumentHistoryEntry[],
  showBaseline: boolean,
  mapMode: 'realtime' | 'historical'
): SeverityBucket[] {
  if (showBaseline) {
    return mapMode === 'realtime' ? BASELINE_SEVERITY_BUCKETS : BASELINE_HISTORICAL_BUCKETS;
  }
  if (history.length === 0) {
    return [1, 2, 3, 4].map((idx) => ({
      label: `Scan ${idx}`,
      critical: 0,
      high: 0,
      medium: 0,
      low: 0,
    }));
  }

  return history
    .slice(0, 4)
    .reverse()
    .map((h, i) => ({
      label:
        mapMode === 'realtime'
          ? new Date(h.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
          : `Run #${i + 1}`,
      ...summarizeSeverityCounts(h.categories || {}),
    }));
}

export function buildConfidencePoints(
  history: DocumentHistoryEntry[],
  showBaseline: boolean,
  mapMode: 'realtime' | 'historical'
): ConfidencePoint[] {
  if (showBaseline) {
    return mapMode === 'realtime' ? BASELINE_CONFIDENCE_POINTS : BASELINE_HISTORICAL_CONFIDENCE;
  }
  if (history.length === 0) {
    return [
      { label: 'T1', riskIndex: 0, falsePositives: 0, accuracy: 100 },
      { label: 'T2', riskIndex: 0, falsePositives: 0, accuracy: 100 },
    ];
  }
  return history
    .slice(0, 5)
    .reverse()
    .map((h) => ({
      label: new Date(h.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      riskIndex: h.riskScorePost,
      falsePositives: h.leaksRemaining > 0 ? Math.min(100, h.leaksRemaining * 5) : 0,
      accuracy: h.verificationStatus === 'passed' ? 99 : 84,
    }));
}

export function buildDonutSlices(cats: Partial<Record<PIICategory, number>>): DonutSlice[] {
  return [
    {
      key: 'email',
      label: 'Email / Phone',
      count: (cats.email || 0) + (cats.phone || 0),
      color: '#4A6B82',
    },
    {
      key: 'identity',
      label: 'Identity / NER',
      count: (cats.person || 0) + (cats.family_info || 0) + (cats.passport || 0),
      color: '#C85A32',
    },
    {
      key: 'aadhaar_pan',
      label: 'Aadhaar / PAN',
      count: (cats.aadhaar || 0) + (cats.pan || 0),
      color: '#3D7A5A',
    },
    {
      key: 'credit_card',
      label: 'Payment Card',
      count: cats.credit_card || 0,
      color: '#B9382C',
    },
    {
      key: 'location',
      label: 'Address / IP',
      count: (cats.address || 0) + (cats.ipv4 || 0) + (cats.ipv6 || 0),
      color: '#B4690E',
    },
    {
      key: 'contextual',
      label: 'Org / Med / Edu',
      count:
        (cats.organization || 0) +
        (cats.employee_id || 0) +
        (cats.dob || 0) +
        (cats.medical_info || 0) +
        (cats.education || 0) +
        (cats.custom || 0),
      color: '#7D6B5D',
    },
  ];
}

export function formatDataVolume(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  return `${(bytes / 1024).toFixed(1)} KB`;
}
