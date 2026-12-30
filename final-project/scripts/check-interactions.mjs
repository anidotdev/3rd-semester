import { readdir } from 'node:fs/promises';
import path from 'node:path';
import { chromium } from 'playwright';

const arg = (name) => process.argv.find((a) => a.startsWith(`--${name}=`))?.split('=')[1];
const base = arg('base') ?? 'http://127.0.0.1:4402';
const dist = arg('dist') ?? 'dist';
const assert = (ok, message) => { if (!ok) throw new Error(message); };
const bad = /hydrat|did not match|Text content does not match|Warning: |React does not recognize|Invalid DOM property|validateDOMNesting|unique "key"|Cannot update a component/i;

async function builtPages(dir) {
  const found = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) found.push(...await builtPages(full));
    else if (entry.name === 'index.html') {
      const route = path.relative(dist, full).replace(/index\.html$/, '').replaceAll(path.sep, '/');
      found.push('/' + route);
    }
  }
  return found.sort();
}

const browser = await chromium.launch({ headless: true });
const summary = { pages: 0, passed: 0, failed: 0, consoleIssues: 0 };

for (const route of await builtPages(dist)) {
  summary.pages += 1;
  const issues = [];
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  page.on('console', (msg) => {
    if (msg.type() === 'error' || msg.type() === 'warning') issues.push(`${msg.type()}: ${msg.text().slice(0, 200)}`);
  });
  page.on('pageerror', (error) => issues.push(`pageerror: ${error.message.slice(0, 200)}`));
  console.log(`PAGE ${route}`);

  const run = async (name, fn) => {
    try {
      console.log(`  PASS ${name}: ${await fn()}`);
      summary.passed += 1;
    } catch (error) {
      console.log(`  FAIL ${name}: ${error.message}`);
      summary.failed += 1;
    }
  };

  try {
    await page.goto(base + route, { waitUntil: 'networkidle' });
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(250);

    if (route !== '/design/') {
      await run('dividers stay out of the sections', async () => {
        const count = await page.locator('#main .divider, #main .ascii-divider, #main hr, #main [role="separator"]').count();
        const limit = route === '/' ? 1 : 0;
        assert(count <= limit, `${count} divider(s), limit ${limit}`);
        return `${count} divider(s), limit ${limit}`;
      });
    }

    if (await page.locator('dialog.palette').count()) {
      await run('command palette Ctrl+K', async () => {
        const dialog = page.locator('dialog.palette').first();
        await page.keyboard.press('Control+k');
        await page.waitForFunction(() => document.querySelector('dialog.palette')?.open === true, null, { timeout: 3000 });
        assert((await dialog.locator('.palette-results .menu-item').count()) > 0, 'palette has no results');
        await page.keyboard.press('Escape');
        await page.waitForFunction(() => document.querySelector('dialog.palette')?.open === false, null, { timeout: 3000 });
        return 'opens with results and closes with Escape';
      });
    }

    if (route === '/design/') {
      console.log('  SKIP sheet dialog: /design/ navbars are static state previews');
    } else if (await page.locator('#nav-burger').count()) {
      await run('sheet dialog', async () => {
        await page.setViewportSize({ width: 360, height: 900 });
        try {
          const burger = page.locator('#nav-burger').first();
          await burger.click();
          const sheet = page.locator('dialog.sheet:not(.is-preview)').first();
          assert(await sheet.evaluate((el) => el.open), 'sheet did not open');
          assert(await sheet.evaluate((el) => document.body.classList.contains('has-sheet')), 'scroll lock missing');
          assert(await sheet.evaluate((el) => el.contains(document.activeElement)), 'focus did not enter sheet');
          assert(await burger.getAttribute('aria-expanded') === 'true', 'aria-expanded stayed false');
          const rows = await sheet.locator('.sheet-row').evaluateAll((els) => els.map((el) => el.getBoundingClientRect().height));
          assert(rows.every((h) => h >= 48), `sheet rows under 48px: ${rows.join(', ')}`);
          await page.keyboard.press('Escape');
          assert(!await sheet.evaluate((el) => el.open), 'sheet did not close');
          assert(await sheet.evaluate((el) => !document.body.classList.contains('has-sheet')), 'scroll lock stuck');
          assert(await burger.evaluate((el) => document.activeElement === el), 'focus did not return to opener');
          assert(await burger.getAttribute('aria-expanded') === 'false', 'aria-expanded stuck true');
          return 'opens, traps focus, locks scroll, 48px rows, Escape restores focus';
        } finally {
          await page.setViewportSize({ width: 1280, height: 900 });
        }
      });
    }

    if (route === '/' && await page.locator('#nav-burger').count()) {
      await run('navbar geometry across widths', async () => {
        const widths = [360, 414, 600, 768, 900, 1024, 1280, 1536];
        const seen = [];
        for (const width of widths) {
          await page.setViewportSize({ width, height: 900 });
          await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => resolve(true))));
          const state = await page.evaluate(() => {
            const vw = window.innerWidth;
            const nav = document.querySelector('.nav:not(.nav-state) .nav-inner');
            const controls = [...nav.querySelectorAll('a, button')].filter((el) => {
              const r = el.getBoundingClientRect();
              const style = getComputedStyle(el);
              return r.width > 0 && r.height > 0 && style.display !== 'none' && style.visibility !== 'hidden';
            });
            const boxes = controls.map((el) => {
              const r = el.getBoundingClientRect();
              return { el, r };
            });
            const overlaps = [];
            for (let i = 0; i < boxes.length; i += 1) {
              for (let j = i + 1; j < boxes.length; j += 1) {
                const a = boxes[i].r;
                const b = boxes[j].r;
                if (a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top) {
                  overlaps.push(`${boxes[i].el.className}|${boxes[j].el.className}`);
                }
              }
            }
            return {
              vw,
              overflow: document.documentElement.scrollWidth > vw,
              outside: boxes.filter(({ r }) => r.left < -0.5 || r.right > vw + 0.5).map(({ el }) => el.className),
              short: boxes.filter(({ r }) => r.height < 40).map(({ el, r }) => `${el.className}:${Math.round(r.height)}`),
              overlaps,
              searchField: getComputedStyle(nav.querySelector('.nav-search')).display !== 'none',
              searchIcon: getComputedStyle(nav.querySelector('.nav-search-icon')).display !== 'none',
              burger: getComputedStyle(nav.querySelector('.nav-burger')).display !== 'none',
              cta: getComputedStyle(nav.querySelector('.nav-cta')).display !== 'none',
            };
          });
          assert(!state.overflow, `${width}px: horizontal overflow`);
          assert(state.outside.length === 0, `${width}px: controls outside viewport ${state.outside.join(', ')}`);
          assert(state.short.length === 0, `${width}px: tap targets under 40px ${state.short.join(', ')}`);
          assert(state.overlaps.length === 0, `${width}px: overlapping controls ${state.overlaps.join(', ')}`);
          assert(state.searchField !== state.searchIcon, `${width}px: both or neither search control visible`);
          assert(state.burger === (width < 1100), `${width}px: burger visibility wrong`);
          assert(state.cta === (width >= 480), `${width}px: CTA visibility wrong`);
          seen.push(`${width}:${state.searchField ? 'field' : 'icon'}${state.burger ? '+sheet' : ''}`);
        }
        await page.setViewportSize({ width: 1280, height: 900 });
        return seen.join(' ');
      });

      await run('homepage sections are in order', async () => {
        const ids = await page.locator('#main > section').evaluateAll((els) => els.map((el) => el.id));
        const expected = ['', 'start', 'featured-models', 'model-workbench', 'short-lessons', 'paper-to-code', 'digest', 'request', 'work', 'community', 'faq'];
        assert(ids.join() === expected.join(), `got ${ids.join()}`);
        return `${ids.length - 1} sections after the hero`;
      });

      await run('digest signup is demo only', async () => {
        const form = page.locator('.signup');
        await form.scrollIntoViewIfNeeded();
        await form.locator('input').fill('reader@example.com');
        await form.locator('button[type="submit"]').click();
        await page.locator('.toast-region .toast').first().waitFor({ state: 'visible', timeout: 3000 });
        const note = await page.locator('.toast-region .toast').first().innerText();
        assert(/demo|nothing/i.test(note), `unexpected toast: ${note}`);
        assert((await form.locator('input').inputValue()) === '', 'email was not cleared');
        const storage = await page.evaluate(() => JSON.stringify({ local: { ...localStorage }, session: { ...sessionStorage } }));
        assert(!storage.includes('reader@example.com'), `email was written to storage: ${storage}`);
        return 'shows a demo toast and writes no storage';
      });

      await run('section spacing stays in range', async () => {
        const widths = [360, 768, 1280, 1536];
        const seen = [];
        for (const width of widths) {
          await page.setViewportSize({ width, height: 900 });
          await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => resolve(true))));
          const pads = await page.locator('#main > section').evaluateAll((els) => els.map((el) => parseFloat(getComputedStyle(el).paddingTop)));
          assert(pads.length > 0, 'no sections found');
          assert(pads.every((pad) => pad >= 64 && pad <= 160), `${width}px: ${pads.join(', ')}`);
          seen.push(`${width}:${Math.min(...pads)}-${Math.max(...pads)}`);
        }
        await page.setViewportSize({ width: 1280, height: 900 });
        return seen.join(' ');
      });

      await run('sheet closes on backdrop', async () => {
        await page.setViewportSize({ width: 768, height: 900 });
        await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => resolve(true))));
        await page.locator('#nav-burger').first().click();
        const sheet = page.locator('dialog.sheet:not(.is-preview)').first();
        assert(await sheet.evaluate((el) => el.open), 'sheet did not open');
        await page.mouse.click(10, 450);
        assert(!await sheet.evaluate((el) => el.open), 'backdrop click did not close sheet');
        await page.setViewportSize({ width: 1280, height: 900 });
        return 'click outside the drawer closes it';
      });

      await run('sheet geometry: bottom on phone, drawer from 640', async () => {
        const measure = async (width) => {
          await page.setViewportSize({ width, height: 900 });
          await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => resolve(true))));
          await page.locator('#nav-burger').first().click();
          const rect = await page.locator('dialog.sheet:not(.is-preview)').first().evaluate((el) => {
            el.getAnimations().forEach((animation) => animation.finish());
            const r = el.getBoundingClientRect();
            return { left: r.left, right: r.right, bottom: r.bottom, width: r.width, vw: window.innerWidth, vh: window.innerHeight };
          });
          await page.keyboard.press('Escape');
          return rect;
        };
        const phone = await measure(600);
        assert(Math.abs(phone.left) < 1 && Math.abs(phone.bottom - phone.vh) < 1, `600px is not a bottom sheet: ${JSON.stringify(phone)}`);
        const tablet = await measure(768);
        assert(Math.abs(tablet.right - tablet.vw) < 1 && tablet.width <= 420 && tablet.width >= 380, `768px is not a right drawer: ${JSON.stringify(tablet)}`);
        await page.setViewportSize({ width: 1280, height: 900 });
        return '600px bottom sheet, 768px right drawer';
      });
    }

    if (await page.locator('#demo-modal-open').count()) {
      await run('modal', async () => {
        const dialog = page.locator('dialog.modal:not(.palette)').first();
        const trigger = page.locator('#demo-modal-open');
        await trigger.click();
        assert(await dialog.evaluate((el) => el.open), 'modal did not open');
        await page.keyboard.press('Escape');
        assert(!await dialog.evaluate((el) => el.open), 'modal did not close with Escape');
        await trigger.click();
        assert(await dialog.evaluate((el) => el.open), 'modal did not reopen');
        await dialog.click({ position: { x: 3, y: 3 } });
        assert(!await dialog.evaluate((el) => el.open), 'modal did not close on outside click');
        return 'opens, closes with Escape and outside click';
      });
    }

    const chips = await page.locator('.composer button.dropdown-chip').all();
    for (const [index, chip] of chips.entries()) {
      await run(`composer dropdown ${index}`, async () => {
        await chip.scrollIntoViewIfNeeded();
        await page.waitForTimeout(150);
        const before = (await chip.innerText()).replace(/\s+/g, ' ').trim();
        await chip.click();
        const panel = chip.locator('xpath=..').locator('.popover-panel');
        assert(await panel.evaluate((el) => !el.hidden), 'menu did not open');
        assert(await chip.getAttribute('aria-expanded') === 'true', 'aria-expanded stayed false');
        await panel.getByRole('menuitem').nth(1).click();
        const after = (await chip.innerText()).replace(/\s+/g, ' ').trim();
        assert(after !== before, `label did not change (${before})`);
        assert(await panel.evaluate((el) => el.hidden), 'menu did not close after selection');
        return `${before} -> ${after}, menu closed`;
      });
    }

    const popovers = await page.locator('.popover').all();
    for (let index = 0; index < popovers.length; index += 1) {
      const popover = popovers[index];
      if (await popover.evaluate((el) => !!el.closest('.composer'))) continue;
      await run(`popover ${index}`, async () => {
        await popover.scrollIntoViewIfNeeded();
        await page.waitForTimeout(150);
        const trigger = popover.locator('button').first();
        const panel = popover.locator('.popover-panel');
        const label = await panel.getAttribute('aria-label') ?? '(unlabelled)';
        await trigger.click();
        assert(await panel.evaluate((el) => !el.hidden), `${label}: menu did not open`);
        assert(await trigger.getAttribute('aria-expanded') === 'true', `${label}: aria-expanded stayed false`);
        await page.keyboard.press('Escape');
        assert(await panel.evaluate((el) => el.hidden), `${label}: menu did not close`);
        return `${label} opens and closes`;
      });
    }

    if ((route === '/' || route === '/collab/' || route === '/design/') && await page.locator('.composer').count()) {
      await run('composer has no autocomplete', async () => {
        const composer = page.locator('.composer').first();
        await composer.scrollIntoViewIfNeeded();
        assert((await composer.locator('.composer-ghost, .ghost-typed').count()) === 0, 'ghost node present');
        assert(!(await composer.innerText()).toLowerCase().includes('tab to accept'), 'tab-to-accept hint present');
        const status = (await composer.locator('.composer-status').innerText()).replace(/\s+/g, ' ').trim();
        assert(status === 'draft', `status reads "${status}"`);
        return 'no ghost node, no hint, status reads draft';
      });

      await run('composer placeholder is the only text layer', async () => {
        const composer = page.locator('.composer').first();
        const input = composer.locator('.composer-input').first();
        await input.scrollIntoViewIfNeeded();
        const measure = () => page.evaluate(() => {
          const field = document.querySelector('.composer .composer-field');
          const control = field.querySelector('input, textarea');
          const rect = control.getBoundingClientRect();
          const overlaps = [...field.querySelectorAll('*')]
            .filter((el) => el !== control && el.textContent?.trim())
            .filter((el) => {
              const r = el.getBoundingClientRect();
              return r.width && r.height && r.left < rect.right && r.right > rect.left
                && r.top < rect.bottom && r.bottom > rect.top;
            })
            .map((el) => el.className);
          return {
            value: control.value,
            placeholder: control.getAttribute('placeholder') || '',
            shown: control.matches(':placeholder-shown'),
            overlaps,
            ghost: field.querySelectorAll('.composer-ghost, .ghost-typed').length,
            layers: [...field.children].filter((el) => el !== control && el.textContent?.trim()).length,
          };
        });
        const check = (state, label) => {
          assert(state.value === '' ? state.shown : !state.shown, `${label}: placeholder visibility wrong for value "${state.value}"`);
          assert(state.ghost === 0 && state.layers === 0 && state.overlaps.length === 0,
            `${label}: overlapping text layers ${JSON.stringify(state.overlaps)}`);
        };
        const empty = await measure();
        assert(empty.value === '' && empty.placeholder.length > 0, 'empty composer has no placeholder');
        check(empty, 'empty');
        await input.click();
        check(await measure(), 'focused');
        await input.fill('gradient descent');
        check(await measure(), 'typed');
        await input.fill('');
        const cleared = await measure();
        assert(cleared.shown, 'placeholder did not return after clearing');
        return 'visible only while empty; focus and typing add no text layer';
      });
    }

    if (await page.locator('.tabs').count()) {
      await run('tabs', async () => {
        const root = page.locator('.tabs').first();
        await root.scrollIntoViewIfNeeded();
        await page.waitForTimeout(150);
        const tabs = root.locator('[role="tab"]');
        assert(await tabs.count() > 1, 'no tabs found');
        await tabs.nth(1).click();
        assert(await tabs.nth(1).getAttribute('aria-selected') === 'true', 'second tab not selected');
        const panel = root.locator('[role="tabpanel"]').nth(1);
        assert(await panel.evaluate((el) => !el.hidden), 'second panel is hidden');
        return 'second tab activates its panel';
      });
    }

    if (await page.locator('.accordion details').count()) {
      await run('accordion', async () => {
        const details = page.locator('.accordion details');
        const closed = await details.evaluateAll((rows) => rows.findIndex((row) => !row.open));
        assert(closed >= 0, 'all accordion rows already open');
        await details.nth(closed).locator('summary').click();
        assert(await details.nth(closed).evaluate((el) => el.open), 'row did not open');
        return `row ${closed + 1} opens`;
      });
    }

    if (await page.locator('#demo-toast-trigger').count() || await page.locator('.composer-send').count()) {
      await run('toast', async () => {
        const trigger = await page.locator('#demo-toast-trigger').count()
          ? page.locator('#demo-toast-trigger').first()
          : page.locator('.composer-send').first();
        await trigger.scrollIntoViewIfNeeded();
        await trigger.click();
        await page.locator('.toast-region .toast').first().waitFor({ state: 'visible', timeout: 3000 });
        return 'toast appears';
      });
    }

    const spinners = await page.locator('.ascii-spinner').all();
    for (const [index, spinner] of spinners.entries()) {
      await run(`spinner ${index}`, async () => {
        await spinner.scrollIntoViewIfNeeded();
        await spinner.waitFor();
        const frame = spinner.locator('span[aria-hidden="true"]').first();
        const first = await frame.innerText();
        await page.waitForTimeout(400);
        assert((await frame.innerText()) !== first, 'frame did not change');
        return 'frames advance';
      });
    }

    const glitches = await page.locator('.glitch').all();
    for (const [index, glitch] of glitches.entries()) {
      await run(`glitch ${index}`, async () => {
        await glitch.scrollIntoViewIfNeeded();
        await page.waitForTimeout(900);
        const visible = glitch.locator('span[aria-hidden="true"]').first();
        const target = await visible.innerText();
        await glitch.dispatchEvent('mouseenter');
        let changed = false;
        for (let i = 0; i < 20 && !changed; i += 1) {
          await page.waitForTimeout(30);
          changed = (await visible.innerText()) !== target;
        }
        assert(changed, `hover did not replay animation for "${target}"`);
        return 'hover replays glitch';
      });
    }
  } finally {
    summary.consoleIssues += issues.length;
    console.log(`  CONSOLE issues=${issues.length}`);
    for (const issue of issues.slice(0, 10)) console.log(`    ${issue}`);
    if (issues.some((issue) => bad.test(issue))) {
      console.log('  FAIL react/hydration warnings');
      summary.failed += 1;
    }
    await page.close();
  }
}

console.log(`RESULT pages=${summary.pages} passed=${summary.passed} failed=${summary.failed} consoleIssues=${summary.consoleIssues}`);
await browser.close();
if (summary.failed || summary.consoleIssues) process.exitCode = 1;
