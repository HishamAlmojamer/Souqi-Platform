import AsyncStorage from '@react-native-async-storage/async-storage';
import { useQueryClient } from '@tanstack/react-query';
import Constants from 'expo-constants';
import { Platform } from 'react-native';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

import {
  effectivePermissions,
  highestRole,
  PERMISSION_KEYS,
  REGISTRATION_ACCOUNT_KIND_ROLES,
  type AppRole,
  type BusinessRole,
  type PermissionKey,
  type RegistrationKind,
} from './permissions';

const SESSION_KEY = 'safeer.auth.session.v2';
const ORGANIZATION_KEY = 'safeer.auth.organization.v1';
const DEMO_MODE = process.env.EXPO_PUBLIC_DEMO_MODE === 'true';

type AccountType = 'buyer' | 'supplier';

type AuthAccount = {
  id: string;
  fullName: string;
  companyName: string;
  email: string;
  phone?: string | null;
  city?: string | null;
  location?: string | null;
  accountType: AccountType;
  createdAt: string;
  isPlatformAdmin?: boolean;
  registrationKind?: RegistrationKind | null;
  businessRole?: BusinessRole | null;
  emailVerifiedAt?: string | null;
  twoFactorEnabled?: boolean;
};

type OrganizationSummary = {
  id: string;
  type: 'BUYER' | 'SUPPLIER';
  legalName: string;
  displayName: string;
  countryCode: string | null;
  status: string;
};

type OrganizationMembership = {
  id: string;
  organizationId: string;
  role: Exclude<AppRole, 'PLATFORM_ADMIN'>;
  status: string;
  organization: OrganizationSummary;
  permissions: PermissionKey[];
};

type AuthSession = {
  account: AuthAccount;
  token: string;
  refreshToken: string | null;
  role: AppRole;
  permissions: PermissionKey[];
  memberships: OrganizationMembership[];
};

type RegisterInput = {
  fullName: string;
  companyName: string;
  email: string;
  phone: string;
  city: string;
  location: string;
  password: string;
  confirmPassword?: string;
  accountType?: AccountType;
  registrationKind?: RegistrationKind;
};

type AuthErrorCode = 'EMAIL_ALREADY_EXISTS';

type AuthError = Error & { code?: AuthErrorCode };

/** Raised when the server accepted the password but requires a 2FA step. */
export class TwoFactorRequiredError extends Error {
  constructor(
    public readonly challenge: string,
    public readonly enrollmentRequired: boolean = false,
  ) {
    super(enrollmentRequired
      ? 'يتطلب حسابك تفعيل التحقق الثنائي قبل الدخول.'
      : 'أدخل رمز التحقق الثنائي للمتابعة.');
    this.name = 'TwoFactorRequiredError';
  }
}

type ErrorPayload = {
  code?: string;
  error?: string;
  message?: string;
  details?: Record<string, string[]>;
};

type AuthContextValue = {
  account: AuthAccount | null;
  token: string | null;
  role: AppRole | null;
  isPlatformAdmin: boolean;
  memberships: OrganizationMembership[];
  permissions: PermissionKey[];
  activeOrganization: OrganizationSummary | null;
  selectOrganization: (organizationId: string) => Promise<void>;
  ready: boolean;
  hasPermission: (permission: PermissionKey) => boolean;
  hasAnyPermission: (permissions: PermissionKey[]) => boolean;
  apiFetch: <T>(path: string, init?: RequestInit) => Promise<T>;
  login: (email: string, password: string) => Promise<MeResult>;
  register: (input: RegisterInput) => Promise<MeResult>;
  completeTwoFactor: (
    challenge: string,
    code: string,
    enrollment?: boolean,
  ) => Promise<MeResult & { recoveryCodes?: string[] }>;
  startTwoFactorEnrollment: (challenge: string) => Promise<{ secret: string; uri: string }>;
  revokeOtherSessions: () => Promise<void>;
  logout: () => Promise<void>;
  refresh: () => Promise<void>;
};

type AuthResult = { account: AuthAccount; token: string; refreshToken: string };

type MeResult = {
  account: AuthAccount;
  role: AppRole;
  permissions: PermissionKey[];
  memberships: OrganizationMembership[];
};

