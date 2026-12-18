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

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => stop(0));
}

start('API', ['run', 'api:dev']);

if (await portIsOpen(8081)) {
  console.log('[WEB] Expo is already listening on http://localhost:8081; skipping a second web server.');
} else {
  start('WEB', ['run', 'web']);
}
