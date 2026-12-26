/**
 * Pure, platform-independent permission and access model shared by the Express
 * API and the Expo client (including DEMO mode). Keep this file free of
 * Node/Prisma/Zod/React dependencies so both tsc-server and Metro can bundle it.
 */

export type MembershipRole = 'OWNER' | 'ADMIN' | 'MEMBER' | 'QUALITY';
export type BusinessRole =
  | 'SUPER_ADMIN'
  | 'ADMINISTRATOR'
  | 'CUSTOMER'
  | 'TRADER'
  | 'WHOLESALER'
  | 'FACTORY_OWNER'
  | 'FACTORY_MANAGER'
  | 'SUPPLIER'
  | 'MANUFACTURER'
  | 'IMPORTER'
  | 'EXPORTER'
  | 'LOGISTICS_PROVIDER'
  | 'SUPPLY_CHAIN'
  | 'CONSULTING_OFFICE'
  | 'QUALITY_INSPECTOR'
  | 'SUPPORT_AGENT';
export type AppRole = 'PLATFORM_ADMIN' | MembershipRole | BusinessRole;
export type PlatformRole = AppRole;
export type RegistrationKind =
  | 'FACTORY'
  | 'TRADING_COMPANY'
  | 'SUPPLY_CHAIN'
  | 'LOGISTICS'
  | 'CONSULTING_OFFICE';
export type AccountType = 'BUYER' | 'SUPPLIER';

export const MEMBERSHIP_ROLES: readonly MembershipRole[] = ['OWNER', 'ADMIN', 'MEMBER', 'QUALITY'];

export const PERMISSION_KEYS = [
  'dashboard.view',
  'organization.view',
  'organization.manage',
  'membership.manage',
  'organization.audit',
  'supplierProfile.manage',
  'supplier.verification.review',
  'industry.manage',
  'industry.schema.manage',
  'rfq.view',
  'rfq.create',
  'rfq.manage',
  'rfq.publish',
  'rfq.invite',
  'rfq.award',
  'quote.view',
  'quote.create',
  'quote.manage',
  'purchaseOrder.view',
  'purchaseOrder.manage',
  'sample.manage',
  'milestone.manage',
  'evidence.upload',
  'product.view',
  'product.manage',
  'inspection.view',
  'inspection.manage',
  'inspection.review',
  'message.view',
  'message.send',
  'escrow.view',
  'escrow.manage',
  'escrow.release',
  'shipment.view',
  'shipment.manage',
  'notification.view',
  'platform.admin',
  'factory.view',
  'factory.manage',
  'factory.verify',
  'certificate.manage',
  'certificate.verify',
  'wholesale.view',
  'wholesale.manage',
  'wholesale.approve',
  'manufacturing.view',
  'manufacturing.manage',
  'businessOrder.view',
  'businessOrder.manage',
  'payment.view',
  'payment.manage',
  'logistics.manage',
  'qualityInspection.manage',
  'qualityInspection.inspect',
  'financialService.view',
  'financialService.request',
  'financialService.review',
  'entrepreneur.manage',
  'observatory.view',
  'observatory.manage',
  'loyalty.view',
  'loyalty.manage',
  'review.create',
  'support.view',
  'support.manage',
  'ai.use',
  'analytics.view',
] as const;

export type PermissionKey = (typeof PERMISSION_KEYS)[number];

export const PERMISSION_GROUPS: Record<string, { ar: string; en: string }> = {
  'عام': { ar: 'عام', en: 'General' },
  'المؤسسة': { ar: 'المؤسسة', en: 'Organization' },
  'الموردون': { ar: 'الموردون', en: 'Suppliers' },
  'المنصة': { ar: 'المنصة', en: 'Platform' },
  'طلبات العرض': { ar: 'طلبات العرض', en: 'RFQs' },
  'العروض': { ar: 'العروض', en: 'Quotes' },
  'التنفيذ': { ar: 'التنفيذ', en: 'Execution' },
  'الكتالوج': { ar: 'الكتالوج', en: 'Catalog' },
  'الجودة': { ar: 'الجودة', en: 'Quality' },
  'التفاوض': { ar: 'التفاوض', en: 'Messaging' },
  'الضمان': { ar: 'الضمان', en: 'Escrow' },
  'اللوجستيات': { ar: 'اللوجستيات', en: 'Logistics' },
  'المصانع': { ar: 'المصانع', en: 'Factories' },
  'الجملة': { ar: 'الجملة', en: 'Wholesale' },
  'التصنيع': { ar: 'التصنيع', en: 'Manufacturing' },
  'الطلبات': { ar: 'الطلبات', en: 'Orders' },
  'المالية': { ar: 'المالية', en: 'Finance' },
  'ريادة الأعمال': { ar: 'ريادة الأعمال', en: 'Entrepreneurship' },
  'التحليلات': { ar: 'التحليلات', en: 'Analytics' },
  'الولاء': { ar: 'الولاء', en: 'Loyalty' },
  'السمعة': { ar: 'السمعة', en: 'Reputation' },
  'الدعم': { ar: 'الدعم', en: 'Support' },
  'الذكاء الاصطناعي': { ar: 'الذكاء الاصطناعي', en: 'AI' },
};

export interface PermissionDefinition {
  key: PermissionKey;
  label: string;
  labelEn: string;
  group: string;
  description: string;
}