const AuthContext = createContext<AuthContextValue | null>(null);

/** Rewrites a localhost API URL to the host currently serving the app (web or Expo Go LAN). */
function resolveConfiguredApiUrl(configured: string) {
  let url: URL;
  try {
    url = new URL(configured);
  } catch {
    return configured.replace(/\/$/, '');
  }
  if (url.hostname !== 'localhost' && url.hostname !== '127.0.0.1') {
    return configured.replace(/\/$/, '');
  }

  const location = (globalThis as { location?: { hostname?: string } }).location;
  if (Platform.OS === 'web' && location?.hostname && location.hostname !== 'localhost' && location.hostname !== '127.0.0.1') {
    url.hostname = location.hostname;
    return url.toString().replace(/\/$/, '');
  }

  if (Platform.OS !== 'web') {
    const hostUri = Constants.expoConfig?.hostUri;
    const host = hostUri?.split(':')[0];
    if (host && /^\d+\.\d+\.\d+\.\d+$/.test(host)) {
      url.hostname = host;
      return url.toString().replace(/\/$/, '');
    }
  }

  return configured.replace(/\/$/, '');
}

function apiBaseUrl() {
  const configured = (process.env.EXPO_PUBLIC_API_URL ?? '').trim();
  if (configured) {
    return resolveConfiguredApiUrl(configured);
  }
  const origin = (globalThis as { location?: { origin?: string } }).location?.origin;
  if (Platform.OS === 'web' && origin) {
    return origin;
  }
  throw new Error('إعداد عنوان الخادم غير موجود. أضف EXPO_PUBLIC_API_URL إلى ملف البيئة وأعد تشغيل التطبيق.');
}

/** `fetch()` rejects with a TypeError (message varies per engine) when the
 *  server is unreachable or a request is blocked by CORS/mixed content. */
function isNetworkFetchError(error: unknown) {
  if (!(error instanceof Error)) return false;
  if (error.name === 'TypeError') return true;
  const message = error.message.toLowerCase();
  return (
    message.includes('failed to fetch') ||
    message.includes('network request failed') ||
    message.includes('load failed')
  );
}

function isLocalApiBase(base: string) {
  try {
    const { hostname } = new URL(base);
    return hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '::1';
  } catch {
    return false;
  }
}

/** Turn a raw browser/network error into a clear, actionable Arabic message. */
async function normalizeFetchError(error: unknown): Promise<Error> {
  if (!isNetworkFetchError(error)) {
    return error instanceof Error ? error : new Error('حدث خطأ غير متوقع. حاول مرة أخرى.');
  }
  let base = '';
  try {
    base = apiBaseUrl();
  } catch {
    /* apiBaseUrl already produced a helpful message; keep a generic one here. */
  }
  if (!base) {
    return new Error('تعذر الاتصال بخادم API. تأكد من إعداد EXPO_PUBLIC_API_URL ثم أعد تشغيل التطبيق.');
  }
  if (isLocalApiBase(base)) {
    return new Error(
      `تعذر الاتصال بخادم API على ${base}. تحقق من أن خادم التطوير يعمل (الأمر "npm run dev") وأن قاعدة البيانات مُشغّلة (الأمر "npm run db:up"). إذاعدلت EXPO_PUBLIC_API_URL فأعد تشغيل التطبيق.`,
    );
  }
  try {
    const probe = await fetch(`${base}/api/health`, { cache: 'no-store' });
    const payload = await probe.json().catch(() => ({}));
    if (probe.status === 503 && payload.database === 'unavailable') {
      return new Error('خادم API يعمل لكن قاعدة بيانات الإنتاج غير متصلة حاليًا (503). لا يمكن تسجيل الدخول حتى تُصلح إعدادات قاعدة البيانات ويُعاد نشر الخدمة.');
    }
    if (probe.ok) {
      return new Error(`تعذر إتمام الطلب إلى ${base}. تحقق من اتصالك بالإنترنت ثم أعد المحاولة.`);
    }
  } catch {
    /* Health endpoint unreachable; fall through to the generic remote message. */
  }
  return new Error(
    `تعذر الاتصال بخادم API على ${base}. قد يكون الخادم غير متاح مؤقتًا أو توجد مشكلة في إعدادات النشر/قاعدة البيانات. افحص /api/health وتأكد من صحة متغيرات البيئة على الخادم (مثل DATABASE_URL و ALLOWED_ORIGINS)، ثم أعد المحاولة.`,
  );
}

