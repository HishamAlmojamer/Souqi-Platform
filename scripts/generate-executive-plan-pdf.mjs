import { Buffer } from 'node:buffer';
import { spawn } from 'node:child_process';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { pathToFileURL } from 'node:url';

const root = process.cwd();
const sourcePath = path.join(root, 'docs', 'EXECUTIVE_IMPLEMENTATION_PLAN_AR.md');
const pdfPath = path.join(root, 'docs', 'Safeer_Executive_Implementation_Plan_AR.pdf');
const chromePath = process.env.CHROME_PATH ?? 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const markdown = await readFile(sourcePath, 'utf8');
const fontFiles = [
  ['Regular', 'IBMPlexSansArabic-Regular.ttf'],
  ['Medium', 'IBMPlexSansArabic-Medium.ttf'],
  ['SemiBold', 'IBMPlexSansArabic-SemiBold.ttf'],
  ['Bold', 'IBMPlexSansArabic-Bold.ttf'],
];
const fontCss = (await Promise.all(fontFiles.map(async ([weight, file]) => {
  const bytes = await readFile(path.join(root, 'assets', 'fonts', file));
  return `@font-face{font-family:'IBMPlexArabic';font-weight:${weight};font-style:normal;src:url(data:font/ttf;base64,${bytes.toString('base64')}) format('truetype');}`;
}))).join('\n');

const htmlPathDirectory = await mkdtemp(path.join(tmpdir(), 'safeer-exec-plan-'));
const htmlPath = path.join(htmlPathDirectory, 'plan.html');
const port = await findAvailablePort();
const profilePath = path.join(htmlPathDirectory, 'chrome-profile');
const chrome = spawn(chromePath, [
  '--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check',
  '--disable-extensions', `--remote-debugging-port=${port}`,
  `--user-data-dir=${profilePath}`, 'about:blank',
], { stdio: 'ignore', windowsHide: true });
let socket;
let commandId = 0;
const pending = new Map();

try {
  await waitForChrome();
  const targetResponse = await fetch(`http://127.0.0.1:${port}/json/list`);
  const targets = await targetResponse.json();
  const page = targets.find((target) => target.type === 'page');
  if (!page?.webSocketDebuggerUrl) throw new Error('Chrome page target was not found.');

  socket = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    socket.addEventListener('open', resolve, { once: true });
    socket.addEventListener('error', reject, { once: true });
  });
  socket.addEventListener('message', ({ data }) => {
    const response = JSON.parse(data);
    const request = pending.get(response.id);
    if (!request) return;
    pending.delete(response.id);
    if (response.error) request.reject(new Error(`${request.method}: ${JSON.stringify(response.error)}`));
    else request.resolve(response.result);
  });

  await send('Page.enable');
  await send('Runtime.enable');
  const html = createHtml(markdown);
  await writeFile(htmlPath, html, 'utf8');
  if (process.env.DUMP_HTML) {
    const previewPath = path.join(tmpdir(), 'safeer-executive-plan-preview.html');
    await writeFile(previewPath, html, 'utf8');
    console.log(`HTML preview: ${previewPath}`);
  }
  await send('Page.navigate', { url: pathToFileURL(htmlPath).href });
  await waitForDocument();
  await send('Emulation.setDeviceMetricsOverride', {
    width: 1440, height: 1100, deviceScaleFactor: 1, mobile: false,
  });
  await delay(500);
  const output = await send('Page.printToPDF', {
    printBackground: true,
    preferCSSPageSize: true,
    displayHeaderFooter: true,
    headerTemplate: '<div></div>',
    footerTemplate: '<div style="font:8.5px IBMPlexArabic,Tahoma,sans-serif;color:#7A7365;width:100%;text-align:center;direction:rtl">سفير · الخطة التنفيذية للمنصة | صفحة <span class="pageNumber"></span> من <span class="totalPages"></span></div>',
    transferMode: 'ReturnAsBase64',
  });
  const pdfBytes = Buffer.from(output.data, 'base64');
  if (pdfBytes.subarray(0, 5).toString('ascii') !== '%PDF-') throw new Error('Chrome did not return a valid PDF.');
  await writeFile(pdfPath, pdfBytes);
  console.log(`Created ${pdfPath} (${pdfBytes.length} bytes)`);
} finally {
  if (socket) socket.close();
  if (chrome.exitCode === null) {
    chrome.kill();
    await Promise.race([new Promise((resolve) => chrome.once('close', resolve)), delay(3000)]);
  }
  await rm(htmlPathDirectory, { recursive: true, force: true, maxRetries: 5, retryDelay: 250 });
}

