/* App-side behaviour only. Design-system components own their own behaviour. */
/* ------------------------------------------------------------
   navbar: blur after scroll, shortcut opens the palette
   ------------------------------------------------------------ */
function initNavbar() {
  document.querySelectorAll<HTMLElement>('[data-nav]').forEach((nav) => {
    if (getComputedStyle(nav).position !== 'sticky') return;
    const sync = () => nav.classList.toggle('is-scrolled', window.scrollY > 8);
    sync();
    window.addEventListener('scroll', sync, { passive: true });
  });

  const isMac = /Mac|iPhone|iPad/.test(navigator.userAgent);
  document.querySelectorAll<HTMLElement>('[data-kbd-modifier]').forEach((el) => {
    el.textContent = isMac ? '⌘K' : 'ctrl K';
  });
}

/* ------------------------------------------------------------
   /design nav: highlight the section in view
   ------------------------------------------------------------ */
function initScrollSpy() {
  const links = Array.from(document.querySelectorAll<HTMLAnchorElement>('.ds-nav a'));
  if (!links.length) return;
  const sections = links
    .map((link) => document.querySelector<HTMLElement>(link.getAttribute('href') ?? ''))
    .filter((s): s is HTMLElement => Boolean(s));
  if (!sections.length) return;

  const setCurrent = (id: string) => {
    links.forEach((link) => {
      if (link.getAttribute('href') === `#${id}`) link.setAttribute('aria-current', 'true');
      else link.removeAttribute('aria-current');
    });
  };

  const observer = new IntersectionObserver(
    (entries) => {
      const visible = entries
        .filter((entry) => entry.isIntersecting)
        .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
      if (visible) setCurrent(visible.target.id);
    },
    { rootMargin: '-20% 0px -65% 0px', threshold: [0.01, 0.3, 0.6] },
  );

  sections.forEach((section) => observer.observe(section));
}

function init() {
  initNavbar();
  initScrollSpy();
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();
