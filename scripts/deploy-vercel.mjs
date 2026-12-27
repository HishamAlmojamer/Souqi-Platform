/**
 * Deploy the Safeer web app + Express API to Vercel.
 *
 * Credentials are read from the environment or from `.env.vercel.local`
 * (git-ignored). Never commit this file or paste tokens into chat.
 *
 * Required variables:
 *   VERCEL_TOKEN             - Vercel personal access token
 *   VERCEL_ORG_ID            - Vercel team/org id (or .vercel/project.json)
 *   VERCEL_PROJECT_ID        - Vercel project id (or .vercel/project.json)
 *   PRODUCTION_DATABASE_URL  - Managed PostgreSQL connection string
 *
 * Optional:
 *   JWT_SECRET               - Generated once and persisted if omitted
 *   VERCEL_APP_URL           - Expected public URL for the final health check
 */
import { execFileSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import dotenv from 'dotenv';

dotenv.config({ path: '.env.vercel.local' });

function run(command, args, options = {}) {
  return execFileSync(command, args, { stdio: 'inherit', ...options });
}

function requireVar(name, hint) {
  const value = process.env[name]?.trim();
  if (!value) {
    console.error(`Missing ${name}. ${hint}`);
    process.exit(1);
  }
  return value;
}

const token = requireVar(
  'VERCEL_TOKEN',
  'Create a token at https://vercel.com/account/tokens and put it in .env.vercel.local or your shell environment.',
);
const databaseUrl = requireVar(
  'PRODUCTION_DATABASE_URL',
  'Add your managed PostgreSQL connection string as PRODUCTION_DATABASE_URL in .env.vercel.local.',
);

// Vercel functions run in an isolated cloud network; a localhost/private DB URL
// is the most common cause of a degraded /api/health in production.
try {
  const parsed = new URL(databaseUrl);
  const host = parsed.hostname.toLowerCase();
  if (
    host === 'localhost' ||
    host === '127.0.0.1' ||
    host === '::1' ||
    host.endsWith('.local') ||
    /^10\./.test(host) ||
    /^192\.168\./.test(host) ||
    /^172\.(1[6-9]|2\d|3[01])\./.test(host)
  ) {
    console.error(
      `PRODUCTION_DATABASE_URL host "${host}" is not reachable from Vercel. ` +
        'Use a managed PostgreSQL URL (Neon, Supabase, Vercel Postgres, etc.).',
    );
    process.exit(1);
  }
} catch {
  console.error('PRODUCTION_DATABASE_URL is not a valid connection URL.');
  process.exit(1);
}

const appUrl = (process.env.VERCEL_APP_URL?.trim() ?? 'https://souqi-platform-8imq.vercel.app').replace(/\/+$/, '');
const appHost = new URL(appUrl).hostname;

let orgId = process.env.VERCEL_ORG_ID?.trim();
let projectId = process.env.VERCEL_PROJECT_ID?.trim();

async function vercelApi(path, init = {}, overrideOrgId = orgId) {
  const separator = path.includes('?') ? '&' : '?';
  const headers = {
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
    ...(init.headers ?? {}),
  };
  const teamUrl = overrideOrgId
    ? `https://api.vercel.com${path}${separator}teamId=${encodeURIComponent(overrideOrgId)}`
    : `https://api.vercel.com${path}`;
  let response = await fetch(teamUrl, { ...init, headers });
  // Personal accounts use the user id as orgId but reject the teamId query parameter.
  if (overrideOrgId && (response.status === 400 || response.status === 403 || response.status === 404)) {
    response = await fetch(`https://api.vercel.com${path}`, { ...init, headers });
  }
  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(`Vercel API ${response.status} on ${path}: ${body.error?.message ?? JSON.stringify(body)}`);
  }
  return body;
}

if (!orgId || !projectId) {
  const projectFile = '.vercel/project.json';
  if (existsSync(projectFile)) {
    const linked = JSON.parse(readFileSync(projectFile, 'utf8'));
    orgId ??= linked.orgId;
    projectId ??= linked.projectId;
  }
  if (!projectId) {
    console.log(`[link] Looking up Vercel project for ${appHost}...`);
    const { projects } = await vercelApi('/v9/projects?limit=100', {}, orgId);
    const match = (projects ?? []).find(
      (item) =>
        item.targets?.production?.url === appHost ||
        item.alias?.includes(appHost) ||
        item.name === appHost.split('.')[0],
    );
    if (!match) {
      throw new Error(`Could not find a Vercel project serving ${appHost}. Set VERCEL_PROJECT_ID explicitly.`);
    }
    projectId = match.id;
    orgId ??= match.teamId ?? (await vercelApi('/v2/user')).user?.id;
    console.log(`[link] Found project ${match.name} (${projectId}) under ${orgId}`);
  }
  if (!orgId) orgId = (await vercelApi('/v2/user')).user?.id;
  mkdirSync('.vercel', { recursive: true });
  writeFileSync('.vercel/project.json', JSON.stringify({ orgId, projectId }, null, 2) + '\n');
}

