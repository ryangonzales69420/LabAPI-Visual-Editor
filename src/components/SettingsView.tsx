import React, { useState } from 'react';
import {
  FileCode2,
  LayoutPanelLeft,
  Package,
  Palette as PaletteIcon,
  Plus,
  RotateCcw,
  Sliders,
  Trash2,
} from 'lucide-react';
import { AMMO_TYPES, ITEM_CATALOG } from '../data/catalog';
import type {
  BlockSpacing,
  CanvasWidthPreset,
  EditorSettings,
  LayoutOrder,
  LoadoutTemplate,
  PluginDefaults,
  ProjectState,
  UiScale,
} from '../types/blocks';
import { TemplateManagerPanel } from './TemplateManagerPanel';
import {
  ACCENT_PRESETS,
  cloneDefaultLoadouts,
  DEFAULT_LOW_TIER_ITEMS,
  DEFAULT_PLUGIN_DEFAULTS,
  THEME_PRESETS,
} from '../utils/state';

interface SettingsViewProps {
  settings: EditorSettings;
  currentProject?: ProjectState;
  onLoadTemplate?: (templateId: string) => void;
  onChange: (patch: Partial<EditorSettings>) => void;
  onReset: () => void;
  onNotify: (msg: string) => void;
}

type SettingsTab = 'defaults' | 'templates' | 'build' | 'layout' | 'theme';

const ToggleRow: React.FC<{
  label: string;
  desc: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}> = ({ label, desc, checked, onChange }) => (
  <label
    className="flex items-start justify-between gap-4 py-2 border-b last:border-b-0 cursor-pointer"
    style={{ borderColor: 'var(--border-subtle)' }}
  >
    <div className="min-w-0">
      <div className="text-[12px] font-medium">{label}</div>
      <div className="text-[11px] leading-snug" style={{ color: 'var(--text-muted)' }}>
        {desc}
      </div>
    </div>
    <input
      type="checkbox"
      checked={checked}
      onChange={(e) => onChange(e.target.checked)}
      className="mt-0.5 w-3.5 h-3.5 shrink-0 accent-[var(--accent)]"
    />
  </label>
);

const inputBaseCls =
  'h-7 px-2 text-[11.5px] rounded-[2px] border focus:outline-none focus:border-[var(--accent)]';
const inputBaseStyle: React.CSSProperties = {
  backgroundColor: 'var(--bg-input)',
  borderColor: 'var(--border-main)',
  color: 'var(--text-main)',
};

const nonAmmoItems = ITEM_CATALOG.filter((i) => i.group !== 'Ammo');