export const PERMISSION_CATALOG: readonly PermissionDefinition[] = [
  { key: 'dashboard.view', label: 'عرض لوحة التحكم', labelEn: 'View Dashboard', group: 'عام', description: 'الوصول إلى مساحة العمل الخاصة بالدور' },
  { key: 'organization.view', label: 'عرض المؤسسة', labelEn: 'View Organization', group: 'المؤسسة', description: 'عرض بيانات المؤسسة والعضويات' },
  { key: 'organization.manage', label: 'إدارة بيانات المؤسسة', labelEn: 'Manage Organization', group: 'المؤسسة', description: 'تعديل بيانات المؤسسة' },
  { key: 'membership.manage', label: 'إدارة الأعضاء والأدوار', labelEn: 'Manage Members', group: 'المؤسسة', description: 'إضافة عضو وتغيير دوره أو تعليقه' },
  { key: 'organization.audit', label: 'عرض سجل التدقيق', labelEn: 'View Org Audit', group: 'المؤسسة', description: 'مراجعة أحداث المؤسسة' },
  { key: 'supplierProfile.manage', label: 'إدارة ملف المورد', labelEn: 'Manage Supplier Profile', group: 'الموردون', description: 'تحديث القدرات وبيانات الاعتماد' },
  { key: 'supplier.verification.review', label: 'اعتماد الموردين', labelEn: 'Review Supplier Verification', group: 'الموردون', description: 'مراجعة طلبات الاعتماد' },
  { key: 'industry.manage', label: 'إدارة القطاعات', labelEn: 'Manage Industries', group: 'المنصة', description: 'إنشاء القطاعات وتعديلها' },
  { key: 'industry.schema.manage', label: 'إدارة مخططات القطاعات', labelEn: 'Manage Industry Schemas', group: 'المنصة', description: 'إنشاء إصدارات المخططات ونشرها' },
  { key: 'rfq.view', label: 'عرض طلبات العرض', labelEn: 'View RFQs', group: 'طلبات العرض', description: 'عرض الطلبات المرتبطة بالمؤسسة' },
  { key: 'rfq.create', label: 'إنشاء طلب عرض', labelEn: 'Create RFQ', group: 'طلبات العرض', description: 'إنشاء مسودة طلب عرض جديد' },
  { key: 'rfq.manage', label: 'تعديل طلب العرض', labelEn: 'Manage RFQ', group: 'طلبات العرض', description: 'تعديل مسودة الطلب' },
  { key: 'rfq.publish', label: 'نشر أو إغلاق طلب العرض', labelEn: 'Publish RFQ', group: 'طلبات العرض', description: 'تغيير حالة الطلب' },
  { key: 'rfq.invite', label: 'دعوة الموردين', labelEn: 'Invite Suppliers', group: 'طلبات العرض', description: 'دعوة الموردين المعتمدين' },
  { key: 'rfq.award', label: 'ترسية العرض', labelEn: 'Award Quote', group: 'طلبات العرض', description: 'اختيار العرض وإنشاء أمر الشراء' },
  { key: 'quote.view', label: 'عرض العروض', labelEn: 'View Quotes', group: 'العروض', description: 'عرض العروض المرتبطة' },
  { key: 'quote.create', label: 'تقديم عرض', labelEn: 'Create Quote', group: 'العروض', description: 'إرسال عرض أو مراجعة جديدة' },
  { key: 'quote.manage', label: 'إدارة العرض', labelEn: 'Manage Quote', group: 'العروض', description: 'تعديل حالة العرض' },
  { key: 'purchaseOrder.view', label: 'عرض أوامر الشراء', labelEn: 'View Purchase Orders', group: 'التنفيذ', description: 'عرض أوامر الشراء المرتبطة' },
  { key: 'purchaseOrder.manage', label: 'إدارة أمر الشراء', labelEn: 'Manage Purchase Order', group: 'التنفيذ', description: 'تغيير حالة أمر الشراء' },
  { key: 'sample.manage', label: 'إدارة العينات', labelEn: 'Manage Samples', group: 'التنفيذ', description: 'إنشاء العينات وتحديث حالتها' },
  { key: 'milestone.manage', label: 'إدارة مراحل الإنتاج', labelEn: 'Manage Milestones', group: 'التنفيذ', description: 'إضافة المراحل وتحديث حالتها' },
  { key: 'evidence.upload', label: 'رفع الأدلة', labelEn: 'Upload Evidence', group: 'التنفيذ', description: 'تسجيل ملفات الإثبات والجودة' },
  { key: 'product.view', label: 'عرض الكتالوج', labelEn: 'View Products', group: 'الكتالوج', description: 'البحث في المنتجات والقدرات' },
  { key: 'product.manage', label: 'إدارة الكتالوج', labelEn: 'Manage Products', group: 'الكتالوج', description: 'إضافة منتجات المصنع وتعديلها' },
  { key: 'inspection.view', label: 'عرض تقارير الفحص', labelEn: 'View Inspections', group: 'الجودة', description: 'عرض تقارير التدقيق والفحص' },
  { key: 'inspection.manage', label: 'إدارة تقارير الفحص', labelEn: 'Manage Inspections', group: 'الجودة', description: 'إضافة تقارير الفحص وتحديث حالتها' },
  { key: 'inspection.review', label: 'اعتماد تقارير الفحص', labelEn: 'Review Inspections', group: 'الجودة', description: 'مراجعة تقارير التدقيق من قبل المنصة' },
  { key: 'message.view', label: 'عرض المحادثات', labelEn: 'View Messages', group: 'التفاوض', description: 'عرض سلاسل المحادثة المرتبطة' },
  { key: 'message.send', label: 'إرسال الرسائل', labelEn: 'Send Messages', group: 'التفاوض', description: 'إرسال الرسائل وعروض التفاوض' },
  { key: 'escrow.view', label: 'عرض الضمان', labelEn: 'View Escrow', group: 'الضمان', description: 'عرض سجل الضمان' },
  { key: 'escrow.manage', label: 'إدارة الضمان', labelEn: 'Manage Escrow', group: 'الضمان', description: 'إنشاء الضمان وتسجيل الشروط' },
  { key: 'escrow.release', label: 'تحرير الضمان', labelEn: 'Release Escrow', group: 'الضمان', description: 'تحرير المبالغ بعد تحقق الشروط' },
  { key: 'shipment.view', label: 'عرض الشحن', labelEn: 'View Shipments', group: 'اللوجستيات', description: 'عرض بيانات الشحن والتتبع' },
  { key: 'shipment.manage', label: 'إدارة الشحن', labelEn: 'Manage Shipments', group: 'اللوجستيات', description: 'تسجيل الشحن وتحديث حالته' },
  { key: 'notification.view', label: 'عرض التنبيهات', labelEn: 'View Notifications', group: 'عام', description: 'عرض تنبيهات الحساب' },
  { key: 'platform.admin', label: 'إدارة المنصة', labelEn: 'Platform Admin', group: 'المنصة', description: 'إدارة الحسابات والمؤسسات على مستوى المنصة' },
  { key: 'factory.view', label: 'عرض المصانع', labelEn: 'View Factories', group: 'المصانع', description: 'استعراض ملفات المصانع والقدرات' },
  { key: 'factory.manage', label: 'إدارة المصنع', labelEn: 'Manage Factory', group: 'المصانع', description: 'إنشاء وتعديل ملفات المصنع ووثائقه' },
  { key: 'factory.verify', label: 'التحقق من المصانع', labelEn: 'Verify Factories', group: 'المصانع', description: 'اعتماد أو رفض طلبات توثيق المصانع' },
  { key: 'certificate.manage', label: 'إدارة الشهادات', labelEn: 'Manage Certificates', group: 'الجودة', description: 'رفع وإدارة شهادات الجودة والمطابقة' },
  { key: 'certificate.verify', label: 'اعتماد الشهادات', labelEn: 'Verify Certificates', group: 'الجودة', description: 'مراجعة واعتماد الشهادات' },
  { key: 'wholesale.view', label: 'عرض الجملة', labelEn: 'View Wholesale', group: 'الجملة', description: 'عرض أسعار الجملة وحسابات التداول' },
  { key: 'wholesale.manage', label: 'إدارة الجملة', labelEn: 'Manage Wholesale', group: 'الجملة', description: 'التقديم لحساب جملة وإدارة شرائح الأسعار' },
  { key: 'wholesale.approve', label: 'اعتماد حسابات الجملة', labelEn: 'Approve Wholesale', group: 'الجملة', description: 'مراجعة واعتماد حسابات الجملة' },
  { key: 'manufacturing.view', label: 'عرض مشاريع التصنيع', labelEn: 'View Manufacturing', group: 'التصنيع', description: 'متابعة مشاريع التصنيع والعلامة الخاصة' },
  { key: 'manufacturing.manage', label: 'إدارة مشاريع التصنيع', labelEn: 'Manage Manufacturing', group: 'التصنيع', description: 'إنشاء وتحديث مشاريع التصنيع وPrivate Label' },
  { key: 'businessOrder.view', label: 'عرض الطلبات التجارية', labelEn: 'View Business Orders', group: 'الطلبات', description: 'عرض طلبات التجزئة والجملة والتصنيع' },
  { key: 'businessOrder.manage', label: 'إدارة الطلبات التجارية', labelEn: 'Manage Business Orders', group: 'الطلبات', description: 'إنشاء وتحديث الطلبات التجارية' },
  { key: 'payment.view', label: 'عرض المدفوعات', labelEn: 'View Payments', group: 'المالية', description: 'عرض سجل المعاملات المالية' },
  { key: 'payment.manage', label: 'إدارة المدفوعات', labelEn: 'Manage Payments', group: 'المالية', description: 'بدء جلسات الدفع وتحديث المعاملات' },
  { key: 'logistics.manage', label: 'إدارة الخدمات اللوجستية', labelEn: 'Manage Logistics', group: 'اللوجستيات', description: 'إدارة ملفات مزودي الشحن والتتبع' },
  { key: 'qualityInspection.manage', label: 'إدارة طلبات الفحص', labelEn: 'Manage Quality Inspections', group: 'الجودة', description: 'طلب وتعيين فحوصات الجودة' },
  { key: 'qualityInspection.inspect', label: 'تنفيذ فحص الجودة', labelEn: 'Execute Inspection', group: 'الجودة', description: 'تسجيل نتائج الفحص وقوائم التحقق' },
  { key: 'financialService.view', label: 'عرض الخدمات التمويلية', labelEn: 'View Financial Services', group: 'المالية', description: 'تصفح دليل الخدمات المالية' },
  { key: 'financialService.request', label: 'طلب خدمة تمويلية', labelEn: 'Request Financial Service', group: 'المالية', description: 'تقديم طلب تمويل أو اعتماد مستندي' },
  { key: 'financialService.review', label: 'مراجعة طلبات التمويل', labelEn: 'Review Financial Requests', group: 'المالية', description: 'مراجعة الطلبات المالية' },
  { key: 'entrepreneur.manage', label: 'إدارة خطط رواد الأعمال', labelEn: 'Manage Entrepreneur Plans', group: 'ريادة الأعمال', description: 'إنشاء خطط إطلاق المنتجات' },
  { key: 'observatory.view', label: 'عرض مرصد السوق', labelEn: 'View Market Observatory', group: 'التحليلات', description: 'الاطلاع على مؤشرات السوق الصناعي' },
  { key: 'observatory.manage', label: 'إدارة مرصد السوق', labelEn: 'Manage Market Observatory', group: 'التحليلات', description: 'نشر تحديثات مرصد السوق' },
  { key: 'loyalty.view', label: 'عرض المكافآت', labelEn: 'View Rewards', group: 'الولاء', description: 'عرض رصيد النقاط والمزايا' },
  { key: 'loyalty.manage', label: 'إدارة المكافآت', labelEn: 'Manage Rewards', group: 'الولاء', description: 'تعديل أو منح نقاط الولاء' },
  { key: 'review.create', label: 'إضافة تقييم', labelEn: 'Create Review', group: 'السمعة', description: 'تقييم المصانع والمنتجات' },
  { key: 'support.view', label: 'عرض تذاكر الدعم', labelEn: 'View Support Tickets', group: 'الدعم', description: 'متابعة طلبات الدعم والنزاعات' },
  { key: 'support.manage', label: 'إدارة تذاكر الدعم', labelEn: 'Manage Support Tickets', group: 'الدعم', description: 'معالجة وتوجيه تذاكر الدعم' },
  { key: 'ai.use', label: 'استخدام المساعد الذكي', labelEn: 'Use AI Assistant', group: 'الذكاء الاصطناعي', description: 'الاستفادة من مساعد Gemini والبحث الذكي' },
  { key: 'analytics.view', label: 'عرض التحليلات والتقارير', labelEn: 'View Analytics', group: 'التحليلات', description: 'عرض مؤشرات الأداء والتقارير' },
];

