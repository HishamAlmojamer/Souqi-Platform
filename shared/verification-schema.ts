/**
 * Pure, platform-independent verification schema shared by the API and the
 * Expo client (including DEMO mode). Keep this file free of Node/Prisma/Zod
 * dependencies so Metro can bundle it for web, iOS and Android.
 */

export const VERIFICATION_DOCUMENT_MIME_TYPES = [
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
] as const;

export type VerificationFieldType =
  | 'text'
  | 'textarea'
  | 'number'
  | 'select'
  | 'multiselect'
  | 'boolean';

export type VerificationOption = {
  value: string;
  labelAr: string;
  labelEn: string;
};

export type VerificationFieldSpec = {
  key: string;
  labelAr: string;
  labelEn: string;
  type: VerificationFieldType;
  required?: boolean;
  placeholderAr?: string;
  placeholderEn?: string;
  hintAr?: string;
  hintEn?: string;
  options?: readonly VerificationOption[];
  min?: number;
  max?: number;
  minLength?: number;
  maxLength?: number;
};

export type VerificationDocumentSpec = {
  kind: string;
  labelAr: string;
  labelEn: string;
  required: boolean;
};

export type VerificationKindSchema = {
  kind: string;
  labelAr: string;
  labelEn: string;
  fields: readonly VerificationFieldSpec[];
  documents: readonly VerificationDocumentSpec[];
};

export type VerificationData = Record<string, string | number | boolean | string[]>;

export const VERIFICATION_ALL_DOCUMENT_KINDS = [
  'COMMERCIAL_REGISTER',
  'INDUSTRIAL_LICENSE',
  'TAX_CERTIFICATE',
  'ISO_CERTIFICATE',
  'SAFETY_PERMIT',
  'FACILITY_PHOTO',
  'IMPORT_EXPORT_LICENSE',
  'TRANSPORT_LICENSE',
  'INSURANCE_CERTIFICATE',
  'PROFESSIONAL_LICENSE',
  'PORTFOLIO',
  'SERVICE_CONTRACTS',
  'OTHER',
] as const;

export type VerificationDocumentKind = (typeof VERIFICATION_ALL_DOCUMENT_KINDS)[number];

export const VERIFICATION_KINDS = [
  'FACTORY',
  'TRADING_COMPANY',
  'SUPPLY_CHAIN',
  'LOGISTICS',
  'CONSULTING_OFFICE',
] as const;

export type VerificationKind = (typeof VERIFICATION_KINDS)[number];

export const VERIFICATION_STATUSES = [
  'UNVERIFIED',
  'DRAFT',
  'SUBMITTED',
  'IN_REVIEW',
  'APPROVED',
  'REJECTED',
  'SUSPENDED',
] as const;

export type VerificationStatus = (typeof VERIFICATION_STATUSES)[number];

const opt = (value: string, labelAr: string, labelEn: string): VerificationOption => ({
  value,
  labelAr,
  labelEn,
});