let jwtSecret = process.env.JWT_SECRET?.trim();
if (!jwtSecret) {
  jwtSecret = randomBytes(48).toString('hex');
  const localFile = '.env.vercel.local';
  const existing = existsSync(localFile) ? readFileSync(localFile, 'utf8') : '';
  writeFileSync(localFile, `${existing}${existing.endsWith('\n') || !existing ? '' : '\n'}JWT_SECRET="${jwtSecret}"\n`, { mode: 0o600 });
  console.log('Generated a new JWT_SECRET and saved it to .env.vercel.local (git-ignored).');
}
const allowedOrigins = [
  ...(appUrl ? [appUrl] : []),
  ...(process.env.ALLOWED_ORIGINS?.split(',').map((item) => item.trim()).filter(Boolean) ?? []),
].join(',');

const desiredEnv = {
  DATABASE_URL: databaseUrl,
  JWT_SECRET: jwtSecret,
  ALLOWED_ORIGINS: allowedOrigins,
  APP_URL: appUrl,
  EXPO_PUBLIC_API_URL: appUrl,
  EXPO_PUBLIC_DEMO_MODE: 'false',
};
if (process.env.CRON_SECRET?.trim()) {
  desiredEnv.CRON_SECRET = process.env.CRON_SECRET.trim();
}

async function syncEnvironment() {
  const { envs } = await vercelApi(`/v9/projects/${encodeURIComponent(projectId)}/env`);
  const existing = new Map(envs.filter((item) => item.target?.includes('production')).map((item) => [item.key, item.id]));

  for (const [key, value] of Object.entries(desiredEnv)) {
    if (value === '' && key === 'EXPO_PUBLIC_API_URL') continue;
    if (existing.has(key)) {
      await vercelApi(`/v10/projects/${encodeURIComponent(projectId)}/env/${encodeURIComponent(existing.get(key))}`, {
        method: 'DELETE',
      });
    }
    await vercelApi(`/v10/projects/${encodeURIComponent(projectId)}/env`, {
      method: 'POST',
      body: JSON.stringify({ key, value, target: ['production'], type: 'encrypted' }),
    });
    console.log(`[env] synced ${key}`);
  }
}

console.log('[1/3] Applying database migrations to the production database...');
run(process.execPath, ['--import', 'tsx', 'node_modules/prisma/build/index.js', 'migrate', 'deploy'], {
  env: { ...process.env, DATABASE_URL: databaseUrl },
});

console.log('[2/3] Syncing production environment variables on Vercel...');
await syncEnvironment();

console.log('[3/3] Deploying to Vercel production...');
const deployArgs = ['--yes', 'vercel@latest', '--prod', '--yes'];
if (appUrl) deployArgs.push('--build-env', `EXPO_PUBLIC_API_URL=${appUrl}`);
const isWindows = process.platform === 'win32';
run(isWindows ? 'cmd.exe' : 'npx', isWindows ? ['/c', 'npx', ...deployArgs] : deployArgs, {
  env: { ...process.env, VERCEL_TOKEN: token, VERCEL_ORG_ID: orgId, VERCEL_PROJECT_ID: projectId },
});

if (appUrl) {
  let probe;
  let payload;
  for (let attempt = 1; attempt <= 4; attempt += 1) {
    probe = await fetch(`${appUrl}/api/health`, { cache: 'no-store' });
    payload = await probe.json().catch(() => ({}));
    console.log(`[verify ${attempt}/4] ${appUrl}/api/health -> ${probe.status} ${JSON.stringify(payload)}`);
    if (probe.status === 200 && payload.database === 'ok') break;
    if (attempt < 4) await new Promise((resolve) => setTimeout(resolve, 3000));
  }
  if (probe.status !== 200 || payload.database !== 'ok') {
    throw new Error('Production health check did not report database ok.');
  }
}
