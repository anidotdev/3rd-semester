import type { KeyboardEvent, ReactNode } from 'react';
import { useCallback, useRef, useState } from 'react';
import { cn } from '../../lib/cn';
import Button from '../button/button.tsx';
import { buttonGroupVariants } from './button-group.variants';
import './button-group.css';

export interface Props {

  /** Visual style. */
  variant?: 'attached' | 'segmented' | 'split' | 'pair';
  /** Accessible label. */
  label?: string;
  /** Extra CSS classes. */
  className?: string;
  /** Content rendered inside the component. */
  children?: ReactNode;
  /** Single-select items. Use instead of children for a working segmented control. */
  items?: Array<{ value: string; label: string; disabled?: boolean }>;
  /** Selected value (controlled). */
  value?: string;
  /** Initially selected value (uncontrolled). */
  defaultValue?: string;
  /** Called once when the selection changes. */
  onValueChange?: (value: string) => void;
}

export default function ButtonGroup({
  variant = 'attached',
  label,
  className = '',
  children,
  items,
  value,
  defaultValue,
  onValueChange,
}: Props) {
  const groupRef = useRef<HTMLDivElement>(null);
  const [internal, setInternal] = useState(defaultValue ?? items?.[0]?.value);
  const selected = value ?? internal;

  const select = useCallback((next: string) => {
    if (value === undefined) setInternal(next);
    onValueChange?.(next);
  }, [value, onValueChange]);

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (variant !== 'segmented' || !items) return;
    const buttons = Array.from(
      groupRef.current?.querySelectorAll<HTMLButtonElement>('.btn') ?? [],
    ).filter((button) => !button.disabled);
    if (!buttons.length) return;
    const currentIndex = buttons.indexOf(document.activeElement as HTMLButtonElement);
    if (currentIndex < 0) return;
    let nextIndex: number;
    if (event.key === 'ArrowRight') {
      nextIndex = (currentIndex + 1) % buttons.length;
    } else if (event.key === 'ArrowLeft') {
      nextIndex = (currentIndex - 1 + buttons.length) % buttons.length;
    } else if (event.key === 'Home') {
      nextIndex = 0;
    } else if (event.key === 'End') {
      nextIndex = buttons.length - 1;
    } else {
      return;
    }
    event.preventDefault();
    const next = buttons[nextIndex];
    if (next.dataset.value) select(next.dataset.value);
    next.focus();
  };

  return (
    <div
      ref={groupRef}
      className={cn([buttonGroupVariants({ variant }), className])}
      role={variant === 'segmented' ? 'group' : undefined}
      aria-label={label}
      onKeyDown={onKeyDown}
    >
      {items
        ? items.map((item) => (
            <Button
              key={item.value}
              data-value={item.value}
              aria-pressed={item.value === selected ? 'true' : 'false'}
              disabled={item.disabled}
              tabIndex={variant === 'segmented' && item.value !== selected ? -1 : 0}
              onClick={() => select(item.value)}
            >
              {item.label}
            </Button>
          ))
        : children}
    </div>
  );
}
