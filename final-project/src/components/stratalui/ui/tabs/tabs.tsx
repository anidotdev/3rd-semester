import { useEffect, useId, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { cn } from '../../lib/cn';
import './tabs.css';

export interface Props {
  /** Tab ids and labels. */
  tabs: Array<{ id: string; label: string; disabled?: boolean }>;
  /** Id of the initially active item. */
  active?: string;
  /** Selected id (controlled). */
  value?: string;
  /** Initially selected id (uncontrolled). */
  defaultValue?: string;
  /** Called once when the selection changes. */
  onValueChange?: (id: string) => void;
  /** Accessible label. */
  label?: string;
  /** Extra CSS classes. */
  className?: string;
  /** Content rendered inside the component. */
  children?: ReactNode;
}

export default function Tabs({
  tabs,
  active,
  value,
  defaultValue,
  onValueChange,
  label = 'sections',
  className = '',
  children,
}: Props) {
  const uid = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const [internal, setInternal] = useState(value ?? defaultValue ?? active ?? tabs[0]?.id);
  const current = value ?? internal;

  const select = (index: number, focus = false) => {
    if (index < 0 || index >= tabs.length) return;
    const key = tabs[index]?.id;
    if (!key || tabs[index].disabled) return;
    if (value === undefined) setInternal(key);
    onValueChange?.(key);
    const panels = () => Array.from(rootRef.current?.querySelectorAll<HTMLElement>(':scope > [role="tabpanel"]') ?? []);
    panels().forEach((panel, i) => { panel.hidden = (panel.dataset.tabPanel ?? tabs[i]?.id) !== key; });
    if (focus) rootRef.current?.querySelectorAll<HTMLButtonElement>(':scope > .tabs-list [role="tab"]')[index]?.focus();
  };

  // index of the next/previous enabled tab, wrapping
  const stepIndex = (from: number, delta: number) => {
    for (let n = 1; n <= tabs.length; n++) {
      const i = (((from + delta * n) % tabs.length) + tabs.length) % tabs.length;
      if (!tabs[i].disabled) return i;
    }
    return -1;
  };

  useEffect(() => {
    const buttons = Array.from(rootRef.current?.querySelectorAll<HTMLButtonElement>(':scope > .tabs-list [role="tab"]') ?? []);
    const list = Array.from(rootRef.current?.querySelectorAll<HTMLElement>(':scope > [role="tabpanel"]') ?? []);
    buttons.forEach((button, i) => {
      const tab = tabs[i];
      if (!tab) return;
      const panel = list.find((p) => p.dataset.tabPanel === tab.id) ?? list[i];
      if (!panel) return;
      panel.id = button.getAttribute('aria-controls') || `${uid}-panel-${i}`;
      button.setAttribute('aria-controls', panel.id);
      panel.setAttribute('aria-labelledby', button.id);
      panel.hidden = tab.id !== current;
    });
  }, [current, tabs, uid]);

  return (
    <div ref={rootRef} className={cn(['tabs', className])}>
  <div className="tabs-list" role="tablist" aria-label={label}>
    {
      tabs.map((tab) => (
        <button
          key={tab.id}
          type="button"
          className="tab"
          role="tab"
          id={`tab-${uid}-${tab.id}`}
          aria-selected={tab.id === current ? 'true' : 'false'}
          tabIndex={tab.id === current ? 0 : -1}
          disabled={tab.disabled}
          onClick={() => select(tabs.indexOf(tab))}
          onKeyDown={(event) => {
            if (tab.disabled) return;
            if (event.key === 'ArrowRight') {
              event.preventDefault();
              select(stepIndex(tabs.indexOf(tab), 1), true);
            } else if (event.key === 'ArrowLeft') {
              event.preventDefault();
              select(stepIndex(tabs.indexOf(tab), -1), true);
            } else if (event.key === 'Home') {
              event.preventDefault();
              let i = 0;
              while (i < tabs.length && tabs[i].disabled) i += 1;
              select(i, true);
            } else if (event.key === 'End') {
              event.preventDefault();
              let i = tabs.length - 1;
              while (i >= 0 && tabs[i].disabled) i -= 1;
              select(i, true);
            }
          }}
        >
          {tab.label}
        </button>
      ))
    }
  </div>
  {children}
</div>
  );
}
