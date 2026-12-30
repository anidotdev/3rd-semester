import { chromium } from 'playwright';
import { writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';

const arg = (name) => process.argv.find((a) => a.startsWith(`--${name}=`))?.split('=')[1];
const run = arg('run') ?? 'behavior1';
const baseUrl = arg('base') ?? 'http://127.0.0.1:4330';
const out = arg('out') ?? path.join('baseline', 'behaviors', run);
await mkdir(out, { recursive: true });

const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 1 });
const report = { popover: [], modal: [], palette: [], tabs: [], accordion: [], toast: {}, composer: {} };

const focus = () => page.evaluate(() => {
  const el = document.activeElement;
  if (!el) return null;
  return {
    tag: el.tagName.toLowerCase(),
    class: (el.getAttribute('class') || '').trim(),
    role: el.getAttribute('role') || '',
    label: el.getAttribute('aria-label') || '',
    text: (el.textContent || '').replace(/\s+/g, '').slice(0, 50),
  };
});

const dialogState = (id) => page.evaluate((dialogId) => {
  const el = document.getElementById(dialogId);
  if (!el) return null;
  return {
    open: el.open,
    focused: document.activeElement === el || el.contains(document.activeElement),
    bodyOverflow: getComputedStyle(document.body).overflow,
    htmlOverflow: getComputedStyle(document.documentElement).overflow,
  };
}, id);

const clickButton = async (text) => {
  const button = page.getByRole('button', { name: text, exact: true });
  if (!await button.count()) return false;
  await button.click();
  return true;
};

const tabsState = () => page.evaluate(() => [...document.querySelectorAll('.tabs-list [role="tab"]')].map((tab) => ({
  text: (tab.textContent || '').trim(),
  selected: tab.getAttribute('aria-selected'),
  tabIndex: tab.tabIndex,
  panelHidden: [...document.querySelectorAll('[role="tabpanel"]')].map((p) => p.hidden),
})));

const toastState = () => page.evaluate(() => {
  const region = document.getElementById('toast-region');
  if (!region) return null;
  return {
    ariaLive: region.getAttribute('aria-live'),
    ariaLabel: region.getAttribute('aria-label'),
    count: region.children.length,
    text: [...region.children].map((el) => (el.textContent || '').replace(/\s+/g, ' ').trim()),
  };
});

