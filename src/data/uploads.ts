import * as Crypto from 'expo-crypto';
import * as DocumentPicker from 'expo-document-picker';
import { File as ExpoFile, UploadType } from 'expo-file-system';
import { Platform } from 'react-native';

export const EVIDENCE_MIME_TYPES = [
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
  'video/mp4',
] as const;

export const EVIDENCE_MAX_BYTES = 25 * 1024 * 1024;

export type EvidenceUploadCandidate = {
  name: string;
  mimeType: string;
  sizeBytes: number;
  checksum: string;
  upload: (url: string, method: string, headers: Record<string, string>) => Promise<void>;
};

const MIME_BY_EXTENSION: Record<string, string> = {
  pdf: 'application/pdf',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  mp4: 'video/mp4',
};

function inferMimeType(name: string, declared?: string | null): string {
  const normalized = (declared ?? '').split(';')[0].trim().toLowerCase();
  if (normalized) return normalized;
  const extension = name.split('.').pop()?.toLowerCase() ?? '';
  return MIME_BY_EXTENSION[extension] ?? '';
}

function toHex(buffer: ArrayBuffer): string {
  return Array.from(new Uint8Array(buffer), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

async function sha256(data: BufferSource): Promise<string> {
  const digest = await Crypto.digest(Crypto.CryptoDigestAlgorithm.SHA256, data);
  return `sha256:${toHex(digest)}`;
}

function assertCandidate(mimeType: string, sizeBytes: number): void {
  if (!Number.isSafeInteger(sizeBytes) || sizeBytes <= 0) {
    throw new Error('تعذر قراءة حجم الملف المحدد.');
  }
  if (sizeBytes > EVIDENCE_MAX_BYTES) {
    throw new Error('حجم الملف يتجاوز الحد الأقصى ٢٥ ميغابايت.');
  }
  if (!EVIDENCE_MIME_TYPES.includes(mimeType as (typeof EVIDENCE_MIME_TYPES)[number])) {
    throw new Error('نوع الملف غير مدعوم. المسموح: PDF أو صورة أو فيديو MP4.');
  }
}

export async function pickEvidenceFile(): Promise<EvidenceUploadCandidate | null> {
  const result = await DocumentPicker.getDocumentAsync({
    type: [...EVIDENCE_MIME_TYPES],
    copyToCacheDirectory: true,
    multiple: false,
    base64: false,
  });
  if (result.canceled) return null;
  const asset = result.assets?.[0];
  if (!asset) return null;

  if (Platform.OS === 'web') {
    const webFile = asset.file;
    if (!webFile) throw new Error('تعذر الوصول إلى الملف المحدد.');
    const mimeType = inferMimeType(webFile.name || asset.name, webFile.type || asset.mimeType);
    assertCandidate(mimeType, webFile.size);
    const checksum = await sha256(await webFile.arrayBuffer());
    return {
      name: asset.name,
      mimeType,
      sizeBytes: webFile.size,
      checksum,
      upload: async (url, method, headers) => {
        const response = await fetch(url, { method, headers, body: webFile });
        if (!response.ok) {
          throw new Error(`فشل رفع الملف (${response.status}).`);
        }
      },
    };
  }

  const file = new ExpoFile(asset.uri);
  if (!file.exists) {
    throw new Error('تعذر الوصول إلى الملف المحدد.');
  }
  const name = file.name || asset.name;
  const mimeType = inferMimeType(name, file.type || asset.mimeType);
  const sizeBytes = file.size;
  assertCandidate(mimeType, sizeBytes);
  const checksum = await sha256(await file.bytes());

  return {
    name,
    mimeType,
    sizeBytes,
    checksum,
    upload: async (url, method, headers) => {
      const response = await file.upload(url, {
        httpMethod: method as 'PUT',
        uploadType: UploadType.BINARY_CONTENT,
        mimeType,
        headers,
      });
      if (response.status < 200 || response.status >= 300) {
        throw new Error(`فشل رفع الملف (${response.status}).`);
      }
    },
  };
}
