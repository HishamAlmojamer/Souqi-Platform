import type { Tone } from '@/data/api';

export type BusinessOrderType = 'B2C_RETAIL' | 'B2B_WHOLESALE' | 'MANUFACTURING' | 'PRIVATE_LABEL';

export type BusinessOrderStatus =
  | 'PENDING_PAYMENT'
  | 'CONFIRMED'
  | 'IN_FULFILLMENT'
  | 'SHIPPED'
  | 'DELIVERED'
  | 'COMPLETED'
  | 'CANCELLED'
  | 'DISPUTED';

export const BUSINESS_ORDER_TYPES: BusinessOrderType[] = [
  'B2B_WHOLESALE',
  'PRIVATE_LABEL',
  'MANUFACTURING',
  'B2C_RETAIL',
];

export const orderTypeLabels: Record<BusinessOrderType, string> = {
  B2C_RETAIL: 'بيع تجزئة',
  B2B_WHOLESALE: 'بيع جملة',
  MANUFACTURING: 'تصنيع',
  PRIVATE_LABEL: 'علامة خاصة',
};

export const orderStatusMeta: Record<BusinessOrderStatus, { label: string; tone: Tone }> = {
  PENDING_PAYMENT: { label: 'بانتظار الدفع', tone: 'amber' },
  CONFIRMED: { label: 'مؤكد', tone: 'green' },
  IN_FULFILLMENT: { label: 'قيد التنفيذ', tone: 'blue' },
  SHIPPED: { label: 'تم الشحن', tone: 'blue' },
  DELIVERED: { label: 'تم التسليم', tone: 'green' },
  COMPLETED: { label: 'مكتمل', tone: 'green' },
  CANCELLED: { label: 'ملغي', tone: 'muted' },
  DISPUTED: { label: 'متنازع عليه', tone: 'amber' },
};

export const ORDER_NEXT_STATUSES: Partial<Record<BusinessOrderStatus, BusinessOrderStatus[]>> = {
  PENDING_PAYMENT: ['CANCELLED'],
  CONFIRMED: ['IN_FULFILLMENT', 'CANCELLED', 'DISPUTED'],
  IN_FULFILLMENT: ['SHIPPED', 'CANCELLED', 'DISPUTED'],
  SHIPPED: ['DELIVERED', 'DISPUTED'],
  DELIVERED: ['COMPLETED', 'DISPUTED'],
  DISPUTED: ['COMPLETED', 'CANCELLED'],
};

export type ApiBusinessOrderItem = {
  id: string;
  title: string;
  sku: string | null;
  quantity: number;
  unitPriceCents: string;
  totalPriceCents: string;
};

export type ApiPaymentTransaction = {
  id: string;
  businessOrderId: string | null;
  purchaseOrderId: string | null;
  provider: 'DEMO' | 'STRIPE_SANDBOX' | 'BANK_TRANSFER';
  providerRef: string | null;
  amountCents: string;
  currency: string;
  status: 'PENDING' | 'REQUIRES_ACTION' | 'AUTHORIZED' | 'CAPTURED' | 'FAILED' | 'REFUNDED' | 'CANCELLED';
  createdAt: string;
  businessOrder?: { id: string; orderNumber: string; status: BusinessOrderStatus } | null;
  purchaseOrder?: { id: string; status: string } | null;
  payerOrg?: { id: string; displayName: string } | null;
};

export type ApiBusinessOrder = {
  id: string;
  orderNumber: string;
  orderType: BusinessOrderType;
  status: BusinessOrderStatus;
  buyerOrgId: string | null;
  sellerOrgId: string;
  factoryId: string | null;
  purchaseOrderId: string | null;
  subtotalCents: string;
  shippingCents: string;
  taxCents: string;
  discountCents: string;
  totalCents: string;
  currency: string;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
  buyerOrg?: { id: string; displayName: string; countryCode: string } | null;
  sellerOrg?: { id: string; displayName: string; countryCode: string } | null;
  factory?: { id: string; name: string; slug: string } | null;
  items?: ApiBusinessOrderItem[];
  paymentTransactions?: ApiPaymentTransaction[];
  shipments?: { id: string; status: string; carrier: string | null; trackingNumber: string | null }[];
};

export type ApiLogisticsProvider = {
  id: string;
  name: string;
  nameEn: string | null;
  modes: string[];
  regions: string[];
  customsClearance: boolean;
  trackingWebhookSupported: boolean;
  contactEmail: string | null;
  organization?: { id: string; displayName: string } | null;
};

export const financialServiceTypeLabels: Record<string, string> = {
  INVOICE_FINANCING: 'تمويل الفواتير',
  WORKING_CAPITAL: 'رأس مال عامل',
  TRADE_FINANCE: 'تمويل تجاري',
  EQUIPMENT_FINANCE: 'تمويل معدات',
  INSURANCE: 'تأمين',
  BNPL: 'الدفع الآجل',
};

export type ApiFinancialService = {
  id: string;
  providerName: string;
  providerNameEn: string | null;
  serviceType: string;
  titleAr: string;
  titleEn: string;
  descriptionAr: string;
  descriptionEn: string;
  minAmountCents: string | null;
  maxAmountCents: string | null;
  currency: string;
  termsSummary: string | null;
  active: boolean;
  isSandbox: boolean;
};

export type FinancialServiceRequestStatus = 'SUBMITTED' | 'IN_REVIEW' | 'APPROVED' | 'DECLINED';

export const financialRequestStatusMeta: Record<FinancialServiceRequestStatus, { label: string; tone: Tone }> = {
  SUBMITTED: { label: 'مقدم', tone: 'blue' },
  IN_REVIEW: { label: 'قيد المراجعة', tone: 'amber' },
  APPROVED: { label: 'مقبول', tone: 'green' },
  DECLINED: { label: 'مرفوض', tone: 'muted' },
};

export type ApiFinancialServiceRequest = {
  id: string;
  serviceId: string;
  organizationId: string;
  requestedAmountCents: string;
  currency: string;
  purpose: string;
  status: FinancialServiceRequestStatus;
  reviewerNotes: string | null;
  createdAt: string;
  service?: ApiFinancialService | null;
  organization?: { id: string; displayName: string } | null;
  requester?: { id: string; fullName: string } | null;
};

export type ApiRewardTransaction = {
  id: string;
  type: 'EARNED' | 'REDEEMED' | 'EXPIRED' | 'ADJUSTED';
  points: number;
  reason: string;
  createdAt: string;
};

export type ApiLoyaltyAccount = {
  id: string;
  pointsBalance: number;
  lifetimePoints: number;
  tier: 'BRONZE' | 'SILVER' | 'GOLD' | 'PLATINUM';
  transactions?: ApiRewardTransaction[];
};

export const loyaltyTierLabels: Record<ApiLoyaltyAccount['tier'], string> = {
  BRONZE: 'برونزي',
  SILVER: 'فضي',
  GOLD: 'ذهبي',
  PLATINUM: 'بلاتيني',
};

export type BusinessOrderList = { orders: ApiBusinessOrder[] };
export type BusinessOrderPayload = { order: ApiBusinessOrder };
export type PaymentList = { transactions: ApiPaymentTransaction[] };
export type PaymentPayload = { transaction: ApiPaymentTransaction };
export type LogisticsProviderList = { providers: ApiLogisticsProvider[] };
export type FinancialServiceList = { services: ApiFinancialService[] };
export type FinancialRequestList = { requests: ApiFinancialServiceRequest[] };
export type FinancialRequestPayload = { request: ApiFinancialServiceRequest };
export type LoyaltyPayload = { loyalty: ApiLoyaltyAccount };
