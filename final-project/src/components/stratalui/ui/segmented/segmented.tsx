import { Fragment, useState } from 'react';
import { cn } from '../../lib/cn';
import './segmented.css';

export interface Props {
  /** Form field name. */
  name: string;
  /** Accessible label. */
  label?: string;
  /** Options shown in the menu. */
  options: Array<{ value: string; label: string }>;
  /** Controlled value. */
  value?: string;
  /** Initially selected value (uncontrolled). */
  defaultValue?: string;
  /** Called once when the selection changes. */
  onValueChange?: (value: string) => void;
  /** Extra CSS classes. */
  className?: string;
}

export default function Segmented({ name, label, options, value, defaultValue, onValueChange, className = '' }: Props) {
  const uid = Math.random().toString(36).slice(2, 8);
  const [internal, setInternal] = useState(defaultValue ?? options[0]?.value);
  const current = value ?? internal;

  const select = (next: string) => {
    if (value === undefined) setInternal(next);
    onValueChange?.(next);
  };

  return (
    <div className={cn(['segmented', className])} role="radiogroup" aria-label={label}>
      {options.map((option, index) => (
        <Fragment key={option.value}>
          <input
            type="radio"
            id={`seg-${uid}-${index}`}
            name={`${name}-${uid}`}
            value={option.value}
            checked={option.value === current}
            onChange={() => select(option.value)}
          />
          <label htmlFor={`seg-${uid}-${index}`}>{option.label}</label>
        </Fragment>
      ))}
    </div>
  );
}