async function findAvailablePort() {
  const server = createServer();
  server.listen(0, '127.0.0.1');
  await new Promise((resolve, reject) => {
    server.once('listening', resolve);
    server.once('error', reject);
  });
  const { port: availablePort } = server.address();
  await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  return availablePort;
}

async function waitForChrome() {
  for (let attempt = 0; attempt < 80; attempt += 1) {
    try {
      const response = await fetch(`http://127.0.0.1:${port}/json/version`);
      if (response.ok) return;
    } catch {}
    if (chrome.exitCode !== null) throw new Error(`Chrome exited with code ${chrome.exitCode}.`);
    await delay(250);
  }
  throw new Error('Timed out waiting for Chrome remote debugging.');
}

function send(method, params = {}) {
  const id = ++commandId;
  return new Promise((resolve, reject) => {
    pending.set(id, { method, resolve, reject });
    socket.send(JSON.stringify({ id, method, params }));
  });
}

async function waitForDocument() {
  for (let attempt = 0; attempt < 50; attempt += 1) {
    const response = await send('Runtime.evaluate', { expression: 'document.readyState', returnByValue: true });
    if (response.result?.value === 'complete') break;
    await delay(100);
  }
  await send('Runtime.evaluate', { expression: 'document.fonts.ready.then(() => true)', awaitPromise: true });
  await delay(300);
}