export const PERMISSION_META: Readonly<Record<PermissionKey, PermissionDefinition>> =
  Object.fromEntries(PERMISSION_CATALOG.map((item) => [item.key, item])) as Record<PermissionKey, PermissionDefinition>;

export const PERMISSION_LABELS: Record<PermissionKey, string> =
  Object.fromEntries(PERMISSION_CATALOG.map((item) => [item.key, item.label])) as Record<PermissionKey, string>;

export const PERMISSION_LABELS_EN: Record<PermissionKey, string> =
  Object.fromEntries(PERMISSION_CATALOG.map((item) => [item.key, item.labelEn])) as Record<PermissionKey, string>;

export const ROLE_LABELS: Record<AppRole, string> = {
  PLATFORM_ADMIN: 'مدير المنصة',
  SUPER_ADMIN: 'المشرف الأعلى',
  ADMINISTRATOR: 'مدير النظام',
  OWNER: 'المالك',
  ADMIN: 'مدير المؤسسة',
  MEMBER: 'عضو',
  QUALITY: 'مسؤول الجودة',
  CUSTOMER: 'عميل',
  TRADER: 'تاجر',
  WHOLESALER: 'تاجر جملة',
  FACTORY_OWNER: 'مالك مصنع',
  FACTORY_MANAGER: 'مدير مصنع',
  SUPPLIER: 'مورّد',
  MANUFACTURER: 'مصنّع',
  IMPORTER: 'مستورد',
  EXPORTER: 'مصدّر',
  LOGISTICS_PROVIDER: 'مزود خدمات لوجستية',
  SUPPLY_CHAIN: 'سلاسل امداد وتوريد',
  CONSULTING_OFFICE: 'مكتب استشاري',
  QUALITY_INSPECTOR: 'مفتش جودة',
  SUPPORT_AGENT: 'وكيل دعم',
};

