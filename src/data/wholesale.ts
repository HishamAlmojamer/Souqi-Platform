import type { ApiProduct } from './api';

export const WHOLESALE_BUSINESS_TYPES = ['TRADER', 'WHOLESALER', 'IMPORTER', 'EXPORTER', 'RETAILER'] as const;
export const WHOLESALE_TIERS = ['STANDARD', 'SILVER', 'GOLD', 'PLATINUM'] as const;
export const WHOLESALE_STATUSES = ['PENDING', 'APPROVED', 'REJECTED', 'SUSPENDED'] as const;

export type WholesaleBusinessType = (typeof WHOLESALE_BUSINESS_TYPES)[number];
export type WholesaleTier = (typeof WHOLESALE_TIERS)[number];
export type WholesaleAccountStatus = (typeof WHOLESALE_STATUSES)[number];

export const businessTypeLabels: Record<WholesaleBusinessType, string> = {
  TRADER: 'تاجر',
  WHOLESALER: 'تاجر جملة',
  IMPORTER: 'مستورد',
  EXPORTER: 'مصدر',
  RETAILER: 'تجزئة',
};

export const tierLabels: Record<WholesaleTier, string> = {
  STANDARD: 'قياسي',
  SILVER: 'فضي',
  GOLD: 'ذهبي',
  PLATINUM: 'بلاتيني',
};

export const wholesaleStatusLabels: Record<WholesaleAccountStatus, string> = {
  PENDING: 'بانتظار المراجعة',
  APPROVED: 'معتمد',
  REJECTED: 'مرفوض',
  SUSPENDED: 'موقوف',
};

export type ApiWholesalePriceTier = {
  id: string;
  productId: string;
  minQuantity: number;
  maxQuantity: number | null;
  unitPriceCents: string;
  currency: string;
};

export type ApiWholesaleProduct = ApiProduct & {
  wholesaleEnabled: boolean;
  wholesalePriceTiers: ApiWholesalePriceTier[];
  industry?: { id: string; code: string; nameAr: string } | null;
};

export type ApiWholesaleOrganization = {
  id: string;
  displayName: string;
  legalName?: string | null;
  countryCode?: string | null;
};

export type ApiWholesaleAccount = {
  id: string;
  organizationId: string;
  accountId: string;
  businessType: WholesaleBusinessType;
  taxId: string | null;
  commercialRegNumber: string | null;
  creditLimitCents: string | null;
  currency: string;
  paymentTerms: string;
  tier: WholesaleTier;
  status: WholesaleAccountStatus;
  approvedByAccountId: string | null;
  approvedAt: string | null;
  createdAt: string;
  updatedAt: string;
  organization?: ApiWholesaleOrganization | null;
};

export type ApiWholesaleComparisonQuote = {
  id: string;
  supplierOrgId: string;
  revision: number;
  status: string;
  currency: string;
  leadTimeDays: number;
  validUntil: string;
  notes: string | null;
  submittedAt: string | null;
  totalCents: number;
  lines: { id: string; name: string; quantity: number; unitPriceCents: string; totalPriceCents: string }[];
  supplierOrg?: {
    id: string;
    displayName: string;
    legalName: string;
    countryCode?: string | null;
    supplierProfile?: { verificationStatus: string } | null;
  } | null;
};

export type ApiWholesaleComparison = {
  rfq: {
    id: string;
    title: string;
    quantity: number;
    unit: string;
    currency: string;
    status: string;
    buyerOrganization?: { id: string; displayName: string } | null;
  };
  quotes: ApiWholesaleComparisonQuote[];
  lowestTotalCents: number | null;
};

export function tierRangeLabel(tier: ApiWholesalePriceTier) {
  return tier.maxQuantity
    ? `${tier.minQuantity.toLocaleString('ar-SA')}–${tier.maxQuantity.toLocaleString('ar-SA')}`
    : `${tier.minQuantity.toLocaleString('ar-SA')}+`;
}
