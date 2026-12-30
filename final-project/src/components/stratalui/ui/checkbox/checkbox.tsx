import type { ReactNode } from 'react';
import './checkbox.css';

export interface Props {

  /** Id of the native checkbox. */
  id?: string;
  /** Form field name. */
  name?: string;
  /** Accessible label. */
  label?: string;
  /** Controlled checked state. */
  checked?: boolean;
  /** Initially checked when uncontrolled. */
  defaultChecked?: boolean;
  /** Blocks interaction. */
  disabled?: boolean;
  /** Controlled value. */
  value?: string;
  /** Content rendered inside the component. */
  children?: ReactNode;
}

export default function Checkbox({ id, name, label, checked, defaultChecked, disabled = false, value, children, ...rest }: Props) {
  return (
    <><label className="check">
  <input id={id} name={name} type="checkbox" checked={checked} defaultChecked={checked === undefined ? defaultChecked : undefined} disabled={disabled} value={value} {...rest} />
  <span>{label ?? children}</span>
</label></>
  );
}