try {
  await page.goto(baseUrl + '/design/', { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(250);
  // Result links in the palette navigate away; block only those clicks.
  await page.evaluate(() => document.addEventListener('click', (event) => {
    if ((event.target).closest?.('a')) event.preventDefault();
  }, true));

  await page.locator('.popover').first().scrollIntoViewIfNeeded();
  await page.waitForTimeout(250);
  const popoverCount = await page.locator('.popover').count();
  for (let i = 0; i < popoverCount; i += 1) {
    const wrap = page.locator('.popover').nth(i);
    const trigger = wrap.locator('button').first();
    const panel = wrap.locator('.popover-panel');
    const items = panel.locator('[role="menuitem"]');
    const itemCount = await items.count();
    const state = async (label) => report.popover.push({
      popover: i,
      label,
      hidden: await panel.evaluate((el) => el.hidden),
      expanded: await trigger.getAttribute('aria-expanded'),
      haspopup: await trigger.getAttribute('aria-haspopup'),
      controlsSet: Boolean(await trigger.getAttribute('aria-controls')),
      focus: await focus(),
    });
    await state('initial');
    await trigger.focus();
    await page.keyboard.press('ArrowDown');
    await state('arrow-open');
    if (itemCount) {
      await page.keyboard.press('ArrowDown');
      await state('arrow-down');
      await page.keyboard.press('End');
      await state('end');
      await page.keyboard.press('Home');
      await state('home');
      await page.keyboard.press('Escape');
      await state('escape-closed');
      await page.keyboard.press('Enter');
      await state('enter-open');
      await items.first().click();
      await state('item-click-closed');
    }
    await trigger.click();
    await state('click-open');
    await page.evaluate(() => document.body.click());
    await state('outside-closed');
  }

  await clickButton('open modal');
  await page.waitForTimeout(60);
  report.modal.push({ label: 'open', ...(await dialogState('demo-modal')), focus: await focus() });
  await page.keyboard.press('Escape');
  report.modal.push({ label: 'escape-closed', ...(await dialogState('demo-modal')), focus: await focus() });
  await clickButton('open modal');
  await page.waitForTimeout(60);
  await page.evaluate(() => document.getElementById('demo-modal').dispatchEvent(new MouseEvent('click', { bubbles: true })));
  report.modal.push({ label: 'backdrop-closed', ...(await dialogState('demo-modal')), focus: await focus() });

  await clickButton('open palette');
  await page.waitForTimeout(60);
  report.palette.push({ label: 'open', ...(await dialogState('demo-palette')), focus: await focus() });
  await page.keyboard.press('ArrowDown');
  report.palette.push({ label: 'arrow-down', focus: await focus() });
  await page.keyboard.press('ArrowUp');
  report.palette.push({ label: 'arrow-up', focus: await focus() });
  await page.locator('#demo-palette .palette-input').focus();
  await page.keyboard.press('Enter');
  report.palette.push({ label: 'enter-opens-first', focus: await focus() });
  await page.keyboard.press('Escape');
  report.palette.push({ label: 'escape-closed', ...(await dialogState('demo-palette')) });

  const accordion = page.locator('details.acc').first();
  report.accordion.push({ label: 'initial', open: await accordion.evaluate((el) => el.open) });
  await accordion.locator('summary').click();
  report.accordion.push({ label: 'summary-click-open', open: await accordion.evaluate((el) => el.open) });
  await accordion.locator('summary').click();
  report.accordion.push({ label: 'summary-click-closed', open: await accordion.evaluate((el) => el.open) });

  await page.locator('.tabs-list').scrollIntoViewIfNeeded();
  await page.waitForTimeout(250);
  report.tabs.push({ label: 'initial', tabs: await tabsState() });
  const tabs = page.locator('.tabs-list [role="tab"]');
  await tabs.nth(1).click();
  report.tabs.push({ label: 'click-second', tabs: await tabsState() });
  await tabs.nth(1).focus();
  await page.keyboard.press('ArrowRight');
  report.tabs.push({ label: 'arrow-right', tabs: await tabsState(), focus: await focus() });
  await page.keyboard.press('ArrowLeft');
  report.tabs.push({ label: 'arrow-left', tabs: await tabsState(), focus: await focus() });
  await page.keyboard.press('Home');
  report.tabs.push({ label: 'home', tabs: await tabsState(), focus: await focus() });
  await page.keyboard.press('End');
  report.tabs.push({ label: 'end', tabs: await tabsState(), focus: await focus() });

  await clickButton('show toast');
  await page.waitForTimeout(40);
  report.toast.created = await toastState();
  await page.locator('#toast-region .toast-close').first().click();
  await page.waitForTimeout(220);
  report.toast.afterClose = await toastState();
  for (let i = 0; i < 4; i += 1) await clickButton('show toast');
  await page.waitForTimeout(40);
  report.toast.maxThree = await toastState();

  await page.locator('.composer-input').first().scrollIntoViewIfNeeded();
  await page.waitForTimeout(250);
  const input = page.locator('.composer-input').first();
  await input.focus();
  await input.fill('back');
  report.composer.typed = await page.evaluate(() => ({
    ghost: document.querySelector('.composer-ghost')?.textContent || '',
    status: document.querySelector('[data-composer-status]')?.textContent
      || document.querySelector('.composer-status span:last-child')?.textContent || '',
  }));
  await page.keyboard.press('Tab');
  report.composer.accepted = await input.inputValue();
  await page.keyboard.press('Enter');
  await page.waitForTimeout(40);
  report.composer.submittedToast = await toastState();
} finally {
  await browser.close();
}

const file = path.join(out, 'design_1280.json');
await writeFile(file, JSON.stringify(report, null, 2));
console.log(JSON.stringify({ run, route: '/design/', width: 1280, out: file }));
