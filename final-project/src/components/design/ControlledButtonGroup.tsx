import { useState } from 'react';
import ButtonGroup from '@/components/stratalui/ui/button-group';

export default function ControlledButtonGroup() {
  const [value, setValue] = useState('week');

  return (
    <div className="demo-row">
      <ButtonGroup
        variant="segmented"
        label="range (controlled)"
        value={value}
        onValueChange={setValue}
        items={[
          { value: 'day', label: 'day' },
          { value: 'week', label: 'week' },
          { value: 'month', label: 'month' },
        ]}
      />
      <span className="mono-label">value: {value}</span>
    </div>
  );
}
