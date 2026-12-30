# Design system cleanup decisions

- Baseline recorded: `astro check` 0 errors / 0 warnings / 12 hints; `astro build` 26 pages; no lint/test scripts exist.
- The site is light-only (design tokens define `color-scheme: light` only); dark screenshots are not possible, so the dark/light requirement is logged as an exception.
- Segmented group items use equal widths (CSS grid, `minmax(max-content, 1fr)`, horizontal scroll below the smallest useful container).
- Selected state for segmented/button-group items uses the existing accent signal gradient + signal shadow (not a new token); unselected items stay clickable and visually distinct.
- Segmented single select keeps `aria-pressed` toggle semantics (existing CSS hook) with roving tabindex and arrow/Home/End keyboard support; a role of `radiogroup` was considered but `aria-pressed` preserves the frozen class/CSS contract.
- Interactive docs islands use `client:load` instead of `client:visible`: `client:visible` hydrates only when scrolled into view, so the first click on a docs preview is lost.
- ButtonGroup/Tabs gained controlled support (`value` + `onValueChange`, plus `defaultValue`) while keeping `active`/`defaultValue` working as before; no export was removed.
- Segmented inputs are visually hidden (1px) with the label carrying the focus ring, because the radios must not take space.
- The site constraint "locally vendored StratalUI" still holds; no npm StratalUI dependency exists.
- Tab underline is a per-tab underline (fade), not a sliding indicator; tab widths never change on selection (verified).
- RequestComposer duplicated the design system Composer; the site now imports the design system Composer and `src/components/RequestComposer.tsx` + `src/components/ds-compat/` are deleted (old name kept by re-pointing imports).
- Button focus-visible now drops the resting box-shadow so the global focus ring is the single clean ring (no outline stacked on the shadow).
- Header at 1885px: nav links are intentionally absent (they live in the overlay sidebar); the hamburger stays visible at all widths to open the drawer.
- Folder structure refactor: StratalUI is vendored inside the Astro site (no package.json/exports map), so the refactor target is adapted to the vendored layout (one folder per component with component + css + index.ts; shared lib/hooks stay under `src/components/stratalui/{lib,hooks}` and `src/styles/stratalui/tokens`); no package export map exists to update.

# Sidebar redesign and sign-in fix decisions

- Sign-in bug root cause: the sidebar is a native `<dialog>` opened with `showModal()`, so it sits in the browser **top layer** and paints above every z-indexed element; Clerk's modal (z-index 10000) rendered behind the drawer's blurred `::backdrop` and the drawer could not be dismissed.
- Fix: the sidebar auth buttons dispatch a `sidebar:close` event that the layout handles, closing the dialog (removing it from the top layer and unlocking body scroll) before Clerk opens its modal; the same path is used by "manage account".
- Clerk's modal is pinned above all site layers with a scoped `.cl-modalBackdrop, .cl-modalContent { z-index: 10000 }` rule, since the site's highest layer is the skip link at 200.
- The drawer keeps its native `<dialog>` semantics (focus trap, inert background, Escape-to-close, scrim click); scrim, X and Escape close paths were re-measured and still work.
- `sidebar:close` is a plain `CustomEvent` rather than a shared module so the Astro layout script (which owns the dialog) stays the single owner of open/close state.

- Sidebar is a plain `<aside>` + scrim, not a native `<dialog>`: with no top layer, Clerk's z-index 10000 modal can never be trapped behind it; the drawer closes with `inert` on the page regions, a scroll lock and focus returned to the hamburger.
- Dark is the default theme and light is supported: `data-theme` on `<html>`, tokens in `theme.css`, and an inline head script resolves the stored choice before paint (no flash).
- The old "light-only" decision is superseded by the sidebar brief ("dark default, light supported").
- Active nav rows use a raised gray surface in dark and the accent tint in light (per the design reference); active steps keep accent text, and no row uses a solid orange fill.
- `--on-signal` (#0a0a0a) keeps text on the orange gradient readable in both themes; hardcoded near-black hover surfaces on inverted/composer buttons were replaced with `var(--ink)` + `filter: brightness(0.94)`.
- Presence dot uses `--presence` (a second hue) because the brief explicitly asks for a green online dot on the account avatar.
- Desktop >=1024px: persistent 264px rail and `body { padding-left: var(--sidebar-w) }`; the hamburger is drawer-only now, superseding the earlier "burger at all widths" decision.
- Editor (workspace) pages get a rail hide/show toggle remembered in `tw-sidebar-rail`; the hidden state is scoped to `.workspace-page` so other pages always show the rail.
- Collapsible groups use a real button with `aria-expanded`/`aria-controls`, `grid-template-rows: 0fr -> 1fr` (180ms, reduced-motion aware) and `inert` on the collapsed panel; state lives in `tw-sidebar-groups`.
- The current page's group (Models and its course) always auto-expands on load; manual open/closed state is remembered only for manual toggles, so non-current courses stay collapsed by default.
- Course overview pages mark the course toggle with `aria-current="page"` so every page has exactly one current item (the design page's own nav previews contain two, which is pre-existing demo markup).
- StratalUI `CountBadge` renders the done/total chip; a sidebar-scoped class turns it into the quiet 1px-bordered chip (tinted when current). Step titles truncate with a native `title`, never wrap.
- `MenuItem` hardcodes `role="menuitem"` + `tabIndex={-1}` (roving-menu only), so the account kebab uses plain `<button class="menu-item">` buttons and imports `menu.css`; flagged as a library limitation rather than worked around silently.
- Clerk stays lazy: `AuthIsland` holds no Clerk import and renders a static guest card; `ClerkPanel` is `import()`ed only after a Sign in / Create account click or when an auth hint (localStorage flag or Clerk session cookie) exists.
- The account kebab is a native `<details>` (Escape/outside-click close in React) with Manage account, Sign out and Theme; the guest card keeps one primary Sign in and one smaller secondary Create account.
- The "Support" row maps to the existing Discord invite because no support route exists (routes are not invented).
