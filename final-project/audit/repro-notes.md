# Reproduction / verification notes

No test runner is configured (no test script in package.json), so the failing
cases were reproduced with Playwright probes against the static build
(astro preview on :4402) and are recorded here.

ButtonGroup (before)
- Group items had unequal widths (content-sized) and clicking an item did
  nothing: the docs preview hardcoded aria-pressed and the island used
  client:visible, so the first click landed before hydration.
- Fix: items mode (`items`/`value`/`defaultValue`/`onValueChange`), equal
  widths via grid `minmax(max-content, 1fr)`, roving tabindex with
  ArrowLeft/Right/Home/End, selected item uses the accent gradient.

Tabs (before)
- Clicking/arrow keys did not move the selection in the docs preview for the
  same hydration reason; tab widths were stable.
- Fix: value/defaultValue/onValueChange support, per-tab disabled (skipped
  by arrow keys), tabIndex roving, verified widths unchanged on selection.

Select / Checkbox / Switch (before)
- Select showed no default selection; Checkbox/Switch were read-only when
  `checked` was omitted.

Other notes
- Segmented duplicate CSS in input.css removed (it overrode the selected
  style of the segmented component).
- Button :focus-visible no longer keeps the resting box-shadow (one clean
  ring).
- 1885px header: burger visible, no inline nav links (nav lives in the
  overlay sidebar) - intended, see DECISIONS.md.