export const SettingsView: React.FC<SettingsViewProps> = ({
  settings,
  currentProject,
  onLoadTemplate,
  onChange,
  onReset,
  onNotify,
}) => {
  const [tab, setTab] = useState<SettingsTab>('defaults');
  const templates = settings.loadoutTemplates || [];
  const defaults = settings.pluginDefaults || DEFAULT_PLUGIN_DEFAULTS;
  const [selectedId, setSelectedId] = useState<string>(() => templates[templates.length - 1]?.id || 'o5Agent');
  const [newItemToAdd, setNewItemToAdd] = useState<string>('Medkit');
  const [newLowTierItem, setNewLowTierItem] = useState<string>('Coin');
  const [newAmmoType, setNewAmmoType] = useState<string>('Ammo9x19');
  const [newAmmoAmount, setNewAmmoAmount] = useState<number>(60);
  const lowTierItems = settings.lowTierItems || DEFAULT_LOW_TIER_ITEMS;

  const selectedTpl = templates.find((t) => t.id === selectedId) || templates[0] || null;

  const updateTemplates = (next: LoadoutTemplate[]) => onChange({ loadoutTemplates: next });

  const patchTemplate = (id: string, patch: Partial<LoadoutTemplate>) => {
    updateTemplates(templates.map((t) => (t.id === id ? { ...t, ...patch } : t)));
  };

  const patchDefaults = (patch: Partial<PluginDefaults>) => {
    onChange({ pluginDefaults: { ...defaults, ...patch } });
  };

  const handleCreateTemplate = () => {
    const baseNum = templates.length + 1;
    const rawId = `customLoadout${baseNum}`;
    const uniqueId = templates.some((t) => t.id === rawId)
      ? `customLoadout${Date.now().toString(36).slice(-4)}`
      : rawId;
    const created: LoadoutTemplate = {
      id: uniqueId,
      label: `Custom Loadout #${baseNum}`,
      items: ['KeycardO5', 'Medkit'],
      ammo: [],
      builtIn: false,
    };
    updateTemplates([...templates, created]);
    setSelectedId(created.id);
    onNotify(`Created loadout template "${created.label}"`);
  };

  const handleDeleteTemplate = (id: string) => {
    if (templates.length <= 1) {
      onNotify('Keep at least one loadout template.');
      return;
    }
    const next = templates.filter((t) => t.id !== id);
    updateTemplates(next);
    if (selectedId === id) setSelectedId(next[0].id);
    onNotify('Removed loadout template.');
  };

  const tabs: { id: SettingsTab; label: string; icon: React.ReactNode }[] = [
    { id: 'defaults', label: 'Defaults & Loadouts', icon: <Sliders className="w-3.5 h-3.5" /> },
    { id: 'templates', label: 'Templates', icon: <FileCode2 className="w-3.5 h-3.5" /> },
    { id: 'build', label: 'Build Kit', icon: <Package className="w-3.5 h-3.5" /> },
    { id: 'layout', label: 'Layout', icon: <LayoutPanelLeft className="w-3.5 h-3.5" /> },
    { id: 'theme', label: 'Theme', icon: <PaletteIcon className="w-3.5 h-3.5" /> },
  ];

  return (
    <div
      className="flex-1 w-full min-w-0 h-full overflow-y-auto p-5"
      style={{ backgroundColor: 'var(--bg-canvas)', color: 'var(--text-main)' }}
    >
      <div className="max-w-5xl mx-auto space-y-4 pb-16">
        <div
          className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <div>
            <h1 className="text-[15px] font-semibold">Settings &amp; Defaults</h1>
            <p className="text-[11.5px] mt-0.5" style={{ color: 'var(--text-muted)' }}>
              Edit built-in loadouts (including O5 Agent), add/remove templates, configure plugin defaults, and adjust build kit/layout options.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              onReset();
              onNotify('Reset settings & defaults.');
            }}
            className="h-7 px-2.5 inline-flex items-center gap-1.5 text-[11.5px] font-medium rounded-[2px] border"
            style={{
              backgroundColor: 'var(--bg-card)',
              borderColor: 'var(--border-main)',
              color: 'var(--text-main)',
            }}
          >
            <RotateCcw className="w-3 h-3" />
            Reset All Defaults
          </button>
        </div>

        {/* Sub-tab bar */}
        <div className="flex flex-wrap items-center gap-1.5">
          {tabs.map((t) => {
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className="h-8 px-3 inline-flex items-center gap-1.5 text-[12px] font-medium rounded-[2px] border transition-colors"
                style={{
                  backgroundColor: active ? 'var(--accent)' : 'var(--bg-panel)',
                  borderColor: active ? 'var(--accent)' : 'var(--border-subtle)',
                  color: active ? '#ffffff' : 'var(--text-main)',
                }}
              >
                {t.icon}
                {t.label}
              </button>
            );
          })}
        </div>

        {/* TAB: TEMPLATES */}
        {tab === 'templates' && (
          <TemplateManagerPanel
            templates={settings.editorTemplates}
            currentProject={currentProject}
            onLoadIntoEditor={onLoadTemplate}
            onChange={(next) => onChange({ editorTemplates: next })}
            onNotify={onNotify}
          />
        )}

        {/* TAB: DEFAULTS & LOADOUTS */}
        {tab === 'defaults' && (
          <div className="space-y-4">
            {/* Plugin Defaults */}
            <section
              className="rounded-[2px] border p-4 space-y-3"
              style={{ backgroundColor: 'var(--bg-panel)', borderColor: 'var(--border-subtle)' }}
            >
              <div className="flex items-center justify-between">
                <div className="text-[12.5px] font-semibold">New Project &amp; Block Defaults</div>
                <button
                  type="button"
                  onClick={() => {
                    onChange({ pluginDefaults: { ...DEFAULT_PLUGIN_DEFAULTS } });
                    onNotify('Restored default plugin values.');
                  }}
                  className="text-[11px] underline-offset-2 hover:underline"
                  style={{ color: 'var(--text-muted)' }}
                >
                  Restore defaults
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-[11.5px]">
                <label className="space-y-1">
                  <span style={{ color: 'var(--text-muted)' }}>Default Author</span>
                  <input
                    type="text"
                    value={defaults.author}
                    onChange={(e) => patchDefaults({ author: e.target.value })}
                    className={`${inputBaseCls} w-full`}
                    style={inputBaseStyle}
                  />
                </label>
                <label className="space-y-1">
                  <span style={{ color: 'var(--text-muted)' }}>Default Version</span>
                  <input
                    type="text"
                    value={defaults.version}
                    onChange={(e) => patchDefaults({ version: e.target.value })}
                    className={`${inputBaseCls} w-full font-mono`}
                    style={inputBaseStyle}
                  />
                </label>
                <label className="space-y-1">
                  <span style={{ color: 'var(--text-muted)' }}>Target API Framework</span>
                  <div
                    className={`${inputBaseCls} w-full flex items-center font-medium`}
                    style={{ ...inputBaseStyle, color: 'var(--accent)' }}
                  >
                    LabAPI (15.0 Beta)
                  </div>
                </label>
                <label className="space-y-1">
                  <span style={{ color: 'var(--text-muted)' }}>Default Broadcast Duration (s)</span>
                  <input
                    type="number"
                    min={1}
                    max={60}
                    value={defaults.broadcastDuration}
                    onChange={(e) => patchDefaults({ broadcastDuration: Number(e.target.value) })}
                    className={`${inputBaseCls} w-full tabular-nums`}
                    style={inputBaseStyle}
                  />
                </label>
                <label className="space-y-1">
                  <span style={{ color: 'var(--text-muted)' }}>Custom Role Spawn Delay (s)</span>
                  <input
                    type="number"
                    min={0.05}
                    max={5}
                    step={0.05}
                    value={defaults.spawnDelay}
                    onChange={(e) => patchDefaults({ spawnDelay: Number(e.target.value) })}
                    className={`${inputBaseCls} w-full tabular-nums`}
                    style={inputBaseStyle}
                  />
                </label>
                <label className="space-y-1">
                  <span style={{ color: 'var(--text-muted)' }}>Default Keycard Border Color</span>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={defaults.defaultKeycardBorder}
                      onChange={(e) => patchDefaults({ defaultKeycardBorder: e.target.value })}
                      className="w-8 h-7 p-0.5 border rounded-[2px] cursor-pointer"
                      style={inputBaseStyle}
                    />
                    <span className="font-mono text-[11px]">{defaults.defaultKeycardBorder}</span>
                  </div>
                </label>
              </div>
            </section>

            {/* Loadout Template Manager */}
            <section
              className="rounded-[2px] border p-4 space-y-3"
              style={{ backgroundColor: 'var(--bg-panel)', borderColor: 'var(--border-subtle)' }}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-[12.5px] font-semibold">Loadout Templates ({templates.length})</div>
                  <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                    Used directly by Custom Class blocks and generated inside C# ApplyInventoryTemplate().
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const restored = cloneDefaultLoadouts();
                      updateTemplates(restored);
                      setSelectedId('o5Agent');
                      onNotify('Restored default loadout templates.');
                    }}
                    className="h-7 px-2.5 text-[11px] rounded-[2px] border"
                    style={{
                      backgroundColor: 'var(--bg-card)',
                      borderColor: 'var(--border-main)',
                      color: 'var(--text-main)',
                    }}
                  >
                    Restore Templates
                  </button>
                  <button
                    type="button"
                    onClick={handleCreateTemplate}
                    className="h-7 px-2.5 inline-flex items-center gap-1 text-[11px] font-medium rounded-[2px] text-white"
                    style={{ backgroundColor: 'var(--accent)' }}
                  >
                    <Plus className="w-3.5 h-3.5" />
                    New Template
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-[260px_1fr] gap-4 pt-1">
                {/* List of templates */}
                <div
                  className="rounded-[2px] border max-h-[420px] overflow-y-auto divide-y"
                  style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border-main)' }}
                >
                  {templates.map((tpl) => {
                    const active = selectedTpl?.id === tpl.id;
                    return (
                      <button
                        key={tpl.id}
                        type="button"
                        onClick={() => setSelectedId(tpl.id)}
                        className="w-full text-left px-2.5 py-2 transition-colors flex items-center justify-between gap-2"
                        style={{
                          backgroundColor: active ? 'var(--bg-hover)' : 'transparent',
                          borderColor: 'var(--border-subtle)',
                        }}
                      >
                        <div className="min-w-0">
                          <div className="text-[11.5px] font-medium truncate">
                            {tpl.label}
                          </div>
                          <div className="text-[10px] font-mono truncate" style={{ color: 'var(--text-muted)' }}>
                            {tpl.id} · {tpl.items.length} item{tpl.items.length === 1 ? '' : 's'}
                          </div>
                        </div>
                        {tpl.id === 'o5Agent' && (
                          <span className="text-[9.5px] font-mono px-1 py-0.5 rounded-[2px] border shrink-0" style={{ borderColor: 'var(--accent)', color: 'var(--accent)' }}>
                            O5
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>

                {/* Selected template editor */}
                {selectedTpl ? (
                  <div
                    className="rounded-[2px] border p-3.5 space-y-3"
                    style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-main)' }}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 flex-1 min-w-[200px]">
                        <label className="space-y-0.5">
                          <span className="text-[10.5px]" style={{ color: 'var(--text-muted)' }}>Template ID (used in C#)</span>
                          <input
                            type="text"
                            value={selectedTpl.id}
                            onChange={(e) => {
                              const cleaned = e.target.value.replace(/[^A-Za-z0-9_]/g, '');
                              if (!cleaned) return;
                              if (templates.some((t) => t.id === cleaned && t.id !== selectedTpl.id)) return;
                              patchTemplate(selectedTpl.id, { id: cleaned });
                              setSelectedId(cleaned);
                            }}
                            className={`${inputBaseCls} w-full font-mono`}
                            style={inputBaseStyle}
                          />
                        </label>
                        <label className="space-y-0.5">
                          <span className="text-[10.5px]" style={{ color: 'var(--text-muted)' }}>Display Name</span>
                          <input
                            type="text"
                            value={selectedTpl.label}
                            onChange={(e) => patchTemplate(selectedTpl.id, { label: e.target.value })}
                            className={`${inputBaseCls} w-full`}
                            style={inputBaseStyle}
                          />
                        </label>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeleteTemplate(selectedTpl.id)}
                        className="h-7 px-2 inline-flex items-center gap-1 text-[11px] rounded-[2px] border border-rose-500/40 text-rose-400 hover:bg-rose-500/10 mt-4"
                      >
                        <Trash2 className="w-3 h-3" />
                        Remove
                      </button>
                    </div>

                    {/* Items list */}
                    <div className="space-y-1.5">
                      <div className="text-[11px] font-semibold" style={{ color: 'var(--text-muted)' }}>
                        Items ({selectedTpl.items.length})
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {selectedTpl.items.map((itemId, idx) => {
                          const meta = ITEM_CATALOG.find((i) => i.id === itemId);
                          return (
                            <span
                              key={`${itemId}_${idx}`}
                              className="inline-flex items-center gap-1 text-[11px] font-mono px-2 py-0.5 rounded-[2px] border"
                              style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border-main)' }}
                            >
                              {meta?.label || itemId}
                              <button
                                type="button"
                                onClick={() =>
                                  patchTemplate(selectedTpl.id, {
                                    items: selectedTpl.items.filter((_, i) => i !== idx),
                                  })
                                }
                                className="text-rose-400 hover:text-rose-300 ml-0.5"
                                title="Remove item"
                              >
                                ×
                              </button>
                            </span>
                          );
                        })}
                        {selectedTpl.items.length === 0 && (
                          <span className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                            No items in this loadout.
                          </span>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 pt-1">
                        <select
                          value={newItemToAdd}
                          onChange={(e) => setNewItemToAdd(e.target.value)}
                          className={`${inputBaseCls} min-w-[180px]`}
                          style={inputBaseStyle}
                        >
                          {nonAmmoItems.map((i) => (
                            <option key={i.id} value={i.id}>
                              {i.label} ({i.group})
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          onClick={() =>
                            patchTemplate(selectedTpl.id, {
                              items: [...selectedTpl.items, newItemToAdd],
                            })
                          }
                          className="h-7 px-2.5 inline-flex items-center gap-1 text-[11px] rounded-[2px] border"
                          style={{ backgroundColor: 'var(--bg-panel)', borderColor: 'var(--border-main)' }}
                        >
                          <Plus className="w-3 h-3" /> Add Item
                        </button>
                      </div>
                    </div>

                    {/* Ammo list */}
                    <div className="space-y-1.5 pt-2 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
                      <div className="text-[11px] font-semibold" style={{ color: 'var(--text-muted)' }}>
                        Reserve Ammo ({selectedTpl.ammo.length})
                      </div>
                      <div className="space-y-1">
                        {selectedTpl.ammo.map((entry, idx) => (
                          <div key={`${entry.ammoType}_${idx}`} className="flex items-center gap-2 text-[11.5px]">
                            <span className="font-mono w-32">{entry.ammoType}</span>
                            <input
                              type="number"
                              min={0}
                              max={1000}
                              value={entry.amount}
                              onChange={(e) => {
                                const next = [...selectedTpl.ammo];
                                next[idx] = { ...entry, amount: Number(e.target.value) };
                                patchTemplate(selectedTpl.id, { ammo: next });
                              }}
                              className={`${inputBaseCls} w-20 tabular-nums`}
                              style={inputBaseStyle}
                            />
                            <button
                              type="button"
                              onClick={() =>
                                patchTemplate(selectedTpl.id, {
                                  ammo: selectedTpl.ammo.filter((_, i) => i !== idx),
                                })
                              }
                              className="text-rose-400 hover:text-rose-300 text-[11px]"
                            >
                              Remove
                            </button>
                          </div>
                        ))}
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 pt-1">
                        <select
                          value={newAmmoType}
                          onChange={(e) => setNewAmmoType(e.target.value)}
                          className={inputBaseCls}
                          style={inputBaseStyle}
                        >
                          {AMMO_TYPES.map((a) => (
                            <option key={a.id} value={a.id}>
                              {a.label}
                            </option>
                          ))}
                        </select>
                        <input
                          type="number"
                          min={0}
                          max={1000}
                          value={newAmmoAmount}
                          onChange={(e) => setNewAmmoAmount(Number(e.target.value))}
                          className={`${inputBaseCls} w-20 tabular-nums`}
                          style={inputBaseStyle}
                        />
                        <button
                          type="button"
                          onClick={() =>
                            patchTemplate(selectedTpl.id, {
                              ammo: [...selectedTpl.ammo, { ammoType: newAmmoType, amount: newAmmoAmount }],
                            })
                          }
                          className="h-7 px-2.5 inline-flex items-center gap-1 text-[11px] rounded-[2px] border"
                          style={{ backgroundColor: 'var(--bg-panel)', borderColor: 'var(--border-main)' }}
                        >
                          <Plus className="w-3 h-3" /> Add Ammo
                        </button>
                      </div>
                    </div>
                  </div>
                ) : null}
              </div>
            </section>

            {/* Low-Tier Items for Cleanup Ground */}
            <section
              className="rounded-[2px] border p-4 space-y-3"
              style={{ backgroundColor: 'var(--bg-panel)', borderColor: 'var(--border-subtle)' }}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-[12.5px] font-semibold">Low-Tier Cleanup Items ({lowTierItems.length})</div>
                  <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                    Items matched by Cleanup Ground when filter is set to &quot;Low-Tier Items&quot;.
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onChange({ lowTierItems: [...DEFAULT_LOW_TIER_ITEMS] });
                    onNotify('Restored default low-tier cleanup items.');
                  }}
                  className="h-7 px-2.5 text-[11px] rounded-[2px] border"
                  style={{
                    backgroundColor: 'var(--bg-card)',
                    borderColor: 'var(--border-main)',
                    color: 'var(--text-main)',
                  }}
                >
                  Restore Low-Tier Defaults
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {lowTierItems.map((itemId) => {
                  const meta = ITEM_CATALOG.find((i) => i.id === itemId);
                  return (
                    <span
                      key={itemId}
                      className="inline-flex items-center gap-1 text-[11px] font-mono px-2 py-0.5 rounded-[2px] border"
                      style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border-main)' }}
                    >
                      {meta?.label || itemId}
                      <button
                        type="button"
                        onClick={() =>
                          onChange({ lowTierItems: lowTierItems.filter((x) => x !== itemId) })
                        }
                        className="text-rose-400 hover:text-rose-300 ml-0.5"
                        title="Remove item"
                      >
                        ×
                      </button>
                    </span>
                  );
                })}
                {lowTierItems.length === 0 && (
                  <span className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                    No low-tier items configured.
                  </span>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                <select
                  value={newLowTierItem}
                  onChange={(e) => setNewLowTierItem(e.target.value)}
                  className={`${inputBaseCls} min-w-[180px]`}
                  style={inputBaseStyle}
                >
                  {nonAmmoItems.map((i) => (
                    <option key={i.id} value={i.id}>
                      {i.label} ({i.group})
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => {
                    if (lowTierItems.includes(newLowTierItem)) return;
                    onChange({ lowTierItems: [...lowTierItems, newLowTierItem] });
                  }}
                  className="h-7 px-2.5 inline-flex items-center gap-1 text-[11px] rounded-[2px] border"
                  style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-main)' }}
                >
                  <Plus className="w-3 h-3" /> Add Low-Tier Item
                </button>
              </div>
            </section>
          </div>
        )}

        {/* TAB: BUILD KIT */}
        {tab === 'build' && (
          <section
            className="rounded-[2px] border p-4 space-y-3"
            style={{ backgroundColor: 'var(--bg-panel)', borderColor: 'var(--border-subtle)' }}
          >
            <div className="flex items-center gap-2 text-[12.5px] font-semibold">
              <Package className="w-4 h-4" style={{ color: 'var(--accent)' }} />
              <span>Build Kit &amp; C# Output</span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6">
              <div>
                <ToggleRow
                  label="Include build.bat"
                  desc="Single Windows script with editable build &amp; auto-install settings right at the top."
                  checked={settings.includeInstallBat}
                  onChange={(v) => onChange({ includeInstallBat: v })}
                />
                <ToggleRow
                  label="Include build.ps1 (PowerShell)"
                  desc="Turn off to emit a standalone build.bat that runs dotnet build directly without build.ps1."
                  checked={settings.includePs1}
                  onChange={(v) => onChange({ includePs1: v })}
                />
                <ToggleRow
                  label="Include build.sh (Linux/macOS)"
                  desc="Shell build script for headless Linux hosts."
                  checked={settings.includeSh}
                  onChange={(v) => onChange({ includeSh: v })}
                />
                <ToggleRow
                  label="Include README.txt"
                  desc="Quick-start instructions and build.bat settings guide."
                  checked={settings.includeReadme}
                  onChange={(v) => onChange({ includeReadme: v })}
                />
                <ToggleRow
                  label="Include block-definitions.json"
                  desc="Include editable API mapping definitions inside the .zip."
                  checked={settings.includeMappingsJson}
                  onChange={(v) => onChange({ includeMappingsJson: v })}
                />
                <ToggleRow
                  label="Include project.json"
                  desc="Include the re-importable visual block save file."
                  checked={settings.includeProjectJson}
                  onChange={(v) => onChange({ includeProjectJson: v })}
                />
                <ToggleRow
                  label="Emit Comment blocks in C#"
                  desc="Write // comment lines from Comment blocks into generated .cs source."
                  checked={settings.includeCommentsInCs}
                  onChange={(v) => onChange({ includeCommentsInCs: v })}
                />
              </div>

              <div className="space-y-2">
                <div
                  className="text-[11px] font-semibold uppercase tracking-wide pt-1"
                  style={{ color: 'var(--accent)' }}
                >
                  Embedded build.bat defaults (also editable in build.bat)
                </div>
                <ToggleRow
                  label="Auto-install DLL to plugins folder"
                  desc="Copies compiled .dll into INSTALL_DIR (or default plugins folder). Turn off to compile DLL only into out\\."
                  checked={settings.batAutoInstall}
                  onChange={(v) => onChange({ batAutoInstall: v })}
                />
                <ToggleRow
                  label="Open output folder on success"
                  desc="Opens File Explorer highlighting the compiled or installed .dll."
                  checked={settings.batOpenFolder}
                  onChange={(v) => onChange({ batOpenFolder: v, openPluginsOnSuccess: v })}
                />

                <label className="block space-y-1 pt-1">
                  <div className="text-[12px] font-medium">Custom Install Folder (INSTALL_DIR)</div>
                  <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                    Leave blank to auto-use the default LabAPI plugins path.
                  </div>
                  <input
                    type="text"
                    value={settings.batInstallDir}
                    onChange={(e) => onChange({ batInstallDir: e.target.value })}
                    placeholder="%APPDATA%\SCP Secret Laboratory\LabAPI\plugins\global"
                    className={`${inputBaseCls} w-full font-mono`}
                    style={inputBaseStyle}
                  />
                </label>

                <div className="pt-1 flex items-center justify-between gap-3">
                  <div>
                    <div className="text-[12px] font-medium">Build Configuration</div>
                    <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                      Written to CONFIGURATION= inside build.bat
                    </div>
                  </div>
                  <select
                    value={settings.batConfig}
                    onChange={(e) =>
                      onChange({ batConfig: e.target.value as 'Release' | 'Debug' })
                    }
                    className={inputBaseCls}
                    style={inputBaseStyle}
                  >
                    <option value="Release">Release</option>
                    <option value="Debug">Debug</option>
                  </select>
                </div>
              </div>
            </div>
          </section>
        )}

        {/* TAB: LAYOUT */}
        {tab === 'layout' && (
          <section
            className="rounded-[2px] border p-4 space-y-4"
            style={{ backgroundColor: 'var(--bg-panel)', borderColor: 'var(--border-subtle)' }}
          >
            <div className="flex items-center gap-2 text-[12.5px] font-semibold">
              <LayoutPanelLeft className="w-4 h-4" style={{ color: 'var(--accent)' }} />
              <span>Workspace Layout &amp; Sizing</span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="space-y-1">
                <label className="text-[11px] font-medium" style={{ color: 'var(--text-muted)' }}>
                  Panel Order
                </label>
                <select
                  value={settings.layoutOrder}
                  onChange={(e) => onChange({ layoutOrder: e.target.value as LayoutOrder })}
                  className="w-full h-8 px-2 text-[11.5px] rounded-[2px] border"
                  style={inputBaseStyle}
                >
                  <option value="palette-canvas-code">Palette | Canvas | Code</option>
                  <option value="code-canvas-palette">Code | Canvas | Palette</option>
                  <option value="palette-code-canvas">Palette | Code | Canvas</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-medium" style={{ color: 'var(--text-muted)' }}>
                  Canvas Width
                </label>
                <select
                  value={settings.canvasMaxWidth}
                  onChange={(e) =>
                    onChange({ canvasMaxWidth: e.target.value as CanvasWidthPreset })
                  }
                  className="w-full h-8 px-2 text-[11.5px] rounded-[2px] border"
                  style={inputBaseStyle}
                >
                  <option value="compact">Compact (700px)</option>
                  <option value="standard">Standard (920px)</option>
                  <option value="wide">Wide (1220px)</option>
                  <option value="full">Full Width</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-medium" style={{ color: 'var(--text-muted)' }}>
                  Block Spacing &amp; Scale
                </label>
                <div className="grid grid-cols-2 gap-1.5">
                  <select
                    value={settings.blockSpacing}
                    onChange={(e) => onChange({ blockSpacing: e.target.value as BlockSpacing })}
                    className="h-8 px-2 text-[11.5px] rounded-[2px] border"
                    style={inputBaseStyle}
                  >
                    <option value="tight">Tight</option>
                    <option value="normal">Normal</option>
                    <option value="relaxed">Relaxed</option>
                  </select>
                  <select
                    value={settings.uiScale}
                    onChange={(e) => onChange({ uiScale: e.target.value as UiScale })}
                    className="h-8 px-2 text-[11.5px] rounded-[2px] border"
                    style={inputBaseStyle}
                  >
                    <option value="compact">Compact UI</option>
                    <option value="normal">Normal UI</option>
                    <option value="large">Large UI</option>
                  </select>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-3 pt-1">
              <label className="space-y-1">
                <div className="flex justify-between text-[11.5px]">
                  <span>Palette Sidebar Width</span>
                  <span className="font-mono tabular-nums">{settings.paletteWidth}px</span>
                </div>
                <input
                  type="range"
                  min={180}
                  max={380}
                  step={4}
                  value={settings.paletteWidth}
                  onChange={(e) => onChange({ paletteWidth: Number(e.target.value) })}
                  className="w-full accent-[var(--accent)]"
                />
              </label>

              <label className="space-y-1">
                <div className="flex justify-between text-[11.5px]">
                  <span>Code Inspector Width</span>
                  <span className="font-mono tabular-nums">{settings.inspectorWidth}px</span>
                </div>
                <input
                  type="range"
                  min={260}
                  max={680}
                  step={8}
                  value={settings.inspectorWidth}
                  onChange={(e) => onChange({ inspectorWidth: Number(e.target.value) })}
                  className="w-full accent-[var(--accent)]"
                />
              </label>

              <label className="space-y-1">
                <div className="flex justify-between text-[11.5px]">
                  <span>Palette Row Height</span>
                  <span className="font-mono tabular-nums">{settings.paletteRowHeight}px</span>
                </div>
                <input
                  type="range"
                  min={20}
                  max={32}
                  step={1}
                  value={settings.paletteRowHeight}
                  onChange={(e) => onChange({ paletteRowHeight: Number(e.target.value) })}
                  className="w-full accent-[var(--accent)]"
                />
              </label>

              <label className="space-y-1">
                <div className="flex justify-between text-[11.5px]">
                  <span>Code Font Size</span>
                  <span className="font-mono tabular-nums">{settings.codeFontSize}px</span>
                </div>
                <input
                  type="range"
                  min={10}
                  max={18}
                  step={1}
                  value={settings.codeFontSize}
                  onChange={(e) => onChange({ codeFontSize: Number(e.target.value) })}
                  className="w-full accent-[var(--accent)]"
                />
              </label>
            </div>

            <div
              className="grid grid-cols-1 md:grid-cols-3 gap-x-6 pt-1 border-t"
              style={{ borderColor: 'var(--border-subtle)' }}
            >
              <ToggleRow
                label="Show Palette panel"
                desc="Toggle left block browser"
                checked={settings.showPalette}
                onChange={(v) => onChange({ showPalette: v })}
              />
              <ToggleRow
                label="Show Code panel"
                desc="Toggle live C# / Checks / JSON"
                checked={settings.showInspector}
                onChange={(v) => onChange({ showInspector: v })}
              />
              <ToggleRow
                label="Start categories expanded"
                desc="Open all palette groups on load"
                checked={settings.categoriesStartExpanded}
                onChange={(v) => onChange({ categoriesStartExpanded: v })}
              />
            </div>
          </section>
        )}

        {/* TAB: THEME */}
        {tab === 'theme' && (
          <section
            className="rounded-[2px] border p-4 space-y-3"
            style={{ backgroundColor: 'var(--bg-panel)', borderColor: 'var(--border-subtle)' }}
          >
            <div className="flex items-center gap-2 text-[12.5px] font-semibold">
              <PaletteIcon className="w-4 h-4" style={{ color: 'var(--accent)' }} />
              <span>Theme &amp; Accent</span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {THEME_PRESETS.map((t) => {
                const active = settings.theme === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => onChange({ theme: t.id })}
                    className="text-left p-2.5 rounded-[2px] border transition-colors"
                    style={{
                      backgroundColor: t.vars['--bg-card'],
                      borderColor: active ? settings.accentColor : 'var(--border-main)',
                      color: t.vars['--text-main'],
                    }}
                  >
                    <div className="text-[11.5px] font-semibold">{t.label}</div>
                    <div className="text-[10.5px] mt-0.5" style={{ color: t.vars['--text-muted'] }}>
                      {t.desc}
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <span className="text-[11.5px] mr-1" style={{ color: 'var(--text-muted)' }}>
                Accent color:
              </span>
              {ACCENT_PRESETS.map((a) => (
                <button
                  key={a.hex}
                  type="button"
                  onClick={() => onChange({ accentColor: a.hex })}
                  className="h-6 px-2 rounded-[2px] border text-[11px] flex items-center gap-1.5"
                  style={{
                    backgroundColor: 'var(--bg-card)',
                    borderColor:
                      settings.accentColor.toLowerCase() === a.hex.toLowerCase()
                        ? a.hex
                        : 'var(--border-main)',
                  }}
                >
                  <span className="w-2.5 h-2.5 rounded-[1px]" style={{ backgroundColor: a.hex }} />
                  {a.name}
                </button>
              ))}
              <label className="flex items-center gap-1.5 text-[11px] ml-2">
                <span style={{ color: 'var(--text-muted)' }}>Custom</span>
                <input
                  type="color"
                  value={settings.accentColor}
                  onChange={(e) => onChange({ accentColor: e.target.value })}
                  className="w-7 h-6 bg-transparent border-0 cursor-pointer"
                />
              </label>
            </div>
          </section>
        )}
      </div>
    </div>
  );
};
