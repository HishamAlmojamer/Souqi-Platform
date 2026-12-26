import { spawn } from 'node:child_process';
import net from 'node:net';

const npmCli = process.env.npm_execpath;
const processes = [];
let stopping = false;

function terminate(child) {
  if (!child.pid) return;
  if (process.platform === 'win32') {
    spawn('taskkill', ['/PID', String(child.pid), '/T', '/F'], { stdio: 'ignore' });
  } else {
    child.kill('SIGTERM');
  }
}

function stop(code = 0) {
  if (stopping) return;
  stopping = true;
  for (const child of processes) terminate(child);
  setTimeout(() => process.exit(code), 400).unref();
}

function start(name, args) {
  const child = npmCli
    ? spawn(process.execPath, [npmCli, ...args], { stdio: 'inherit' })
    : spawn(process.platform === 'win32' ? 'npm.cmd' : 'npm', args, {
        stdio: 'inherit',
        shell: process.platform === 'win32',
      });
  processes.push(child);
  child.on('exit', (code, signal) => {
    if (!stopping) console.log(`[${name}] exited (${signal ?? code}); the other process is still running.`);
  });
}

function portIsOpen(port) {
  return new Promise((resolve) => {
    const socket = net.connect(port, '127.0.0.1');
    socket.setTimeout(1200);
    socket.on('connect', () => {
      socket.destroy();
      resolve(true);
    });
    socket.on('error', () => resolve(false));
    socket.on('timeout', () => {
      socket.destroy();
      resolve(false);
    });
  });
}

function waitForPort(port, timeoutMs = 30_000) {
  const deadline = Date.now() + timeoutMs;
  return new Promise((resolve) => {
    const check = async () => {
      if (await portIsOpen(port)) {
        resolve(true);
        return;
      }
      if (Date.now() >= deadline) {
        resolve(false);
        return;
      }
      setTimeout(() => void check(), 400);
    };
    void check();
  });
}

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => stop(0));
}

const apiPort = Number(process.env.API_PORT ?? 4100) || 4100;
const webPort = 8081;

if (await portIsOpen(apiPort)) {
  console.log(`[API] Already listening on http://localhost:${apiPort}; skipping a second API server.`);
} else {
  start('API', ['run', 'api:dev']);
  const ready = await waitForPort(apiPort);
  if (ready) {
    console.log(`[API] Ready at http://localhost:${apiPort}`);
  } else {
    console.warn(`[API] Still starting on port ${apiPort}; check the API logs above if login reports a connection error.`);
  }
}

if (await portIsOpen(webPort)) {
  console.log(`[WEB] Expo is already listening on http://localhost:${webPort}; skipping a second web server.`);
} else {
  start('WEB', ['run', 'web']);
}