const COMMON_FIELDS: readonly VerificationFieldSpec[] = [
  {
    key: 'legalName',
    labelAr: 'الاسم القانوني للمنشأة',
    labelEn: 'Legal entity name',
    type: 'text',
    required: true,
    minLength: 2,
    maxLength: 160,
  },
  {
    key: 'commercialRegistrationNumber',
    labelAr: 'رقم السجل التجاري',
    labelEn: 'Commercial registration number',
    type: 'text',
    required: true,
    minLength: 3,
    maxLength: 60,
  },
  {
    key: 'taxNumber',
    labelAr: 'الرقم الضريبي',
    labelEn: 'Tax identification number',
    type: 'text',
    required: true,
    minLength: 3,
    maxLength: 60,
  },
  {
    key: 'countryCode',
    labelAr: 'رمز البلد (مثال: SA)',
    labelEn: 'Country code (e.g. SA)',
    type: 'text',
    required: true,
    minLength: 2,
    maxLength: 2,
    placeholderAr: 'SA',
    placeholderEn: 'SA',
  },
  {
    key: 'city',
    labelAr: 'المدينة',
    labelEn: 'City',
    type: 'text',
    required: true,
    minLength: 2,
    maxLength: 100,
  },
  {
    key: 'address',
    labelAr: 'العنوان التفصيلي',
    labelEn: 'Detailed address',
    type: 'textarea',
    required: true,
    minLength: 5,
    maxLength: 300,
  },
  {
    key: 'establishedYear',
    labelAr: 'سنة التأسيس',
    labelEn: 'Year established',
    type: 'number',
    required: true,
    min: 1900,
    max: new Date().getFullYear(),
  },
  {
    key: 'employeeCount',
    labelAr: 'عدد الموظفين',
    labelEn: 'Employee count',
    type: 'number',
    required: true,
    min: 1,
    max: 500_000,
  },
  {
    key: 'website',
    labelAr: 'الموقع الإلكتروني',
    labelEn: 'Website',
    type: 'text',
    maxLength: 200,
    placeholderAr: 'https://example.com',
    placeholderEn: 'https://example.com',
  },
  {
    key: 'contactPersonName',
    labelAr: 'اسم الشخص المسؤول عن التوثيق',
    labelEn: 'Verification contact name',
    type: 'text',
    required: true,
    minLength: 2,
    maxLength: 120,
  },
  {
    key: 'contactPersonRole',
    labelAr: 'الصفة الوظيفية',
    labelEn: 'Job title',
    type: 'text',
    required: true,
    minLength: 2,
    maxLength: 100,
  },
  {
    key: 'contactPhone',
    labelAr: 'رقم التواصل الرسمي',
    labelEn: 'Official contact phone',
    type: 'text',
    required: true,
    minLength: 8,
    maxLength: 30,
  },
];

const COMMON_DOCUMENTS: readonly VerificationDocumentSpec[] = [
  {
    kind: 'COMMERCIAL_REGISTER',
    labelAr: 'السجل التجاري',
    labelEn: 'Commercial register',
    required: true,
  },
  {
    kind: 'TAX_CERTIFICATE',
    labelAr: 'شهادة التسجيل الضريبي',
    labelEn: 'Tax certificate',
    required: true,
  },
  {
    kind: 'OTHER',
    labelAr: 'مستندات إضافية',
    labelEn: 'Additional documents',
    required: false,
  },
];

const INDUSTRY_OPTIONS = [
  opt('FOOD', 'الأغذية والمشروبات', 'Food & beverages'),
  opt('PHARMA', 'الأدوية والصحة', 'Pharmaceuticals & healthcare'),
  opt('TEXTILE', 'النسيج والملابس', 'Textiles & apparel'),
  opt('CHEMICALS', 'المواد الكيميائية', 'Chemicals'),
  opt('METALS', 'المعادن والحديد', 'Metals & steel'),
  opt('PLASTICS', 'البلاستيك والبوليمرات', 'Plastics & polymers'),
  opt('ELECTRONICS', 'الإلكترونيات', 'Electronics'),
  opt('MACHINERY', 'الآلات والمعدات', 'Machinery & equipment'),
  opt('BUILDING_MATERIALS', 'مواد البناء', 'Building materials'),
  opt('OTHER', 'قطاع آخر', 'Other sector'),
] as const;

const CERTIFICATION_OPTIONS = [
  opt('ISO_9001', 'ISO 9001', 'ISO 9001'),
  opt('ISO_14001', 'ISO 14001', 'ISO 14001'),
  opt('ISO_45001', 'ISO 45001', 'ISO 45001'),
  opt('HACCP', 'HACCP', 'HACCP'),
  opt('GMP', 'GMP', 'GMP'),
  opt('CE', 'CE', 'CE'),
  opt('SASO', 'SASO', 'SASO'),
  opt('HALAL', 'حلال', 'Halal'),
  opt('BRC', 'BRC', 'BRC'),
  opt('OTHER', 'أخرى', 'Other'),
] as const;

