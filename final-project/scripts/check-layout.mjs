import { chromium } from 'playwright';

const arg = (name) => process.argv.find((a) => a.startsWith(`--${name}=`))?.split('=')[1];
const base = arg('base') ?? 'http://127.0.0.1:4402';
const routes = ['/', '/collab/', '/design/', '/models/', '/lessons/'];
const widths = [360, 414, 600, 768, 900, 1024, 1280, 1536];
const assert = (ok, message) => { if (!ok) throw new Error(message); };

const browser = await chromium.launch({ headless: true });
let passed = 0;
let failed = 0;

for (const route of routes) {
  for (const width of widths) {
    const page = await browser.newPage({ viewport: { width, height: 900 } });
    try {
      await page.goto(base + route, { waitUntil: 'networkidle' });
      await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => resolve(true))));
      const state = await page.evaluate((isDesign) => {
        const vw = window.innerWidth;
        const visible = (el) => {
          const r = el.getBoundingClientRect();
          const s = getComputedStyle(el);
          return r.width > 0 && r.height > 0 && s.display !== 'none' && s.visibility !== 'hidden';
        };
        const groups = [
          '.nav-inner',
          '.footer-inner',
          '.content-grid',
          '.start-links',
          '.footer-links',
          '.section-head',
        ];
        const outside = [];
        for (const selector of groups) {
          document.querySelectorAll(selector).forEach((box) => {
            if (!visible(box)) return;
            box.querySelectorAll(':scope > *').forEach((el) => {
              if (!visible(el)) return;
              const r = el.getBoundingClientRect();
              if (r.left < -1 || r.right > vw + 1) outside.push(`${selector} > ${el.className || el.tagName}`);
            });
          });
        }
        const overlap = [];
        for (const selector of groups) {
          document.querySelectorAll(selector).forEach((box) => {
            if (!visible(box)) return;
            const children = [...box.querySelectorAll(':scope > *')].filter(visible);
            for (let i = 0; i < children.length; i += 1) {
              for (let j = i + 1; j < children.length; j += 1) {
                const a = children[i].getBoundingClientRect();
                const b = children[j].getBoundingClientRect();
                if (a.left < b.right - 1 && a.right > b.left + 1 && a.top < b.bottom - 1 && a.bottom > b.top + 1) {
                  overlap.push(`${selector}: ${children[i].className || children[i].tagName} / ${children[j].className || children[j].tagName}`);
                }
              }
            }
          });
        }
        const targetSelector = isDesign
          ? '.nav a, .nav button, .site-footer a'
          : '.nav a, .nav button, .site-footer a, main a[href], main button, main input, main summary';
        const short = [...document.querySelectorAll(targetSelector)]
          .filter((el) => visible(el))
          .filter((el) => !el.closest('dialog'))
          .map((el) => {
            const r = el.getBoundingClientRect();
            return { name: el.className || el.tagName, w: Math.round(r.width), h: Math.round(r.height) };
          })
          .filter(({ w, h }) => w < 40 || h < 40);
        return {
          vw,
          overflow: document.documentElement.scrollWidth > vw + 1,
          outside,
          overlap,
          short,
        };
      }, route === '/design/');
      assert(!state.overflow, `${route} ${width}px: horizontal overflow (${state.vw})`);
      assert(state.outside.length === 0, `${route} ${width}px: outside viewport: ${state.outside.join(', ')}`);
      assert(state.overlap.length === 0, `${route} ${width}px: overlapping siblings: ${state.overlap.join(', ')}`);
      assert(state.short.length === 0, `${route} ${width}px: taps under 40px: ${JSON.stringify(state.short)}`);
      passed += 1;
    } catch (error) {
      failed += 1;
      console.log(`FAIL ${route} ${width}px: ${error.message}`);
    } finally {
      await page.close();
    }
  }
}

console.log(`LAYOUT checks=${passed + failed} passed=${passed} failed=${failed}`);
await browser.close();
process.exit(failed ? 1 : 0);
