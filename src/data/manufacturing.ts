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
  CUSTOM_MANUFACTURING: 'طھطµظ†ظٹط¹ ط­ط³ط¨ ط§ظ„ط·ظ„ط¨',
  PRIVATE_LABEL: 'ط¹ظ„ط§ظ…ط© ط®ط§طµط©',
  OEM: 'OEM',
  ODM: 'ODM',
};

export const projectStatusLabels: Record<ManufacturingProjectStatus, string> = {
  DRAFT: 'ظ…ط³ظˆط¯ط©',
  SCOPING: 'طھط­ط¯ظٹط¯ ط§ظ„ظ†ط·ط§ظ‚',
  SAMPLING: 'ط§ظ„ط¹ظٹظ†ط§طھ',
  IN_PRODUCTION: 'ظ‚ظٹط¯ ط§ظ„ط¥ظ†طھط§ط¬',
  QUALITY_CHECK: 'ظپط­طµ ط§ظ„ط¬ظˆط¯ط©',
  COMPLETED: 'ظ…ظƒطھظ…ظ„',
  CANCELLED: 'ظ…ظ„ط؛ظٹ',
};

export const inspectionKindLabels: Record<QualityInspectionKind, string> = {
  FACTORY_AUDIT: 'طھط¯ظ‚ظٹظ‚ ظ…طµظ†ط¹',
  PRE_SHIPMENT: 'ظپط­طµ ظ‚ط¨ظ„ ط§ظ„ط´ط­ظ†',
  SAMPLE: 'ظپط­طµ ط¹ظٹظ†ط©',
  LABORATORY: 'ظپط­طµ ظ…ط®طھط¨ط±ظٹ',
  DOCUMENT: 'ظپط­طµ ظ…ط³طھظ†ط¯ط§طھ',
};

export const inspectionStatusLabels: Record<QualityInspectionStatus, string> = {
  REQUESTED: 'ظ…ط·ظ„ظˆط¨',
  ASSIGNED: 'ظ…ط¹ظٹظ‘ظ†',
  IN_PROGRESS: 'ظ‚ظٹط¯ ط§ظ„ظپط­طµ',
  PASSED: 'ظ†ط§ط¬ط­',
  FAILED: 'ظپط§ط´ظ„',
  CONDITIONAL_PASS: 'ظ†ط¬ط§ط­ ظ…ط´ط±ظˆط·',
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