export const ROLE_LABELS_EN: Record<AppRole, string> = {
  PLATFORM_ADMIN: 'Platform Admin',
  SUPER_ADMIN: 'Super Admin',
  ADMINISTRATOR: 'Administrator',
  OWNER: 'Owner',
  ADMIN: 'Organization Admin',
  MEMBER: 'Member',
  QUALITY: 'Quality Officer',
  CUSTOMER: 'Customer',
  TRADER: 'Trader',
  WHOLESALER: 'Wholesaler',
  FACTORY_OWNER: 'Factory Owner',
  FACTORY_MANAGER: 'Factory Manager',
  SUPPLIER: 'Supplier',
  MANUFACTURER: 'Manufacturer',
  IMPORTER: 'Importer',
  EXPORTER: 'Exporter',
  LOGISTICS_PROVIDER: 'Logistics Provider',
  SUPPLY_CHAIN: 'Supply Chain',
  CONSULTING_OFFICE: 'Consulting Office',
  QUALITY_INSPECTOR: 'Quality Inspector',
  SUPPORT_AGENT: 'Support Agent',
};

export const REGISTRATION_ACCOUNT_KIND_ROLES = {
  FACTORY: { accountType: 'SUPPLIER', businessRole: 'FACTORY_OWNER' },
  TRADING_COMPANY: { accountType: 'BUYER', businessRole: 'TRADER' },
  SUPPLY_CHAIN: { accountType: 'BUYER', businessRole: 'SUPPLY_CHAIN' },
  LOGISTICS: { accountType: 'BUYER', businessRole: 'LOGISTICS_PROVIDER' },
  CONSULTING_OFFICE: { accountType: 'BUYER', businessRole: 'CONSULTING_OFFICE' },
} as const satisfies Record<RegistrationKind, { accountType: AccountType; businessRole: BusinessRole }>;

export type RegistrationAccountResolution = {
  accountType: 'BUYER' | 'SUPPLIER';
  businessRole: BusinessRole;
};

export const ACCOUNT_TYPE_PROFILES: readonly {
  kind: RegistrationKind;
  accountType: 'BUYER' | 'SUPPLIER';
  businessRole: BusinessRole;
  titleAr: string;
  titleEn: string;
  summaryAr: string;
  summaryEn: string;
  glyph: string;
  highlights: readonly PermissionKey[];
}[] = [
  {
    kind: 'FACTORY',
    accountType: 'SUPPLIER',
    businessRole: 'FACTORY_OWNER',
    titleAr: 'مصنع / مورد',
    titleEn: 'Factory / Supplier',
    summaryAr: 'إدارة ملف المصنع، استقبال طلبات العرض، تقديم العروض، وتنفيذ مراحل الإنتاج والشحن.',
    summaryEn: 'Manage your factory profile, receive RFQs, submit quotes, and execute production & shipping.',
    glyph: '◈',
    highlights: ['factory.manage', 'quote.create', 'milestone.manage'],
  },
  {
    kind: 'TRADING_COMPANY',
    accountType: 'BUYER',
    businessRole: 'TRADER',
    titleAr: 'شركة تجارية',
    titleEn: 'Trading Company',
    summaryAr: 'إنشاء طلبات العرض، دعوة الموردين، ترسية العروض، وإدارة أوامر الشراء والضمان.',
    summaryEn: 'Create RFQs, invite suppliers, award quotes, and manage purchase orders and escrow.',
    glyph: '◇',
    highlights: ['rfq.create', 'rfq.award', 'escrow.manage'],
  },
  {
    kind: 'SUPPLY_CHAIN',
    accountType: 'BUYER',
    businessRole: 'SUPPLY_CHAIN',
    titleAr: 'سلاسل الإمداد والتوريد',
    titleEn: 'Supply Chain',
    summaryAr: 'تنسيق التوريد والطلبات والشحن واللوجستيات عبر سلسلة الإمداد من لوحة واحدة.',
    summaryEn: 'Coordinate sourcing, orders, shipments, and logistics across the supply chain.',
    glyph: '⇄',
    highlights: ['rfq.create', 'shipment.manage', 'logistics.manage'],
  },
  {
    kind: 'LOGISTICS',
    accountType: 'BUYER',
    businessRole: 'LOGISTICS_PROVIDER',
    titleAr: 'مزود خدمات لوجستية',
    titleEn: 'Logistics Provider',
    summaryAr: 'إدارة الشحنات ومهام التنفيذ والتتبع والتسليم المرتبطة بطلبات العملاء.',
    summaryEn: 'Manage shipments, fulfillment, tracking, and deliveries tied to client orders.',
    glyph: '➤',
    highlights: ['shipment.manage', 'logistics.manage', 'message.send'],
  },
  {
    kind: 'CONSULTING_OFFICE',
    accountType: 'BUYER',
    businessRole: 'CONSULTING_OFFICE',
    titleAr: 'مكتب استشاري',
    titleEn: 'Consulting Office',
    summaryAr: 'مراجعة المصانع والطلبات والمشاريع ومؤشرات مرصد السوق لتقديم توصيات مبنية على البيانات.',
    summaryEn: 'Review factories, orders, projects, and market insights to advise clients.',
    glyph: '✦',
    highlights: ['factory.view', 'observatory.view', 'review.create'],
  },
] as const;

const ORGANIZATION_OWNER_PERMISSIONS: readonly PermissionKey[] = [
  'dashboard.view', 'organization.view', 'organization.manage', 'membership.manage', 'organization.audit',
  'supplierProfile.manage', 'rfq.view', 'rfq.create', 'rfq.manage', 'rfq.publish', 'rfq.invite', 'rfq.award',
  'quote.view', 'quote.create', 'quote.manage', 'purchaseOrder.view', 'purchaseOrder.manage', 'sample.manage',
  'milestone.manage', 'evidence.upload', 'product.view', 'product.manage', 'inspection.view', 'inspection.manage',
  'message.view', 'message.send', 'escrow.view', 'escrow.manage', 'escrow.release', 'shipment.view',
  'shipment.manage', 'notification.view', 'factory.view', 'factory.manage', 'certificate.manage',
  'wholesale.view', 'wholesale.manage', 'manufacturing.view', 'manufacturing.manage', 'businessOrder.view',
  'businessOrder.manage', 'payment.view', 'payment.manage', 'qualityInspection.manage',
  'financialService.view', 'financialService.request', 'entrepreneur.manage', 'observatory.view',
  'loyalty.view', 'review.create', 'support.view', 'ai.use',
];

const BUYER_STANDARD_PERMISSIONS: readonly PermissionKey[] = [
  'dashboard.view', 'organization.view', 'rfq.view', 'rfq.create', 'rfq.manage', 'rfq.publish', 'rfq.invite',
  'rfq.award', 'quote.view', 'purchaseOrder.view', 'purchaseOrder.manage', 'sample.manage', 'evidence.upload',
  'product.view', 'inspection.view', 'message.view', 'message.send', 'escrow.view', 'escrow.manage',
  'escrow.release', 'shipment.view', 'notification.view', 'factory.view', 'wholesale.view', 'wholesale.manage',
  'manufacturing.view', 'manufacturing.manage', 'businessOrder.view', 'businessOrder.manage', 'payment.view',
  'payment.manage', 'qualityInspection.manage', 'financialService.view', 'financialService.request',
  'entrepreneur.manage', 'observatory.view', 'loyalty.view', 'review.create', 'support.view', 'ai.use',
];

