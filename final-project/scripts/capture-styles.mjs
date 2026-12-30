import { chromium } from 'playwright';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';

const arg = (name) => process.argv.find((a) => a.startsWith(`--${name}=`))?.split('=')[1];
const run = arg('run') ?? 'run1';
const baseUrl = arg('base') ?? 'http://127.0.0.1:4330';
const allRoutes = JSON.parse(await readFile('baseline/routes.json', 'utf8'));
const onlyRoutes = arg('routes')?.split(',').filter(Boolean);
const routes = onlyRoutes ? allRoutes.filter((route) => onlyRoutes.includes(route)) : allRoutes;
const widths = (arg('widths') ?? '360,768,1280').split(',').map(Number);
const out = arg('out') ?? path.join('baseline', 'styles', run);
const compareDir = arg('compare');
await mkdir(out, { recursive: true });
if (run === 'run1') await mkdir('baseline/html', { recursive: true });

// Inlined into the page by Playwright; no imports, no cross-origin requests.
function snapshot() {
  const props = [
    'color', 'background-color', 'background-image', 'border', 'border-radius', 'box-shadow',
    'font-family', 'font-size', 'font-weight', 'line-height', 'letter-spacing', 'padding',
    'margin', 'gap', 'display', 'width', 'height', 'opacity', 'transform',
  ];
  const pseudoProps = [
    'content', 'display', 'color', 'background-color', 'background-image', 'border',
    'border-radius', 'width', 'height', 'opacity', 'transform', 'clip-path',
    'animation-name', 'padding', 'margin', 'box-shadow',
  ];
  // Backdrops only resolve in the top layer, so open dialogs before sampling.
  for (const dialog of document.querySelectorAll('dialog')) {
    if (!dialog.open) dialog.setAttribute('open', '');
  }
  // Comparator rule: Astro's React renderer wraps hydrated components in
  // <astro-island> and slotted content in <astro-slot>. Skip those wrappers so
  // only real DOM elements are compared; their children are still sampled.
  const wrappers = new Set(['astro-island', 'astro-slot']);
  return [...document.querySelectorAll('body *')]
    .filter((el) => !wrappers.has(el.tagName.toLowerCase()) && !['STYLE', 'SCRIPT'].includes(el.tagName))
    .map((el, i) => {
    const cs = getComputedStyle(el);
    const row = { i, tag: el.tagName.toLowerCase(), class: el.getAttribute('class') || '' };
    for (const prop of props) row[prop] = cs.getPropertyValue(prop);
    const pseudo = {};
    for (const name of ['::before', '::after']) {
      const style = getComputedStyle(el, name);
      const values = Object.fromEntries(pseudoProps.map((prop) => [prop, style.getPropertyValue(prop)]));
      if (values.content !== 'none' || values['animation-name'] !== 'none') pseudo[name] = values;
    }
    if (el.tagName === 'DIALOG') {
      const backdrop = getComputedStyle(el, '::backdrop');
      pseudo['::backdrop'] = Object.fromEntries(
        ['background-color', 'backdrop-filter', 'opacity'].map((prop) => [prop, backdrop.getPropertyValue(prop)]),
      );
    }
    row.pseudo = pseudo;
    return row;
  });
}

const routeName = (route) => route.replace(/[^a-z0-9]+/gi, '_').replace(/^_|_$/g, '') || 'home';
const browser = await chromium.launch({ headless: true });
let total = 0;
const files = [];
const consoleIssues = [];
const badConsole = /hydrat|did not match|server rendered HTML|Text content does not match|Warning: |React does not recognize|Invalid DOM property|validateDOMNesting|unique "key"|Cannot update a component/i;
try {
  for (const route of routes) {
    if (run === 'run1') {
      const html = await (await fetch(baseUrl + route)).text();
      await writeFile(path.join('baseline/html', `${routeName(route)}.html`), html);
    }
    for (const width of widths) {
      const page = await browser.newPage({
        viewport: { width, height: 900 },
        reducedMotion: 'reduce',
        deviceScaleFactor: 1,
      });
      page.on('console', (msg) => {
        if ((msg.type() === 'error' || msg.type() === 'warning') && badConsole.test(msg.text())) {
          consoleIssues.push({ route, width, type: msg.type(), text: msg.text().slice(0, 300) });
        }
      });
      page.on('pageerror', (err) => {
        consoleIssues.push({ route, width, type: 'pageerror', text: err.message.slice(0, 300) });
      });
      await page.goto(baseUrl + route, { waitUntil: 'networkidle' });
      await page.evaluate(() => document.fonts.ready);
      await page.addStyleTag({
        content: '*,*::before,*::after{animation:none!important;transition:none!important;scroll-behavior:auto!important}',
      });
      const elements = await page.evaluate(snapshot);
      const file = `${routeName(route)}_${width}.json`;
      await writeFile(
        path.join(out, file),
        JSON.stringify({ route, width, viewport: width, count: elements.length, elements }),
      );
      files.push(file);
      total += elements.length;
      await page.close();
    }
  }
} finally {
  await browser.close();
}

let diff = null;
if (compareDir) {
  const diffs = [];
  let elementsCompared = 0;
  let identical = 0;
  for (const file of files) {
    const a = JSON.parse(await readFile(path.join(compareDir, file), 'utf8'));
    const b = JSON.parse(await readFile(path.join(out, file), 'utf8'));
    const left = a.elements.filter((row) => !['style', 'script'].includes(row.tag));
    const right = b.elements.filter((row) => !['style', 'script'].includes(row.tag));
    if (left.length !== right.length) {
      diffs.push({ file, type: 'element-count', left: left.length, right: right.length });
      continue;
    }
    left.forEach((row, i) => {
      elementsCompared += 1;
      const changed = Object.keys(row).filter((key) => JSON.stringify(row[key]) !== JSON.stringify(right[i][key]));
      if (changed.length) diffs.push({ file, index: i, tag: row.tag, class: row.class, changed });
      else identical += 1;
    });
  }
  diff = { elementsCompared, identical, differing: diffs.length, firstDiffs: diffs.slice(0, 8) };
  const reportFile = arg('report') ?? path.join(out, 'diff.json');
  await writeFile(reportFile, JSON.stringify({ compareDir, out, ...diff }, null, 2));
}
console.log(JSON.stringify({ run, routes: routes.length, widths, elements: total, diff, consoleIssues: consoleIssues.slice(0, 8), consoleCount: consoleIssues.length }));
if (consoleIssues.length) {
  const reportFile = arg('console-report') ?? path.join(out, 'console-issues.json');
  await writeFile(reportFile, JSON.stringify(consoleIssues, null, 2));
}
if (diff?.differing || consoleIssues.length) process.exitCode = 1;
