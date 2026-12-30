import { chromium } from 'playwright';

const arg = (name) => process.argv.find((a) => a.startsWith(`--${name}=`))?.split('=')[1];
const base = arg('base') ?? 'http://127.0.0.1:4321';
const pagePath = arg('page') ?? '/collab/';
const issues = [];
const bad = /hydrat|did not match|Text content does not match|Warning: |React does not recognize|Invalid DOM property|validateDOMNesting|unique "key"|Cannot update a component/i;

const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
page.on('console', (msg) => {
  if (msg.type() === 'error' || msg.type() === 'warning') {
    issues.push({ type: msg.type(), text: msg.text().slice(0, 300) });
  }
});
page.on('pageerror', (error) => issues.push({ type: 'pageerror', text: error.message.slice(0, 300) }));

const chipState = (index) => page.evaluate((i) => {
  const chip = document.querySelectorAll('.composer button.dropdown-chip')[i];
  if (!chip) return { found: false };
  const island = chip.closest('astro-island');
  const panel = chip.parentElement?.querySelector('.popover-panel');
  let name = '';
  try { name = JSON.parse(island?.getAttribute('opts') ?? '{}').name ?? ''; } catch {}
  return {
    found: true,
    label: chip.textContent.replace(/\s+/g, ' ').trim(),
    island: island ? { name, client: island.getAttribute('client'), hydrated: !island.hasAttribute('ssr') } : null,
    ariaExpanded: chip.getAttribute('aria-expanded'),
    menuHidden: panel ? panel.hidden : null,
    menuInDom: Boolean(panel),
    items: panel ? [...panel.querySelectorAll('[role="menuitem"]')].map((el) => el.textContent.replace(/\s+/g, ' ').trim()) : [],
  };
}, index);

try {
  await page.goto(base + pagePath, { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(600);

  const islands = await page.evaluate(() => [...document.querySelectorAll('astro-island')].map((el) => {
    let name = '';
    try { name = JSON.parse(el.getAttribute('opts') ?? '{}').name ?? ''; } catch {}
    return {
      name: name || el.getAttribute('component-url')?.split('/').pop()?.split('.')[0] || '(unknown)',
      client: el.getAttribute('client'),
      hydrated: !el.hasAttribute('ssr'),
    };
  }));
  console.log(`PAGE ${base}${pagePath}`);
  console.log(`ISLANDS total=${islands.length} hydrated=${islands.filter((i) => i.hydrated).length}`);
  for (const island of islands) {
    console.log(`  island name=${island.name} client=${island.client ?? '-'} hydrated=${island.hydrated}`);
  }

  const chips = [
    { index: 0, name: 'topic' },
    { index: 1, name: 'all models' },
  ];
  for (const { index, name } of chips) {
    const before = await chipState(index);
    console.log(`CHIP ${name} before=${JSON.stringify(before)}`);
    if (!before.found) continue;
    const chip = page.locator('.composer button.dropdown-chip').nth(index);
    await chip.scrollIntoViewIfNeeded();
    await chip.click();
    await page.waitForTimeout(120);
    const opened = await chipState(index);
    console.log(`CHIP ${name} afterClick=${JSON.stringify({ ariaExpanded: opened.ariaExpanded, menuHidden: opened.menuHidden, items: opened.items })}`);
    if (opened.menuHidden === false && opened.items.length) {
      await chip.locator('xpath=following-sibling::div[contains(@class,"popover-panel")]')
        .getByRole('menuitem').nth(1).click();
      await page.waitForTimeout(120);
      const chosen = await chipState(index);
      console.log(`CHIP ${name} afterChoose=${JSON.stringify({ label: chosen.label, labelChanged: chosen.label !== before.label, menuHidden: chosen.menuHidden })}`);
    }
  }

  console.log(`CONSOLE issues=${issues.length}`);
  for (const issue of issues.slice(0, 20)) console.log(`  ${issue.type}: ${issue.text}`);
  const relevant = issues.filter((issue) => bad.test(issue.text));
  console.log(`REACT_WARNINGS=${relevant.length}`);
} finally {
  await browser.close();
}
