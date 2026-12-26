/**
 * Allow-list for authenticated post-login redirects. Keep in sync with the
 * route files under `src/app`. Auth routes are intentionally excluded so a
 * malicious `next` value cannot bounce a signed-in user back to login.
 */
const ALLOWED_PREFIXES = [
  '/',
  '/dashboard',
  '/admin',
  '/workspace',
  '/orders',
  '/production',
  '/suppliers',
  '/supplier',
  '/rfq',
  '/products',
  '/factories',
  '/marketplace',
  '/wholesale',
  '/private-label',
  '/business',
  '/finance',
  '/rewards',
  '/entrepreneur',
  '/assistant',
  '/messages',
  '/notifications',
  '/security',
  '/permissions',
  '/verification',
  '/style-guide',
  '/onboarding',
] as const;

function normalizePath(value: string) {
  const withoutQuery = value.split(/[?#]/, 1)[0] ?? '';
  if (!withoutQuery.startsWith('/')) return '/';
  const segments: string[] = [];
  for (const segment of withoutQuery.split('/')) {
    if (!segment || segment === '.') continue;
    if (segment === '..') {
      segments.pop();
      continue;
    }
    segments.push(segment);
  }
  return `/${segments.join('/')}` || '/';
}

export function safeDestination(value: unknown, fallback = '/dashboard') {
  if (typeof value !== 'string') return fallback;
  if (!value.startsWith('/') || value.startsWith('//') || value.includes('\\')) return fallback;
  if (/%2e|%5c/i.test(value)) return fallback;
  if (value.startsWith('/login') || value.startsWith('/register')) return fallback;

  const path = normalizePath(value);
  if (path.startsWith('/login') || path.startsWith('/register')) return fallback;
  const allowed = ALLOWED_PREFIXES.some((prefix) =>
    prefix === '/' ? path === '/' : path === prefix || path.startsWith(`${prefix}/`),
  );
  if (!allowed) return fallback;
  const suffixIndex = value.search(/[?#]/);
  const suffix = suffixIndex >= 0 ? value.slice(suffixIndex) : '';
  return `${path}${suffix}`;
}

export function withNext(path: string, next?: unknown) {
  const destination = safeDestination(next, '');
  return destination ? `${path}?next=${encodeURIComponent(destination)}` : path;
}

type HomeIdentity = {
  accountType?: string | null;
  isPlatformAdmin?: boolean | null;
  role?: string | null;
  permissions?: readonly string[] | null;
  account?: {
    accountType?: string | null;
    isPlatformAdmin?: boolean | null;
  } | null;
};

/**
 * Single source of truth for the post-login landing screen. Admin and supplier
 * accounts get their operational home; everyone else starts from the role-aware
 * dashboard, which already adapts its action cards to the active membership.
 */
export function homeDestination(identity?: HomeIdentity | null) {
  const permissions = identity?.permissions ?? [];
  const account = identity?.account ?? identity;
  if (account?.isPlatformAdmin || identity?.isPlatformAdmin || identity?.role === 'PLATFORM_ADMIN' || permissions.includes('platform.admin')) {
    return '/admin';
  }
  if (account?.accountType === 'supplier' || identity?.accountType === 'supplier' || permissions.includes('quote.create')) {
    return '/supplier';
  }
  return '/dashboard';
}

export function isPublicPath(pathname: string) {
  return pathname === '/' || pathname === '/login' || pathname === '/register' || pathname === '/+not-found' || pathname === '/style-guide' || pathname === '/onboarding';
}