const FACTORY_STAFF_PERMISSIONS: readonly PermissionKey[] = [
  'dashboard.view', 'organization.view', 'supplierProfile.manage', 'rfq.view', 'quote.view', 'quote.create',
  'quote.manage', 'purchaseOrder.view', 'purchaseOrder.manage', 'sample.manage', 'milestone.manage',
  'evidence.upload', 'product.view', 'product.manage', 'inspection.view', 'inspection.manage',
  'message.view', 'message.send', 'escrow.view', 'shipment.view', 'shipment.manage', 'notification.view',
  'factory.view', 'factory.manage', 'certificate.manage', 'wholesale.view', 'manufacturing.view',
  'manufacturing.manage', 'businessOrder.view', 'businessOrder.manage', 'payment.view',
  'qualityInspection.manage', 'financialService.view', 'observatory.view', 'loyalty.view',
  'support.view', 'ai.use',
];

export const ROLE_PERMISSIONS: Record<AppRole, readonly PermissionKey[]> = {
  PLATFORM_ADMIN: PERMISSION_KEYS,
  SUPER_ADMIN: PERMISSION_KEYS,
  ADMINISTRATOR: PERMISSION_KEYS,
  OWNER: ORGANIZATION_OWNER_PERMISSIONS,
  ADMIN: ORGANIZATION_OWNER_PERMISSIONS,
  MEMBER: [
    'dashboard.view', 'organization.view', 'rfq.view', 'rfq.create', 'rfq.manage', 'rfq.invite',
    'quote.view', 'quote.create', 'quote.manage', 'purchaseOrder.view', 'purchaseOrder.manage',
    'sample.manage', 'milestone.manage', 'evidence.upload', 'product.view', 'inspection.view',
    'message.view', 'message.send', 'escrow.view', 'shipment.view', 'shipment.manage',
    'notification.view', 'factory.view', 'wholesale.view', 'manufacturing.view', 'businessOrder.view',
    'businessOrder.manage', 'payment.view', 'financialService.view', 'entrepreneur.manage',
    'observatory.view', 'loyalty.view', 'review.create', 'support.view', 'ai.use',
  ],
  QUALITY: [
    'dashboard.view', 'organization.view', 'supplierProfile.manage', 'rfq.view', 'quote.view',
    'purchaseOrder.view', 'sample.manage', 'milestone.manage', 'evidence.upload', 'product.view',
    'inspection.view', 'inspection.manage', 'message.view', 'message.send', 'escrow.view',
    'shipment.view', 'notification.view', 'factory.view', 'certificate.manage', 'manufacturing.view',
    'qualityInspection.manage', 'qualityInspection.inspect', 'observatory.view', 'support.view', 'ai.use',
  ],
  CUSTOMER: [
    'dashboard.view', 'product.view', 'factory.view', 'businessOrder.view', 'businessOrder.manage',
    'payment.view', 'payment.manage', 'shipment.view', 'notification.view', 'entrepreneur.manage',
    'observatory.view', 'loyalty.view', 'review.create', 'support.view', 'ai.use',
  ],
  TRADER: BUYER_STANDARD_PERMISSIONS,
  WHOLESALER: [...BUYER_STANDARD_PERMISSIONS, 'product.manage', 'quote.create', 'quote.manage'],
  FACTORY_OWNER: [
    ...FACTORY_STAFF_PERMISSIONS, 'organization.manage', 'membership.manage', 'organization.audit',
    'escrow.manage', 'escrow.release', 'wholesale.manage', 'payment.manage',
    'financialService.request', 'review.create',
  ],
  FACTORY_MANAGER: FACTORY_STAFF_PERMISSIONS,
  SUPPLIER: FACTORY_STAFF_PERMISSIONS,
  MANUFACTURER: FACTORY_STAFF_PERMISSIONS,
  IMPORTER: BUYER_STANDARD_PERMISSIONS,
  EXPORTER: [...FACTORY_STAFF_PERMISSIONS, 'rfq.create', 'rfq.manage', 'rfq.publish', 'rfq.invite'],
  LOGISTICS_PROVIDER: [
    'dashboard.view', 'organization.view', 'organization.manage', 'purchaseOrder.view',
    'businessOrder.view', 'shipment.view', 'shipment.manage', 'logistics.manage', 'message.view',
    'message.send', 'notification.view', 'observatory.view', 'support.view', 'ai.use',
  ],
  SUPPLY_CHAIN: [
    ...BUYER_STANDARD_PERMISSIONS, 'shipment.view', 'shipment.manage', 'logistics.manage',
    'businessOrder.manage',
  ],
  CONSULTING_OFFICE: [
    'dashboard.view', 'organization.view', 'rfq.view', 'quote.view', 'purchaseOrder.view',
    'product.view', 'factory.view', 'inspection.view', 'manufacturing.view', 'businessOrder.view',
    'financialService.view', 'observatory.view', 'message.view', 'message.send', 'notification.view',
    'support.view', 'ai.use', 'review.create',
  ],
  QUALITY_INSPECTOR: [
    'dashboard.view', 'organization.view', 'factory.view', 'purchaseOrder.view', 'businessOrder.view',
    'inspection.view', 'inspection.manage', 'inspection.review', 'qualityInspection.manage',
    'qualityInspection.inspect', 'certificate.verify', 'evidence.upload', 'message.view',
    'message.send', 'notification.view', 'support.view', 'ai.use',
  ],
  SUPPORT_AGENT: [
    'dashboard.view', 'organization.view', 'rfq.view', 'quote.view', 'purchaseOrder.view',
    'businessOrder.view', 'inspection.view', 'message.view', 'message.send', 'escrow.view',
    'shipment.view', 'notification.view', 'factory.view', 'support.view', 'support.manage',
    'analytics.view', 'ai.use',
  ],
};

export const ROLE_PERMISSION_KEYS: Record<AppRole, PermissionKey[]> =
  Object.fromEntries(Object.entries(ROLE_PERMISSIONS).map(([role, keys]) => [role, [...keys]])) as Record<AppRole, PermissionKey[]>;

/**
 * Account-type-scoped membership permissions. A buyer organization and a
 * supplier organization have opposite operational responsibilities even when
 * their members share the same membership role (OWNER/ADMIN/MEMBER/QUALITY).
 */
