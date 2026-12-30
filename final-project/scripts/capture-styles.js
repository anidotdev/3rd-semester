/* Browser-side capture used for both baseline and post-refactor snapshots.
   Loaded from the local baseline server; no dependencies. */
export async function capture(routes, widths) {
  const props = [
    'color',
    'background-color',
    'background-image',
    'border',
    'border-radius',
    'box-shadow',
    'font-family',
    'font-size',
    'font-weight',
    'line-height',
    'letter-spacing',
    'padding',
    'margin',
    'gap',
    'display',
    'width',
    'height',
    'opacity',
    'transform',
  ];
  const frame = document.createElement('iframe');
  frame.style.cssText = 'position:fixed;left:-10000px;top:0;border:0;height:1000px;';
  document.body.appendChild(frame);
  const results = [];
  try {
    for (const route of routes) {
      for (const width of widths) {
        frame.style.width = `${width}px`;
        await new Promise((resolve) => {
          frame.onload = resolve;
          frame.src = route;
        });
        const d = frame.contentDocument;
        await d.fonts.ready;
        const style = d.createElement('style');
        style.textContent =
          '*,*::before,*::after{animation:none!important;transition:none!important;scroll-behavior:auto!important}';
        d.head.appendChild(style);
        const elements = [...d.querySelectorAll('body *')].map((el, index) => {
          const cs = d.defaultView.getComputedStyle(el);
          const row = { i: index, tag: el.tagName.toLowerCase(), class: el.getAttribute('class') || '' };
          for (const p of props) row[p] = cs.getPropertyValue(p);
          return row;
        });
        const payload = {
          route,
          width,
          viewport: { inner: d.defaultView.innerWidth, client: d.documentElement.clientWidth },
          count: elements.length,
          elements,
        };
        const name = `${route.replace(/[^a-z0-9]+/gi, '_') || 'home'}_${width}.json`;
        const response = await fetch(`http://127.0.0.1:4329/save/${name}`, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(payload),
        });
        if (!response.ok) throw new Error(`save failed: ${name} ${response.status}`);
        results.push({ name, count: elements.length });
      }
    }
  } finally {
    frame.remove();
  }
  return results;
}
