import { chromium } from 'playwright';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';

const arg = (name) => process.argv.find((a) => a.startsWith(`--${name}=`))?.split('=')[1];
const run = arg('run') ?? 'states1';
const baseUrl = arg('base') ?? 'http://127.0.0.1:4330';
const out = arg('out') ?? path.join('baseline', 'states', run);
const compareDir = arg('compare');
const route = arg('route') ?? '/design/';
const width = Number(arg('width') ?? '1280');
await mkdir(out, { recursive: true });

// Attributes that existed only to let the old global script find nodes.
// The React components own their behaviour, so neither capture records them.

function snapshot(rootSelector) {
  const ignored = [
    'data-glitch', 'data-glitch-text', 'data-text', 'data-ascii-frames', 'data-ascii-interval',
    'data-popover', 'data-popover-trigger', 'data-popover-panel', 'data-dialog',
    'data-dialog-open', 'data-dialog-close', 'data-autofocus',
    'data-tabs', 'data-tab', 'data-tab-panel',
    'data-toast', 'data-toast-note', 'data-toast-close',
    'data-composer', 'data-composer-input', 'data-composer-ghost', 'data-composer-status',
    'data-composer-send', 'data-suggestions',
  ];
  const props = [
    'color', 'background-color', 'background-image', 'border', 'border-color', 'border-radius',
    'box-shadow', 'font-family', 'font-size', 'font-weight', 'line-height', 'letter-spacing',
    'padding', 'margin', 'gap', 'display', 'width', 'height', 'min-width', 'min-height',
    'opacity', 'transform', 'rotate', 'scale', 'translate', 'outline', 'outline-color',
    'outline-width', 'outline-offset', 'visibility', 'overflow', 'z-index', 'position',
    'top', 'right', 'bottom', 'left', 'clip-path', 'text-decoration-line', 'accent-color',
  ];
  const pseudoProps = [
    'content', 'color', 'background-color', 'border-color', 'opacity', 'transform', 'width',
    'height', 'inset', 'clip-path', 'animation-name', 'animation-duration',
  ];
  const root = document.querySelector(rootSelector);
  if (!root) return [];
  const elements = [root, ...root.querySelectorAll('*')].filter((el) => (
    !['astro-island', 'astro-slot', 'style', 'script'].includes(el.tagName.toLowerCase())
  ));
  return elements.map((el, i) => {
    const cs = getComputedStyle(el);
    const row = {
      i,
      tag: el.tagName.toLowerCase(),
      class: el.getAttribute('class') || '',
      data: [...el.attributes]
        .filter((a) => a.name.startsWith('data-') && !a.name.startsWith('data-state-') && !ignored.includes(a.name))
        .map((a) => `${a.name}=${a.value}`)
        .join('|'),
    };
    for (const prop of props) row[prop] = cs.getPropertyValue(prop);
    row.before = Object.fromEntries(pseudoProps.map((p) => [p, getComputedStyle(el, '::before').getPropertyValue(p)]));
    row.after = Object.fromEntries(pseudoProps.map((p) => [p, getComputedStyle(el, '::after').getPropertyValue(p)]));
    return row;
  });
}

function keyframesAndAnimations() {
  const names = [];
  for (const sheet of document.styleSheets) {
    let rules;
    try { rules = sheet.cssRules; } catch { continue; }
    for (const rule of rules) {
      if (rule.type === CSSRule.KEYFRAMES_RULE) names.push(rule.name);
      if (rule.type === CSSRule.MEDIA_RULE) {
        for (const nested of rule.cssRules) {
          if (nested.type === CSSRule.KEYFRAMES_RULE) names.push(nested.name);
        }
      }
    }
  }
  const animated = [...document.querySelectorAll('body *')]
    .filter((el) => !['astro-island', 'astro-slot', 'style', 'script'].includes(el.tagName.toLowerCase()))
    .map((el, i) => {
      const cs = getComputedStyle(el);
      const animations = cs.animationName.split(',').map((s) => s.trim()).filter((s) => s && s !== 'none');
      const transitions = cs.transitionDuration.split(',').map((s) => s.trim()).filter((s) => s && s !== '0s');
      if (!animations.length && !transitions.length) return null;
      return {
        i,
        tag: el.tagName.toLowerCase(),
        class: el.getAttribute('class') || '',
        animationName: cs.animationName,
        animationDuration: cs.animationDuration,
        animationTimingFunction: cs.animationTimingFunction,
        animationIterationCount: cs.animationIterationCount,
        transitionProperty: cs.transitionProperty,
        transitionDuration: cs.transitionDuration,
      };
    })
    .filter(Boolean);
  return { keyframes: [...new Set(names)].sort(), animated };
}

