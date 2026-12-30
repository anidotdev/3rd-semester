import CommandPalette from '@/components/stratalui/ui/command-palette';
import Icon from '@/components/stratalui/ui/icon';
import type { PaletteGroup } from '../../lib/search';

export default function BaselineCommandPalette({
  id,
  groups = [],
}: {
  id: string;
  groups?: PaletteGroup[];
}) {
  return (
    <CommandPalette id={id} placeholder="search models, lessons, papers...">
      {groups.map((group) => (
        <div key={group.label} className="palette-group">
          <div className="menu-label">{group.label}</div>
          {group.items.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="menu-item"
              data-keywords={item.keywords}
            >
              <Icon name={group.icon} size={16} />
              <span>{item.label}</span>
              {item.hint && <span className="menu-hint">{item.hint}</span>}
            </a>
          ))}
        </div>
      ))}
    </CommandPalette>
  );
}
