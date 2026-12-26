export type VerificationKind =
  | 'FACTORY'
  | 'TRADING_COMPANY'
  | 'SUPPLY_CHAIN'
  | 'LOGISTICS'
  | 'CONSULTING_OFFICE';

export type VerificationStatus =
  | 'UNVERIFIED'
  | 'DRAFT'
  | 'SUBMITTED'
  | 'IN_REVIEW'
  | 'APPROVED'
  | 'REJECTED'
  | 'SUSPENDED';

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

export type VerificationField = {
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

export type VerificationSchema = {
  kind: VerificationKind;
  labelAr: string;
  labelEn: string;
  fields: readonly VerificationField[];
  documents: readonly VerificationDocumentSpec[];
};

export type VerificationValue = string | number | boolean | string[];
export type VerificationFormData = Record<string, VerificationValue | undefined>;

export type VerificationDocument = {
  id: string;
  kind: string;
  title: string;
  objectKey: string;
  checksum: string;
  mimeType: string;
  sizeBytes: number;
  status: 'PENDING' | 'VERIFIED' | 'REJECTED' | 'EXPIRED';
  createdAt: string;
};

export type AccountVerification = {
  id: string;
  organizationId: string;
  accountId: string;
  kind: VerificationKind;
  status: VerificationStatus;
  data: VerificationFormData;
  completeness: number;
  submittedAt: string | null;
  reviewedAt: string | null;
  reviewerAccountId: string | null;
  decisionNotes: string | null;
  createdAt: string;
  updatedAt: string;
  documents: VerificationDocument[];
  schema: VerificationSchema;
  requirements: { fields: string[]; documents: string[] };
  documentsComplete: boolean;
};

export type VerificationPayload = {
  kind: VerificationKind;
  schema: VerificationSchema;
  organization: { id: string; legalName: string; displayName: string; countryCode: string | null } | null;
  verification: AccountVerification | null;
  storageConfigured: boolean;
  requireDocuments: boolean;
  documentMimeTypes: readonly string[];
};

export type AdminVerificationItem = AccountVerification & {
  organization: { id: string; legalName: string; displayName: string; countryCode: string | null; type: string };
  account: { id: string; fullName: string; companyName: string; email: string; phone: string | null; city: string | null };
};

export const VERIFICATION_MIME_TYPES = [
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
] as const;

export function localized(valueAr: string, valueEn: string, isRTL: boolean): string {
  return isRTL ? valueAr : valueEn;
}

export function statusTone(status: VerificationStatus): 'neutral' | 'info' | 'success' | 'warning' | 'danger' {
  switch (status) {
    case 'APPROVED':
      return 'success';
    case 'SUBMITTED':
    case 'IN_REVIEW':
      return 'info';
    case 'REJECTED':
    case 'SUSPENDED':
      return 'danger';
    case 'DRAFT':
      return 'warning';
    default:
      return 'neutral';
  }
}

export function isEditableStatus(status: VerificationStatus | undefined): boolean {
  return !status || status === 'UNVERIFIED' || status === 'DRAFT' || status === 'REJECTED';
}

/** Split schema fields into balanced pages for mobile-first step navigation. */
export function chunkFields<T>(items: readonly T[], maxPerPage: number): T[][] {
  const chunks: T[][] = [];
  for (let index = 0; index < items.length; index += maxPerPage) {
    chunks.push(items.slice(index, index + maxPerPage));
  }
  return chunks.length > 0 ? chunks : [[]];
}