function motionSample() {
  const groups = {
    glitch: ['.glitch', '.glitch-text'],
    spinner: ['.ascii-spinner'],
    rain: ['.ascii-rain', '.rain-col'],
  };
  const props = ['color', 'opacity', 'transform', 'translate', 'rotate', 'scale', 'clip-path', 'background-position'];
  const pseudoProps = ['content', 'opacity', 'transform', 'clip-path', 'animation-name'];
  const out = {};
  for (const [group, selectors] of Object.entries(groups)) {
    out[group] = [...new Set(selectors.flatMap((s) => [...document.querySelectorAll(s)]))].map((el) => {
      const cs = getComputedStyle(el);
      const before = getComputedStyle(el, '::before');
      const after = getComputedStyle(el, '::after');
      return {
        class: el.getAttribute('class') || '',
        text: (el.textContent || '').replace(/\s+/g, '').slice(0, 120),
        style: Object.fromEntries(props.map((p) => [p, cs.getPropertyValue(p)])),
        before: Object.fromEntries(pseudoProps.map((p) => [p, before.getPropertyValue(p)])),
        after: Object.fromEntries(pseudoProps.map((p) => [p, after.getPropertyValue(p)])),
      };
    });
  }
  return out;
}

const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({ viewport: { width, height: 900 }, deviceScaleFactor: 1 });
const client = await page.context().newCDPSession(page);
await client.send('DOM.enable');
await client.send('CSS.enable');
const report = { route, width, forced: [], interactions: [], keyframes: null, motion: null };

async function nodeIdForSelector(selector) {
  const { root } = await client.send('DOM.getDocument');
  const { nodeId } = await client.send('DOM.querySelector', { nodeId: root.nodeId, selector });
  return nodeId || null;
}

async function forcePseudo(selector, states) {
  const nodeId = await nodeIdForSelector(selector);
  if (!nodeId) return false;
  await client.send('CSS.forcePseudoState', { nodeId, forcedPseudoClasses: states });
  return true;
}

async function capture(label, selector) {
  report.interactions.push({ label, selector, elements: await page.evaluate(snapshot, selector) });
}