const BUYER_BASE: readonly PermissionKey[] = [
  'dashboard.view', 'organization.view', 'notification.view', 'rfq.view', 'rfq.create',
  'rfq.manage', 'rfq.invite', 'quote.view', 'purchaseOrder.view', 'product.view', 'factory.view',
  'inspection.view', 'message.view', 'message.send', 'escrow.view', 'shipment.view',
  'wholesale.view', 'manufacturing.view', 'businessOrder.view', 'payment.view',
  'financialService.view', 'observatory.view', 'loyalty.view', 'review.create',
  'support.view', 'ai.use',
];

const BUYER_OPERATIONS: readonly PermissionKey[] = [
  'purchaseOrder.manage', 'sample.manage', 'milestone.manage', 'evidence.upload',
  'shipment.manage', 'wholesale.manage', 'manufacturing.manage', 'businessOrder.manage',
  'qualityInspection.manage', 'financialService.request', 'entrepreneur.manage',
];

const BUYER_LEADERSHIP: readonly PermissionKey[] = [
  'organization.manage', 'membership.manage', 'organization.audit',
  'rfq.publish', 'rfq.award', 'escrow.manage', 'escrow.release', 'payment.manage',
  'product.manage',
];

const SUPPLIER_BASE: readonly PermissionKey[] = [
  'dashboard.view', 'organization.view', 'notification.view', 'supplierProfile.manage',
  'rfq.view', 'quote.view', 'quote.create', 'quote.manage', 'purchaseOrder.view',
  'purchaseOrder.manage', 'sample.manage', 'milestone.manage', 'evidence.upload',
  'product.view', 'product.manage', 'inspection.view', 'inspection.manage',
  'message.view', 'message.send', 'escrow.view', 'shipment.view', 'shipment.manage',
  'factory.view', 'factory.manage', 'certificate.manage', 'wholesale.view',
  'manufacturing.view', 'manufacturing.manage', 'businessOrder.view', 'payment.view',
  'qualityInspection.manage', 'financialService.view', 'observatory.view',
  'loyalty.view', 'support.view', 'ai.use',
];

const SUPPLIER_OPERATIONS: readonly PermissionKey[] = [
  'businessOrder.manage', 'qualityInspection.inspect',
];

const SUPPLIER_LEADERSHIP: readonly PermissionKey[] = [
  'organization.manage', 'membership.manage', 'organization.audit',
  'escrow.manage', 'escrow.release', 'wholesale.manage', 'payment.manage',
  'financialService.request', 'review.create',
];

const QUALITY_SCOPED_BASE: readonly PermissionKey[] = [
  'dashboard.view', 'organization.view', 'notification.view', 'rfq.view', 'quote.view',
  'purchaseOrder.view', 'product.view', 'factory.view', 'inspection.view',
  'message.view', 'message.send', 'escrow.view', 'shipment.view', 'wholesale.view',
  'manufacturing.view', 'businessOrder.view', 'payment.view', 'financialService.view',
  'observatory.view', 'support.view', 'ai.use',
];

const QUALITY_ADDITIONS: readonly PermissionKey[] = [
  'inspection.manage', 'qualityInspection.manage', 'qualityInspection.inspect',
  'sample.manage', 'milestone.manage', 'evidence.upload',
];

function unique(keys: readonly PermissionKey[]): PermissionKey[] {
  return [...new Set(keys)];
}

function intersect(
  first: readonly PermissionKey[],
  second: readonly PermissionKey[],
): PermissionKey[] {
  const allowed = new Set<string>(second);
  return first.filter((key) => allowed.has(key));
}

export const ACCOUNT_TYPE_ROLE_PERMISSIONS: Record<
  AccountType,
  Record<MembershipRole, readonly PermissionKey[]>
> = {
  BUYER: {
    OWNER: unique([...BUYER_BASE, ...BUYER_OPERATIONS, ...BUYER_LEADERSHIP]),
    ADMIN: unique([...BUYER_BASE, ...BUYER_OPERATIONS, ...BUYER_LEADERSHIP]),
    MEMBER: unique([...BUYER_BASE, ...BUYER_OPERATIONS]),
    QUALITY: unique([...QUALITY_SCOPED_BASE, ...QUALITY_ADDITIONS]),
  },
  SUPPLIER: {
    OWNER: unique([...SUPPLIER_BASE, ...SUPPLIER_OPERATIONS, ...SUPPLIER_LEADERSHIP]),
    ADMIN: unique([...SUPPLIER_BASE, ...SUPPLIER_OPERATIONS, ...SUPPLIER_LEADERSHIP]),
    MEMBER: unique([...SUPPLIER_BASE, ...SUPPLIER_OPERATIONS]),
    QUALITY: unique([
      ...QUALITY_SCOPED_BASE, ...QUALITY_ADDITIONS,
      'supplierProfile.manage', 'factory.manage', 'certificate.manage',
    ]),
  },
};

const DEDICATED_BUSINESS_ROLES = new Set<BusinessRole>([
  'QUALITY_INSPECTOR',
  'SUPPORT_AGENT',
  'LOGISTICS_PROVIDER',
  'CONSULTING_OFFICE',
]);

/**
 * Legacy accounts registered before registration kinds existed receive the
 * generic CUSTOMER/SUPPLIER business role. Those roles describe the account's
 * side (buyer/supplier) rather than a specialized permission profile, so they
 * must not narrow the membership-role matrix for their own organization.
 */
const GENERIC_BUSINESS_ROLES = new Set<BusinessRole>(['CUSTOMER', 'SUPPLIER']);

const ROLE_RANK: Record<AppRole, number> = {
  CUSTOMER: 1,
  QUALITY: 2,
  MEMBER: 2,
  TRADER: 3,
  WHOLESALER: 3,
  IMPORTER: 3,
  EXPORTER: 3,
  SUPPLIER: 3,
  MANUFACTURER: 3,
  LOGISTICS_PROVIDER: 3,
  SUPPLY_CHAIN: 3,
  CONSULTING_OFFICE: 3,
  QUALITY_INSPECTOR: 4,
  FACTORY_MANAGER: 4,
  SUPPORT_AGENT: 4,
  ADMIN: 5,
  FACTORY_OWNER: 6,
  OWNER: 6,
  ADMINISTRATOR: 7,
  PLATFORM_ADMIN: 8,
  SUPER_ADMIN: 9,
};

export function permissionsForRole(role: AppRole | null | undefined): readonly PermissionKey[] {
  return role ? ROLE_PERMISSIONS[role] ?? [] : [];
}

export function highestRole(roles: readonly AppRole[]): AppRole | null {
  return roles.reduce<AppRole | null>((highest, role) => {
    if (!highest || (ROLE_RANK[role] ?? 0) > (ROLE_RANK[highest] ?? 0)) return role;
    return highest;
  }, null);
}

