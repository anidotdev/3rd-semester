# StratalUI component inventory

Every component under `src/components/stratalui` (plus its shared lib/hooks). "docs" = imported by the `/design` preview page; "site" = imported outside the docs page; "tests" = no test runner is configured (all N).

| component | file | exports | docs | site | tests | status |
| --- | --- | --- | --- | --- | --- | --- |
| accordion | `src/components/stratalui/ui/accordion/accordion.tsx` | default | Y | N | N | OK |
| avatar | `src/components/stratalui/ui/avatar/avatar.tsx` | default | Y | N | N | OK |
| button | `src/components/stratalui/ui/button/button.tsx` | default, `buttonVariants` | Y | Y | N | OK |
| button-group | `src/components/stratalui/ui/button-group/button-group.tsx` | default, `buttonGroupVariants` | Y | N | N | OK (fixed) |
| checkbox | `src/components/stratalui/ui/checkbox/checkbox.tsx` | default | Y | Y | N | OK (fixed) |
| chip | `src/components/stratalui/ui/chip/chip.tsx` | default, `chipVariants` | Y | Y | N | OK |
| command-palette | `src/components/stratalui/ui/command-palette/command-palette.tsx` | default, `openCommandPalette` | N | Y | N | OK (public, unused by docs) |
| composer | `src/components/stratalui/ui/composer/composer.tsx` | default | Y | Y | N | OK |
| container | `src/components/stratalui/ui/container/container.tsx` | default | Y | Y | N | OK |
| count-badge | `src/components/stratalui/ui/count-badge/count-badge.tsx` | default | Y | N | N | OK |
| divider | `src/components/stratalui/ui/divider/divider.tsx` | default, `dividerVariants` | Y | N | N | OK |
| dropdown-chip | `src/components/stratalui/ui/dropdown-chip/dropdown-chip.tsx` | default | Y | Y | N | OK |
| form-field | `src/components/stratalui/ui/form-field/form-field.tsx` | default | Y | Y | N | OK |
| icon | `src/components/stratalui/ui/icon/icon.tsx` | default | Y | Y | N | OK |
| input | `src/components/stratalui/ui/input/input.tsx` | default | Y | Y | N | OK |
| kbd | `src/components/stratalui/ui/kbd/kbd.tsx` | default | Y | Y | N | OK |
| menu-item | `src/components/stratalui/ui/menu-item/menu-item.tsx` | default | Y | Y | N | OK |
| modal | `src/components/stratalui/ui/modal/modal.tsx` | default, `openDialog`, `registerDialog`, `bindDialog` | Y | Y | N | OK |
| popover | `src/components/stratalui/ui/popover/popover.tsx` | default | Y | Y | N | OK |
| section | `src/components/stratalui/ui/section/section.tsx` | default | Y | Y | N | OK |
| segmented | `src/components/stratalui/ui/segmented/segmented.tsx` | default | Y | N | N | OK (fixed) |
| select | `src/components/stratalui/ui/select/select.tsx` | default | Y | Y | N | OK (fixed) |
| select-chip | `src/components/stratalui/ui/select-chip/select-chip.tsx` | default | N | Y | N | OK |
| skeleton | `src/components/stratalui/ui/skeleton/skeleton.tsx` | default, `skeletonVariants` | Y | Y | N | OK |
| spec | `src/components/stratalui/ui/spec/spec.tsx` | default | Y | N | N | OK |
| status-badge | `src/components/stratalui/ui/status-badge/status-badge.tsx` | default | Y | Y | N | OK |
| switch | `src/components/stratalui/ui/switch/switch.tsx` | default | Y | Y | N | OK (fixed) |
| tabs | `src/components/stratalui/ui/tabs/tabs.tsx` | default | Y | N | N | OK (fixed) |
| textarea | `src/components/stratalui/ui/textarea/textarea.tsx` | default | Y | Y | N | OK |
| toast | `src/components/stratalui/ui/toast/toast.tsx` | default, `toast`, `ToastRegion` | Y | Y | N | OK |
| tooltip | `src/components/stratalui/ui/tooltip/tooltip.tsx` | default | Y | N | N | OK |
| card-stack | `src/components/stratalui/cards/card-stack/card-stack.tsx` | default | Y | N | N | OK |
| content-card | `src/components/stratalui/cards/content-card/content-card.tsx` | default | Y | N | N | OK |
| feature-card | `src/components/stratalui/cards/feature-card/feature-card.tsx` | default | Y | N | N | OK |
| highlight-card | `src/components/stratalui/cards/highlight-card/highlight-card.tsx` | default | Y | N | N | OK |
| pager-dots | `src/components/stratalui/cards/pager-dots/pager-dots.tsx` | default | Y | N | N | OK |
| stat-card | `src/components/stratalui/cards/stat-card/stat-card.tsx` | default | Y | N | N | OK |
| glitch-text | `src/components/stratalui/ascii/glitch-text/glitch-text.tsx` | default | Y | N | N | OK |
| ascii-box | `src/components/stratalui/ascii/ascii-box/ascii-box.tsx` | default | Y | N | N | OK |
| ascii-divider | `src/components/stratalui/ascii/ascii-divider/ascii-divider.tsx` | default, `asciiDividerVariants` | Y | N | N | OK |
| ascii-corners | `src/components/stratalui/ascii/ascii-corners/ascii-corners.tsx` | default | Y | N | N | OK |
| ascii-spinner | `src/components/stratalui/ascii/ascii-spinner/ascii-spinner.tsx` | default, `asciiSpinnerVariants` | Y | N | N | OK |
| ascii-progress | `src/components/stratalui/ascii/ascii-progress/ascii-progress.tsx` | default | Y | N | N | OK |
| ascii-sparkline | `src/components/stratalui/ascii/ascii-sparkline/ascii-sparkline.tsx` | default, `asciiSparklineVariants` | Y | N | N | OK |
| ascii-bar-chart | `src/components/stratalui/ascii/ascii-bar-chart/ascii-bar-chart.tsx` | default | Y | N | N | OK |
| ascii-diagram | `src/components/stratalui/ascii/ascii-diagram/ascii-diagram.tsx` | default | Y | N | N | OK |
| ascii-table | `src/components/stratalui/ascii/ascii-table/ascii-table.tsx` | default | Y | N | N | OK |
| ascii-rain | `src/components/stratalui/ascii/ascii-rain/ascii-rain.tsx` | default | Y | N | N | OK |
| ascii-field | `src/components/stratalui/ascii/ascii-field/ascii-field.tsx` | default | Y | N | N | OK |
| ascii-avatar-art | `src/components/stratalui/ascii/ascii-avatar-art/ascii-avatar-art.tsx` | default | Y | N | N | OK |
| terminal-window | `src/components/stratalui/terminal/terminal-window/terminal-window.tsx` | default | Y | N | N | OK |
| command-list | `src/components/stratalui/terminal/command-list/command-list.tsx` | default | Y | N | N | OK |

Not a component (shared helpers): `src/components/stratalui/lib/ascii/*`, `src/components/stratalui/hooks/use-ascii-frames.ts`, `src/components/stratalui/hooks/use-dialog.ts`, `src/styles/stratalui/tokens/*`.
