import AsyncStorage from '@react-native-async-storage/async-storage';

import { industries as demoIndustries, supplierProfiles } from '@/data/b2bDemo';
import type {
  ApiEvidence,
  ApiIndustry,
  ApiMilestone,
  ApiNotification,
  ApiOrganization,
  ApiPurchaseOrder,
  ApiQuote,
  ApiRfq,
  ApiRfqInvitation,
  ApiSample,
  ApiSchemaVersion,
  ApiSupplier,
} from '@/data/api';
import type { ApiCertificate, ApiFactory } from '@/data/factories';
import type {
  ApiEntrepreneurPlan,
  ApiEntrepreneurResource,
  ApiMarketObservatoryEntry,
  ApiReview,
  ReviewTargetType,
} from '@/data/marketplace';
import type {
  ApiWholesaleAccount,
  ApiWholesaleProduct,
  ApiWholesaleComparison,
} from '@/data/wholesale';
import type {
  ApiManufacturingProject,
  ApiQualityInspection,
  ManufacturingProjectStatus,
  QualityInspectionStatus,
} from '@/data/manufacturing';
import type {
  ApiBusinessOrder,
  ApiBusinessOrderItem,
  ApiFinancialService,
  ApiFinancialServiceRequest,
  ApiLogisticsProvider,
  ApiLoyaltyAccount,
  ApiPaymentTransaction,
  BusinessOrderStatus,
  BusinessOrderType,
  FinancialServiceRequestStatus,
} from '@/data/business';
import type { AiCitation, ApiAiConversation, ApiAiMessage } from '@/data/ai';
import {
  computeVerificationCompleteness,
  getMissingRequirements,
  VERIFICATION_DOCUMENT_MIME_TYPES,
  VERIFICATION_KINDS,
  VERIFICATION_SCHEMAS,
  type VerificationData,
  type VerificationKind,
  type VerificationKindSchema,
  type VerificationStatus,
} from '../../shared/verification-schema';

export type WorkspaceAccount = {
  id: string;
  fullName: string;
  companyName: string;
  accountType: 'buyer' | 'supplier';
  email: string;
};

type Workspace = {
  version: 1;
  industries: ApiIndustry[];
  schemaVersions: ApiSchemaVersion[];
  suppliers: ApiSupplier[];
  rfqs: ApiRfq[];
  quotes: ApiQuote[];
  invitations: ApiRfqInvitation[];
  purchaseOrders: ApiPurchaseOrder[];
  notifications: ApiNotification[];
  factories: ApiFactory[];
  certificates: ApiCertificate[];
  reviews: ApiReview[];
  entrepreneurResources: ApiEntrepreneurResource[];
  entrepreneurPlans: ApiEntrepreneurPlan[];
  observatory: ApiMarketObservatoryEntry[];
  wholesaleProducts: ApiWholesaleProduct[];
  wholesaleAccounts: ApiWholesaleAccount[];
  manufacturingProjects: ApiManufacturingProject[];
  qualityInspections: ApiQualityInspection[];
  businessOrders: ApiBusinessOrder[];
  payments: ApiPaymentTransaction[];
  logisticsProviders: ApiLogisticsProvider[];
  financialServices: ApiFinancialService[];
  financialRequests: ApiFinancialServiceRequest[];
  loyalty: ApiLoyaltyAccount;
  aiConversations: ApiAiConversation[];
  verification?: LocalVerification | null;
};

type LocalVerification = {
  id: string;
  organizationId: string;
  accountId: string;
  kind: VerificationKind;
  status: VerificationStatus;
  data: VerificationData;
  completeness: number;
  submittedAt: string | null;
  reviewedAt: string | null;
  reviewerAccountId: string | null;
  decisionNotes: string | null;
  createdAt: string;
  updatedAt: string;
  documents: {
    id: string;
    kind: string;
    title: string;
    objectKey: string;
    checksum: string;
    mimeType: string;
    sizeBytes: number;
    status: 'PENDING' | 'VERIFIED' | 'REJECTED' | 'EXPIRED';
    createdAt: string;
  }[];
  schema?: VerificationKindSchema;
  requirements?: { fields: string[]; documents: string[] };
  documentsComplete?: boolean;
};

type Body = Record<string, unknown>;

const STORAGE_PREFIX = 'safeer.workspace.v1:';

function stableUuid(index: number) {
  return `00000000-0000-4000-8000-${index.toString(16).padStart(12, '0')}`;
}