try {
  await page.goto(baseUrl + route, { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  report.keyframes = await page.evaluate(keyframesAndAnimations);
  await page.addStyleTag({
    content: '*,*::before,*::after{animation:none!important;transition:none!important;scroll-behavior:auto!important}',
  });

  const targets = await page.evaluate((ignored) => {
    const selector = [
      'a[href]', 'button', 'input', 'select', 'textarea', 'summary', '[tabindex]',
      '[role="button"]', '[role="tab"]', '[role="menuitem"]',
    ].join(',');
    return [...document.querySelectorAll(selector)].map((el, i) => {
      el.setAttribute('data-state-id', String(i));
      const data = [...el.attributes]
        .filter((a) => a.name.startsWith('data-') && !a.name.startsWith('data-state-') && !ignored.includes(a.name))
        .map((a) => `${a.name}=${a.value}`)
        .join('|');
      return { i, name: `${el.tagName.toLowerCase()}.${(el.getAttribute('class') || '').trim()}|${data}` };
    });
  }, [
    'data-glitch', 'data-glitch-text', 'data-text', 'data-ascii-frames', 'data-ascii-interval',
    'data-popover', 'data-popover-trigger', 'data-popover-panel', 'data-dialog',
    'data-dialog-open', 'data-dialog-close', 'data-autofocus',
    'data-tabs', 'data-tab', 'data-tab-panel',
    'data-toast', 'data-toast-note', 'data-toast-close',
    'data-composer', 'data-composer-input', 'data-composer-ghost', 'data-composer-status',
    'data-composer-send', 'data-suggestions',
  ]);

  for (const target of targets) {
    for (const state of ['hover', 'focus', 'focus-visible', 'active']) {
      const selector = `[data-state-id="${target.i}"]`;
      const ok = await forcePseudo(selector, [state]);
      if (!ok) continue;
      report.forced.push({
        target: target.name,
        state,
        elements: await page.evaluate(snapshot, selector),
      });
      await forcePseudo(selector, []);
    }
  }

  await page.locator('.popover').first().scrollIntoViewIfNeeded();
  await page.waitForTimeout(250);
  const popoverCount = await page.locator('.popover').count();
  for (let i = 0; i < popoverCount; i += 1) {
    const trigger = await page.evaluate((index) => {
      const p = document.querySelectorAll('.popover')[index];
      const t = p?.querySelector('button');
      if (!t) return false;
      t.setAttribute('data-state-popover', String(index));
      return true;
    }, i);
    if (!trigger) continue;
    const selector = `[data-state-popover="${i}"]`;
    await page.locator(selector).click();
    await page.waitForTimeout(40);
    await capture(`popover-${i}-open`, `.popover-panel`);
    await page.locator(selector).click();
    await page.waitForTimeout(40);
    await capture(`popover-${i}-closed`, `.popover-panel`);
  }

  await page.getByRole('button', { name: 'open modal', exact: true }).click();
  await page.waitForTimeout(40);
  await capture('modal-open', '#demo-modal');
  await page.locator('#demo-modal .modal-close').click();
  await page.waitForTimeout(40);
  await capture('modal-closed', '#demo-modal');

  await page.getByRole('button', { name: 'open palette', exact: true }).click();
  await page.waitForTimeout(40);
  await capture('palette-open', '#demo-palette');
  await page.evaluate(() => document.getElementById('demo-palette')?.close());
  await page.waitForTimeout(40);
  await capture('palette-closed', '#demo-palette');

  const accordionCount = await page.locator('details.acc').count();
  for (let i = 0; i < accordionCount; i += 1) {
    await page.evaluate((index) => {
      const el = document.querySelectorAll('details.acc')[index];
      el.setAttribute('data-state-acc', String(index));
      el.open = false;
    }, i);
    await capture(`accordion-${i}-closed`, `[data-state-acc="${i}"]`);
    await page.evaluate((index) => { document.querySelectorAll('details.acc')[index].open = true; }, i);
    await capture(`accordion-${i}-open`, `[data-state-acc="${i}"]`);
  }

  const tabCount = await page.locator('[role="tab"]').count();
  for (let i = 0; i < tabCount; i += 1) {
    await page.locator('[role="tab"]').nth(i).scrollIntoViewIfNeeded();
    await page.evaluate((index) => document.querySelectorAll('[role="tab"]')[index]?.click(), i);
    await capture(`tab-${i}-selected`, '.tabs');
  }

  await page.locator('.composer-input').scrollIntoViewIfNeeded();
  await page.waitForTimeout(250);
  await page.evaluate(() => {
    document.querySelector('.composer-input')?.focus();
    document.querySelectorAll('.composer')[0]?.setAttribute('data-state-composer', '0');
  });
  await capture('composer-focused', '[data-state-composer="0"]');

  if (await page.locator('.segmented button').count()) {
    await page.locator('.segmented button').nth(1).scrollIntoViewIfNeeded();
    await page.evaluate(() => document.querySelectorAll('.segmented button')[1]?.click());
  }
  await capture('segmented-second', '.segmented');

  for (let i = 0; i < 2; i += 1) {
    await forcePseudo(`.tip-wrap:nth-of-type(${i + 1})`, ['hover']);
    await capture(`tooltip-${i}-hover`, '.tip-wrap');
    await forcePseudo(`.tip-wrap:nth-of-type(${i + 1})`, []);
  }

  const toastTrigger = page.getByRole('button', { name: 'show toast', exact: true });
  if (await toastTrigger.count()) {
    await toastTrigger.scrollIntoViewIfNeeded();
    await page.evaluate(() => {
      const b = [...document.querySelectorAll('button')].find((el) => el.textContent?.trim() === 'show toast');
      if (b) {
        b.setAttribute('data-state-toast', '1');
        b.click();
      }
    });
    await page.waitForTimeout(40);
    await capture('toast-visible', '[data-state-toast]');
  }

  await page.close();

  for (const reducedMotion of ['no-preference', 'reduce']) {
    const motionPage = await browser.newPage({ viewport: { width, height: 900 }, reducedMotion });
    await motionPage.goto(baseUrl + route, { waitUntil: 'networkidle' });
    await motionPage.evaluate(() => document.fonts.ready);
    await motionPage.evaluate(() => document.querySelector('.ascii-spinner')?.scrollIntoView());
    await motionPage.waitForTimeout(2000);
    const first = await motionPage.evaluate(motionSample);
    const samples = [];
    for (let i = 0; i < 3; i += 1) {
      await motionPage.waitForTimeout(300);
      samples.push(await motionPage.evaluate(motionSample));
    }
    report.motion = report.motion || {};
    report.motion[reducedMotion] = {
      changed: Object.fromEntries(Object.keys(first).map((group) => [
        group,
        first[group].map((row, i) => samples.some((sample) => JSON.stringify(sample[group]?.[i]) !== JSON.stringify(row))),
      ])),
      animated: Object.fromEntries(
        Object.entries(first).map(([group, rows]) => [group, rows.map((r) => (
          r.before['animation-name'] !== 'none' || r.after['animation-name'] !== 'none'
        ))]),
      ),
    };
    await motionPage.close();
  }
} finally {
  await browser.close();
}

const file = `${route.replace(/[^a-z0-9]+/gi, '_').replace(/^_|_$/g, '') || 'home'}_${width}.json`;
await writeFile(path.join(out, file), JSON.stringify(report));

if (compareDir) {
  const left = JSON.parse(await readFile(path.join(compareDir, file), 'utf8'));
  const right = JSON.parse(await readFile(path.join(out, file), 'utf8'));
  const leftText = JSON.stringify(left);
  const rightText = JSON.stringify(right);
  const diff = leftText === rightText
    ? { filesCompared: 1, identical: 1, differing: 0 }
    : { filesCompared: 1, identical: 0, differing: 1, note: 'state JSON differs' };
  const reportFile = arg('report') ?? path.join(out, 'diff.json');
  await writeFile(reportFile, JSON.stringify(diff, null, 2));
  console.log(JSON.stringify({
    run,
    forced: report.forced.length,
    interactions: report.interactions.length,
    keyframes: report.keyframes.keyframes.length,
    animated: report.keyframes.animated.length,
    diff,
  }));
  if (diff.differing) process.exitCode = 1;
} else {
  console.log(JSON.stringify({
    run,
    forced: report.forced.length,
    interactions: report.interactions.length,
    keyframes: report.keyframes?.keyframes.length ?? 0,
    animated: report.keyframes?.animated.length ?? 0,
  }));
}