export const VERIFICATION_SCHEMAS: Record<VerificationKind, VerificationKindSchema> = {
  FACTORY: {
    kind: 'FACTORY',
    labelAr: 'مصنع',
    labelEn: 'Factory',
    fields: [
      ...COMMON_FIELDS,
      {
        key: 'industrySector',
        labelAr: 'القطاع الصناعي',
        labelEn: 'Industry sector',
        type: 'select',
        required: true,
        options: INDUSTRY_OPTIONS,
      },
      {
        key: 'mainProducts',
        labelAr: 'المنتجات الرئيسية',
        labelEn: 'Main products',
        type: 'textarea',
        required: true,
        minLength: 3,
        maxLength: 600,
      },
      {
        key: 'industrialLicenseNumber',
        labelAr: 'رقم الرخصة الصناعية',
        labelEn: 'Industrial license number',
        type: 'text',
        required: true,
        minLength: 3,
        maxLength: 60,
      },
      {
        key: 'floorAreaSqm',
        labelAr: 'مساحة المنشأة (م²)',
        labelEn: 'Facility floor area (m²)',
        type: 'number',
        required: true,
        min: 1,
        max: 10_000_000,
      },
      {
        key: 'productionLines',
        labelAr: 'عدد خطوط الإنتاج',
        labelEn: 'Production lines',
        type: 'number',
        required: true,
        min: 1,
        max: 10_000,
      },
      {
        key: 'workerCount',
        labelAr: 'عدد العمال',
        labelEn: 'Worker count',
        type: 'number',
        required: true,
        min: 1,
        max: 500_000,
      },
      {
        key: 'annualCapacity',
        labelAr: 'الطاقة الإنتاجية السنوية',
        labelEn: 'Annual production capacity',
        type: 'text',
        required: true,
        minLength: 2,
        maxLength: 160,
      },
      { key: 'oemAvailable', labelAr: 'تصنيع بمواصفات المشتري (OEM)', labelEn: 'OEM available', type: 'boolean' },
      { key: 'odmAvailable', labelAr: 'تصميم وتصنيع (ODM)', labelEn: 'ODM available', type: 'boolean' },
      { key: 'privateLabelSupported', labelAr: 'دعم العلامة الخاصة', labelEn: 'Private label supported', type: 'boolean' },
      { key: 'minOrderQuantity', labelAr: 'أقل كمية طلب', labelEn: 'Minimum order quantity', type: 'number', min: 1, max: 100_000_000 },
      { key: 'leadTimeDays', labelAr: 'مدة الإنتاج بالأيام', labelEn: 'Lead time (days)', type: 'number', min: 1, max: 3650 },
      { key: 'certifications', labelAr: 'الشهادات الحالية', labelEn: 'Certifications', type: 'multiselect', options: CERTIFICATION_OPTIONS },
    ],
    documents: [
      ...COMMON_DOCUMENTS,
      { kind: 'INDUSTRIAL_LICENSE', labelAr: 'الرخصة الصناعية', labelEn: 'Industrial license', required: true },
      { kind: 'ISO_CERTIFICATE', labelAr: 'شهادات الجودة (ISO)', labelEn: 'ISO certificate', required: false },
      { kind: 'SAFETY_PERMIT', labelAr: 'تصريح السلامة', labelEn: 'Safety permit', required: false },
      { kind: 'FACILITY_PHOTO', labelAr: 'صور المنشأة وخطوط الإنتاج', labelEn: 'Facility photos', required: false },
    ],
  },
  TRADING_COMPANY: {
    kind: 'TRADING_COMPANY',
    labelAr: 'شركة تجارية',
    labelEn: 'Trading company',
    fields: [
      ...COMMON_FIELDS,
      {
        key: 'tradingActivities',
        labelAr: 'الأنشطة التجارية',
        labelEn: 'Trading activities',
        type: 'multiselect',
        required: true,
        options: [
          opt('IMPORT', 'استيراد', 'Import'),
          opt('EXPORT', 'تصدير', 'Export'),
          opt('WHOLESALE', 'تجارة الجملة', 'Wholesale'),
          opt('DISTRIBUTION', 'توزيع', 'Distribution'),
          opt('RETAIL', 'تجزئة', 'Retail'),
          opt('AGENCY', 'وكالات تجارية', 'Agency'),
          opt('E_COMMERCE', 'التجارة الإلكترونية', 'E-commerce'),
        ],
      },
      { key: 'productCategories', labelAr: 'فئات المنتجات المتداولة', labelEn: 'Product categories', type: 'textarea', required: true, minLength: 3, maxLength: 600 },
      { key: 'importExportLicenseNumber', labelAr: 'رقم رخصة الاستيراد / التصدير', labelEn: 'Import/export license number', type: 'text', required: true, minLength: 3, maxLength: 60 },
      { key: 'brandsRepresented', labelAr: 'العلامات التجارية الممثلة', labelEn: 'Brands represented', type: 'textarea', maxLength: 400 },
      { key: 'supplierCountries', labelAr: 'دول التوريد الرئيسية', labelEn: 'Main supplier countries', type: 'text', maxLength: 200 },
      { key: 'annualTradeVolumeUsd', labelAr: 'حجم التداول السنوي التقديري (دولار)', labelEn: 'Estimated annual trade volume (USD)', type: 'number', min: 0, max: 100_000_000_000 },
      { key: 'hasOwnWarehouse', labelAr: 'تمتلك مستودعًا خاصًا', labelEn: 'Has own warehouse', type: 'boolean' },
    ],
    documents: [
      ...COMMON_DOCUMENTS,
      { kind: 'IMPORT_EXPORT_LICENSE', labelAr: 'رخصة الاستيراد / التصدير', labelEn: 'Import/export license', required: true },
      { kind: 'SERVICE_CONTRACTS', labelAr: 'عقود توريد أو وكالة', labelEn: 'Supply or agency contracts', required: false },
    ],
  },
  SUPPLY_CHAIN: {
    kind: 'SUPPLY_CHAIN',
    labelAr: 'سلاسل إمداد وتوريد',
    labelEn: 'Supply chain',
    fields: [
      ...COMMON_FIELDS,
      {
        key: 'supplyChainServices',
        labelAr: 'خدمات سلسلة الإمداد المقدمة',
        labelEn: 'Supply chain services',
        type: 'multiselect',
        required: true,
        options: [
          opt('SOURCING', 'تحديد الموردين', 'Sourcing'),
          opt('PROCUREMENT', 'المشتريات', 'Procurement'),
          opt('SUPPLIER_MANAGEMENT', 'إدارة الموردين', 'Supplier management'),
          opt('WAREHOUSING', 'التخزين', 'Warehousing'),
          opt('QUALITY_ASSURANCE', 'ضمان الجودة', 'Quality assurance'),
          opt('LOGISTICS_COORDINATION', 'تنسيق النقل', 'Logistics coordination'),
          opt('INVENTORY_PLANNING', 'تخطيط المخزون', 'Inventory planning'),
        ],
      },
      { key: 'coveredRegions', labelAr: 'المناطق التي تغطيها الخدمة', labelEn: 'Covered regions', type: 'textarea', required: true, minLength: 2, maxLength: 400 },
      { key: 'managedCategories', labelAr: 'فئات التوريد المُدارة', labelEn: 'Managed categories', type: 'textarea', required: true, minLength: 3, maxLength: 600 },
      { key: 'warehouseCount', labelAr: 'عدد المستودعات', labelEn: 'Warehouse count', type: 'number', required: true, min: 0, max: 100_000 },
      { key: 'storageCapacitySqm', labelAr: 'السعة التخزينية (م²)', labelEn: 'Storage capacity (m²)', type: 'number', min: 0, max: 100_000_000 },
      { key: 'erpSystems', labelAr: 'أنظمة ERP المستخدمة', labelEn: 'ERP systems used', type: 'text', maxLength: 200 },
      { key: 'annualProcurementVolumeUsd', labelAr: 'حجم المشتريات السنوي (دولار)', labelEn: 'Annual procurement volume (USD)', type: 'number', min: 0, max: 100_000_000_000 },
      {
        key: 'certifications',
        labelAr: 'الشهادات المهنية',
        labelEn: 'Professional certifications',
        type: 'multiselect',
        options: [
          opt('ISO_9001', 'ISO 9001', 'ISO 9001'),
          opt('ISO_14001', 'ISO 14001', 'ISO 14001'),
          opt('SCOR', 'SCOR', 'SCOR'),
          opt('ISO_28000', 'ISO 28000', 'ISO 28000'),
          opt('OTHER', 'أخرى', 'Other'),
        ],
      },
    ],
    documents: [
      ...COMMON_DOCUMENTS,
      { kind: 'ISO_CERTIFICATE', labelAr: 'شهادة نظام الجودة / الإمداد', labelEn: 'Quality / supply chain certificate', required: false },
      { kind: 'SERVICE_CONTRACTS', labelAr: 'عقود إدارة توريد', labelEn: 'Supply management contracts', required: false },
    ],
  },
  LOGISTICS: {
    kind: 'LOGISTICS',
    labelAr: 'شركة خدمات لوجستية',
    labelEn: 'Logistics provider',
    fields: [
      ...COMMON_FIELDS,
      {
        key: 'transportModes',
        labelAr: 'وسائل النقل',
        labelEn: 'Transport modes',
        type: 'multiselect',
        required: true,
        options: [
          opt('ROAD', 'بري', 'Road'),
          opt('SEA', 'بحري', 'Sea'),
          opt('AIR', 'جوي', 'Air'),
          opt('RAIL', 'سككي', 'Rail'),
          opt('MULTIMODAL', 'متعدد الوسائط', 'Multimodal'),
        ],
      },
      { key: 'serviceRegions', labelAr: 'مناطق التشغيل', labelEn: 'Service regions', type: 'textarea', required: true, minLength: 2, maxLength: 500 },
      { key: 'transportLicenseNumber', labelAr: 'رقم رخصة النقل / الشحن', labelEn: 'Transport license number', type: 'text', required: true, minLength: 3, maxLength: 60 },
      { key: 'fleetSize', labelAr: 'حجم الأسطول أو عدد المركبات', labelEn: 'Fleet size', type: 'number', required: true, min: 1, max: 1_000_000 },
      { key: 'warehouseCount', labelAr: 'عدد المستودعات / نقاط التجميع', labelEn: 'Warehouse / hub count', type: 'number', required: true, min: 0, max: 100_000 },
      { key: 'customsClearance', labelAr: 'تقديم خدمة التخليص الجمركي', labelEn: 'Customs clearance', type: 'boolean' },
      { key: 'coldChainSupported', labelAr: 'دعم سلسلة التبريد', labelEn: 'Cold chain supported', type: 'boolean' },
      { key: 'trackingIntegrationSupported', labelAr: 'دعم تتبع الشحنات آليًا', labelEn: 'Automated tracking supported', type: 'boolean' },
      { key: 'insuranceProvider', labelAr: 'مزوّد تأمين البضائع', labelEn: 'Cargo insurance provider', type: 'text', maxLength: 160 },
    ],
    documents: [
      ...COMMON_DOCUMENTS,
      { kind: 'TRANSPORT_LICENSE', labelAr: 'رخصة النقل / التشغيل', labelEn: 'Transport operating license', required: true },
      { kind: 'INSURANCE_CERTIFICATE', labelAr: 'وثيقة تأمين البضائع', labelEn: 'Cargo insurance certificate', required: false },
    ],
  },
  CONSULTING_OFFICE: {
    kind: 'CONSULTING_OFFICE',
    labelAr: 'مكتب استشاري',
    labelEn: 'Consulting office',
    fields: [
      ...COMMON_FIELDS,
      {
        key: 'consultingSpecialties',
        labelAr: 'التخصصات الاستشارية',
        labelEn: 'Consulting specialties',
        type: 'multiselect',
        required: true,
        options: [
          opt('MANUFACTURING', 'استشارات التصنيع', 'Manufacturing'),
          opt('QUALITY', 'إدارة الجودة', 'Quality management'),
          opt('SUPPLY_CHAIN', 'سلاسل الإمداد', 'Supply chain'),
          opt('COMPLIANCE', 'الامتثال والمعايير', 'Compliance & standards'),
          opt('PRODUCT_DEVELOPMENT', 'تطوير المنتجات', 'Product development'),
          opt('INVESTMENT', 'الدراسات الاستثمارية', 'Investment advisory'),
          opt('ERP', 'أنظمة المؤسسات', 'ERP advisory'),
          opt('SUSTAINABILITY', 'الاستدامة', 'Sustainability'),
        ],
      },
      { key: 'industriesServed', labelAr: 'القطاعات التي تخدمها', labelEn: 'Industries served', type: 'textarea', required: true, minLength: 2, maxLength: 500 },
      { key: 'professionalLicenseNumber', labelAr: 'رقم الترخيص المهني / الاستشاري', labelEn: 'Professional license number', type: 'text', required: true, minLength: 3, maxLength: 60 },
      { key: 'seniorConsultantsCount', labelAr: 'عدد الاستشاريين الرئيسيين', labelEn: 'Senior consultants', type: 'number', required: true, min: 1, max: 100_000 },
      { key: 'completedProjectsCount', labelAr: 'عدد المشاريع المنجزة', labelEn: 'Completed projects', type: 'number', required: true, min: 0, max: 1_000_000 },
      { key: 'serviceRegions', labelAr: 'مناطق تقديم الخدمة', labelEn: 'Service regions', type: 'text', maxLength: 200 },
      { key: 'degreesOrAccreditations', labelAr: 'الاعتمادات الأكاديمية والمهنية', labelEn: 'Academic / professional accreditations', type: 'textarea', maxLength: 400 },
    ],
    documents: [
      ...COMMON_DOCUMENTS,
      { kind: 'PROFESSIONAL_LICENSE', labelAr: 'الترخيص المهني / الاستشاري', labelEn: 'Professional consulting license', required: true },
      { kind: 'PORTFOLIO', labelAr: 'ملف المشاريع أو السيرة الذاتية', labelEn: 'Project portfolio', required: false },
      { kind: 'SERVICE_CONTRACTS', labelAr: 'نماذج عقود استشارية', labelEn: 'Sample consulting contracts', required: false },
    ],
  },
};

