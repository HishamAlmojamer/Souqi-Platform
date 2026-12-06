import type { Tone } from '@/data/api';

export type AiCitationType = 'product' | 'factory' | 'supplier' | 'rfq' | 'purchaseOrder';

export type AiCitation = {
  type: AiCitationType;
  id: string;
  title: string;
  href: string;
};

export type AiMessageRole = 'user' | 'assistant' | 'model' | 'system';

export type ApiAiMessage = {
  id: string;
  conversationId: string;
  role: AiMessageRole;
  content: string;
  citationsJson: AiCitation[] | null;
  model: string | null;
  promptTokens: number;
  outputTokens: number;
  createdAt: string;
};

export type ApiAiConversation = {
  id: string;
  organizationId: string | null;
  locale: 'ar' | 'en';
  title: string | null;
  contextType: string | null;
  contextId: string | null;
  createdAt: string;
  updatedAt: string;
  messages?: ApiAiMessage[];
  _count?: { messages: number };
};

export type AiStatusPayload = {
  provider: string;
  model: string;
  configured: boolean;
};

export type AiConversationList = {
  conversations: ApiAiConversation[];
};

export type AiConversationPayload = {
  conversation: ApiAiConversation;
};

export type AiChatPayload = {
  message: ApiAiMessage;
  citations: AiCitation[];
  provider: string;
  model: string;
};

export const citationTypeLabels: Record<AiCitationType, string> = {
  product: 'منتج',
  factory: 'مصنع',
  supplier: 'مورد',
  rfq: 'طلب عرض سعر',
  purchaseOrder: 'أمر شراء',
};

export type AiSearchProduct = {
  id: string;
  title: string;
  category: string;
  sku: string | null;
  priceCents: number | null;
  currency: string;
  supplierOrg?: { id: string; displayName: string; countryCode: string } | null;
};

export type AiSearchFactory = {
  id: string;
  name: string;
  slug: string;
  city: string | null;
  countryCode: string;
  verificationStatus: string;
  ratingAvg: string | number;
  leadTimeDays: number | null;
  privateLabelSupported: boolean;
  organization?: { id: string; displayName: string } | null;
};

export type AiSearchSupplier = {
  id: string;
  displayName: string;
  legalName: string | null;
  countryCode: string;
  accountType: string;
};

export type AiSearchPayload = {
  query: string;
  products: AiSearchProduct[];
  factories: AiSearchFactory[];
  suppliers: AiSearchSupplier[];
  total: number;
};

export type FactoryRecommendation = {
  factory: AiSearchFactory & {
    capabilities?: unknown;
    industries: string[];
    oemAvailable: boolean;
    odmAvailable: boolean;
  };
  score: number;
  reasons: string[];
};

export type FactoryRecommendationPayload = {
  recommendations: FactoryRecommendation[];
};

export const factoryVerificationMeta: Record<string, { label: string; tone: Tone }> = {
  UNVERIFIED: { label: 'غير موثّق', tone: 'muted' },
  DRAFT: { label: 'مسودة', tone: 'muted' },
  SUBMITTED: { label: 'مقدم', tone: 'blue' },
  IN_REVIEW: { label: 'قيد المراجعة', tone: 'amber' },
  PENDING_AUDIT: { label: 'بانتظار التدقيق', tone: 'amber' },
  APPROVED: { label: 'معتمد', tone: 'green' },
  AUDITED_SUPPLIER: { label: 'مورد مدقق', tone: 'green' },
  REJECTED: { label: 'مرفوض', tone: 'muted' },
};