export function isMembershipRole(role: string | null | undefined): role is MembershipRole {
  return role === 'OWNER' || role === 'ADMIN' || role === 'MEMBER' || role === 'QUALITY';
}

export function normalizeAccountType(
  value: string | null | undefined,
): AccountType | null {
  const upper = value?.toUpperCase();
  return upper === 'BUYER' || upper === 'SUPPLIER' ? upper : null;
}

export type PermissionContext = {
  role: AppRole;
  isPlatformAdmin?: boolean;
  businessRole?: BusinessRole | null;
  registrationKind?: RegistrationKind | null;
  accountType?: AccountType | string | null;
  organizationType?: AccountType | string | null;
  organization?: { type?: AccountType | string } | null;
};

/**
 * Single resolution algorithm used by the API and the client.
 *
 * Membership-scoped contexts combine two independent axes:
 * 1. organization type (BUYER / SUPPLIER) + membership role (OWNER/ADMIN/MEMBER/QUALITY)
 *    define the operational ceiling for the member.
 * 2. the account's registration kind / business role narrows that ceiling so a
 *    specialized account (e.g. logistics provider or consulting office) never
 *    gains permissions outside its curated profile, even as an organization owner.
 *
 * Dedicated specialist business roles and QUALITY memberships govern themselves.
 * Without an organization scope, the curated registration-kind profile applies.
 */
export function effectivePermissions(context: PermissionContext): readonly PermissionKey[] {
  if (context.isPlatformAdmin || context.role === 'PLATFORM_ADMIN') return PERMISSION_KEYS;

  const accountKindRole = context.registrationKind
    ? REGISTRATION_ACCOUNT_KIND_ROLES[context.registrationKind].businessRole
    : null;
  const businessRole = context.businessRole ?? accountKindRole ?? null;
  const dedicated = businessRole && DEDICATED_BUSINESS_ROLES.has(businessRole) ? businessRole : null;
  const scope = normalizeAccountType(
    context.organizationType ?? context.organization?.type ?? context.accountType,
  );

  if (scope && isMembershipRole(context.role)) {
    const membershipPermissions = ACCOUNT_TYPE_ROLE_PERMISSIONS[scope][context.role];
    if (dedicated) return permissionsForRole(dedicated);
    if (context.role === 'QUALITY' || !businessRole || GENERIC_BUSINESS_ROLES.has(businessRole)) {
      return membershipPermissions;
    }
    return intersect(membershipPermissions, permissionsForRole(businessRole));
  }

  if (context.registrationKind) return permissionsForRole(accountKindRole!);
  if (dedicated) return permissionsForRole(dedicated);
  return unique([
    ...permissionsForRole(context.role),
    ...(businessRole ? permissionsForRole(businessRole) : []),
  ]);
}

export function hasPermission(context: PermissionContext, permission: PermissionKey): boolean {
  return effectivePermissions(context).includes(permission);
}

export function permissionLabel(permission: string, locale: 'ar' | 'en' = 'ar') {
  const key = permission as PermissionKey;
  if (locale === 'en') return PERMISSION_LABELS_EN[key] ?? permission;
  return PERMISSION_LABELS[key] ?? permission;
}

export function permissionDescription(permission: string, _locale: 'ar' | 'en' = 'ar') {
  const meta = PERMISSION_META[permission as PermissionKey];
  return meta?.description ?? '';
}

export function permissionGroup(permission: string, locale: 'ar' | 'en' = 'ar') {
  const group = PERMISSION_META[permission as PermissionKey]?.group;
  if (!group) return locale === 'en' ? 'General' : 'عام';
  return PERMISSION_GROUPS[group]?.[locale] ?? group;
}

export function roleLabel(role: string | null | undefined, locale: 'ar' | 'en' = 'ar') {
  if (!role) return locale === 'en' ? 'Unspecified' : 'غير محدد';
  if (locale === 'en') return ROLE_LABELS_EN[role as AppRole] ?? role;
  return ROLE_LABELS[role as AppRole] ?? role;
}

export function accountProfileFor(kind: RegistrationKind | null | undefined) {
  return ACCOUNT_TYPE_PROFILES.find((item) => item.kind === kind) ?? null;
}

/**
 * Ordered route access rules. Longer/more specific prefixes must appear before
 * their parent prefix. The client RouteGuard and AppHeader both derive from
 * this table so navigation and enforcement never drift.
 */
export const ROUTE_PERMISSIONS: readonly {
  prefix: string;
  any: readonly PermissionKey[];
  labelAr: string;
  labelEn: string;
}[] = [
  { prefix: '/admin', any: ['platform.admin'], labelAr: 'لوحة إدارة المنصة', labelEn: 'Platform Admin' },
  { prefix: '/permissions', any: ['dashboard.view'], labelAr: 'مركز الصلاحيات', labelEn: 'Access Center' },
  { prefix: '/security', any: ['dashboard.view'], labelAr: 'الأمان والجلسات', labelEn: 'Security & Sessions' },
  { prefix: '/workspace', any: ['dashboard.view'], labelAr: 'مساحة العمل', labelEn: 'Workspace' },
  { prefix: '/verification', any: ['dashboard.view'], labelAr: 'التوثيق والاعتماد', labelEn: 'Verification' },
  { prefix: '/dashboard', any: ['dashboard.view'], labelAr: 'لوحة التحكم', labelEn: 'Dashboard' },
  { prefix: '/supplier', any: ['quote.create', 'supplierProfile.manage', 'factory.manage', 'quote.view'], labelAr: 'بوابة المورد', labelEn: 'Supplier Portal' },
  { prefix: '/rfq/new', any: ['rfq.create'], labelAr: 'طلب عروض جديد', labelEn: 'New RFQ' },
  { prefix: '/rfq', any: ['rfq.view', 'quote.view'], labelAr: 'طلبات العرض', labelEn: 'RFQs' },
  { prefix: '/orders', any: ['rfq.view', 'purchaseOrder.view', 'businessOrder.view'], labelAr: 'الطلبات', labelEn: 'Orders' },
  { prefix: '/production', any: ['milestone.manage', 'purchaseOrder.view', 'shipment.view', 'shipment.manage'], labelAr: 'التنفيذ والإنتاج', labelEn: 'Production' },
  { prefix: '/factories/new', any: ['factory.manage'], labelAr: 'إضافة مصنع', labelEn: 'New Factory' },
  { prefix: '/factories', any: ['factory.view'], labelAr: 'المصانع', labelEn: 'Factories' },
  { prefix: '/suppliers', any: ['factory.view', 'supplierProfile.manage'], labelAr: 'دليل الموردين', labelEn: 'Suppliers' },
  { prefix: '/products', any: ['product.view'], labelAr: 'المنتجات', labelEn: 'Products' },
  { prefix: '/marketplace', any: ['factory.view', 'product.view'], labelAr: 'السوق', labelEn: 'Marketplace' },
  { prefix: '/wholesale', any: ['wholesale.view'], labelAr: 'الجملة', labelEn: 'Wholesale' },
  { prefix: '/private-label', any: ['manufacturing.view'], labelAr: 'العلامة الخاصة', labelEn: 'Private Label' },
  { prefix: '/business', any: ['businessOrder.view'], labelAr: 'الطلبات التجارية', labelEn: 'Business Orders' },
  { prefix: '/finance', any: ['payment.view', 'financialService.view', 'escrow.view'], labelAr: 'المالية', labelEn: 'Finance' },
  { prefix: '/entrepreneur', any: ['entrepreneur.manage', 'observatory.view'], labelAr: 'ريادة الأعمال', labelEn: 'Entrepreneurship' },
  { prefix: '/rewards', any: ['loyalty.view'], labelAr: 'المكافآت', labelEn: 'Rewards' },
  { prefix: '/assistant', any: ['ai.use'], labelAr: 'المساعد الذكي', labelEn: 'AI Assistant' },
  { prefix: '/messages', any: ['message.view', 'message.send'], labelAr: 'المحادثات', labelEn: 'Messages' },
  { prefix: '/notifications', any: ['notification.view'], labelAr: 'التنبيهات', labelEn: 'Notifications' },
];

