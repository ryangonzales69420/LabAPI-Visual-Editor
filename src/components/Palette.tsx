import React, { useMemo, useState } from 'react';
import { ChevronDown, ChevronRight, GripVertical, Plus, Search, X } from 'lucide-react';
import { PALETTE_ITEMS } from '../data/catalog';
import type { BlockCategory, BlockType, PaletteItemDef } from '../types/blocks';

interface PaletteProps {
  onAddBlock: (type: BlockType) => void;
  onDragStartPalette: (type: BlockType) => void;
  onDragEnd: () => void;
  rowHeight?: number;
  startExpanded?: boolean;
}

const CATEGORY_ORDER: BlockCategory[] = [
  'start',
  'ui',
  'items',
  'customItems',
  'customRoles',
  'players',
  'world',
  'logic',
  'variables',
  'advanced',
];

const CATEGORY_META: Record<BlockCategory, { label: string; swatch: string }> = {
  start: { label: 'Start', swatch: '#c28a2e' },
  ui: { label: 'UI / DisplayKit', swatch: '#38bdf8' },
  items: { label: 'Items', swatch: '#5f8ea8' },
  customItems: { label: 'Custom Items', swatch: '#9c719e' },
  customRoles: { label: 'Custom Roles', swatch: '#9e885f' },
  players: { label: 'Players', swatch: '#6a82ad' },
  world: { label: 'World', swatch: '#7e74a8' },
  logic: { label: 'Logic', swatch: '#5c9189' },
  variables: { label: 'Variables', swatch: '#a66b78' },
  advanced: { label: 'Advanced', swatch: '#7d8a96' },
};

interface HoverTipState {
  item: PaletteItemDef;
  x: number;
  y: number;
}

