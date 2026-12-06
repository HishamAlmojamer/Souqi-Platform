export type ReviewTargetType = 'FACTORY' | 'PRODUCT' | 'ORGANIZATION' | 'LOGISTICS_PROVIDER';

export type ApiReview = {
  id: string;
  targetType: ReviewTargetType;
  targetId: string;
  rating: number;
  title: string | null;
  comment: string | null;
  verifiedPurchase: boolean;
  published: boolean;
  createdAt: string;
  reviewer: { id: string; fullName: string; companyName: string };
  reviewerOrg?: { id: string; displayName: string } | null;
};

export type ApiReviewSummary = {
  average: number;
  count: number;
  distribution: Record<string, number>;
};

export type ApiReviewsPayload = {
  reviews: ApiReview[];
  summary: ApiReviewSummary;
};

export type ApiEntrepreneurResource = {
  id: string;
  slug: string;
  category: string;
  titleAr: string;
  titleEn: string;
  summaryAr: string;
  summaryEn: string;
  bodyJson: Record<string, unknown>;
  published: boolean;
  sortOrder: number;
  createdAt: string;
};

export type ApiEntrepreneurPlan = {
  id: string;
  title: string;
  industryCode: string | null;
  targetLaunchDate: string | null;
  estimatedBudgetCents: number | string | null;
  checklist: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
};

export type ApiMarketObservatoryEntry = {
  id: string;
  industryCode: string;
  region: string;
  periodLabel: string;
  avgLeadTimeDays: number | null;
  avgMoq: number | null;
  priceIndex: number | string | null;
  demandChangePct: number | string | null;
  summaryAr: string;
  summaryEn: string;
  sourceNote: string | null;
  publishedAt: string;
};

export const REVIEW_TARGETS: { value: ReviewTargetType; label: string }[] = [
  { value: 'FACTORY', label: 'مصنع' },
  { value: 'PRODUCT', label: 'منتج' },
  { value: 'ORGANIZATION', label: 'مؤسسة' },
  { value: 'LOGISTICS_PROVIDER', label: 'مزود شحن' },
];

export function reviewTargetLabel(targetType: ReviewTargetType): string {
  return REVIEW_TARGETS.find((item) => item.value === targetType)?.label ?? targetType;
}

export function formatReviewAverage(summary?: ApiReviewSummary | null): string {
  if (!summary || summary.count === 0) return 'لا تقييمات';
  return `${summary.average.toFixed(1)} / 5 (${summary.count})`;
}

export function formatPercent(value: number | string | null | undefined): string {
  if (value === null || value === undefined || value === '') return '—';
  const parsed = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(parsed)) return '—';
  return `${parsed > 0 ? '+' : ''}${parsed.toFixed(1)}%`;
}

export function formatIndex(value: number | string | null | undefined): string {
  if (value === null || value === undefined || value === '') return '—';
  const parsed = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(parsed) ? parsed.toFixed(1) : '—';
}