export const PUBLIC_PATHS: readonly string[] = [
  '/', '/login', '/register', '/+not-found', '/style-guide', '/onboarding',
];

export function routeRule(pathname: string) {
  return ROUTE_PERMISSIONS.find((rule) =>
    pathname === rule.prefix || pathname.startsWith(`${rule.prefix}/`),
  ) ?? null;
}

export type RouteAccessResult =
  | { status: 'public' }
  | { status: 'allowed' }
  | { status: 'denied'; required: readonly PermissionKey[]; rule: (typeof ROUTE_PERMISSIONS)[number] };

export function routeAccess(
  pathname: string,
  permissions: readonly PermissionKey[],
  isPlatformAdmin = false,
): RouteAccessResult {
  if (PUBLIC_PATHS.includes(pathname)) return { status: 'public' };
  const rule = routeRule(pathname);
  if (!rule || isPlatformAdmin) return { status: 'allowed' };
  if (rule.any.some((permission) => permissions.includes(permission))) return { status: 'allowed' };
  return { status: 'denied', required: rule.any, rule };
}

export function dashboardCopy(
  role: AppRole | null,
  accountType: string | null | undefined,
  locale: 'ar' | 'en' = 'ar',
) {
  if (locale === 'en') {
    if (role === 'PLATFORM_ADMIN' || role === 'SUPER_ADMIN' || role === 'ADMINISTRATOR') {
      return {
        kicker: 'Platform Administration',
        title: 'Safeer Executive Control',
        description: 'Monitor accounts, organizations, factory verifications, wholesale approvals, AI usage, and audits.',
      };
    }
    if (role === 'QUALITY' || role === 'QUALITY_INSPECTOR') {
      return {
        kicker: 'Quality & Inspection Console',
        title: 'Quality & Compliance Control',
        description: 'Manage inspections, factory audits, certificates, samples, and production evidence.',
      };
    }
    if (role === 'LOGISTICS_PROVIDER') {
      return {
        kicker: 'Logistics Operations',
        title: 'Shipments & Fulfillment Hub',
        description: 'Track B2B and wholesale shipments, customs milestones, and delivery confirmations.',
      };
    }
    if (role === 'SUPPLY_CHAIN') {
      return {
        kicker: 'Supply Chain Console',
        title: 'Supply Chain Coordination',
        description: 'Coordinate sourcing, purchase orders, shipments, and fulfillment across your supply chain.',
      };
    }
    if (role === 'CONSULTING_OFFICE') {
      return {
        kicker: 'Consulting Workspace',
        title: 'Advisory & Insights Hub',
        description: 'Review factories, orders, manufacturing projects, and platform data to advise clients.',
      };
    }
    if (normalizeAccountType(accountType) === 'SUPPLIER') {
      return {
        kicker: 'Factory & Supplier Portal',
        title: 'Manufacturing & Supply Workspace',
        description: 'Manage factory profiles, RFQs, quotes, private label projects, wholesale tiers, and production.',
      };
    }
    return {
      kicker: 'Buyer & Commerce Workspace',
      title: 'Sourcing, Wholesale & Procurement',
      description: 'Discover verified factories, manage RFQs, wholesale orders, private label projects, and AI matching.',
    };
  }

  if (role === 'PLATFORM_ADMIN' || role === 'SUPER_ADMIN' || role === 'ADMINISTRATOR') {
    return {
      kicker: 'لوحة مدير المنصة',
      title: 'نظرة شاملة على سفير',
      description: 'تابع الحسابات والمؤسسات واعتماد المصانع والجملة ومؤشرات التشغيل من مكان واحد.',
    };
  }
  if (role === 'QUALITY' || role === 'QUALITY_INSPECTOR') {
    return {
      kicker: 'لوحة الجودة والفحص',
      title: 'الجودة والامتثال تحت السيطرة',
      description: 'تابع فحوصات الجودة والشهادات والعينات ومراحل الإنتاج وملفات الإثبات.',
    };
  }
  if (role === 'LOGISTICS_PROVIDER') {
    return {
      kicker: 'عمليات الخدمات اللوجستية',
      title: 'إدارة الشحن والتنفيذ',
      description: 'تابع الشحنات ومهام التنفيذ والتسليم المرتبطة بطلبات العملاء.',
    };
  }
  if (role === 'SUPPLY_CHAIN') {
    return {
      kicker: 'لوحة سلاسل الإمداد والتوريد',
      title: 'إدارة سلاسل الإمداد',
      description: 'نسّق التوريد والطلبات والشحن عبر سلسلة الإمداد من لوحة واحدة.',
    };
  }
  if (role === 'CONSULTING_OFFICE') {
    return {
      kicker: 'لوحة المكتب الاستشاري',
      title: 'مساحة العمل الاستشارية',
      description: 'راجع المصانع والطلبات والمشاريع وقدم توصيات مبنية على بيانات المنصة.',
    };
  }
  if (normalizeAccountType(accountType) === 'SUPPLIER') {
    return {
      kicker: 'لوحة المصنع والمورد',
      title: 'مساحة عمل التصنيع والتوريد',
      description: 'تابع المصنع والدعوات والعروض ومشاريع التصنيع وأوامر الجملة لعملائك.',
    };
  }
  return {
    kicker: 'لوحة المشتري والتجارة',
    title: 'مساحة عمل التوريد والجملة',
    description: 'اكتشف المصانع الموثقة، وأدر طلبات العرض والجملة والعلامة الخاصة ومساعد الذكاء الاصطناعي.',
  };
}