export const Palette: React.FC<PaletteProps> = ({
  onAddBlock,
  onDragStartPalette,
  onDragEnd,
  rowHeight = 24,
  startExpanded = false,
}) => {
  const [query, setQuery] = useState('');
  const [expandedCats, setExpandedCats] = useState<Set<BlockCategory>>(() =>
    startExpanded ? new Set(CATEGORY_ORDER) : new Set(),
  );
  const [hoverTip, setHoverTip] = useState<HoverTipState | null>(null);

  const isSearching = query.trim().length > 0;

  const visibleItems = useMemo(() => PALETTE_ITEMS.filter((item) => !item.hidden), []);

  const grouped = useMemo(() => {
    const q = query.trim().toLowerCase();
    return CATEGORY_ORDER.map((cat) => {
      const items = visibleItems.filter((item) => {
        if (item.category !== cat) return false;
        if (!q) return true;
        return (
          item.title.toLowerCase().includes(q) ||
          item.summary.toLowerCase().includes(q) ||
          CATEGORY_META[item.category].label.toLowerCase().includes(q)
        );
      });
      return { cat, items };
    }).filter((g) => !isSearching || g.items.length > 0);
  }, [query, isSearching, visibleItems]);

  const toggleCategory = (cat: BlockCategory) => {
    setHoverTip(null);
    setExpandedCats((prev) => {
      const next = new Set(prev);
      if (next.has(cat)) next.delete(cat);
      else next.add(cat);
      return next;
    });
  };

  const showTip = (el: HTMLElement, item: PaletteItemDef) => {
    const rect = el.getBoundingClientRect();
    const maxY = window.innerHeight - 96;
    setHoverTip({
      item,
      x: Math.min(rect.right + 8, window.innerWidth - 270),
      y: Math.max(8, Math.min(rect.top, maxY)),
    });
  };

  const handleDragStart = (e: React.DragEvent, item: PaletteItemDef) => {
    setHoverTip(null);
    e.dataTransfer.setData('application/x-block-palette', item.type);
    e.dataTransfer.effectAllowed = 'copy';
    onDragStartPalette(item.type);
  };

  return (
    <aside
      className="flex flex-col h-full border-r min-h-0 select-none"
      style={{ backgroundColor: 'var(--bg-panel)', borderColor: 'var(--border-subtle)', color: 'var(--text-main)' }}
    >
      <div
        className="p-2 border-b space-y-1.5 shrink-0"
        style={{ borderColor: 'var(--border-subtle)' }}
      >
        <div className="relative">
          <Search
            className="w-3 h-3 absolute left-2 top-1/2 -translate-y-1/2 pointer-events-none"
            style={{ color: 'var(--text-muted)' }}
          />
          <input
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setHoverTip(null);
            }}
            placeholder="Filter blocks..."
            className="w-full h-7 pl-6 pr-6 text-[11.5px] border rounded-[2px] focus:outline-none focus:border-[var(--accent)]"
            style={{
              backgroundColor: 'var(--bg-input)',
              borderColor: 'var(--border-main)',
              color: 'var(--text-main)',
            }}
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Clear filter"
              className="absolute right-1.5 top-1/2 -translate-y-1/2 hover:opacity-100 opacity-70"
              style={{ color: 'var(--text-muted)' }}
            >
              <X className="w-3 h-3" />
            </button>
          )}
        </div>
        <div
          className="flex items-center justify-between px-0.5 text-[10.5px]"
          style={{ color: 'var(--text-muted)' }}
        >
          <span>{visibleItems.length} blocks</span>
          {expandedCats.size > 0 && !isSearching && (
            <button
              type="button"
              onClick={() => {
                setHoverTip(null);
                setExpandedCats(new Set());
              }}
              className="hover:underline"
              style={{ color: 'var(--text-muted)' }}
            >
              Collapse all
            </button>
          )}
        </div>
      </div>

      <div
        className="flex-1 overflow-y-auto py-1"
        onScroll={() => setHoverTip(null)}
        onMouseLeave={() => setHoverTip(null)}
      >
        {grouped.length === 0 ? (
          <p className="text-[11px] text-center py-6 px-3" style={{ color: 'var(--text-muted)' }}>
            No blocks match &ldquo;{query}&rdquo;.
          </p>
        ) : (
          grouped.map(({ cat, items }) => {
            const meta = CATEGORY_META[cat];
            const isOpen = isSearching || expandedCats.has(cat);
            return (
              <div
                key={cat}
                className="border-b last:border-b-0"
                style={{ borderColor: 'var(--border-subtle)' }}
              >
                <button
                  type="button"
                  onClick={() => toggleCategory(cat)}
                  aria-expanded={isOpen}
                  className="w-full h-[26px] px-2 flex items-center justify-between gap-2 text-left transition-colors hover:bg-[var(--bg-hover)]"
                  style={{ backgroundColor: 'var(--bg-panel)' }}
                >
                  <span className="flex items-center gap-1.5 min-w-0">
                    {isOpen ? (
                      <ChevronDown className="w-3 h-3 shrink-0" style={{ color: 'var(--text-muted)' }} />
                    ) : (
                      <ChevronRight className="w-3 h-3 shrink-0" style={{ color: 'var(--text-muted)' }} />
                    )}
                    <span className="w-1.5 h-1.5 shrink-0" style={{ backgroundColor: meta.swatch }} />
                    <span className="text-[11.5px] font-medium truncate" style={{ color: 'var(--text-main)' }}>
                      {meta.label}
                    </span>
                  </span>
                  <span
                    className="text-[10.5px] tabular-nums shrink-0"
                    style={{ color: 'var(--text-muted)' }}
                  >
                    {items.length}
                  </span>
                </button>

                {isOpen && (
                  <div className="py-0.5" style={{ backgroundColor: 'var(--bg-nested)' }}>
                    {items.map((item) => (
                      <div
                        key={item.type}
                        draggable
                        onDragStart={(e) => handleDragStart(e, item)}
                        onDragEnd={onDragEnd}
                        onMouseEnter={(e) => showTip(e.currentTarget, item)}
                        onMouseLeave={() => setHoverTip(null)}
                        onClick={() => onAddBlock(item.type)}
                        role="button"
                        tabIndex={0}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            onAddBlock(item.type);
                          }
                        }}
                        style={{ height: `${rowHeight}px`, maxHeight: `${rowHeight}px` }}
                        className="group px-2 pl-6 flex items-center gap-1.5 cursor-grab active:cursor-grabbing hover:bg-[var(--bg-hover)] overflow-hidden"
                      >
                        <GripVertical
                          className="w-3 h-3 opacity-45 group-hover:opacity-80 shrink-0"
                          style={{ color: 'var(--text-muted)' }}
                        />
                        <span
                          className="text-[11.5px] leading-none truncate flex-1 opacity-90 group-hover:opacity-100"
                          style={{ color: 'var(--text-main)' }}
                        >
                          {item.title}
                        </span>
                        <Plus
                          className="w-3 h-3 opacity-0 group-hover:opacity-100 shrink-0"
                          style={{ color: 'var(--text-muted)' }}
                        />
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {hoverTip && (
        <div
          role="tooltip"
          style={{
            left: hoverTip.x,
            top: hoverTip.y,
            backgroundColor: 'var(--bg-card)',
            borderColor: 'var(--border-main)',
            color: 'var(--text-main)',
          }}
          className="fixed z-50 w-[256px] pointer-events-none px-2.5 py-2 border rounded-[2px] text-left shadow-md"
        >
          <div className="text-[11.5px] font-semibold leading-tight">{hoverTip.item.title}</div>
          <p className="text-[11px] leading-snug mt-1" style={{ color: 'var(--text-muted)' }}>
            {hoverTip.item.summary}
          </p>
        </div>
      )}
    </aside>
  );
};
