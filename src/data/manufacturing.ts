export const MANUFACTURING_PROJECT_TYPES = ['CUSTOM_MANUFACTURING', 'PRIVATE_LABEL', 'OEM', 'ODM'] as const;
export const MANUFACTURING_STATUSES = [
  'DRAFT',
  'SCOPING',
  'SAMPLING',
  'IN_PRODUCTION',
  'QUALITY_CHECK',
  'COMPLETED',
  'CANCELLED',
] as const;
export const QUALITY_INSPECTION_KINDS = ['FACTORY_AUDIT', 'PRE_SHIPMENT', 'SAMPLE', 'LABORATORY', 'DOCUMENT'] as const;
export const QUALITY_INSPECTION_STATUSES = [
  'REQUESTED',
  'ASSIGNED',
  'IN_PROGRESS',
  'PASSED',
  'FAILED',
  'CONDITIONAL_PASS',
] as const;

export type ManufacturingProjectType = (typeof MANUFACTURING_PROJECT_TYPES)[number];
export type ManufacturingProjectStatus = (typeof MANUFACTURING_STATUSES)[number];
export type QualityInspectionKind = (typeof QUALITY_INSPECTION_KINDS)[number];
export type QualityInspectionStatus = (typeof QUALITY_INSPECTION_STATUSES)[number];

export const projectTypeLabels: Record<ManufacturingProjectType, string> = {
  CUSTOM_MANUFACTURING: 'تصنيع حسب الطلب',
  PRIVATE_LABEL: 'علامة خاصة',
  OEM: 'OEM',
  ODM: 'ODM',
};

export const projectStatusLabels: Record<ManufacturingProjectStatus, string> = {
  DRAFT: 'مسودة',
  SCOPING: 'تحديد النطاق',
  SAMPLING: 'العينات',
  IN_PRODUCTION: 'قيد الإنتاج',
  QUALITY_CHECK: 'فحص الجودة',
  COMPLETED: 'مكتمل',
  CANCELLED: 'ملغي',
};

export const inspectionKindLabels: Record<QualityInspectionKind, string> = {
  FACTORY_AUDIT: 'تدقيق مصنع',
  PRE_SHIPMENT: 'فحص قبل الشحن',
  SAMPLE: 'فحص عينة',
  LABORATORY: 'فحص مختبري',
  DOCUMENT: 'فحص مستندات',
};

export const inspectionStatusLabels: Record<QualityInspectionStatus, string> = {
  REQUESTED: 'مطلوب',
  ASSIGNED: 'معيّن',
  IN_PROGRESS: 'قيد الفحص',
  PASSED: 'ناجح',
  FAILED: 'فاشل',
  CONDITIONAL_PASS: 'نجاح مشروط',
};

export const MANUFACTURING_STEPS: ManufacturingProjectStatus[] = [
  'DRAFT',
  'SCOPING',
  'SAMPLING',
  'IN_PRODUCTION',
  'QUALITY_CHECK',
  'COMPLETED',
];

type OrgSummary = { id: string; displayName: string; legalName?: string | null; countryCode?: string | null };

export type ApiManufacturingProject = {
  id: string;
  buyerOrgId: string;
  supplierOrgId: string | null;
  factoryId: string | null;
  rfqId: string | null;
  purchaseOrderId: string | null;
  projectType: ManufacturingProjectType;
  title: string;
  description: string | null;
  productCategory: string | null;
  targetQuantity: number;
  unit: string;
  currency: string;
  targetBudgetCents: string | null;
  brandingSpecs: Record<string, unknown> | null;
  packagingSpecs: Record<string, unknown> | null;
  formulationSpecs: Record<string, unknown> | null;
  status: ManufacturingProjectStatus;
  createdByAccountId: string;
  createdAt: string;
  updatedAt: string;
  buyerOrg?: OrgSummary | null;
  supplierOrg?: OrgSummary | null;
  factory?: { id: string; name: string; slug: string; verificationStatus: string; countryCode: string | null } | null;
  rfq?: { id: string; title: string; status: string } | null;
  purchaseOrder?: { id: string; status: string } | null;
  qualityInspections?: ApiQualityInspection[];
};

export type ApiQualityInspection = {
  id: string;
  organizationId: string;
  factoryId: string | null;
  purchaseOrderId: string | null;
  manufacturingProjectId: string | null;
  businessOrderId: string | null;
  inspectorAccountId: string | null;
  kind: QualityInspectionKind;
  status: QualityInspectionStatus;
  checklistResults: Record<string, unknown> | null;
  defectRate: string | null;
  score: number | null;
  reportObjectKey: string | null;
  notes: string | null;
  scheduledAt: string | null;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
  organization?: OrgSummary | null;
  factory?: { id: string; name: string; slug: string } | null;
  manufacturingProject?: { id: string; title: string; status: string } | null;
  purchaseOrder?: { id: string; status: string } | null;
  inspector?: { id: string; fullName: string } | null;
};

export type ApiManufacturingProjectList = { projects: ApiManufacturingProject[] };
export type ApiQualityInspectionList = { inspections: ApiQualityInspection[] };

export type ApiFactoryOption = {
  id: string;
  name: string;
  verificationStatus: string;
  countryCode: string | null;
  organizationId: string;
};

export type FactoryOptionList = { factories: ApiFactoryOption[] };