function fallbackOrganizationFor(account: AuthAccount): OrganizationSummary {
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

/** Resolve effective permissions for the active organization/membership,
 *  using server-provided sets when available and the shared matrix otherwise. */
function resolvePermissions(identity: {
  account?: AuthAccount | null;
  role: AppRole;
  permissions?: readonly PermissionKey[];
  memberships?: readonly OrganizationMembership[];
  organizationId?: string | null;
}): PermissionKey[] {
  const account = identity.account;
  if (account?.isPlatformAdmin || identity.role === 'PLATFORM_ADMIN') return [...PERMISSION_KEYS];
  const activeMembership = identity.memberships?.find(
    (item) => item.organization.id === identity.organizationId,
  );
  if (activeMembership) {
    if (activeMembership.permissions.length > 0) return [...activeMembership.permissions];
    return [...effectivePermissions({
      role: activeMembership.role,
      organizationType: activeMembership.organization.type,
      accountType: account?.accountType ?? null,
    })];
  }
  if (identity.permissions && identity.permissions.length > 0) return [...identity.permissions];
  return [...effectivePermissions({
    role: identity.role,
    registrationKind: account?.registrationKind ?? null,
    businessRole: account?.businessRole ?? null,
    accountType: account?.accountType ?? null,
  })];
}

function ensureJson(response: Response) {
  const contentType = response.headers.get('content-type') ?? '';
  if (!contentType.includes('application/json')) {
    throw new Error('مسار API غير متاح في النسخة المنشورة الحالية. أعد نشر أحدث إصدار من المنصة.');
  }
}

const LOCAL_ACCOUNTS_KEY = 'safeer.auth.local-accounts.v1';

type LocalAccountRecord = AuthAccount & { passwordSalt: string; passwordHash: string };

function randomHex(bytes: number) {
  const values = new Uint8Array(bytes);
  crypto.getRandomValues(values);
  return Array.from(values, (value) => value.toString(16).padStart(2, '0')).join('');
}

async function hashPassword(password: string, salt: string) {
  const data = new TextEncoder().encode(`${salt}:${password}`);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest), (value) => value.toString(16).padStart(2, '0')).join('');
}

async function readLocalAccounts(): Promise<LocalAccountRecord[]> {
  const raw = await AsyncStorage.getItem(LOCAL_ACCOUNTS_KEY);
  if (!raw) return [];
  try {
    const value = JSON.parse(raw) as LocalAccountRecord[];
    return Array.isArray(value) ? value : [];
  } catch {
    return [];
  }
}

async function localRegister(input: RegisterInput): Promise<AuthResult> {
  const accounts = await readLocalAccounts();
  const email = input.email.trim().toLowerCase();
  if (accounts.some((item) => item.email.toLowerCase() === email)) {
    const error = new Error('البريد الإلكتروني مستخدم بالفعل.') as AuthError;
    error.code = 'EMAIL_ALREADY_EXISTS';
    throw error;
  }
  const salt = randomHex(16);
  const resolved = input.registrationKind
    ? REGISTRATION_ACCOUNT_KIND_ROLES[input.registrationKind]
    : {
        accountType: (input.accountType ?? 'buyer') as AccountType,
        businessRole: null as BusinessRole | null,
      };
  const account: AuthAccount = {
    id: randomHex(16),
    fullName: input.fullName,
    companyName: input.companyName,
    email,
    phone: input.phone,
    city: input.city,
    location: input.location,
    accountType: resolved.accountType.toLowerCase() as AccountType,
    registrationKind: input.registrationKind ?? null,
    businessRole: resolved.businessRole,
    createdAt: new Date().toISOString(),
  };
  accounts.push({ ...account, passwordSalt: salt, passwordHash: await hashPassword(input.password, salt) });
  await AsyncStorage.setItem(LOCAL_ACCOUNTS_KEY, JSON.stringify(accounts));
  return { account, token: randomHex(32), refreshToken: randomHex(32) };
}