export function isFieldFilled(
  field: VerificationFieldSpec,
  value: VerificationData[string] | undefined,
): boolean {
  if (value === undefined || value === null) return false;
  if (field.type === 'boolean') return value === true;
  if (field.type === 'number') return typeof value === 'number' && Number.isFinite(value);
  if (Array.isArray(value)) return value.length > 0;
  return typeof value === 'string' && value.trim().length >= (field.minLength ?? 1);
}

export function getMissingRequirements(
  kind: VerificationKind,
  data: VerificationData,
  documentKinds: readonly string[],
) {
  const schema = VERIFICATION_SCHEMAS[kind];
  return {
    fields: schema.fields
      .filter((field) => field.required && !isFieldFilled(field, data[field.key]))
      .map((field) => field.key),
    documents: schema.documents
      .filter((doc) => doc.required && !documentKinds.includes(doc.kind))
      .map((doc) => doc.kind),
  };
}

export function computeVerificationCompleteness(
  kind: VerificationKind,
  data: VerificationData,
  documentKinds: readonly string[],
): number {
  const schema = VERIFICATION_SCHEMAS[kind];
  const requiredFields = schema.fields.filter((field) => field.required);
  const requiredDocuments = schema.documents.filter((doc) => doc.required);
  const fieldsDone = requiredFields.filter((field) => isFieldFilled(field, data[field.key])).length;
  const docsDone = requiredDocuments.filter((doc) => documentKinds.includes(doc.kind)).length;
  const fieldScore = requiredFields.length > 0 ? fieldsDone / requiredFields.length : 1;
  const docScore = requiredDocuments.length > 0 ? docsDone / requiredDocuments.length : 1;
  const declarationDone = data.declarationAccepted === true ? 1 : 0;
  return Math.round((fieldScore * 0.65 + docScore * 0.25 + declarationDone * 0.1) * 100);
}
