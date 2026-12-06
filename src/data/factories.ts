import { formatNumber } from './api';

export type ApiFactoryOrganization = {
  id: string;
  displayName: string;
  legalName: string;
  countryCode: string;
};

export type ApiFactoryDocument = {
  id: string;
  kind: string;
  title: string;
  objectKey?: string | null;
  mimeType?: string | null;
  sizeBytes?: number | null;
  status: string;
  expiresAt: string | null;
  createdAt: string;
};

export type ApiFactoryVerification = {
  id: string;
  status: string;
  score: number | null;
  decisionNotes: string | null;
  submittedAt: string;
  reviewedAt: string | null;
  expiresAt: string | null;
};

export type ApiFactoryProduct = {
  id: string;
  title: string;
  category: string;
  unit: string;
  leadTimeDays: number | null;
};

export type ApiCertificate = {
  id: string;
  organizationId: string;
  factoryId: string | null;
  productId: string | null;
  name: string;
  standardCode: string;
  issuer: string;
  certificateNumber: string | null;
  objectKey?: string | null;
  status: 'PENDING' | 'VERIFIED' | 'REJECTED' | 'EXPIRED';
  issuedAt: string | null;
  expiresAt: string | null;
  createdAt: string;
  organization?: { id: string; displayName: string; legalName: string } | null;
  factory?: { id: string; name: string; slug: string; countryCode: string } | null;
  product?: { id: string; title: string } | null;
};

export type ApiFactory = {
  id: string;
  organizationId: string;
  name: string;
  nameEn: string | null;
  slug: string;
  description: string | null;
  countryCode: string;
  city: string | null;
  address: string | null;
  latitude: number | string | null;
  longitude: number | string | null;
  licenseNumber: string | null;
  floorAreaSqm: number | null;
  productionLines: number | null;
  rdStaffCount: number | null;
  workerCount: number | null;
  annualCapacity: string | null;
  oemAvailable: boolean;
  odmAvailable: boolean;
  privateLabelSupported: boolean;
  minOrderQuantity: number | null;
  leadTimeDays: number | null;
  verificationStatus: string;
  ratingAvg: number | string;
  reviewCount: number;
  capabilities: unknown;
  industries: string[];
  createdAt: string;
  updatedAt: string;
  organization?: ApiFactoryOrganization | null;
  products?: ApiFactoryProduct[];
  documents?: ApiFactoryDocument[];
  verifications?: ApiFactoryVerification[];
  certificates?: ApiCertificate[];
  _count?: { documents?: number; certificates?: number; products?: number };
};

export const FACTORY_COUNTRIES: Record<string, string> = {
  SA: 'السعودية',
  AE: 'الإمارات',
  JO: 'الأردن',
  KW: 'الكويت',
  QA: 'قطر',
  BH: 'البحرين',
  OM: 'عُمان',
  EG: 'مصر',
  MA: 'المغرب',
  TR: 'تركيا',
};

export const FACTORY_DOCUMENT_KINDS: { value: string; label: string }[] = [
  { value: 'COMMERCIAL_REGISTER', label: 'السجل التجاري' },
  { value: 'INDUSTRIAL_LICENSE', label: 'الرخصة الصناعية' },
  { value: 'TAX_CERTIFICATE', label: 'الشهادة الضريبية' },
  { value: 'ISO_CERTIFICATE', label: 'شهادة الأيزو' },
  { value: 'SAFETY_PERMIT', label: 'تصريح السلامة' },
  { value: 'FACILITY_PHOTO', label: 'صورة المنشأة' },
  { value: 'OTHER', label: 'وثيقة أخرى' },
];

export const CERTIFICATE_STATUS: Record<string, { label: string; tone: 'green' | 'amber' | 'blue' | 'muted' }> = {
  PENDING: { label: 'بانتظار التوثيق', tone: 'blue' },
  VERIFIED: { label: 'موثقة', tone: 'green' },
  REJECTED: { label: 'مرفوضة', tone: 'amber' },
  EXPIRED: { label: 'منتهية', tone: 'muted' },
};

export function factoryCountryLabel(code: string | null | undefined): string {
  if (!code) return '—';
  return FACTORY_COUNTRIES[code] ?? code;
}

export function factoryRating(value: number | string | null | undefined): string {
  const numeric = Number(value ?? 0);
  if (!Number.isFinite(numeric) || numeric <= 0) return '—';
  return numeric.toFixed(1);
}

export function factoryDocumentKindLabel(kind: string): string {
  return FACTORY_DOCUMENT_KINDS.find((item) => item.value === kind)?.label ?? kind;
}

export function factoryHeadcount(value: number | null | undefined): string {
  return value == null ? '—' : formatNumber(value);
}
