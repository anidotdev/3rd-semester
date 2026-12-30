import { useState } from 'react';
import Tabs from '@/components/stratalui/ui/tabs';

export default function ControlledTabs() {
  const [view, setView] = useState('code');

  return (
    <div className="demo-row">
      <Tabs
        tabs={[
          { id: 'derivation', label: 'derivation' },
          { id: 'code', label: 'code' },
          { id: 'export', label: 'export', disabled: true },
        ]}
        value={view}
        onValueChange={setView}
        label="controlled view"
      >
        <div data-tab-panel="derivation" role="tabpanel">
          <p className="mono-label">derivation</p>
          <p className="prose">Tab one content.</p>
        </div>
        <div data-tab-panel="code" role="tabpanel">
          <p className="mono-label">code</p>
          <p className="prose">Tab two content.</p>
        </div>
        <div data-tab-panel="export" role="tabpanel" hidden>
          <p className="mono-label">export</p>
        </div>
      </Tabs>
      <span className="mono-label">value: {view}</span>
    </div>
  );
}