function createHtml(source) {
  const lines = source.split(/\r?\n/);
  const body = [];
  let i = 0;
  let firstHeadingSeen = false;
  let metadataSkipped = false;
  while (i < lines.length) {
    const raw = lines[i];
    const line = raw.trim();
    if (!line) { i += 1; continue; }
    if (firstHeadingSeen && !metadataSkipped) {
      if (/^---+$/.test(line)) { metadataSkipped = true; i += 1; continue; }
      i += 1;
      continue;
    }

    if (line.startsWith('```')) {
      const language = line.slice(3).trim();
      const buffer = [];
      i += 1;
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        buffer.push(lines[i]);
        i += 1;
      }
      i += 1;
      body.push(language === 'gantt' ? renderGantt(buffer.join('\n')) : `<pre class="code-block">${escapeHtml(buffer.join('\n'))}</pre>`);
      continue;
    }

    if (line.startsWith('|') && i + 1 < lines.length && /^\|[\s:|-]+\|$/.test(lines[i + 1].trim())) {
      const headers = splitRow(line);
      i += 2;
      const rows = [];
      while (i < lines.length && lines[i].trim().startsWith('|')) {
        rows.push(splitRow(lines[i].trim()));
        i += 1;
      }
      const head = `<tr>${headers.map((cell) => `<th>${inline(cell)}</th>`).join('')}</tr>`;
      const content = rows.map((cells) =>
        `<tr>${cells.map((cell, index) => `<td class="${index === 0 ? 'first-col' : ''}">${inline(cell)}</td>`).join('')}</tr>`,
      ).join('');
      body.push(`<table><thead>${head}</thead><tbody>${content}</tbody></table>`);
      continue;
    }

    if (/^---+$/.test(line)) { i += 1; continue; }

    if (line.startsWith('>')) {
      const quote = [];
      while (i < lines.length && lines[i].trim().startsWith('>')) {
        quote.push(lines[i].trim().replace(/^>\s?/, ''));
        i += 1;
      }
      body.push(`<blockquote>${inline(quote.join(' '))}</blockquote>`);
      continue;
    }

    const heading = line.match(/^(#{1,3})\s+(.+)$/);
    if (heading) {
      const level = heading[1].length;
      const text = heading[2];
      if (level === 1) {
        if (!firstHeadingSeen) { firstHeadingSeen = true; i += 1; continue; }
        body.push(`<h1>${inline(text)}</h1>`);
      } else if (level === 2) {
        const number = text.match(/^(\d+)\.\s*(.+)$/);
        body.push(`<h2 class="section-break">${number ? `<span class="section-num">${number[1]}</span>${inline(number[2])}` : inline(text)}</h2>`);
      } else {
        body.push(`<h3>${inline(text)}</h3>`);
      }
      i += 1;
      continue;
    }

    if (/^[-*]\s+/.test(line) || /^\d+\.\s+/.test(line)) {
      const ordered = /^\d+\.\s+/.test(line);
      const tag = ordered ? 'ol' : 'ul';
      const items = [];
      while (i < lines.length) {
        const candidate = lines[i].trim();
        const match = ordered ? candidate.match(/^\d+\.\s+(.+)$/) : candidate.match(/^[-*]\s+(.+)$/);
        if (!match) break;
        items.push(`<li>${inline(match[1])}</li>`);
        i += 1;
      }
      body.push(`<${tag}>${items.join('')}</${tag}>`);
      continue;
    }

    const paragraph = [];
    while (i < lines.length) {
      const candidate = lines[i].trim();
      if (!candidate || candidate.startsWith('|') || candidate.startsWith('>') || candidate.startsWith('```')
        || /^#{1,3}\s+/.test(candidate) || /^[-*]\s+/.test(candidate) || /^\d+\.\s+/.test(candidate)) break;
      paragraph.push(candidate);
      i += 1;
    }
    body.push(`<p>${inline(paragraph.join(' '))}</p>`);
  }

  return `<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>منصة سفير — الخطة التنفيذية</title><style>
${fontCss}
@page { size: A4; margin: 16mm 15mm 18mm; }
* { box-sizing: border-box; }
html, body { margin: 0; padding: 0; direction: rtl; color: #22201C; font: 9.8pt/1.78 'IBMPlexArabic', Tahoma, sans-serif; }
body { background: #FFFFFF; }
.cover { break-after: page; height: 242mm; background: #171717; color: #F7F6F2; padding: 18mm 16mm; position: relative; display: flex; flex-direction: column; justify-content: space-between; }
.cover::before { content: ''; position: absolute; top: 0; right: 0; width: 100%; height: 4mm; background: linear-gradient(90deg, #A47D2E, #E5C77D, #A47D2E); }
.cover-top { display: flex; justify-content: space-between; align-items: center; }
.brand { display: flex; align-items: center; gap: 4mm; }
.brand-mark { width: 13mm; height: 13mm; border: 0.6mm solid #A47D2E; display: flex; align-items: center; justify-content: center; font-size: 20pt; font-weight: 700; color: #E5C77D; }
.brand-name { font-size: 15pt; font-weight: 700; color: #F7F6F2; }
.brand-sub { font-size: 8pt; color: #CFC7B8; letter-spacing: 0.3px; }
.cover-badge { font-size: 8.5pt; color: #E5C77D; border: 0.35mm solid #A47D2E; padding: 2mm 4mm; }
.cover-main h1 { font-size: 29pt; line-height: 1.38; margin: 0 0 5mm; color: #FFFFFF; font-weight: 700; }
.cover-main .kicker { color: #E5C77D; font-size: 10pt; font-weight: 600; margin-bottom: 5mm; }
.cover-main .lead { font-size: 10.5pt; color: #CFC7B8; max-width: 155mm; line-height: 1.8; }
.cover-rule { width: 32mm; height: 0.8mm; background: #A47D2E; margin: 6mm 0; }
.cover-stats { display: grid; grid-template-columns: repeat(3, 1fr); gap: 3mm; margin: 7mm 0 0; }
.stat { background: #22201B; border-top: 0.7mm solid #A47D2E; padding: 3mm; }
.stat b { display: block; font-size: 17pt; color: #E5C77D; line-height: 1.2; }
.stat span { font-size: 8pt; color: #CFC7B8; }
.cover-meta { border-top: 0.35mm solid #3A352C; padding-top: 6mm; display: flex; justify-content: space-between; font-size: 9pt; color: #CFC7B8; }
.cover-meta strong { color: #F7F6F2; }
.cover-refs { direction: ltr; text-align: right; font: 7.3pt Consolas, monospace; color: #8E8575; margin-top: 4mm; }
h1 { color: #171717; font-size: 22pt; margin: 0 0 6mm; }
h2 { color: #171717; font-size: 15.5pt; line-height: 1.4; margin: 0 0 5mm; padding: 0 0 3mm; border-bottom: 0.7mm solid #A47D2E; display: flex; align-items: center; gap: 3mm; }
h2.section-break { break-before: page; }
.section-num { background: #171717; color: #E5C77D; font-size: 11pt; font-weight: 700; width: 9mm; height: 9mm; display: inline-flex; align-items: center; justify-content: center; flex-shrink: 0; }
h3 { color: #8A6722; font-size: 11.5pt; margin: 5mm 0 2mm; page-break-after: avoid; }
p { margin: 0 0 3mm; orphans: 3; widows: 3; }
strong { color: #171717; font-weight: 600; }
blockquote { margin: 0 0 5mm; padding: 3mm 5mm; border-right: 1.2mm solid #A47D2E; background: #FBF6EA; color: #4A4131; break-inside: avoid; }
ul, ol { margin: 1mm 0 4mm; padding-right: 7mm; }
li { margin-bottom: 1.4mm; }
code { direction: ltr; unicode-bidi: isolate; font: 8.5pt Consolas, monospace; color: #8A6722; background: #F4F0E6; padding: 0 1mm; }
pre.code-block { direction: ltr; text-align: left; font: 8pt Consolas, monospace; background: #171717; color: #E5C77D; padding: 4mm; margin: 0 0 4mm; white-space: pre-wrap; break-inside: avoid; }
table { width: 100%; border-collapse: collapse; margin: 2mm 0 5mm; font-size: 8.5pt; line-height: 1.6; }
thead { display: table-header-group; }
tr { break-inside: avoid; }
th { background: #171717; color: #F7F6F2; font-weight: 600; text-align: right; padding: 2.4mm 2.5mm; border: 0.25mm solid #171717; }
td { padding: 2.2mm 2.5mm; border: 0.25mm solid #E4DED1; vertical-align: top; }
tbody tr:nth-child(even) td { background: #FAF8F3; }
td.first-col { font-weight: 600; color: #171717; }
.gantt-table { table-layout: fixed; margin-top: 3mm; }
.gantt-table th, .gantt-table td { text-align: center; padding: 1.6mm 0.8mm; font-size: 7.6pt; }
.gantt-table th:first-child, .gantt-table td:first-child { text-align: right; padding-right: 2.5mm; font-size: 8.3pt; }
.gantt-table th:last-child, .gantt-table td:last-child { font-size: 7.5pt; color: #5E5546; }
.gantt-bar { display: inline-block; width: 100%; height: 6.2mm; border-radius: 1mm; background: var(--bar); }
.gantt-partial { display: inline-block; width: 100%; height: 6.2mm; border-radius: 1mm; background: repeating-linear-gradient(45deg, var(--bar), var(--bar) 2mm, #F7F6F2 2mm, #F7F6F2 3.2mm); opacity: 0.85; }
.gantt-mile { display: inline-block; color: #A47D2E; font-weight: 700; font-size: 8pt; white-space: nowrap; }
.gantt-dot { color: #DDD6C8; }
.gantt-legend { font-size: 8pt; color: #5E5546; margin: 1mm 0 4mm; }
.gantt-legend .swatch { display: inline-block; width: 4mm; height: 3mm; background: #A47D2E; vertical-align: middle; margin: 0 1mm; }
@media print { h2, h3, blockquote { break-after: avoid; } table { break-inside: auto; } }
</style></head><body>
<section class="cover">
  <div class="cover-top">
    <div class="brand"><div class="brand-mark">س</div><div><div class="brand-name">سفير</div><div class="brand-sub">للتصنيع والتوريد الصناعي B2B</div></div></div>
    <div class="cover-badge">وثيقة تنفيذية · نسخة 1.0</div>
  </div>
  <div class="cover-main">
    <div class="kicker">تحليل شامل · خطة تنفيذية · جدول زمني منسّق</div>
    <h1>منصة سفير<br>خطة الإكمال والتأهيل للإطلاق</h1>
    <div class="cover-rule"></div>
    <p class="lead">قراءة مبنية على الكود الفعلي لمساحة العمل، تحوّل المنصة من «جاهزة للبناء» إلى «جاهزة للإطلاق التدريجي الآمن» خلال 10 أسابيع عبر 8 مراحل محكومة و5 بوابات حسم.</p>
    <div class="cover-stats">
      <div class="stat"><b>58</b><span>نموذج بيانات Prisma</span></div>
      <div class="stat"><b>16</b><span>هجرة تراكمية</span></div>
      <div class="stat"><b>26</b><span>وحدة راوتر API</span></div>
      <div class="stat"><b>49</b><span>شاشة Expo Router</span></div>
      <div class="stat"><b>91</b><span>اختبار وحدة ناجح</span></div>
      <div class="stat"><b>10</b><span>أسابيع تنسيق زمني</span></div>
    </div>
  </div>
  <div class="cover-meta">
    <div>أُعدّت بأمر:<strong> المهندس هشام المجمر</strong> · Full-Stack Developer</div>
    <div>24 ديسمبر 2026 · <strong>safeer@1.0.3</strong></div>
  </div>
  <div class="cover-refs">المستودع: github.com/HishamAlmojamer/Safeer-Platform · النشر: safeer-platform-8imq.vercel.app · المرجع التجاري: masnaaconnect.com</div>
</section>
${body.join('\n')}
</body></html>`;
}

function splitRow(line) {
  return line.replace(/^\|/, '').replace(/\|$/, '').split('|').map((cell) => cell.trim());
}

function renderGantt(source) {
  const rows = source.split(/\r?\n/).map((line) => line.trim()).filter((line) => line.includes('|')).map(splitRow);
  const header = rows[0] ?? [];
  const trackColors = {
    'P0': '#A47D2E', 'P1': '#C64D4D', 'P2': '#2E6E9E', 'P3': '#25865A',
    'P4': '#8E6BB5', 'P5': '#D99A35', 'P6': '#171717', 'P7': '#6E6A63', '◆': '#A47D2E',
  };
  const weeks = header.slice(1, 11);
  const bodyRows = rows.slice(1).map((cells) => {
    const key = (cells[0].match(/^(P\d|◆)/) ?? ['P0'])[0];
    const color = trackColors[key] ?? '#A47D2E';
    const cellsHtml = cells.slice(1, 11).map((cell) => {
      if (cell.includes('◆')) return `<td><span class="gantt-mile">${escapeHtml(cell)}</span></td>`;
      if (cell === '██') return `<td style="--bar:${color}"><span class="gantt-bar"></span></td>`;
      if (cell === '▓▓') return `<td style="--bar:${color}"><span class="gantt-partial"></span></td>`;
      return `<td><span class="gantt-dot">·</span></td>`;
    }).join('');
    return `<tr><td>${inline(cells[0])}</td>${cellsHtml}<td>${inline(cells[11] ?? '')}</td></tr>`;
  }).join('');
  return `<div class="gantt-legend">مفتاح الجدول: <span class="swatch"></span> تنفيذ كامل · <span class="swatch" style="background:repeating-linear-gradient(45deg,#8E6BB5,#8E6BB5 2mm,#fff 2mm,#fff 3mm)"></span> عمل موازٍ / مستمر · ◆ بوابة حسم</div>
<table class="gantt-table"><colgroup><col style="width:30%">${weeks.map(() => '<col style="width:5.7%">').join('')}<col style="width:8%"></colgroup>
<thead><tr><th>المسار / المرحلة</th>${weeks.map((week) => `<th>${escapeHtml(week)}</th>`).join('')}<th>الجهد</th></tr></thead>
<tbody>${bodyRows}</tbody></table>`;
}

function inline(text) {
  return escapeHtml(text)
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*([^*]+)\*/g, '<em>$1</em>');
}

function escapeHtml(text) {
  return text.replace(/[&<>"']/g, (character) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[character]);
}