async function localLogin(email: string, password: string): Promise<AuthResult> {
  const accounts = await readLocalAccounts();
  const normalized = email.trim().toLowerCase();
  const record = accounts.find((item) => item.email.toLowerCase() === normalized);
  if (!record || await hashPassword(password, record.passwordSalt) !== record.passwordHash) {
    throw new Error('بيانات الدخول غير صحيحة.');
  }
  const account: AuthAccount = {
    id: record.id,
    fullName: record.fullName,
    companyName: record.companyName,
    email: record.email,
    phone: record.phone,
    city: record.city,
    location: record.location,
    accountType: record.accountType,
    registrationKind: record.registrationKind,
    businessRole: record.businessRole,
    createdAt: record.createdAt,
    isPlatformAdmin: record.isPlatformAdmin,
  };
  return { account, token: randomHex(32), refreshToken: randomHex(32) };
}

function toAuthError(payload: ErrorPayload) {
  const validationMessage = payload.details ? Object.values(payload.details).flat()[0] : undefined;
  const authError = new Error(validationMessage ?? payload.error ?? payload.message ?? 'تعذر إكمال المصادقة.') as AuthError;
  if (payload.code === 'EMAIL_ALREADY_EXISTS') {
    authError.code = 'EMAIL_ALREADY_EXISTS';
  }
  return authError;
}

async function parseJson(response: Response) {
  try {
    return await response.json() as Record<string, unknown>;
  } catch {
    return {};
  }
}

function staticFallbackForPath(path: string): Record<string, unknown> {
  const clean = path.split('?')[0];
  if (clean === '/api/rfqs') return { rfqs: [] };
  if (clean.startsWith('/api/rfqs/')) {
    if (clean.endsWith('/quotes')) return { quotes: [] };
    return { rfq: null };
  }
  if (clean === '/api/purchase-orders') return { purchaseOrders: [] };
  if (clean.startsWith('/api/purchase-orders/')) return { purchaseOrder: null };
  if (clean === '/api/suppliers') return { suppliers: [] };
  if (clean === '/api/factories') return { factories: [] };
  if (clean === '/api/factories/mine') return { factories: [] };
  if (clean.startsWith('/api/factories/')) return { factory: null, canManage: false };
  if (clean === '/api/certificates') return { certificates: [] };
  if (clean === '/api/admin/factories/verifications') return { verifications: [] };
  if (clean.startsWith('/api/reviews/')) return { reviews: [], summary: { average: 0, count: 0, distribution: {} } };
  if (clean === '/api/entrepreneur/resources') return { resources: [] };
  if (clean === '/api/entrepreneur/plans') return { plans: [] };
  if (clean === '/api/market-observatory') return { entries: [] };
  if (clean === '/api/wholesale/products') return { products: [] };
  if (clean === '/api/wholesale/account') return { account: null };
  if (clean === '/api/admin/wholesale/accounts') return { accounts: [] };
  if (clean.startsWith('/api/wholesale/rfqs/')) return { rfq: null, quotes: [], lowestTotalCents: null };
  if (clean === '/api/manufacturing/projects') return { projects: [] };
  if (clean.startsWith('/api/manufacturing/projects/')) return { project: null };
  if (clean === '/api/quality-inspections' || clean === '/api/admin/quality-inspections') return { inspections: [] };
  if (clean === '/api/business-orders') return { orders: [] };
  if (clean.startsWith('/api/business-orders/')) return { order: null };
  if (clean === '/api/payments') return { transactions: [] };
  if (clean === '/api/logistics/providers') return { providers: [] };
  if (clean === '/api/financial-services') return { services: [] };
  if (clean === '/api/financial-services/requests' || clean === '/api/admin/financial-services/requests') return { requests: [] };
  if (clean === '/api/loyalty') return { loyalty: null };
  if (clean === '/api/ai/status') return { provider: 'platform-fallback', model: 'context-extractive-v1', configured: false };
  if (clean === '/api/ai/conversations') return { conversations: [] };
  if (clean.startsWith('/api/ai/conversations/')) return { conversation: null };
  if (clean === '/api/ai/recommendations/factories') return { recommendations: [] };
  if (clean === '/api/ai/search') return { query: '', products: [], factories: [], suppliers: [], total: 0 };
  if (clean === '/api/industries' || clean === '/api/admin/industries') return { industries: [] };
  if (clean.startsWith('/api/industries/')) return { versions: [] };
  if (clean === '/api/permissions') return { permissions: [] };
  if (clean === '/api/admin/analytics') {
    return {
      days: 30,
      since: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString(),
      overview: {
        accounts: 0,
        organizations: 0,
        rfqs: 0,
        quotes: 0,
        purchaseOrders: 0,
        businessOrders: 0,
        payments: 0,
        capturedPayments: 0,
        capturedCents: '0',
        manufacturingProjects: 0,
        qualityInspections: 0,
        financialRequests: 0,
        pendingWholesale: 0,
        aiLogs: 0,
      },
      trends: { accounts: [], rfqs: [], orders: [], aiLogs: [] },
      breakdowns: {},
    };
  }
  if (clean === '/api/admin/ai-usage') return { usages: [], total: 0 };
  if (clean === '/api/notifications') return { notifications: [], unreadCount: 0 };
  if (clean === '/api/auth/sessions') return { sessions: [] };
  if (clean === '/api/supplier-invitations') return { invitations: [] };
  if (clean === '/api/admin/overview') {
    return {
      overview: {
        accounts: 0,
        organizations: 0,
        rfqsByStatus: {},
        quotes: 0,
        purchaseOrders: 0,
        pendingSupplierVerifications: 0,
        pendingEvents: 0,
      },
    };
  }
  if (clean === '/api/admin/accounts') return { accounts: [] };
  if (clean === '/api/admin/organizations') return { organizations: [] };
  if (clean.endsWith('/members')) return { members: [] };
  if (clean === '/api/admin/audit' || clean === '/api/admin/outbox') return { events: [] };
  return {};
}