function makeId() {
  const globalCrypto = globalThis.crypto;
  if (globalCrypto && typeof globalCrypto.randomUUID === 'function') {
    return globalCrypto.randomUUID();
  }
  const values = new Uint8Array(16);
  globalCrypto.getRandomValues(values);
  const hex = Array.from(values, (value) => value.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-8${hex.slice(17, 20)}-${hex.slice(20)}`;
}

function nowIso() {
  return new Date().toISOString();
}

function storageKey(account: WorkspaceAccount) {
  return `${STORAGE_PREFIX}${account.id}`;
}

export function workspaceOrganizationFor(account: WorkspaceAccount): ApiOrganization {
  const hex = account.id.replace(/[^a-f0-9]/gi, '').slice(0, 12).padEnd(12, '0');
  return {
    id: `10000000-0000-4000-8000-${hex}`,
    type: account.accountType === 'supplier' ? 'SUPPLIER' : 'BUYER',
    legalName: account.companyName,
    displayName: account.companyName,
    countryCode: 'SA',
    status: 'ACTIVE',
  };
}

function demoRequirements(index: number): Record<string, unknown> {
  return Object.fromEntries(demoIndustries[index].fields.map((field) => [
    field.id,
    field.type === 'choice' ? field.options?.[0] ?? '' : `عينة ${field.label}`,
  ]));
}

function createSeedWorkspace(account: WorkspaceAccount): Workspace {
  const now = nowIso();
  const organization = workspaceOrganizationFor(account);
  const industries: ApiIndustry[] = demoIndustries.map((industry, index) => ({
    id: stableUuid(100 + index),
    code: industry.id,
    nameAr: industry.label,
    active: true,
  }));
  const schemaVersions: ApiSchemaVersion[] = demoIndustries.map((industry, index) => ({
    id: stableUuid(200 + index),
    industryId: industries[index].id,
    version: 1,
    schemaJson: {
      ui: industry.fields.map((field) => ({
        id: field.id,
        label: field.label,
        type: field.type,
        required: field.required,
        placeholder: field.placeholder,
        options: field.options,
      })),
    },
    status: 'PUBLISHED',
    publishedAt: now,
  }));
  const suppliers: ApiSupplier[] = supplierProfiles.map((profile, index) => ({
    id: stableUuid(500 + index),
    type: 'SUPPLIER',
    legalName: profile.name,
    displayName: profile.name,
    countryCode: profile.country === 'السعودية' ? 'SA' : profile.country === 'الإمارات' ? 'AE' : 'JO',
    status: 'ACTIVE',
    supplierProfile: {
      organizationId: stableUuid(500 + index),
      verificationStatus: profile.verified ? 'APPROVED' : 'IN_REVIEW',
      capabilities: {
        category: profile.category,
        specialties: profile.specialties,
        score: profile.score,
        responseRate: profile.responseRate,
      },
      minOrderQuantity: Number(profile.minOrder.replace(/[^0-9]/g, '')) || 1000,
      leadTimeDays: Number(profile.leadTime.replace(/[^0-9]/g, '')) || 14,
      website: null,
    },
    _count: { memberships: 2, quotes: index + 1 },
  }));
  const publishedRfqId = stableUuid(300);
  const draftRfqId = stableUuid(301);
  const closedRfqId = stableUuid(302);
  const rfqs: ApiRfq[] = [
    {
      id: publishedRfqId,
      buyerOrgId: organization.id,
      industryId: industries[0].id,
      schemaVersionId: schemaVersions[0].id,
      status: 'PUBLISHED',
      title: 'قمصان قطنية لعلامة نواة',
      quantity: 2400,
      unit: 'قطعة',
      currency: 'SAR',
      destination: 'الرياض، السعودية',
      targetDate: now,
      requirements: demoRequirements(0),
      publishedAt: now,
      createdAt: now,
      updatedAt: now,
      industry: industries[0],
      buyerOrganization: organization,
      schemaVersion: schemaVersions[0],
      _count: { invitations: 3, quotes: 1 },
    },
    {
      id: closedRfqId,
      buyerOrgId: organization.id,
      industryId: industries[1].id,
      schemaVersionId: schemaVersions[1].id,
      status: 'CLOSED',
      title: 'علب شحن من كرتون معاد تدويره',
      quantity: 8000,
      unit: 'علبة',
      currency: 'SAR',
      destination: 'جدة، السعودية',
      targetDate: null,
      requirements: demoRequirements(1),
      publishedAt: now,
      createdAt: now,
      updatedAt: now,
      industry: industries[1],
      buyerOrganization: organization,
      schemaVersion: schemaVersions[1],
      _count: { invitations: 2, quotes: 2 },
    },
    {
      id: draftRfqId,
      buyerOrgId: organization.id,
      industryId: industries[2].id,
      schemaVersionId: schemaVersions[2].id,
      status: 'DRAFT',
      title: 'خليط تمر وقهوة مختصة',
      quantity: 1200,
      unit: 'عبوة',
      currency: 'SAR',
      destination: 'الدمام، السعودية',
      targetDate: null,
      requirements: demoRequirements(2),
      publishedAt: null,
      createdAt: now,
      updatedAt: now,
      industry: industries[2],
      buyerOrganization: organization,
      schemaVersion: schemaVersions[2],
      _count: { invitations: 0, quotes: 0 },
    },
  ];
  const invitations: ApiRfqInvitation[] = suppliers.slice(0, 3).map((supplier, index) => ({
    id: stableUuid(600 + index),
    rfqId: publishedRfqId,
    supplierOrgId: supplier.id,
    status: index === 0 ? 'ACCEPTED' : 'PENDING',
    sentAt: now,
    respondedAt: index === 0 ? now : null,
    supplierOrg: {
      id: supplier.id,
      displayName: supplier.displayName,
      legalName: supplier.legalName,
      countryCode: supplier.countryCode,
    },
    rfq: {
      id: publishedRfqId,
      title: rfqs[0].title,
      status: 'PUBLISHED',
      quantity: rfqs[0].quantity,
      unit: rfqs[0].unit,
      currency: rfqs[0].currency,
      destination: rfqs[0].destination,
      publishedAt: now,
    },
  }));
  if (account.accountType === 'supplier' && !suppliers.some((supplier) => supplier.id === organization.id)) {
    const currentSupplier: ApiSupplier = {
      ...organization,
      supplierProfile: {
        organizationId: organization.id,
        verificationStatus: 'APPROVED',
        capabilities: {
          category: 'تصنيع عام',
          specialties: ['توريد', 'تصنيع'],
          score: 88,
          responseRate: '92%',
        },
        minOrderQuantity: 500,
        leadTimeDays: 12,
        website: null,
      },
      _count: { memberships: 1, quotes: 0 },
    };
    suppliers.unshift(currentSupplier);
    invitations.unshift({
      id: stableUuid(615),
      rfqId: publishedRfqId,
      supplierOrgId: organization.id,
      status: 'PENDING',
      sentAt: now,
      respondedAt: null,
      supplierOrg: {
        id: organization.id,
        displayName: organization.displayName,
        legalName: organization.legalName,
        countryCode: organization.countryCode,
      },
      rfq: {
        id: publishedRfqId,
        title: rfqs[0].title,
        status: 'PUBLISHED',
        quantity: rfqs[0].quantity,
        unit: rfqs[0].unit,
        currency: rfqs[0].currency,
        destination: rfqs[0].destination,
        publishedAt: now,
      },
    });
  }
  const quotes: ApiQuote[] = [
    {
      id: stableUuid(400),
      rfqId: publishedRfqId,
      supplierOrgId: suppliers[0].id,
      revision: 1,
      status: 'SUBMITTED',
      currency: 'SAR',
      leadTimeDays: 12,
      submittedAt: now,
      supplierOrg: { id: suppliers[0].id, displayName: suppliers[0].displayName, legalName: suppliers[0].legalName },
      notes: 'خامة قطن عضوي مع عينة لونية قبل الإنتاج.',
      validUntil: now,
      createdAt: now,
      lines: [
        {
          id: stableUuid(410),
          quoteId: stableUuid(400),
          name: 'قميص قطني عضوي',
          quantity: 2400,
          unitPriceCents: '18000',
          totalPriceCents: '43200000',
        },
      ],
      rfq: { id: publishedRfqId, title: rfqs[0].title, buyerOrgId: organization.id, status: 'PUBLISHED' },
    },
  ];
  const poId = stableUuid(700);
  const purchaseOrders: ApiPurchaseOrder[] = [
    {
      id: poId,
      rfqId: closedRfqId,
      quoteId: stableUuid(401),
      buyerOrgId: organization.id,
      supplierOrgId: suppliers[1].id,
      status: 'IN_PROGRESS',
      agreedTermsSnapshot: {
        title: rfqs[1].title,
        quantity: rfqs[1].quantity,
        unit: rfqs[1].unit,
        currency: rfqs[1].currency,
        requirements: rfqs[1].requirements,
        quote: { revision: 2, leadTimeDays: 9, notes: 'طباعة لون واحد على العلبة.' },
      },
      createdAt: now,
      updatedAt: now,
      buyerOrganization: { id: organization.id, displayName: organization.displayName },
      supplierOrg: { id: suppliers[1].id, displayName: suppliers[1].displayName },
      rfq: { id: closedRfqId, title: rfqs[1].title, quantity: 8000, unit: 'علبة' },
      quote: { id: stableUuid(401), revision: 2, leadTimeDays: 9 },
      samples: [
        {
          id: stableUuid(710),
          purchaseOrderId: poId,
          version: 1,
          status: 'SHIPPED',
          notes: 'عينة طباعة أولى',
          shippedAt: now,
          receivedAt: null,
          decidedAt: null,
          createdAt: now,
        },
      ],
      milestones: [
        {
          id: stableUuid(720),
          purchaseOrderId: poId,
          code: 'تحضير الخامة',
          sequence: 1,
          status: 'DONE',
          plannedAt: now,
          completedAt: now,
          note: null,
        },
        {
          id: stableUuid(721),
          purchaseOrderId: poId,
          code: 'الطباعة والتجميع',
          sequence: 2,
          status: 'ACTIVE',
          plannedAt: now,
          completedAt: null,
          note: 'جارٍ تجهيز الدفعة الأولى.',
        },
      ],
      evidenceFiles: [
        {
          id: stableUuid(730),
          purchaseOrderId: poId,
          milestoneId: stableUuid(720),
          objectKey: `${suppliers[1].id}/material-certificate.pdf`,
          classification: 'شهادة خامة',
          scanStatus: 'CLEAN',
          createdAt: now,
          mimeType: 'application/pdf',
          sizeBytes: 248000,
        },
      ],
    },
  ];
  const notifications: ApiNotification[] = [
    {
      id: stableUuid(800),
      title: 'عرض جديد على طلبك',
      body: `${suppliers[0].displayName} قدّم عرضًا لطلب ${rfqs[0].title}.`,
      createdAt: now,
      read: false,
      href: `/rfq/${publishedRfqId}`,
      kind: 'quote',
    },
    {
      id: stableUuid(801),
      title: 'دعوة لطلب توريد',
      body: `طلب ${rfqs[0].title} متاح لمراجعة العرض.`,
      createdAt: now,
      read: false,
      href: `/supplier/rfqs/${publishedRfqId}`,
      kind: 'invitation',
    },
    {
      id: stableUuid(802),
      title: 'تحديث في أمر الشراء',
      body: `المرحلة الحالية لأمر ${rfqs[1].title} قيد التنفيذ.`,
      createdAt: now,
      read: true,
      href: `/orders/${poId}`,
      kind: 'order',
    },
  ];

  const factories: ApiFactory[] = suppliers.map((supplier, index) => {
    const capability = recordValue(supplier.supplierProfile?.capabilities);
    const specialties = Array.isArray(capability.specialties)
      ? capability.specialties.map(String)
      : [];
    return {
      id: stableUuid(600 + index),
      organizationId: supplier.id,
      name: supplier.displayName,
      nameEn: null,
      slug: `factory-${index + 1}`,
      description: `مصنع ${supplier.displayName} متخصص في ${specialties.join('، ') || 'التصنيع'} مع خطوط إنتاج مرنة.`,
      countryCode: supplier.countryCode,
      city: null,
      address: null,
      latitude: null,
      longitude: null,
      licenseNumber: null,
      floorAreaSqm: null,
      productionLines: 2 + index,
      rdStaffCount: null,
      workerCount: 40 + index * 15,
      annualCapacity: null,
      oemAvailable: true,
      odmAvailable: index % 2 === 0,
      privateLabelSupported: index % 3 === 0,
      minOrderQuantity: supplier.supplierProfile?.minOrderQuantity ?? null,
      leadTimeDays: supplier.supplierProfile?.leadTimeDays ?? null,
      verificationStatus: supplier.supplierProfile?.verificationStatus ?? 'DRAFT',
      ratingAvg: 3.8 + (index % 4) * 0.3,
      reviewCount: index * 3,
      capabilities: supplier.supplierProfile?.capabilities ?? {},
      industries: specialties,
      createdAt: now,
      updatedAt: now,
      organization: {
        id: supplier.id,
        displayName: supplier.displayName,
        legalName: supplier.legalName,
        countryCode: supplier.countryCode,
      },
      _count: { documents: index, certificates: 0, products: 0 },
    };
  });
  const certificates: ApiCertificate[] = factories.slice(0, 2).map((factory, index) => ({
    id: stableUuid(700 + index),
    organizationId: factory.organizationId,
    factoryId: factory.id,
    productId: null,
    name: index === 0 ? 'ISO 9001' : 'شهادة مطابقة SASO',
    standardCode: index === 0 ? 'ISO 9001:2015' : 'SASO',
    issuer: index === 0 ? 'SGS' : 'هيئة التقييس السعودية',
    certificateNumber: null,
    objectKey: null,
    status: 'VERIFIED',
    issuedAt: now,
    expiresAt: null,
    createdAt: now,
    organization: factory.organization
      ? { id: factory.organization.id, displayName: factory.organization.displayName, legalName: factory.organization.legalName }
      : null,
    factory: { id: factory.id, name: factory.name, slug: factory.slug, countryCode: factory.countryCode },
  }));
  const factoriesWithCounts = factories.map((factory) => ({
    ...factory,
    _count: {
      ...factory._count,
      certificates: certificates.filter((certificate) => certificate.factoryId === factory.id).length,
    },
  }));

  const entrepreneurResources: ApiEntrepreneurResource[] = [
    {
      id: stableUuid(900),
      slug: 'factory-launch-checklist',
      category: 'تأسيس',
      titleAr: 'قائمة تحقق لتأسيس مصنع',
      titleEn: 'Factory launch checklist',
      summaryAr: 'خطوات أساسية من دراسة الجدوى حتى أول دفعة إنتاج.',
      summaryEn: 'Essential steps from feasibility study to first production batch.',
      bodyJson: { items: ['دراسة الجدوى', 'تراخيص صناعية', 'اختيار الموقع', 'تجهيز خط الإنتاج'] },
      published: true,
      sortOrder: 1,
      createdAt: now,
    },
    {
      id: stableUuid(901),
      slug: 'private-label-basics',
      category: 'علامة خاصة',
      titleAr: 'أساسيات العلامة الخاصة',
      titleEn: 'Private label basics',
      summaryAr: 'كيف تختار مصنعًا وتحدد الحد الأدنى وتصميم العبوة.',
      summaryEn: 'How to pick a factory, set MOQ, and design packaging.',
      bodyJson: { items: ['اختيار المصنع', 'تحديد الحد الأدنى', 'تصميم العبوة', 'اعتماد العينة'] },
      published: true,
      sortOrder: 2,
      createdAt: now,
    },
    {
      id: stableUuid(902),
      slug: 'costing-basics',
      category: 'مالية',
      titleAr: 'تقدير تكلفة التصنيع',
      titleEn: 'Manufacturing cost estimation',
      summaryAr: 'عناصر التكلفة الرئيسية وكيفية بناء ميزانية أولية.',
      summaryEn: 'Main cost drivers and how to build a starting budget.',
      bodyJson: { items: ['المواد الخام', 'العمالة', 'الشحن', 'التراخيص'] },
      published: true,
      sortOrder: 3,
      createdAt: now,
    },
  ];
  const observatory: ApiMarketObservatoryEntry[] = [
    {
      id: stableUuid(950),
      industryCode: 'home',
      region: 'السعودية',
      periodLabel: '2026-Q1',
      avgLeadTimeDays: 24,
      avgMoq: 500,
      priceIndex: 102.4,
      demandChangePct: 3.2,
      summaryAr: 'نمو ثابت في الطلب على الأثاث المنزلي القابل للتخصيص.',
      summaryEn: 'Steady growth in demand for customizable home furniture.',
      sourceNote: 'بيانات منصة سفير التجميعية',
      publishedAt: now,
    },
    {
      id: stableUuid(951),
      industryCode: 'packaging',
      region: 'الإمارات',
      periodLabel: '2026-Q1',
      avgLeadTimeDays: 18,
      avgMoq: 2000,
      priceIndex: 98.7,
      demandChangePct: -1.4,
      summaryAr: 'استقرار الأسعار مع ضغط على حدود الطلب الأدنى.',
      summaryEn: 'Stable pricing with pressure on minimum order quantities.',
      sourceNote: 'بيانات منصة سفير التجميعية',
      publishedAt: now,
    },
    {
      id: stableUuid(952),
      industryCode: 'textiles',
      region: 'الأردن',
      periodLabel: '2026-Q1',
      avgLeadTimeDays: 30,
      avgMoq: 1000,
      priceIndex: 105.1,
      demandChangePct: 6.8,
      summaryAr: 'ارتفاع الطلب على الملابس الجاهزة ذات العلامة الخاصة.',
      summaryEn: 'Higher demand for private-label apparel.',
      sourceNote: 'بيانات منصة سفير التجميعية',
      publishedAt: now,
    },
  ];
  const wholesaleProducts: ApiWholesaleProduct[] = suppliers.slice(0, 2).map((supplier, index) => {
    const productId = stableUuid(970 + index);
    const basePrice = 12000 + index * 4500;
    return {
      id: productId,
      supplierOrgId: supplier.id,
      industryId: industries[index % industries.length].id,
      sku: `WS-${100 + index}`,
      title: index === 0 ? 'قميص قطني بكمية جملة' : 'علب تغليف مخصصة',
      description: 'منتج متاح لطلبات الجملة بأسعار متدرجة حسب الكمية.',
      category: index === 0 ? 'ملابس' : 'تغليف',
      status: 'ACTIVE',
      source: 'CATALOG',
      priceCents: String(basePrice),
      currency: 'SAR',
      minOrderQuantity: 100,
      unit: index === 0 ? 'قطعة' : 'علبة',
      wholesaleEnabled: true,
      leadTimeDays: 14 + index * 5,
      certifications: [],
      customizationNotes: null,
      createdAt: now,
      updatedAt: now,
      supplierOrg: {
        id: supplier.id,
        displayName: supplier.displayName,
        legalName: supplier.legalName,
        countryCode: supplier.countryCode,
        supplierProfile: null,
      },
      industry: { id: industries[index % industries.length].id, code: industries[index % industries.length].code, nameAr: industries[index % industries.length].nameAr },
      media: [],
      wholesalePriceTiers: [
        { id: stableUuid(980 + index * 2), productId, minQuantity: 100, maxQuantity: 499, unitPriceCents: String(basePrice), currency: 'SAR' },
        { id: stableUuid(981 + index * 2), productId, minQuantity: 500, maxQuantity: null, unitPriceCents: String(Math.round(basePrice * 0.85)), currency: 'SAR' },
      ],
    };
  });

  const manufacturingProjectId = stableUuid(990);
  const qualityInspections: ApiQualityInspection[] = [
    {
      id: stableUuid(995),
      organizationId: suppliers[0].id,
      factoryId: factoriesWithCounts[0]?.id ?? null,
      purchaseOrderId: poId,
      manufacturingProjectId,
      businessOrderId: null,
      inspectorAccountId: null,
      kind: 'PRE_SHIPMENT',
      status: 'REQUESTED',
      checklistResults: null,
      defectRate: null,
      score: null,
      reportObjectKey: null,
      notes: 'فحص العينة قبل بدء الإنتاج الكمي.',
      scheduledAt: now,
      completedAt: null,
      createdAt: now,
      updatedAt: now,
      organization: { id: suppliers[0].id, displayName: suppliers[0].displayName, countryCode: suppliers[0].countryCode },
      factory: factoriesWithCounts[0]
        ? { id: factoriesWithCounts[0].id, name: factoriesWithCounts[0].name, slug: factoriesWithCounts[0].slug }
        : null,
      manufacturingProject: { id: manufacturingProjectId, title: 'إنتاج سيروم العلامة الخاصة', status: 'SAMPLING' },
      purchaseOrder: { id: poId, status: 'IN_PROGRESS' },
      inspector: null,
    },
  ];
  const manufacturingProjects: ApiManufacturingProject[] = [
    {
      id: manufacturingProjectId,
      buyerOrgId: organization.id,
      supplierOrgId: suppliers[0].id,
      factoryId: factoriesWithCounts[0]?.id ?? null,
      rfqId: closedRfqId,
      purchaseOrderId: poId,
      projectType: 'PRIVATE_LABEL',
      title: 'إنتاج سيروم العلامة الخاصة',
      description: 'تصنيع سيروم عناية بالبشرة بتركيبة مخصصة وتغليف يحمل العلامة التجارية.',
      productCategory: 'العناية بالبشرة',
      targetQuantity: 5000,
      unit: 'عبوة',
      currency: 'SAR',
      targetBudgetCents: '7500000',
      brandingSpecs: { notes: 'شعار العلامة بالألوان الأساسية على العبوة.' },
      packagingSpecs: { notes: 'عبوة زجاجية 50 مل مع علبة كرتونية.' },
      formulationSpecs: null,
      status: 'SAMPLING',
      createdByAccountId: account.id,
      createdAt: now,
      updatedAt: now,
      buyerOrg: { id: organization.id, displayName: organization.displayName, legalName: organization.legalName, countryCode: organization.countryCode },
      supplierOrg: { id: suppliers[0].id, displayName: suppliers[0].displayName, legalName: suppliers[0].legalName, countryCode: suppliers[0].countryCode },
      factory: factoriesWithCounts[0]
        ? {
            id: factoriesWithCounts[0].id,
            name: factoriesWithCounts[0].name,
            slug: factoriesWithCounts[0].slug,
            verificationStatus: factoriesWithCounts[0].verificationStatus,
            countryCode: factoriesWithCounts[0].countryCode,
          }
        : null,
      rfq: { id: closedRfqId, title: rfqs[1].title, status: 'CLOSED' },
      purchaseOrder: { id: poId, status: 'IN_PROGRESS' },
      qualityInspections,
    },
  ];

  const businessOrderItem: ApiBusinessOrderItem = {
    id: stableUuid(800),
    title: wholesaleProducts[0]?.title ?? 'منتج تجريبي',
    sku: wholesaleProducts[0]?.sku ?? null,
    quantity: 100,
    unitPriceCents: '12500',
    totalPriceCents: '1250000',
  };
  const businessOrders: ApiBusinessOrder[] = [
    {
      id: stableUuid(801),
      orderNumber: 'SOQ-DEMO-1001',
      orderType: 'B2B_WHOLESALE',
      status: 'PENDING_PAYMENT',
      buyerOrgId: organization.id,
      sellerOrgId: suppliers[0].id,
      factoryId: factoriesWithCounts[0]?.id ?? null,
      purchaseOrderId: null,
      subtotalCents: '1250000',
      shippingCents: '25000',
      taxCents: '0',
      discountCents: '0',
      totalCents: '1275000',
      currency: 'SAR',
      notes: 'طلب تجريبي لواجهة أوامر الأعمال.',
      createdAt: now,
      updatedAt: now,
      buyerOrg: { id: organization.id, displayName: organization.displayName, countryCode: organization.countryCode },
      sellerOrg: { id: suppliers[0].id, displayName: suppliers[0].displayName, countryCode: suppliers[0].countryCode },
      factory: factoriesWithCounts[0]
        ? { id: factoriesWithCounts[0].id, name: factoriesWithCounts[0].name, slug: factoriesWithCounts[0].slug }
        : null,
      items: [businessOrderItem],
      paymentTransactions: [],
      shipments: [],
    },
  ];
  const payments: ApiPaymentTransaction[] = [];
  const logisticsProviders: ApiLogisticsProvider[] = [
    {
      id: stableUuid(810),
      name: 'نجم الخليج للشحن',
      nameEn: 'Gulf Star Logistics',
      modes: ['SEA', 'AIR'],
      regions: ['SA', 'AE', 'EG'],
      customsClearance: true,
      trackingWebhookSupported: true,
      contactEmail: 'ops@gulfstar.example',
      organization: null,
    },
  ];
  const financialServiceId = stableUuid(820);
  const financialServices: ApiFinancialService[] = [
    {
      id: financialServiceId,
      providerName: 'تمويل المنشآت',
      providerNameEn: 'Enterprise Finance',
      serviceType: 'INVOICE_FINANCING',
      titleAr: 'تمويل فواتير المشتريات',
      titleEn: 'Purchase invoice financing',
      descriptionAr: 'تمويل فواتير الموردين المعتمدين بحدود مرنة ودورة مراجعة سريعة.',
      descriptionEn: 'Finance approved supplier invoices with flexible limits.',
      minAmountCents: '1000000',
      maxAmountCents: '50000000',
      currency: 'SAR',
      termsSummary: 'سداد خلال 60 يوماً مع رسوم إدارة.',
      active: true,
      isSandbox: true,
    },
  ];
  const financialRequests: ApiFinancialServiceRequest[] = [
    {
      id: stableUuid(821),
      serviceId: financialServiceId,
      organizationId: organization.id,
      requestedAmountCents: '2500000',
      currency: 'SAR',
      purpose: 'تمويل دفعة مورد للمواد الخام.',
      status: 'SUBMITTED',
      reviewerNotes: null,
      createdAt: now,
      service: financialServices[0],
      organization: { id: organization.id, displayName: organization.displayName },
      requester: { id: account.id, fullName: account.fullName },
    },
  ];
  const loyalty: ApiLoyaltyAccount = {
    id: stableUuid(830),
    pointsBalance: 1200,
    lifetimePoints: 3200,
    tier: 'SILVER',
    transactions: [
      { id: stableUuid(831), type: 'EARNED', points: 500, reason: 'إتمام أمر عمل', createdAt: now },
      { id: stableUuid(832), type: 'REDEEMED', points: -200, reason: 'استبدال نقاط', createdAt: now },
    ],
  };

  return {
    version: 1,
    industries,
    schemaVersions,
    suppliers,
    rfqs,
    quotes,
    invitations,
    purchaseOrders,
    notifications,
    factories: factoriesWithCounts,
    certificates,
    reviews: [],
    entrepreneurResources,
    entrepreneurPlans: [],
    observatory,
    wholesaleProducts,
    wholesaleAccounts: [],
    manufacturingProjects,
    qualityInspections,
    businessOrders,
    payments,
    logisticsProviders,
    financialServices,
    financialRequests,
    loyalty,
    aiConversations: [],
  };
}

async function readWorkspace(account: WorkspaceAccount): Promise<Workspace> {
  const raw = await AsyncStorage.getItem(storageKey(account));
  if (raw) {
    try {
      const value = JSON.parse(raw) as Workspace;
      if (value.version === 1 && Array.isArray(value.rfqs) && Array.isArray(value.notifications)) {
        if (!Array.isArray(value.factories) || !Array.isArray(value.certificates)
          || !Array.isArray(value.reviews) || !Array.isArray(value.entrepreneurResources)
          || !Array.isArray(value.entrepreneurPlans) || !Array.isArray(value.observatory)
          || !Array.isArray(value.wholesaleProducts) || !Array.isArray(value.wholesaleAccounts)
          || !Array.isArray(value.manufacturingProjects) || !Array.isArray(value.qualityInspections)
          || !Array.isArray(value.businessOrders) || !Array.isArray(value.payments)
          || !Array.isArray(value.logisticsProviders) || !Array.isArray(value.financialServices)
          || !Array.isArray(value.financialRequests) || !value.loyalty
          || !Array.isArray(value.aiConversations)) {
          const seeded = createSeedWorkspace(account);
          value.factories = Array.isArray(value.factories) ? value.factories : seeded.factories;
          value.certificates = Array.isArray(value.certificates) ? value.certificates : seeded.certificates;
          value.reviews = Array.isArray(value.reviews) ? value.reviews : [];
          value.entrepreneurResources = Array.isArray(value.entrepreneurResources) ? value.entrepreneurResources : seeded.entrepreneurResources;
          value.entrepreneurPlans = Array.isArray(value.entrepreneurPlans) ? value.entrepreneurPlans : [];
          value.observatory = Array.isArray(value.observatory) ? value.observatory : seeded.observatory;
          value.wholesaleProducts = Array.isArray(value.wholesaleProducts) ? value.wholesaleProducts : seeded.wholesaleProducts;
          value.wholesaleAccounts = Array.isArray(value.wholesaleAccounts) ? value.wholesaleAccounts : [];
          value.manufacturingProjects = Array.isArray(value.manufacturingProjects) ? value.manufacturingProjects : seeded.manufacturingProjects;
          value.qualityInspections = Array.isArray(value.qualityInspections) ? value.qualityInspections : seeded.qualityInspections;
          value.businessOrders = Array.isArray(value.businessOrders) ? value.businessOrders : seeded.businessOrders;
          value.payments = Array.isArray(value.payments) ? value.payments : [];
          value.logisticsProviders = Array.isArray(value.logisticsProviders) ? value.logisticsProviders : seeded.logisticsProviders;
          value.financialServices = Array.isArray(value.financialServices) ? value.financialServices : seeded.financialServices;
          value.financialRequests = Array.isArray(value.financialRequests) ? value.financialRequests : seeded.financialRequests;
          value.loyalty = value.loyalty ? value.loyalty : seeded.loyalty;
          value.aiConversations = Array.isArray(value.aiConversations) ? value.aiConversations : [];
          await AsyncStorage.setItem(storageKey(account), JSON.stringify(value));
        }
        return value;
      }
    } catch {
      void 0;
    }
  }
  const seeded = createSeedWorkspace(account);
  await AsyncStorage.setItem(storageKey(account), JSON.stringify(seeded));
  return seeded;
}

async function writeWorkspace(workspace: Workspace, account: WorkspaceAccount) {
  await AsyncStorage.setItem(storageKey(account), JSON.stringify(workspace));
}

function stringValue(body: Body, key: string, fallback = '') {
  const value = body[key];
  return typeof value === 'string' ? value : fallback;
}

function numberValue(body: Body, key: string, fallback = 0) {
  const value = body[key];
  const parsed = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function arrayValue(body: Body, key: string): unknown[] {
  const value = body[key];
  return Array.isArray(value) ? value : [];
}

function recordValue(value: unknown): Body {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as Body : {};
}

function notify(workspace: Workspace, notification: Omit<ApiNotification, 'id' | 'createdAt' | 'read'>) {
  workspace.notifications.unshift({
    ...notification,
    id: makeId(),
    createdAt: nowIso(),
    read: false,
  });
}

function decorateRfq(workspace: Workspace, rfq: ApiRfq): ApiRfq {
  const invitations = workspace.invitations.filter((item) => item.rfqId === rfq.id);
  const quotes = workspace.quotes.filter((item) => item.rfqId === rfq.id);
  return {
    ...rfq,
    invitations,
    quotes: quotes.map((quote) => ({
      id: quote.id,
      rfqId: quote.rfqId,
      supplierOrgId: quote.supplierOrgId,
      revision: quote.revision,
      status: quote.status,
      currency: quote.currency,
      leadTimeDays: quote.leadTimeDays,
      submittedAt: quote.submittedAt,
      supplierOrg: quote.supplierOrg,
    })),
    _count: { invitations: invitations.length, quotes: quotes.length },
  };
}

function decorateOrder(workspace: Workspace, order: ApiPurchaseOrder): ApiPurchaseOrder {
  return {
    ...order,
    samples: workspace.purchaseOrders.find((item) => item.id === order.id)?.samples ?? [],
    milestones: workspace.purchaseOrders.find((item) => item.id === order.id)?.milestones ?? [],
    evidenceFiles: workspace.purchaseOrders.find((item) => item.id === order.id)?.evidenceFiles ?? [],
  };
}

function routeMatch(path: string, pattern: RegExp) {
  const match = path.match(pattern);
  return match?.[1] ?? null;
}

function summarizeReviews(reviews: ApiReview[]) {
  const count = reviews.length;
  const total = reviews.reduce((sum, review) => sum + review.rating, 0);
  const distribution = [1, 2, 3, 4, 5].reduce<Record<string, number>>((acc, rating) => {
    acc[String(rating)] = reviews.filter((review) => review.rating === rating).length;
    return acc;
  }, {});
  return {
    average: count === 0 ? 0 : Math.round((total / count) * 100) / 100,
    count,
    distribution,
  };
}

function demoVerificationKind(account: WorkspaceAccount): VerificationKind {
  const kind = (account as WorkspaceAccount & { registrationKind?: unknown }).registrationKind;
  return VERIFICATION_KINDS.includes(kind as VerificationKind)
    ? (kind as VerificationKind)
    : 'TRADING_COMPANY';
}

function formatDemoVerification(verification: LocalVerification): LocalVerification {
  const schema = VERIFICATION_SCHEMAS[verification.kind];
  const requirements = getMissingRequirements(
    verification.kind,
    verification.data,
    verification.documents.map((doc) => doc.kind),
  );
  return {
    ...verification,
    schema,
    requirements,
    documentsComplete: requirements.documents.length === 0,
  };
}

async function handleGet(account: WorkspaceAccount, path: string, organization: ApiOrganization) {
  const workspace = await readWorkspace(account);

  if (path === '/api/verification') {
    const kind = demoVerificationKind(account);
    const verification = workspace.verification
      ? formatDemoVerification(workspace.verification)
      : null;
    return {
      kind,
      schema: VERIFICATION_SCHEMAS[kind],
      organization: {
        id: organization.id,
        legalName: organization.legalName,
        displayName: organization.displayName,
        countryCode: organization.countryCode,
      },
      verification,
      storageConfigured: false,
      requireDocuments: false,
      documentMimeTypes: VERIFICATION_DOCUMENT_MIME_TYPES,
    };
  }

  if (path === '/api/admin/verifications') {
    const items = workspace.verification ? [formatDemoVerification(workspace.verification)] : [];
    return { total: items.length, verifications: items };
  }
  if (path === '/api/industries') return { industries: workspace.industries };
  if (path === '/api/suppliers') return { suppliers: workspace.suppliers };
  if (path === '/api/rfqs') {
    return { rfqs: workspace.rfqs.map((rfq) => decorateRfq(workspace, rfq)) };
  }
  if (path === '/api/purchase-orders') {
    return { purchaseOrders: workspace.purchaseOrders.map((order) => decorateOrder(workspace, order)) };
  }
  if (path === '/api/notifications') {
    return {
      notifications: workspace.notifications,
      unreadCount: workspace.notifications.filter((item) => !item.read).length,
    };
  }
  if (path === '/api/supplier-invitations') {
    return {
      invitations: workspace.invitations
        .filter((invitation) => invitation.supplierOrgId === organization.id)
        .map((invitation) => ({
          ...invitation,
          rfq: workspace.rfqs.find((rfq) => rfq.id === invitation.rfqId) ?? null,
        })),
    };
  }
  if (path === '/api/factories') {
    return { factories: workspace.factories };
  }
  if (path === '/api/factories/mine') {
    return {
      factories: workspace.factories.filter((factory) => factory.organizationId === organization.id),
    };
  }
  if (path === '/api/certificates') {
    return { certificates: workspace.certificates };
  }
  if (path === '/api/admin/factories/verifications') {
    return { verifications: [] };
  }
  if (path === '/api/entrepreneur/resources') {
    return { resources: workspace.entrepreneurResources };
  }
  if (path === '/api/entrepreneur/plans') {
    return { plans: workspace.entrepreneurPlans };
  }
  if (path === '/api/market-observatory') {
    return { entries: workspace.observatory };
  }
  const reviewMatch = path.match(/^\/api\/reviews\/(FACTORY|PRODUCT|ORGANIZATION|LOGISTICS_PROVIDER)\/([^/]+)$/);
  if (reviewMatch) {
    const targetType = reviewMatch[1] as ReviewTargetType;
    const targetId = reviewMatch[2];
    const reviews = workspace.reviews.filter((review) => review.targetType === targetType && review.targetId === targetId);
    return { reviews, summary: summarizeReviews(reviews) };
  }
  const factoryId = routeMatch(path, /^\/api\/factories\/([^/]+)$/);
  if (factoryId) {
    const factory = workspace.factories.find((item) => item.id === factoryId);
    if (!factory) return { factory: null, canManage: false };
    return {
      factory: {
        ...factory,
        documents: factory.documents ?? [],
        verifications: factory.verifications ?? [],
        certificates: workspace.certificates.filter((certificate) => certificate.factoryId === factory.id),
      },
      canManage: factory.organizationId === organization.id,
    };
  }
  const schemaId = routeMatch(path, /^\/api\/schema-versions\/([^/]+)$/);
  if (schemaId) {
    return { version: workspace.schemaVersions.find((item) => item.id === schemaId) ?? null };
  }
  const industryId = routeMatch(path, /^\/api\/industries\/([^/]+)\/schemas$/);
  if (industryId) {
    return { versions: workspace.schemaVersions.filter((item) => item.industryId === industryId) };
  }
  const rfqId = routeMatch(path, /^\/api\/rfqs\/([^/]+)$/);
  if (rfqId) {
    const rfq = workspace.rfqs.find((item) => item.id === rfqId);
    return { rfq: rfq ? decorateRfq(workspace, rfq) : null };
  }
  const quotesRfqId = routeMatch(path, /^\/api\/rfqs\/([^/]+)\/quotes$/);
  if (quotesRfqId) {
    return { quotes: workspace.quotes.filter((quote) => quote.rfqId === quotesRfqId) };
  }
  const invitationsRfqId = routeMatch(path, /^\/api\/rfqs\/([^/]+)\/invitations$/);
  if (invitationsRfqId) {
    return { invitations: workspace.invitations.filter((item) => item.rfqId === invitationsRfqId) };
  }
  const orderId = routeMatch(path, /^\/api\/purchase-orders\/([^/]+)$/);
  if (orderId) {
    const order = workspace.purchaseOrders.find((item) => item.id === orderId);
    return { purchaseOrder: order ? decorateOrder(workspace, order) : null };
  }
  if (path === '/api/wholesale/products') {
    return { products: workspace.wholesaleProducts };
  }
  if (path === '/api/wholesale/account') {
    return { account: workspace.wholesaleAccounts.find((item) => item.organizationId === organization.id) ?? null };
  }
  if (path === '/api/admin/wholesale/accounts') {
    return { accounts: workspace.wholesaleAccounts };
  }
  if (path === '/api/manufacturing/projects') {
    return { projects: workspace.manufacturingProjects };
  }
  const manufacturingProjectId = routeMatch(path, /^\/api\/manufacturing\/projects\/([^/]+)$/);
  if (manufacturingProjectId) {
    const project = workspace.manufacturingProjects.find((item) => item.id === manufacturingProjectId);
    return { project: project ?? null };
  }
  if (path === '/api/quality-inspections' || path === '/api/admin/quality-inspections') {
    return { inspections: workspace.qualityInspections };
  }
  if (path === '/api/business-orders') {
    return { orders: workspace.businessOrders };
  }
  const businessOrderId = routeMatch(path, /^\/api\/business-orders\/([^/]+)$/);
  if (businessOrderId) {
    return { order: workspace.businessOrders.find((item) => item.id === businessOrderId) ?? null };
  }
  if (path === '/api/payments') {
    return { transactions: workspace.payments };
  }
  if (path === '/api/logistics/providers') {
    return { providers: workspace.logisticsProviders };
  }
  if (path === '/api/financial-services') {
    return { services: workspace.financialServices.filter((service) => service.active) };
  }
  if (path === '/api/financial-services/requests' || path === '/api/admin/financial-services/requests') {
    return { requests: workspace.financialRequests };
  }
  if (path === '/api/loyalty') {
    return { loyalty: workspace.loyalty };
  }
  if (path === '/api/ai/status') {
    return { provider: 'platform-fallback', model: 'context-extractive-v1', configured: false };
  }
  if (path === '/api/ai/conversations') {
    return {
      conversations: workspace.aiConversations.map((conversation) => ({
        ...conversation,
        _count: { messages: conversation.messages?.length ?? 0 },
      })),
    };
  }
  const aiConversationId = routeMatch(path, /^\/api\/ai\/conversations\/([^/]+)$/);
  if (aiConversationId) {
    return { conversation: workspace.aiConversations.find((item) => item.id === aiConversationId) ?? null };
  }
  if (path === '/api/ai/recommendations/factories') {
    const recommendations = workspace.factories
      .filter((factory) => factory.verificationStatus !== 'REJECTED')
      .map((factory) => {
        const approved = factory.verificationStatus === 'APPROVED' || factory.verificationStatus === 'AUDITED_SUPPLIER';
        const rating = Number(factory.ratingAvg ?? 0);
        return {
          factory: {
            ...factory,
            capabilities: factory.capabilities ?? [],
            industries: factory.industries ?? [],
            oemAvailable: factory.oemAvailable ?? false,
            odmAvailable: factory.odmAvailable ?? false,
          },
          score: Math.round(30 + (approved ? 30 : 10) + Math.min(10, rating * 2)),
          reasons: approved ? ['مصنع موثّق', 'تقييم مرتفع'] : ['بيانات المنصة'],
        };
      })
      .sort((a, b) => b.score - a.score)
      .slice(0, 5);
    return { recommendations };
  }
  const comparisonRfqId = routeMatch(path, /^\/api\/wholesale\/rfqs\/([^/]+)\/comparison$/);
  if (comparisonRfqId) {
    const rfq = workspace.rfqs.find((item) => item.id === comparisonRfqId);
    if (!rfq) return { rfq: null, quotes: [], lowestTotalCents: null };
    const quotes = workspace.quotes
      .filter((quote) => quote.rfqId === comparisonRfqId)
      .map((quote) => ({
        ...quote,
        totalCents: quote.lines.reduce((sum, line) => sum + Number(line.totalPriceCents ?? 0), 0),
      }))
      .sort((a, b) => a.totalCents - b.totalCents);
    const comparison: ApiWholesaleComparison = {
      rfq: {
        id: rfq.id,
        title: rfq.title,
        quantity: rfq.quantity,
        unit: rfq.unit,
        currency: rfq.currency,
        status: rfq.status,
        buyerOrganization: { id: organization.id, displayName: organization.displayName },
      },
      quotes,
      lowestTotalCents: quotes[0]?.totalCents ?? null,
    };
    return comparison;
  }
  return null;
}

async function handleMutation(account: WorkspaceAccount, path: string, method: string, body: Body, organization: ApiOrganization) {
  const workspace = await readWorkspace(account);
  if (path === '/api/rfqs' && method === 'POST') {
    const now = nowIso();
    const rfq: ApiRfq = {
      id: makeId(),
      buyerOrgId: organization.id,
      industryId: stringValue(body, 'industryId'),
      schemaVersionId: stringValue(body, 'schemaVersionId'),
      status: 'DRAFT',
      title: stringValue(body, 'title', 'طلب توريد جديد'),
      quantity: numberValue(body, 'quantity', 1),
      unit: stringValue(body, 'unit', 'قطعة'),
      currency: stringValue(body, 'currency', 'SAR').toUpperCase(),
      destination: stringValue(body, 'destination'),
      targetDate: stringValue(body, 'targetDate') || null,
      requirements: recordValue(body.requirements),
      publishedAt: null,
      createdAt: now,
      updatedAt: now,
      buyerOrganization: organization,
      industry: workspace.industries.find((item) => item.id === stringValue(body, 'industryId')) ?? null,
      schemaVersion: workspace.schemaVersions.find((item) => item.id === stringValue(body, 'schemaVersionId')) ?? null,
      _count: { invitations: 0, quotes: 0 },
    };
    workspace.rfqs.unshift(rfq);
    notify(workspace, {
      title: 'تم حفظ مسودة الطلب',
      body: `أُنشئت مسودة ${rfq.title} ويمكنك تعديلها قبل النشر.`,
      href: `/rfq/${rfq.id}`,
      kind: 'rfq',
    });
    await writeWorkspace(workspace, account);
    return { rfq };
  }

  const editId = routeMatch(path, /^\/api\/rfqs\/([^/]+)$/);
  if (editId && method === 'PATCH') {
    const rfq = workspace.rfqs.find((item) => item.id === editId);
    if (!rfq) return { rfq: null };
    const nextTitle = stringValue(body, 'title', rfq.title);
    Object.assign(rfq, {
      industryId: stringValue(body, 'industryId', rfq.industryId),
      schemaVersionId: stringValue(body, 'schemaVersionId', rfq.schemaVersionId),
      title: nextTitle,
      quantity: numberValue(body, 'quantity', rfq.quantity),
      unit: stringValue(body, 'unit', rfq.unit),
      currency: stringValue(body, 'currency', rfq.currency).toUpperCase(),
      destination: stringValue(body, 'destination', rfq.destination),
      targetDate: stringValue(body, 'targetDate') || null,
      requirements: body.requirements ? recordValue(body.requirements) : rfq.requirements,
      industry: workspace.industries.find((item) => item.id === rfq.industryId) ?? null,
      schemaVersion: workspace.schemaVersions.find((item) => item.id === rfq.schemaVersionId) ?? null,
      updatedAt: nowIso(),
    });
    await writeWorkspace(workspace, account);
    return { rfq: decorateRfq(workspace, rfq) };
  }

  const statusId = routeMatch(path, /^\/api\/rfqs\/([^/]+)\/status$/);
  if (statusId && method === 'POST') {
    const rfq = workspace.rfqs.find((item) => item.id === statusId);
    if (!rfq) return { rfq: null };
    const status = stringValue(body, 'status') as ApiRfq['status'];
    rfq.status = status;
    rfq.updatedAt = nowIso();
    if (status === 'PUBLISHED') rfq.publishedAt = nowIso();
    if (status === 'CLOSED') rfq.updatedAt = nowIso();
    notify(workspace, {
      title: status === 'PUBLISHED' ? 'تم نشر طلب التوريد' : 'تم تحديث حالة الطلب',
      body: `${rfq.title} · ${status === 'PUBLISHED' ? 'أصبح متاحًا لاستقبال العروض' : status}`,
      href: `/rfq/${rfq.id}`,
      kind: 'rfq',
    });
    await writeWorkspace(workspace, account);
    return { rfq: decorateRfq(workspace, rfq) };
  }

  const inviteId = routeMatch(path, /^\/api\/rfqs\/([^/]+)\/invitations$/);
  if (inviteId && method === 'POST') {
    const rfq = workspace.rfqs.find((item) => item.id === inviteId);
    if (!rfq) return { invited: 0 };
    const ids = arrayValue(body, 'supplierOrgIds').map(String);
    for (const supplierOrgId of ids) {
      if (workspace.invitations.some((item) => item.rfqId === rfq.id && item.supplierOrgId === supplierOrgId)) continue;
      workspace.invitations.unshift({
        id: makeId(),
        rfqId: rfq.id,
        supplierOrgId,
        status: 'PENDING',
        sentAt: nowIso(),
        respondedAt: null,
        supplierOrg: workspace.suppliers.find((item) => item.id === supplierOrgId)
          ? {
              id: supplierOrgId,
              displayName: workspace.suppliers.find((item) => item.id === supplierOrgId)!.displayName,
              legalName: workspace.suppliers.find((item) => item.id === supplierOrgId)!.legalName,
              countryCode: workspace.suppliers.find((item) => item.id === supplierOrgId)!.countryCode,
            }
          : null,
        rfq,
      });
    }
    notify(workspace, {
      title: 'تم إرسال الدعوات',
      body: `أُرسلت ${ids.length} دعوة لطلب ${rfq.title}.`,
      href: `/rfq/${rfq.id}`,
      kind: 'invitation',
    });
    await writeWorkspace(workspace, account);
    return { invited: ids.length };
  }

  if (path === '/api/quotes' && method === 'POST') {
    const now = nowIso();
    const rfqId = stringValue(body, 'rfqId');
    const supplierOrgId = stringValue(body, 'supplierOrgId');
    const lines = arrayValue(body, 'lines').map((raw) => {
      const line = recordValue(raw);
      const quantity = numberValue(line, 'quantity', 1);
      const unitPriceCents = numberValue(line, 'unitPriceCents', 0);
      return {
        id: makeId(),
        quoteId: '',
        name: stringValue(line, 'name', 'بند'),
        quantity,
        unitPriceCents: String(unitPriceCents),
        totalPriceCents: String(unitPriceCents * quantity),
      };
    });
    const quote: ApiQuote = {
      id: makeId(),
      rfqId,
      supplierOrgId,
      revision: numberValue(body, 'revision', 1),
      status: 'SUBMITTED',
      currency: stringValue(body, 'currency', 'SAR').toUpperCase(),
      leadTimeDays: numberValue(body, 'leadTimeDays', 1),
      submittedAt: now,
      supplierOrg: workspace.suppliers.find((item) => item.id === supplierOrgId)
        ? {
            id: supplierOrgId,
            displayName: workspace.suppliers.find((item) => item.id === supplierOrgId)!.displayName,
            legalName: workspace.suppliers.find((item) => item.id === supplierOrgId)!.legalName,
          }
        : null,
      notes: stringValue(body, 'notes') || null,
      validUntil: stringValue(body, 'validUntil', now),
      createdAt: now,
      lines: lines.map((line) => ({ ...line, quoteId: '' })),
      rfq: workspace.rfqs.find((item) => item.id === rfqId)
        ? {
            id: rfqId,
            title: workspace.rfqs.find((item) => item.id === rfqId)!.title,
            buyerOrgId: workspace.rfqs.find((item) => item.id === rfqId)!.buyerOrgId,
            status: workspace.rfqs.find((item) => item.id === rfqId)!.status,
          }
        : undefined,
    };
    quote.lines = quote.lines.map((line) => ({ ...line, quoteId: quote.id }));
    workspace.quotes.unshift(quote);
    const invitation = workspace.invitations.find((item) => item.rfqId === rfqId && item.supplierOrgId === supplierOrgId);
    if (invitation) {
      invitation.status = 'ACCEPTED';
      invitation.respondedAt = now;
    }
    notify(workspace, {
      title: 'تم تقديم العرض',
      body: `وصل عرض جديد بمراجعة ${quote.revision} لطلب ${quote.rfq?.title ?? ''}.`,
      href: `/rfq/${rfqId}`,
      kind: 'quote',
    });
    await writeWorkspace(workspace, account);
    return { quote };
  }

  const awardId = routeMatch(path, /^\/api\/rfqs\/([^/]+)\/award$/);
  if (awardId && method === 'POST') {
    const rfq = workspace.rfqs.find((item) => item.id === awardId);
    const quote = workspace.quotes.find((item) => item.id === stringValue(body, 'quoteId'));
    if (!rfq || !quote) return { purchaseOrder: null };
    const now = nowIso();
    const purchaseOrder: ApiPurchaseOrder = {
      id: makeId(),
      rfqId: rfq.id,
      quoteId: quote.id,
      buyerOrgId: rfq.buyerOrgId,
      supplierOrgId: quote.supplierOrgId,
      status: 'ACTIVE',
      agreedTermsSnapshot: {
        title: rfq.title,
        quantity: rfq.quantity,
        unit: rfq.unit,
        currency: rfq.currency,
        requirements: rfq.requirements,
        quote: {
          revision: quote.revision,
          leadTimeDays: quote.leadTimeDays,
          notes: quote.notes,
          lines: quote.lines,
        },
      },
      createdAt: now,
      updatedAt: now,
      buyerOrganization: { id: rfq.buyerOrgId, displayName: rfq.buyerOrganization?.displayName ?? '' },
      supplierOrg: { id: quote.supplierOrgId, displayName: quote.supplierOrg?.displayName ?? '' },
      rfq: { id: rfq.id, title: rfq.title, quantity: rfq.quantity, unit: rfq.unit },
      quote: { id: quote.id, revision: quote.revision, leadTimeDays: quote.leadTimeDays },
      samples: [],
      milestones: [],
      evidenceFiles: [],
    };
    workspace.purchaseOrders.unshift(purchaseOrder);
    rfq.status = 'CLOSED';
    rfq.updatedAt = now;
    quote.status = 'AWARDED';
    for (const item of workspace.quotes) {
      if (item.rfqId === rfq.id && item.id !== quote.id) item.status = 'LOST';
    }
    notify(workspace, {
      title: 'تم ترسية العرض',
      body: `أُنشئ أمر الشراء ${purchaseOrder.id.slice(0, 8)} لطلب ${rfq.title}.`,
      href: `/orders/${purchaseOrder.id}`,
      kind: 'order',
    });
    await writeWorkspace(workspace, account);
    return { purchaseOrder };
  }

  const sampleOrderId = routeMatch(path, /^\/api\/purchase-orders\/([^/]+)\/samples$/);
  if (sampleOrderId && method === 'POST') {
    const order = workspace.purchaseOrders.find((item) => item.id === sampleOrderId);
    if (!order) return { sample: null };
    const sample: ApiSample = {
      id: makeId(),
      purchaseOrderId: order.id,
      version: numberValue(body, 'version', (order.samples?.length ?? 0) + 1),
      status: 'REQUESTED',
      notes: stringValue(body, 'notes') || null,
      shippedAt: null,
      receivedAt: null,
      decidedAt: null,
      createdAt: nowIso(),
    };
    order.samples = [sample, ...(order.samples ?? [])];
    await writeWorkspace(workspace, account);
    return { sample };
  }

  const sampleStatusId = routeMatch(path, /^\/api\/samples\/([^/]+)\/status$/);
  if (sampleStatusId && method === 'POST') {
    for (const order of workspace.purchaseOrders) {
      const sample = order.samples?.find((item) => item.id === sampleStatusId);
      if (!sample) continue;
      sample.status = stringValue(body, 'status', sample.status);
      if (sample.status === 'SHIPPED') sample.shippedAt = stringValue(body, 'shippedAt', nowIso());
      if (sample.status === 'RECEIVED') sample.receivedAt = stringValue(body, 'receivedAt', nowIso());
      if (sample.status === 'APPROVED' || sample.status === 'REJECTED') sample.decidedAt = nowIso();
      if (stringValue(body, 'notes')) sample.notes = stringValue(body, 'notes');
      notify(workspace, {
        title: 'تحديث حالة العينة',
        body: `أصبحت العينة ${sample.version} ${sample.status}.`,
        href: `/orders/${order.id}`,
        kind: 'sample',
      });
      await writeWorkspace(workspace, account);
      return { sample };
    }
    return { sample: null };
  }

  const milestoneOrderId = routeMatch(path, /^\/api\/purchase-orders\/([^/]+)\/milestones$/);
  if (milestoneOrderId && method === 'POST') {
    const order = workspace.purchaseOrders.find((item) => item.id === milestoneOrderId);
    if (!order) return { milestone: null };
    const milestone: ApiMilestone = {
      id: makeId(),
      purchaseOrderId: order.id,
      code: stringValue(body, 'code', 'مرحلة جديدة'),
      sequence: numberValue(body, 'sequence', (order.milestones?.length ?? 0) + 1),
      status: 'PENDING',
      plannedAt: stringValue(body, 'plannedAt') || null,
      completedAt: null,
      note: stringValue(body, 'note') || null,
    };
    order.milestones = [...(order.milestones ?? []), milestone];
    await writeWorkspace(workspace, account);
    return { milestone };
  }

  const milestoneStatusId = routeMatch(path, /^\/api\/milestones\/([^/]+)\/status$/);
  if (milestoneStatusId && method === 'POST') {
    for (const order of workspace.purchaseOrders) {
      const milestone = order.milestones?.find((item) => item.id === milestoneStatusId);
      if (!milestone) continue;
      milestone.status = stringValue(body, 'status', milestone.status) as ApiMilestone['status'];
      if (milestone.status === 'DONE') milestone.completedAt = nowIso();
      if (stringValue(body, 'note')) milestone.note = stringValue(body, 'note');
      notify(workspace, {
        title: 'تحديث مرحلة الإنتاج',
        body: `${milestone.code} · ${milestone.status}`,
        href: `/orders/${order.id}`,
        kind: 'order',
      });
      await writeWorkspace(workspace, account);
      return { milestone };
    }
    return { milestone: null };
  }

  if (path === '/api/verification/draft' && method === 'PUT') {
    const data = (body.data && typeof body.data === 'object' ? body.data : {}) as VerificationData;
    const kind = workspace.verification?.kind ?? demoVerificationKind(account);
    const now = nowIso();
    const base = workspace.verification;
    const status: VerificationStatus =
      base?.status === 'REJECTED' ? 'DRAFT' : base?.status ?? 'DRAFT';
    const verification: LocalVerification = {
      id: base?.id ?? makeId(),
      organizationId: stringValue(body, 'organizationId', organization.id),
      accountId: account.id,
      kind,
      status,
      data,
      completeness: computeVerificationCompleteness(
        kind,
        data,
        base?.documents.map((doc) => doc.kind) ?? [],
      ),
      submittedAt: base?.submittedAt ?? null,
      reviewedAt: null,
      reviewerAccountId: null,
      decisionNotes: null,
      createdAt: base?.createdAt ?? now,
      updatedAt: now,
      documents: base?.documents ?? [],
    };
    workspace.verification = verification;
    await writeWorkspace(workspace, account);
    return { verification: formatDemoVerification(verification) };
  }

  if (path === '/api/verification/submit' && method === 'POST') {
    const data = (body.data && typeof body.data === 'object' ? body.data : {}) as VerificationData;
    const kind = workspace.verification?.kind ?? demoVerificationKind(account);
    const now = nowIso();
    const base = workspace.verification;
    const verification: LocalVerification = {
      id: base?.id ?? makeId(),
      organizationId: stringValue(body, 'organizationId', organization.id),
      accountId: account.id,
      kind,
      status: 'SUBMITTED',
      data,
      completeness: computeVerificationCompleteness(
        kind,
        data,
        base?.documents.map((doc) => doc.kind) ?? [],
      ),
      submittedAt: now,
      reviewedAt: null,
      reviewerAccountId: null,
      decisionNotes: null,
      createdAt: base?.createdAt ?? now,
      updatedAt: now,
      documents: base?.documents ?? [],
    };
    workspace.verification = verification;
    await writeWorkspace(workspace, account);
    return {
      verification: formatDemoVerification(verification),
      missingDocuments: getMissingRequirements(
        kind,
        data,
        verification.documents.map((doc) => doc.kind),
      ).documents,
    };
  }

  if (path === '/api/verification/documents' && method === 'POST') {
    const base = workspace.verification;
    const kind = base?.kind ?? demoVerificationKind(account);
    const now = nowIso();
    const document = {
      id: makeId(),
      kind: stringValue(body, 'kind', 'OTHER'),
      title: stringValue(body, 'title', 'document.pdf'),
      objectKey: stringValue(body, 'objectKey', `${organization.id}/account-verification/${makeId()}`),
      checksum: stringValue(body, 'checksum', 'sha256:demo'),
      mimeType: stringValue(body, 'mimeType', 'application/pdf'),
      sizeBytes: numberValue(body, 'sizeBytes', 1),
      status: 'PENDING' as const,
      createdAt: now,
    };
    const documents = [
      ...(base?.documents ?? []).filter((item) => item.kind !== document.kind),
      document,
    ];
    const verification: LocalVerification = {
      id: base?.id ?? makeId(),
      organizationId: stringValue(body, 'organizationId', organization.id),
      accountId: account.id,
      kind,
      status: base?.status ?? 'DRAFT',
      data: base?.data ?? {},
      completeness: computeVerificationCompleteness(kind, base?.data ?? {}, documents.map((item) => item.kind)),
      submittedAt: base?.submittedAt ?? null,
      reviewedAt: base?.reviewedAt ?? null,
      reviewerAccountId: base?.reviewerAccountId ?? null,
      decisionNotes: base?.decisionNotes ?? null,
      createdAt: base?.createdAt ?? now,
      updatedAt: now,
      documents,
    };
    workspace.verification = verification;
    await writeWorkspace(workspace, account);
    return { document, verification: formatDemoVerification(verification) };
  }

  const verificationDocId = routeMatch(path, /^\/api\/verification\/documents\/([^/]+)$/);
  if (verificationDocId && method === 'DELETE' && workspace.verification) {
    const documents = workspace.verification.documents.filter((item) => item.id !== verificationDocId);
    const verification: LocalVerification = {
      ...workspace.verification,
      documents,
      completeness: computeVerificationCompleteness(
        workspace.verification.kind,
        workspace.verification.data,
        documents.map((item) => item.kind),
      ),
      updatedAt: nowIso(),
    };
    workspace.verification = verification;
    await writeWorkspace(workspace, account);
    return { removed: true, verification: formatDemoVerification(verification) };
  }

  const adminVerificationId = routeMatch(path, /^\/api\/admin\/verifications\/([^/]+)$/);
  if (adminVerificationId && method === 'PATCH' && workspace.verification?.id === adminVerificationId) {
    const status = stringValue(body, 'status', workspace.verification.status) as VerificationStatus;
    const verification: LocalVerification = {
      ...workspace.verification,
      status,
      decisionNotes: typeof body.decisionNotes === 'string' ? body.decisionNotes : null,
      reviewedAt: nowIso(),
      reviewerAccountId: account.id,
      updatedAt: nowIso(),
    };
    workspace.verification = verification;
    await writeWorkspace(workspace, account);
    return { verification: formatDemoVerification(verification) };
  }

  if (path === '/api/uploads/presign' && method === 'POST') {
    const purpose = stringValue(body, 'purpose', 'evidence');
    const fileName = stringValue(body, 'fileName', 'evidence.bin').replaceAll(/[^\w.\-]+/g, '-');
    return {
      upload: {
        objectKey: `${organization.id}/${purpose}/${makeId()}-${fileName}`,
        uploadUrl: '',
        method: 'PUT',
        headers: {},
        expiresAt: nowIso(),
      },
      storage: 'local',
    };
  }

  if (path === '/api/evidence' && method === 'POST') {
    const orderId = stringValue(body, 'purchaseOrderId') || null;
    const order = workspace.purchaseOrders.find((item) => item.id === orderId);
    if (!order) return { evidence: null };
    const rawObjectKey = stringValue(body, 'objectKey', 'evidence.txt');
    const evidence: ApiEvidence = {
      id: makeId(),
      purchaseOrderId: orderId,
      milestoneId: stringValue(body, 'milestoneId') || null,
      objectKey: rawObjectKey.startsWith(`${organization.id}/`) ? rawObjectKey : `${organization.id}/${rawObjectKey}`,
      classification: stringValue(body, 'classification', 'أدلة الجودة'),
      scanStatus: 'CLEAN',
      createdAt: nowIso(),
      mimeType: stringValue(body, 'mimeType', 'text/plain'),
      sizeBytes: numberValue(body, 'sizeBytes', 1),
    };
    order.evidenceFiles = [evidence, ...(order.evidenceFiles ?? [])];
    notify(workspace, {
      title: 'تم تسجيل دليل جديد',
      body: `${evidence.classification} · ${evidence.objectKey.split('/').pop()}`,
      href: `/orders/${order.id}`,
      kind: 'order',
    });
    await writeWorkspace(workspace, account);
    return { evidence };
  }

  if (path === '/api/factories' && method === 'POST') {
    const now = nowIso();
    const name = stringValue(body, 'name', 'مصنع جديد');
    const factory: ApiFactory = {
      id: makeId(),
      organizationId: stringValue(body, 'organizationId', organization.id),
      name,
      nameEn: stringValue(body, 'nameEn') || null,
      slug: `factory-${Date.now()}`,
      description: stringValue(body, 'description') || null,
      countryCode: stringValue(body, 'countryCode', 'SA').toUpperCase(),
      city: stringValue(body, 'city') || null,
      address: stringValue(body, 'address') || null,
      latitude: null,
      longitude: null,
      licenseNumber: stringValue(body, 'licenseNumber') || null,
      floorAreaSqm: null,
      productionLines: numberValue(body, 'productionLines', 0) || null,
      rdStaffCount: null,
      workerCount: numberValue(body, 'workerCount', 0) || null,
      annualCapacity: stringValue(body, 'annualCapacity') || null,
      oemAvailable: body.oemAvailable !== false,
      odmAvailable: body.odmAvailable === true,
      privateLabelSupported: body.privateLabelSupported === true,
      minOrderQuantity: numberValue(body, 'minOrderQuantity', 0) || null,
      leadTimeDays: numberValue(body, 'leadTimeDays', 0) || null,
      verificationStatus: 'DRAFT',
      ratingAvg: 0,
      reviewCount: 0,
      capabilities: recordValue(body.capabilities),
      industries: arrayValue(body, 'industries').map(String),
      createdAt: now,
      updatedAt: now,
      organization: {
        id: organization.id,
        displayName: organization.displayName,
        legalName: organization.legalName,
        countryCode: organization.countryCode,
      },
      documents: [],
      verifications: [],
      _count: { documents: 0, certificates: 0, products: 0 },
    };
    workspace.factories.unshift(factory);
    await writeWorkspace(workspace, account);
    return { factory };
  }

  const factoryId = routeMatch(path, /^\/api\/factories\/([^/]+)$/);
  if (factoryId && method === 'PATCH') {
    const factory = workspace.factories.find((item) => item.id === factoryId);
    if (!factory) return null;
    if (typeof body.name === 'string' && body.name.trim()) factory.name = body.name.trim();
    if (typeof body.city === 'string') factory.city = body.city || null;
    if (typeof body.description === 'string') factory.description = body.description || null;
    if (typeof body.leadTimeDays === 'number') factory.leadTimeDays = body.leadTimeDays;
    if (typeof body.minOrderQuantity === 'number') factory.minOrderQuantity = body.minOrderQuantity;
    if (typeof body.oemAvailable === 'boolean') factory.oemAvailable = body.oemAvailable;
    if (typeof body.odmAvailable === 'boolean') factory.odmAvailable = body.odmAvailable;
    if (typeof body.privateLabelSupported === 'boolean') factory.privateLabelSupported = body.privateLabelSupported;
    if (Array.isArray(body.industries)) factory.industries = body.industries.map(String);
    factory.updatedAt = nowIso();
    await writeWorkspace(workspace, account);
    return { factory };
  }

  const factoryDocId = routeMatch(path, /^\/api\/factories\/([^/]+)\/documents$/);
  if (factoryDocId && method === 'POST') {
    const factory = workspace.factories.find((item) => item.id === factoryDocId);
    if (!factory) return null;
    const document = {
      id: makeId(),
      kind: stringValue(body, 'kind', 'OTHER'),
      title: stringValue(body, 'title', 'وثيقة'),
      objectKey: stringValue(body, 'objectKey'),
      mimeType: stringValue(body, 'mimeType'),
      sizeBytes: numberValue(body, 'sizeBytes', 0),
      status: 'PENDING',
      expiresAt: null,
      createdAt: nowIso(),
    };
    factory.documents = [document, ...(factory.documents ?? [])];
    factory._count = {
      ...factory._count,
      documents: factory.documents.length,
    };
    await writeWorkspace(workspace, account);
    return { document };
  }

  const factoryVerifyId = routeMatch(path, /^\/api\/factories\/([^/]+)\/verification$/);
  if (factoryVerifyId && method === 'POST') {
    const factory = workspace.factories.find((item) => item.id === factoryVerifyId);
    if (!factory) return null;
    if ((factory.documents?.length ?? 0) === 0) {
      throw new Error('أضف وثيقة واحدة على الأقل قبل طلب التوثيق.');
    }
    const verification = {
      id: makeId(),
      status: 'SUBMITTED',
      score: null,
      decisionNotes: null,
      submittedAt: nowIso(),
      reviewedAt: null,
      expiresAt: null,
    };
    factory.verifications = [verification, ...(factory.verifications ?? [])];
    factory.verificationStatus = 'SUBMITTED';
    await writeWorkspace(workspace, account);
    return { verification };
  }

  if (path === '/api/certificates' && method === 'POST') {
    const now = nowIso();
    const organizationId = stringValue(body, 'organizationId', organization.id);
    const factoryIdValue = stringValue(body, 'factoryId') || null;
    const certificate: ApiCertificate = {
      id: makeId(),
      organizationId,
      factoryId: factoryIdValue,
      productId: stringValue(body, 'productId') || null,
      name: stringValue(body, 'name', 'شهادة'),
      standardCode: stringValue(body, 'standardCode', 'ISO'),
      issuer: stringValue(body, 'issuer', 'جهة غير محددة'),
      certificateNumber: null,
      objectKey: stringValue(body, 'objectKey') || null,
      status: 'PENDING',
      issuedAt: null,
      expiresAt: null,
      createdAt: now,
      organization: {
        id: organization.id,
        displayName: organization.displayName,
        legalName: organization.legalName,
      },
      factory: factoryIdValue
        ? (() => {
            const factory = workspace.factories.find((item) => item.id === factoryIdValue);
            return factory
              ? { id: factory.id, name: factory.name, slug: factory.slug, countryCode: factory.countryCode }
              : null;
          })()
        : null,
    };
    workspace.certificates.unshift(certificate);
    await writeWorkspace(workspace, account);
    return { certificate };
  }

  if (path === '/api/reviews' && method === 'POST') {
    const targetType = stringValue(body, 'targetType') as ReviewTargetType;
    const targetId = stringValue(body, 'targetId');
    const rating = numberValue(body, 'rating', 5);
    if (workspace.reviews.some((review) => review.reviewer.id === account.id && review.targetType === targetType && review.targetId === targetId)) {
      throw new Error('لقد قيّمت هذا العنصر مسبقًا.');
    }
    const review: ApiReview = {
      id: makeId(),
      targetType,
      targetId,
      rating,
      title: stringValue(body, 'title') || null,
      comment: stringValue(body, 'comment') || null,
      verifiedPurchase: false,
      published: true,
      createdAt: nowIso(),
      reviewer: { id: account.id, fullName: account.fullName, companyName: account.companyName },
      reviewerOrg: { id: organization.id, displayName: organization.displayName },
    };
    workspace.reviews.unshift(review);
    const siblingReviews = workspace.reviews.filter((item) => item.targetType === targetType && item.targetId === targetId);
    const summary = summarizeReviews(siblingReviews);
    if (targetType === 'FACTORY') {
      const factory = workspace.factories.find((item) => item.id === targetId);
      if (factory) {
        factory.ratingAvg = summary.average;
        factory.reviewCount = summary.count;
      }
    }
    await writeWorkspace(workspace, account);
    return { review, summary };
  }

  const reviewId = routeMatch(path, /^\/api\/reviews\/([^/]+)$/);
  if (reviewId && method === 'DELETE') {
    const review = workspace.reviews.find((item) => item.id === reviewId);
    if (review) {
      workspace.reviews = workspace.reviews.filter((item) => item.id !== reviewId);
      if (review.targetType === 'FACTORY') {
        const factory = workspace.factories.find((item) => item.id === review.targetId);
        if (factory) {
          const siblings = workspace.reviews.filter((item) => item.targetType === 'FACTORY' && item.targetId === review.targetId);
          const summary = summarizeReviews(siblings);
          factory.ratingAvg = summary.average;
          factory.reviewCount = summary.count;
        }
      }
      await writeWorkspace(workspace, account);
    }
    return { deleted: true };
  }

  if (path === '/api/entrepreneur/plans' && method === 'POST') {
    const now = nowIso();
    const plan: ApiEntrepreneurPlan = {
      id: makeId(),
      title: stringValue(body, 'title', 'خطة جديدة'),
      industryCode: stringValue(body, 'industryCode') || null,
      targetLaunchDate: stringValue(body, 'targetLaunchDate') || null,
      estimatedBudgetCents: numberValue(body, 'estimatedBudgetCents', 0) || null,
      checklist: recordValue(body.checklist),
      createdAt: now,
      updatedAt: now,
    };
    workspace.entrepreneurPlans.unshift(plan);
    await writeWorkspace(workspace, account);
    return { plan };
  }

  const planId = routeMatch(path, /^\/api\/entrepreneur\/plans\/([^/]+)$/);
  if (planId && method === 'PATCH') {
    const plan = workspace.entrepreneurPlans.find((item) => item.id === planId);
    if (!plan) return null;
    plan.title = stringValue(body, 'title', plan.title);
    plan.industryCode = typeof body.industryCode === 'string' ? body.industryCode || null : plan.industryCode;
    plan.estimatedBudgetCents = body.estimatedBudgetCents === undefined ? plan.estimatedBudgetCents : numberValue(body, 'estimatedBudgetCents', 0) || null;
    plan.checklist = body.checklist ? recordValue(body.checklist) : plan.checklist;
    plan.updatedAt = nowIso();
    await writeWorkspace(workspace, account);
    return { plan };
  }

  if (planId && method === 'DELETE') {
    workspace.entrepreneurPlans = workspace.entrepreneurPlans.filter((item) => item.id !== planId);
    await writeWorkspace(workspace, account);
    return { deleted: true };
  }

  if (path === '/api/wholesale/accounts' && method === 'POST') {
    if (workspace.wholesaleAccounts.some((item) => item.organizationId === organization.id)) {
      throw new Error('يوجد طلب حساب جملة لهذه المؤسسة بالفعل.');
    }
    const requestedLimit = body.requestedCreditLimitCents;
    const wholesaleAccount: ApiWholesaleAccount = {
      id: makeId(),
      organizationId: organization.id,
      accountId: account.id,
      businessType: stringValue(body, 'businessType', 'WHOLESALER') as ApiWholesaleAccount['businessType'],
      taxId: stringValue(body, 'taxId') || null,
      commercialRegNumber: stringValue(body, 'commercialRegNumber') || null,
      creditLimitCents: requestedLimit === null || requestedLimit === undefined ? null : String(numberValue(body, 'requestedCreditLimitCents', 0)),
      currency: stringValue(body, 'currency', 'SAR').toUpperCase(),
      paymentTerms: stringValue(body, 'paymentTerms', 'PREPAID'),
      tier: 'STANDARD',
      status: 'PENDING',
      approvedByAccountId: null,
      approvedAt: null,
      createdAt: nowIso(),
      updatedAt: nowIso(),
      organization: { id: organization.id, displayName: organization.displayName, countryCode: organization.countryCode },
    };
    workspace.wholesaleAccounts.unshift(wholesaleAccount);
    notify(workspace, {
      title: 'تم استلام طلب حساب الجملة',
      body: 'سيتم مراجعة الطلب واعتماد فئة الأسعار المناسبة.',
      href: '/wholesale',
      kind: 'wholesale',
    });
    await writeWorkspace(workspace, account);
    return { account: wholesaleAccount };
  }

  const wholesaleDecisionId = routeMatch(path, /^\/api\/admin\/wholesale\/accounts\/([^/]+)$/);
  if (wholesaleDecisionId && method === 'PATCH') {
    const wholesaleAccount = workspace.wholesaleAccounts.find((item) => item.id === wholesaleDecisionId);
    if (!wholesaleAccount) return null;
    wholesaleAccount.status = stringValue(body, 'status', wholesaleAccount.status) as ApiWholesaleAccount['status'];
    if (typeof body.tier === 'string') wholesaleAccount.tier = body.tier as ApiWholesaleAccount['tier'];
    if (body.creditLimitCents !== undefined) {
      wholesaleAccount.creditLimitCents = body.creditLimitCents === null ? null : String(numberValue(body, 'creditLimitCents', 0));
    }
    if (wholesaleAccount.status === 'APPROVED') {
      wholesaleAccount.approvedByAccountId = account.id;
      wholesaleAccount.approvedAt = nowIso();
    }
    wholesaleAccount.updatedAt = nowIso();
    await writeWorkspace(workspace, account);
    return { account: wholesaleAccount };
  }

  const wholesaleTierProductId = routeMatch(path, /^\/api\/products\/([^/]+)\/wholesale-tiers$/);
  if (wholesaleTierProductId && method === 'PUT') {
    const product = workspace.wholesaleProducts.find((item) => item.id === wholesaleTierProductId);
    if (!product) return null;
    product.wholesalePriceTiers = arrayValue(body, 'tiers').map((entry) => {
      const tier = recordValue(entry);
      return {
        id: makeId(),
        productId: product.id,
        minQuantity: numberValue(tier, 'minQuantity', 1),
        maxQuantity: tier.maxQuantity === null || tier.maxQuantity === undefined ? null : numberValue(tier, 'maxQuantity', 0),
        unitPriceCents: String(numberValue(tier, 'unitPriceCents', 0)),
        currency: stringValue(tier, 'currency', product.currency).toUpperCase(),
      };
    });
    await writeWorkspace(workspace, account);
    return { tiers: product.wholesalePriceTiers };
  }

  if (path === '/api/business-orders' && method === 'POST') {
    const now = nowIso();
    const sellerOrgId = stringValue(body, 'sellerOrgId');
    const seller = workspace.suppliers.find((item) => item.id === sellerOrgId);
    if (!seller) return null;
    const items: ApiBusinessOrderItem[] = arrayValue(body, 'items').map((raw) => {
      const item = raw as Body;
      const quantity = Math.max(1, Math.round(numberValue(item, 'quantity', 1)));
      const unitPriceCents = Math.max(0, Math.round(numberValue(item, 'unitPriceCents', 0)));
      return {
        id: makeId(),
        title: stringValue(item, 'title', 'بند'),
        sku: stringValue(item, 'sku') || null,
        quantity,
        unitPriceCents: String(unitPriceCents),
        totalPriceCents: String(unitPriceCents * quantity),
      };
    });
    if (!items.length) return null;
    const subtotal = items.reduce((sum, item) => sum + Number(item.totalPriceCents), 0);
    const shipping = Math.max(0, Math.round(numberValue(body, 'shippingCents', 0)));
    const tax = Math.max(0, Math.round(numberValue(body, 'taxCents', 0)));
    const discount = Math.max(0, Math.round(numberValue(body, 'discountCents', 0)));
    const total = Math.max(0, subtotal + shipping + tax - discount);
    const order: ApiBusinessOrder = {
      id: makeId(),
      orderNumber: `SOQ-${Date.now().toString(36).toUpperCase()}`,
      orderType: stringValue(body, 'orderType', 'B2B_WHOLESALE') as BusinessOrderType,
      status: 'PENDING_PAYMENT',
      buyerOrgId: organization.id,
      sellerOrgId: seller.id,
      factoryId: stringValue(body, 'factoryId') || null,
      purchaseOrderId: null,
      subtotalCents: String(subtotal),
      shippingCents: String(shipping),
      taxCents: String(tax),
      discountCents: String(discount),
      totalCents: String(total),
      currency: stringValue(body, 'currency', 'SAR'),
      notes: stringValue(body, 'notes') || null,
      createdAt: now,
      updatedAt: now,
      buyerOrg: { id: organization.id, displayName: organization.displayName, countryCode: organization.countryCode },
      sellerOrg: { id: seller.id, displayName: seller.displayName, countryCode: seller.countryCode },
      factory: null,
      items,
      paymentTransactions: [],
      shipments: [],
    };
    workspace.businessOrders.unshift(order);
    notify(workspace, {
      title: 'تم إنشاء أمر عمل',
      body: `${order.orderNumber} بانتظار الدفع.`,
      href: `/business/${order.id}`,
      kind: 'order',
    });
    await writeWorkspace(workspace, account);
    return { order };
  }

  const businessOrderStatusId = routeMatch(path, /^\/api\/business-orders\/([^/]+)\/status$/);
  if (businessOrderStatusId && method === 'POST') {
    const order = workspace.businessOrders.find((item) => item.id === businessOrderStatusId);
    if (!order) return null;
    order.status = stringValue(body, 'status', order.status) as BusinessOrderStatus;
    if (body.notes !== undefined) order.notes = stringValue(body, 'notes') || null;
    order.updatedAt = nowIso();
    await writeWorkspace(workspace, account);
    return { order };
  }

  const businessOrderPaymentId = routeMatch(path, /^\/api\/business-orders\/([^/]+)\/payment-intents$/);
  if (businessOrderPaymentId && method === 'POST') {
    const order = workspace.businessOrders.find((item) => item.id === businessOrderPaymentId);
    if (!order || order.status !== 'PENDING_PAYMENT') return null;
    const now = nowIso();
    const transaction: ApiPaymentTransaction = {
      id: makeId(),
      businessOrderId: order.id,
      purchaseOrderId: null,
      provider: stringValue(body, 'provider', 'DEMO') as ApiPaymentTransaction['provider'],
      providerRef: null,
      amountCents: order.totalCents,
      currency: order.currency,
      status: 'PENDING',
      createdAt: now,
      businessOrder: { id: order.id, orderNumber: order.orderNumber, status: order.status },
      purchaseOrder: null,
      payerOrg: order.buyerOrg ?? null,
    };
    workspace.payments.unshift(transaction);
    order.paymentTransactions = [transaction, ...(order.paymentTransactions ?? [])];
    await writeWorkspace(workspace, account);
    return { transaction };
  }

  const paymentId = routeMatch(path, /^\/api\/payments\/([^/]+)$/);
  if (paymentId && method === 'PATCH') {
    const transaction = workspace.payments.find((item) => item.id === paymentId);
    if (!transaction) return null;
    transaction.status = stringValue(body, 'status', transaction.status) as ApiPaymentTransaction['status'];
    if (body.providerRef !== undefined) transaction.providerRef = stringValue(body, 'providerRef') || null;
    if (transaction.status === 'CAPTURED' && transaction.businessOrderId) {
      const order = workspace.businessOrders.find((item) => item.id === transaction.businessOrderId);
      if (order) {
        order.status = 'CONFIRMED';
        order.updatedAt = nowIso();
        if (order.paymentTransactions) {
          order.paymentTransactions = order.paymentTransactions.map((item) => (item.id === transaction.id ? transaction : item));
        }
      }
    }
    await writeWorkspace(workspace, account);
    return { transaction };
  }

  if (path === '/api/financial-services/requests' && method === 'POST') {
    const serviceId = stringValue(body, 'serviceId');
    const service = workspace.financialServices.find((item) => item.id === serviceId);
    if (!service) return null;
    const request: ApiFinancialServiceRequest = {
      id: makeId(),
      serviceId: service.id,
      organizationId: organization.id,
      requestedAmountCents: String(Math.max(0, Math.round(numberValue(body, 'requestedAmountCents', 0)))),
      currency: service.currency,
      purpose: stringValue(body, 'purpose', 'طلب تمويل'),
      status: 'SUBMITTED',
      reviewerNotes: null,
      createdAt: nowIso(),
      service,
      organization: { id: organization.id, displayName: organization.displayName },
      requester: { id: account.id, fullName: account.fullName },
    };
    workspace.financialRequests.unshift(request);
    await writeWorkspace(workspace, account);
    return { request };
  }

  const financialRequestId = routeMatch(path, /^\/api\/admin\/financial-services\/requests\/([^/]+)$/);
  if (financialRequestId && method === 'PATCH') {
    const request = workspace.financialRequests.find((item) => item.id === financialRequestId);
    if (!request) return null;
    request.status = stringValue(body, 'status', request.status) as FinancialServiceRequestStatus;
    if (body.reviewerNotes !== undefined) request.reviewerNotes = stringValue(body, 'reviewerNotes') || null;
    await writeWorkspace(workspace, account);
    return { request };
  }

  if (path === '/api/loyalty/redeem' && method === 'POST') {
    const points = Math.round(numberValue(body, 'points', 0));
    if (points <= 0 || points > workspace.loyalty.pointsBalance) return null;
    workspace.loyalty.pointsBalance -= points;
    workspace.loyalty.transactions = [
      { id: makeId(), type: 'REDEEMED', points: -points, reason: stringValue(body, 'reason', 'استبدال نقاط'), createdAt: nowIso() },
      ...(workspace.loyalty.transactions ?? []),
    ];
    await writeWorkspace(workspace, account);
    return { loyalty: workspace.loyalty };
  }

  if (path === '/api/ai/conversations' && method === 'POST') {
    const now = nowIso();
    const conversation: ApiAiConversation = {
      id: makeId(),
      organizationId: stringValue(body, 'organizationId') || organization.id,
      locale: stringValue(body, 'locale', 'ar') === 'en' ? 'en' : 'ar',
      title: stringValue(body, 'title') || null,
      contextType: stringValue(body, 'contextType') || null,
      contextId: stringValue(body, 'contextId') || null,
      createdAt: now,
      updatedAt: now,
      messages: [],
    };
    workspace.aiConversations.unshift(conversation);
    await writeWorkspace(workspace, account);
    return { conversation };
  }

  const aiMessageConversationId = routeMatch(path, /^\/api\/ai\/conversations\/([^/]+)\/messages$/);
  if (aiMessageConversationId && method === 'POST') {
    const conversation = workspace.aiConversations.find((item) => item.id === aiMessageConversationId);
    if (!conversation) return null;
    const content = stringValue(body, 'content').trim();
    if (!content) return null;
    const terms = content.toLowerCase().split(/\s+/).filter((term) => term.length >= 2);
    const matches = (value: string | null | undefined) => Boolean(value) && terms.some((term) => (value ?? '').toLowerCase().includes(term));
    const factories = workspace.factories.filter((factory) => matches(factory.name) || matches(factory.city) || matches(factory.description)).slice(0, 3);
    const products = workspace.wholesaleProducts.filter((product) => matches(product.title) || matches(product.category)).slice(0, 3);
    const suppliers = workspace.suppliers.filter((supplier) => matches(supplier.displayName) || matches(supplier.countryCode)).slice(0, 3);
    const citations: AiCitation[] = [
      ...products.map((product) => ({ type: 'product' as const, id: product.id, title: product.title, href: `/products/${product.id}` })),
      ...factories.map((factory) => ({ type: 'factory' as const, id: factory.id, title: factory.name, href: `/factories/${factory.slug}` })),
      ...suppliers.map((supplier) => ({ type: 'supplier' as const, id: supplier.id, title: supplier.displayName, href: `/suppliers/${supplier.id}` })),
    ];
    const now = nowIso();
    const userMessage: ApiAiMessage = {
      id: makeId(),
      conversationId: conversation.id,
      role: 'user',
      content,
      citationsJson: null,
      model: null,
      promptTokens: 0,
      outputTokens: 0,
      createdAt: now,
    };
    const lines = [
      'إليك ما توفر في بيانات المنصة التجريبية:',
      ...products.map((product) => `- منتج: ${product.title} (${product.category})`),
      ...factories.map((factory) => `- مصنع: ${factory.name} — ${factory.city ?? factory.countryCode} — ${factory.verificationStatus}`),
      ...suppliers.map((supplier) => `- مورد: ${supplier.displayName} — ${supplier.countryCode}`),
    ];
    const assistantMessage: ApiAiMessage = {
      id: makeId(),
      conversationId: conversation.id,
      role: 'assistant',
      content: citations.length ? lines.join('\n') : 'لم أجد بيانات مطابقة. جرّب كلمات مختلفة أو أنشئ طلب عرض سعر.',
      citationsJson: citations,
      model: 'context-extractive-v1',
      promptTokens: Math.ceil(content.length / 4),
      outputTokens: Math.ceil(lines.join('\n').length / 4),
      createdAt: nowIso(),
    };
    conversation.messages = [...(conversation.messages ?? []), userMessage, assistantMessage];
    conversation.title = conversation.title ?? content.slice(0, 120);
    conversation.updatedAt = nowIso();
    await writeWorkspace(workspace, account);
    return { message: assistantMessage, citations, provider: 'platform-fallback', model: 'context-extractive-v1' };
  }

  if (path === '/api/ai/search' && method === 'POST') {
    const query = stringValue(body, 'query').trim();
    if (query.length < 2) return null;
    const terms = query.toLowerCase().split(/\s+/).filter((term) => term.length >= 2);
    const matches = (value: string | null | undefined) => Boolean(value) && terms.some((term) => (value ?? '').toLowerCase().includes(term));
    const products = workspace.wholesaleProducts
      .filter((product) => product.status === 'ACTIVE' && (matches(product.title) || matches(product.category) || matches(product.description)))
      .slice(0, 8)
      .map((product) => ({
        id: product.id,
        title: product.title,
        category: product.category,
        sku: product.sku,
        priceCents: product.priceCents === null ? null : Number(product.priceCents),
        currency: product.currency,
        supplierOrg: product.supplierOrg ?? null,
      }));
    const factories = workspace.factories
      .filter((factory) => factory.verificationStatus !== 'REJECTED' && (matches(factory.name) || matches(factory.city) || matches(factory.description)))
      .slice(0, 8);
    const suppliers = workspace.suppliers
      .filter((supplier) => matches(supplier.displayName) || matches(supplier.legalName) || matches(supplier.countryCode))
      .slice(0, 8);
    return { query, products, factories, suppliers, total: products.length + factories.length + suppliers.length };
  }

  if (path === '/api/manufacturing/projects' && method === 'POST') {
    const now = nowIso();
    const factoryId = stringValue(body, 'factoryId') || null;
    const factory = factoryId ? workspace.factories.find((item) => item.id === factoryId) ?? null : null;
    const project: ApiManufacturingProject = {
      id: makeId(),
      buyerOrgId: organization.id,
      supplierOrgId: factory?.organizationId ?? null,
      factoryId,
      rfqId: null,
      purchaseOrderId: null,
      projectType: stringValue(body, 'projectType', 'PRIVATE_LABEL') as ApiManufacturingProject['projectType'],
      title: stringValue(body, 'title', 'مشروع تصنيع'),
      description: stringValue(body, 'description') || null,
      productCategory: stringValue(body, 'productCategory') || null,
      targetQuantity: numberValue(body, 'targetQuantity', 1),
      unit: stringValue(body, 'unit', 'قطعة'),
      currency: stringValue(body, 'currency', 'SAR').toUpperCase(),
      targetBudgetCents: body.targetBudgetCents === null || body.targetBudgetCents === undefined ? null : String(numberValue(body, 'targetBudgetCents', 0)),
      brandingSpecs: (recordValue(body.brandingSpecs) as Record<string, unknown>) ?? null,
      packagingSpecs: (recordValue(body.packagingSpecs) as Record<string, unknown>) ?? null,
      formulationSpecs: null,
      status: 'DRAFT',
      createdByAccountId: account.id,
      createdAt: now,
      updatedAt: now,
      buyerOrg: { id: organization.id, displayName: organization.displayName, legalName: organization.legalName, countryCode: organization.countryCode },
      supplierOrg: factory ? { id: factory.organizationId, displayName: factory.name, countryCode: factory.countryCode } : null,
      factory: factory
        ? { id: factory.id, name: factory.name, slug: factory.slug, verificationStatus: factory.verificationStatus, countryCode: factory.countryCode }
        : null,
      rfq: null,
      purchaseOrder: null,
      qualityInspections: [],
    };
    workspace.manufacturingProjects.unshift(project);
    notify(workspace, {
      title: 'تم إنشاء مشروع تصنيع',
      body: `${project.title} جاهز لتحديد النطاق.`,
      href: `/private-label/${project.id}`,
      kind: 'manufacturing',
    });
    await writeWorkspace(workspace, account);
    return { project };
  }

  const manufacturingStatusId = routeMatch(path, /^\/api\/manufacturing\/projects\/([^/]+)\/status$/);
  if (manufacturingStatusId && method === 'POST') {
    const project = workspace.manufacturingProjects.find((item) => item.id === manufacturingStatusId);
    if (!project) return null;
    project.status = stringValue(body, 'status', project.status) as ManufacturingProjectStatus;
    project.updatedAt = nowIso();
    await writeWorkspace(workspace, account);
    return { project };
  }

  const manufacturingInspectionProjectId = routeMatch(path, /^\/api\/manufacturing\/projects\/([^/]+)\/inspections$/);
  if (manufacturingInspectionProjectId && method === 'POST') {
    const project = workspace.manufacturingProjects.find((item) => item.id === manufacturingInspectionProjectId);
    if (!project) return null;
    const now = nowIso();
    const inspection: ApiQualityInspection = {
      id: makeId(),
      organizationId: project.supplierOrgId ?? project.buyerOrgId,
      factoryId: stringValue(body, 'factoryId') || project.factoryId,
      purchaseOrderId: project.purchaseOrderId,
      manufacturingProjectId: project.id,
      businessOrderId: null,
      inspectorAccountId: null,
      kind: stringValue(body, 'kind', 'PRE_SHIPMENT') as ApiQualityInspection['kind'],
      status: 'REQUESTED',
      checklistResults: null,
      defectRate: null,
      score: null,
      reportObjectKey: null,
      notes: stringValue(body, 'notes') || null,
      scheduledAt: stringValue(body, 'scheduledAt') || null,
      completedAt: null,
      createdAt: now,
      updatedAt: now,
      organization: project.supplierOrg ?? project.buyerOrg ?? null,
      factory: project.factory ? { id: project.factory.id, name: project.factory.name, slug: project.factory.slug } : null,
      manufacturingProject: { id: project.id, title: project.title, status: project.status },
      purchaseOrder: project.purchaseOrder ?? null,
      inspector: null,
    };
    workspace.qualityInspections.unshift(inspection);
    project.qualityInspections = [inspection, ...(project.qualityInspections ?? [])];
    await writeWorkspace(workspace, account);
    return { inspection };
  }

  const qualityInspectionId = routeMatch(path, /^\/api\/quality-inspections\/([^/]+)$/);
  if (qualityInspectionId && method === 'PATCH') {
    const inspection = workspace.qualityInspections.find((item) => item.id === qualityInspectionId);
    if (!inspection) return null;
    inspection.status = stringValue(body, 'status', inspection.status) as QualityInspectionStatus;
    if (body.score !== undefined) inspection.score = body.score === null ? null : numberValue(body, 'score', 0);
    if (body.defectRate !== undefined) inspection.defectRate = body.defectRate === null ? null : String(numberValue(body, 'defectRate', 0));
    if (body.notes !== undefined) inspection.notes = stringValue(body, 'notes') || null;
    inspection.updatedAt = nowIso();
    if (inspection.status === 'PASSED' || inspection.status === 'FAILED' || inspection.status === 'CONDITIONAL_PASS') {
      inspection.completedAt = inspection.completedAt ?? nowIso();
    }
    const project = workspace.manufacturingProjects.find((item) => item.id === inspection.manufacturingProjectId);
    if (project?.qualityInspections) {
      project.qualityInspections = project.qualityInspections.map((item) => (item.id === inspection.id ? inspection : item));
    }
    await writeWorkspace(workspace, account);
    return { inspection };
  }

  const notificationId = routeMatch(path, /^\/api\/notifications\/([^/]+)$/);
  if (notificationId && method === 'PATCH') {
    const notification = workspace.notifications.find((item) => item.id === notificationId);
    if (notification) notification.read = true;
    await writeWorkspace(workspace, account);
    return { notification: notification ?? null };
  }

  if (path === '/api/notifications/read-all' && method === 'POST') {
    workspace.notifications = workspace.notifications.map((item) => ({ ...item, read: true }));
    await writeWorkspace(workspace, account);
    return {
      notifications: workspace.notifications,
      unreadCount: 0,
    };
  }

  return null;
}

export async function handleLocalWorkspaceRequest(
  account: WorkspaceAccount | null,
  path: string,
  init?: RequestInit,
): Promise<Record<string, unknown> | null> {
  if (!account) return null;
  const clean = path.split('?')[0].replace(/\/$/, '') || '/';
  const method = (init?.method ?? 'GET').toUpperCase();
  let body: Body = {};
  if (typeof init?.body === 'string') {
    try {
      body = JSON.parse(init.body) as Body;
    } catch {
      body = {};
    }
  } else if (init?.body && typeof init.body === 'object') {
    body = init.body as unknown as Body;
  }
  const organization = workspaceOrganizationFor(account);
  if (method === 'GET') return handleGet(account, clean, organization);
  if (['POST', 'PATCH', 'PUT', 'DELETE'].includes(method)) {
    return handleMutation(account, clean, method, body, organization);
  }
  return null;
}