async function fetchMe(token: string, account?: AuthAccount): Promise<MeResult> {
  let response: Response;
  try {
    response = await fetch(`${apiBaseUrl()}/api/auth/me`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    ensureJson(response);
  } catch (error) {
    if (!DEMO_MODE) {
      throw await normalizeFetchError(error);
    }
    const role: AppRole = account?.isPlatformAdmin
      ? 'PLATFORM_ADMIN'
      : account?.registrationKind
        ? REGISTRATION_ACCOUNT_KIND_ROLES[account.registrationKind].businessRole
        : account?.businessRole ?? 'MEMBER';
    return {
      account: account as AuthAccount,
      role,
      permissions: resolvePermissions({ account, role }),
      memberships: [],
    };
  }

  const result = await parseJson(response);
  if (!response.ok) {
    throw toAuthError(result as ErrorPayload);
  }

  const meAccount = (result.account ?? {}) as AuthAccount;
  const fallbackRole = account?.isPlatformAdmin || meAccount.isPlatformAdmin ? 'PLATFORM_ADMIN' : 'MEMBER';
  const memberships = Array.isArray(result.memberships) ? result.memberships as OrganizationMembership[] : [];
  const role = (result.role as AppRole | undefined)
    ?? meAccount.businessRole
    ?? highestRole(memberships.map((item) => item.role))
    ?? fallbackRole;
  const storedOrg = await AsyncStorage.getItem(ORGANIZATION_KEY);
  const organizationId = memberships.some((item) => item.organization.id === storedOrg)
    ? storedOrg
    : memberships[0]?.organization.id ?? null;
  const permissions = Array.isArray(result.permissions)
    ? resolvePermissions({
        account: { ...account, ...meAccount },
        role,
        permissions: result.permissions as PermissionKey[],
        memberships,
        organizationId,
      })
    : resolvePermissions({ account: { ...account, ...meAccount }, role, memberships, organizationId });

  return {
    account: { ...account, ...meAccount },
    role,
    permissions,
    memberships,
  };
}

async function rotateTokens(refreshToken: string): Promise<AuthResult> {
  let response: Response;
  try {
    response = await fetch(`${apiBaseUrl()}/api/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken }),
    });
  } catch {
    throw new Error('تعذر تجديد الجلسة. تحقق من اتصالك بالخادم.');
  }

  ensureJson(response);
  const result = await parseJson(response);
  if (!response.ok || !result.token || !result.refreshToken || !result.account) {
    throw toAuthError(result as ErrorPayload);
  }
  return result as unknown as AuthResult;
}

/** Share one refresh request when several API calls expire at the same time. */
let inFlightRefresh: { token: string; promise: Promise<AuthResult> } | null = null;

function rotateTokensOnce(refreshToken: string): Promise<AuthResult> {
  if (inFlightRefresh?.token !== refreshToken) {
    const promise = rotateTokens(refreshToken).finally(() => {
      if (inFlightRefresh?.token === refreshToken) inFlightRefresh = null;
    });
    inFlightRefresh = { token: refreshToken, promise };
  }
  return inFlightRefresh.promise;
}

function parseStoredSession(raw: string, organizationId?: string | null): AuthSession | null {
  try {
    const value = JSON.parse(raw) as AuthSession;
    if (!value?.token || !value.account) return null;
    const role = value.role ?? highestRole(value.memberships?.map((item) => item.role) ?? []) ?? 'MEMBER';
    return {
      ...value,
      refreshToken: value.refreshToken ?? null,
      role,
      permissions: resolvePermissions({
        account: value.account,
        role,
        permissions: value.permissions,
        memberships: value.memberships,
        organizationId,
      }),
      memberships: value.memberships ?? [],
    };
  } catch {
    return null;
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<AuthSession | null>(null);
  const [activeOrgId, setActiveOrgId] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const queryClient = useQueryClient();

  // Derive the active organization instead of synchronizing state in an effect:
  // a stale stored organization must never outlive the current session.
  const effectiveOrgId = useMemo(() => {
    if (session?.memberships.some((item) => item.organization.id === activeOrgId)) return activeOrgId;
    return session?.memberships[0]?.organization.id ?? null;
  }, [session, activeOrgId]);

  const persist = useCallback(async (next: AuthSession) => {
    await AsyncStorage.setItem(SESSION_KEY, JSON.stringify(next));
    setSession(next);
  }, []);

  const clearSession = useCallback(async () => {
    inFlightRefresh = null;
    queryClient.clear();
    await AsyncStorage.removeItem(SESSION_KEY);
    await AsyncStorage.removeItem(ORGANIZATION_KEY);
    setActiveOrgId(null);
    setSession(null);
  }, [queryClient]);

  const commitAuthResult = useCallback(async (authResult: AuthResult) => {
    const me = await fetchMe(authResult.token, authResult.account);
    queryClient.clear();
    await persist({ ...me, token: authResult.token, refreshToken: authResult.refreshToken });
    return me;
  }, [persist, queryClient]);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const raw = await AsyncStorage.getItem(SESSION_KEY);
        const organizationId = await AsyncStorage.getItem(ORGANIZATION_KEY);
        if (active) setActiveOrgId(organizationId);
        const stored = raw ? parseStoredSession(raw, organizationId) : null;
        if (!stored) {
          if (raw) await AsyncStorage.removeItem(SESSION_KEY);
          return;
        }
        if (!active) return;
        setSession(stored);
        try {
          const fresh = await fetchMe(stored.token, stored.account);
          if (active) await persist({ ...fresh, token: stored.token, refreshToken: stored.refreshToken });
        } catch {
          try {
            if (!stored.refreshToken) throw new Error('No refresh token');
            const rotated = await rotateTokensOnce(stored.refreshToken);
            const fresh = await fetchMe(rotated.token, rotated.account);
            if (active) await persist({ ...fresh, token: rotated.token, refreshToken: rotated.refreshToken });
          } catch {
            // Both credentials failed: drop the stale session instead of
            // leaving the app in a fake "signed in" state.
            if (active) await clearSession();
          }
        }
      } finally {
        if (active) setReady(true);
      }
    })();
    return () => {
      active = false;
    };
  }, [clearSession, persist]);

  const requestAuth = useCallback(async (path: string, body: unknown): Promise<MeResult> => {
    let response: Response;
    try {
      response = await fetch(`${apiBaseUrl()}${path}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      ensureJson(response);
    } catch (error) {
      if (!DEMO_MODE) {
        throw await normalizeFetchError(error);
      }
      const payload = body as RegisterInput & { email: string; password: string };
      const authResult = path.includes('register')
        ? await localRegister(payload)
        : await localLogin(payload.email, payload.password);
      const me = await fetchMe(authResult.token, authResult.account);
      await persist({ ...me, token: authResult.token, refreshToken: authResult.refreshToken });
      return me;
    }

    const result = await parseJson(response);
    if (!response.ok) {
      throw toAuthError(result as ErrorPayload);
    }
    if (result.twoFactorRequired && typeof result.challenge === 'string') {
      throw new TwoFactorRequiredError(result.challenge, Boolean(result.enrollmentRequired));
    }
    if (!result.token || !result.refreshToken || !result.account) {
      throw new Error('استجابة المصادقة غير مكتملة من الخادم.');
    }

    return commitAuthResult(result as unknown as AuthResult);
  }, [commitAuthResult, persist]);

  const login = useCallback(async (email: string, password: string) => {
    return requestAuth('/api/auth/login', { email, password });
  }, [requestAuth]);

  const register = useCallback(async (input: RegisterInput) => {
    return requestAuth('/api/auth/register', input);
  }, [requestAuth]);

  const postAuthJson = useCallback(async <T,>(path: string, body: unknown): Promise<T> => {
    let response: Response;
    try {
      response = await fetch(`${apiBaseUrl()}${path}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      ensureJson(response);
    } catch (error) {
      throw await normalizeFetchError(error);
    }
    const payload = await parseJson(response);
    if (!response.ok) throw toAuthError(payload as ErrorPayload);
    return payload as T;
  }, []);

  const completeTwoFactor = useCallback(async (
    challenge: string,
    code: string,
    enrollment = false,
  ): Promise<MeResult & { recoveryCodes?: string[] }> => {
    const result = await postAuthJson<Record<string, unknown>>(
      enrollment ? '/api/auth/2fa/confirm' : '/api/auth/2fa/verify',
      { challenge, code },
    );
    if (!result.token || !result.refreshToken || !result.account) {
      throw new Error('استجابة التحقق الثنائي غير مكتملة من الخادم.');
    }
    const me = await commitAuthResult(result as unknown as AuthResult);
    const recoveryCodes = Array.isArray(result.recoveryCodes)
      ? result.recoveryCodes.filter((value): value is string => typeof value === 'string')
      : undefined;
    return { ...me, ...(recoveryCodes ? { recoveryCodes } : {}) };
  }, [commitAuthResult, postAuthJson]);

  const startTwoFactorEnrollment = useCallback(async (challenge: string) => {
    const result = await postAuthJson<{ secret?: unknown; uri?: unknown }>('/api/auth/2fa/enroll', { challenge });
    if (typeof result.secret !== 'string' || typeof result.uri !== 'string') {
      throw new Error('تعذر بدء تفعيل التحقق الثنائي.');
    }
    return { secret: result.secret, uri: result.uri };
  }, [postAuthJson]);

  const logout = useCallback(async () => {
    const refreshToken = session?.refreshToken;
    if (refreshToken) {
      try {
        await fetch(`${apiBaseUrl()}/api/auth/logout`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ refreshToken }),
        });
      } catch {
        void 0;
      }
    }
    await clearSession();
  }, [clearSession, session]);

  const refresh = useCallback(async () => {
    if (!session?.token) return;
    if (session.refreshToken) {
      const rotated = await rotateTokensOnce(session.refreshToken);
      const me = await fetchMe(rotated.token, rotated.account);
      await persist({ ...me, token: rotated.token, refreshToken: rotated.refreshToken });
      return;
    }
    const fresh = await fetchMe(session.token, session.account);
    await persist({ ...fresh, token: session.token, refreshToken: null });
  }, [persist, session]);

  const selectOrganization = useCallback(async (organizationId: string) => {
    if (!session) return;
    const membership = session.memberships.find((item) => item.organization.id === organizationId);
    if (!membership) return;
    await AsyncStorage.setItem(ORGANIZATION_KEY, organizationId);
    setActiveOrgId(organizationId);
    queryClient.clear();
    await persist({
      ...session,
      role: membership.role,
      permissions: resolvePermissions({
        account: session.account,
        role: membership.role,
        memberships: session.memberships,
        organizationId,
      }),
    });
  }, [persist, queryClient, session]);

  const hasPermission = useCallback((permission: PermissionKey) => {
    return session?.permissions.includes(permission) ?? false;
  }, [session?.permissions]);

  const hasAnyPermission = useCallback((permissions: PermissionKey[]) => {
    return permissions.some((permission) => hasPermission(permission));
  }, [hasPermission]);

  const apiFetch = useCallback(async <T,>(path: string, init?: RequestInit): Promise<T> => {
    const send = async (token: string) => fetch(`${apiBaseUrl()}${path}`, {
      ...init,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
        ...init?.headers,
      },
    });

    if (!session?.token) {
      throw new Error('مطلوب تسجيل الدخول.');
    }

    const method = (init?.method ?? 'GET').toUpperCase();
    try {
      let response = await send(session.token);
      if (response.status === 401 && session.refreshToken) {
        try {
          const rotated = await rotateTokensOnce(session.refreshToken);
          const me = await fetchMe(rotated.token, rotated.account);
          await persist({ ...me, token: rotated.token, refreshToken: rotated.refreshToken });
          response = await send(rotated.token);
        } catch {
          await clearSession();
          throw new Error('انتهت جلسة الدخول. سجّل الدخول من جديد.');
        }
      }

      ensureJson(response);
      const payload = await parseJson(response);
      if (!response.ok) {
        throw toAuthError(payload as ErrorPayload);
      }
      return payload as T;
    } catch (error) {
      if (DEMO_MODE) {
        try {
          const { handleLocalWorkspaceRequest } = await import('./localWorkspace');
          const local = await handleLocalWorkspaceRequest(session.account, path, init);
          if (local) return local as T;
        } catch {
          void 0;
        }
        if (method === 'GET') {
          return staticFallbackForPath(path) as T;
        }
      }
      throw await normalizeFetchError(error);
    }
  }, [clearSession, persist, session]);

  const revokeOtherSessions = useCallback(async () => {
    const refreshToken = session?.refreshToken;
    if (!refreshToken) throw new Error('لا توجد جلسة حالية لإدارة الجلسات الأخرى.');
    await apiFetch<{ ok: boolean }>('/api/auth/sessions/revoke-others', {
      method: 'POST',
      body: JSON.stringify({ refreshToken }),
    });
  }, [apiFetch, session?.refreshToken]);

  const value = useMemo<AuthContextValue>(() => ({
    account: session?.account ?? null,
    token: session?.token ?? null,
    role: session?.role ?? null,
    isPlatformAdmin: Boolean(session?.account.isPlatformAdmin || session?.role === 'PLATFORM_ADMIN'),
    memberships: session?.memberships ?? [],
    permissions: session?.permissions ?? [],
    activeOrganization: session?.memberships.find((item) => item.organization.id === effectiveOrgId)?.organization
      ?? session?.memberships[0]?.organization
      ?? (DEMO_MODE && session?.account ? fallbackOrganizationFor(session.account) : null),
    selectOrganization,
    ready,
    hasPermission,
    hasAnyPermission,
    apiFetch,
    login,
    register,
    completeTwoFactor,
    startTwoFactorEnrollment,
    revokeOtherSessions,
    logout,
    refresh,
  }), [session, effectiveOrgId, ready, selectOrganization, hasPermission, hasAnyPermission, apiFetch, login, register, completeTwoFactor, startTwoFactorEnrollment, revokeOtherSessions, logout, refresh]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used inside AuthProvider.');
  }
  return context;
}

export function isEmailAlreadyExistsError(error: unknown): error is AuthError {
  return error instanceof Error && 'code' in error && error.code === 'EMAIL_ALREADY_EXISTS';
}

export type {
  AccountType,
  AuthAccount,
  AuthError,
  AuthSession,
  OrganizationMembership,
  OrganizationSummary,
  PermissionKey,
  RegisterInput,
  AppRole,
};
