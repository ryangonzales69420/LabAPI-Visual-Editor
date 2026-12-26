import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  ChevronDown,
  ChevronRight,
  Copy,
  GripVertical,
  LayoutTemplate,
  Plus,
  SlidersHorizontal,
  Trash2,
} from 'lucide-react';
import {
  AMMO_TYPES,
  ATT_SLOT_KEY,
  CLEANUP_TYPES,
  COMMAND_PERMISSIONS,
  COMPARE_OPS,
  CONDITION_FLAGS,
  CUSTOM_KEYCARD_BASES,
  DECON_ACTIONS,
  DOOR_ACTIONS,
  DYNAMIC_PLACEHOLDERS,
  EFFECTS,
  FACILITY_EVENTS,
  FACILITY_ZONES,
  FF_MODES,
  FF_SCOPES,
  FF_TEAMS,
  FOR_EACH_SOURCES,
  FOR_EACH_TOKEN_DOCS,
  getItemKind,
  getWeaponAttachmentOptions,
  ITEM_CATALOG,
  ITEM_EVENTS,
  KEYBIND_KEYS,
  KEYCARD_CIRCLE_OPTIONS,
  KEYCARD_LEVELS,
  LIGHT_ACTIONS,
  OPERAND_SOURCES,
  PALETTE_MAP,
  PLAYER_EVENTS,
  PLAYER_FLAGS,
  ROLES,
  ROUND_EVENTS,
  sanitizeWeaponAttachmentPatch,
  SPECIAL_ITEM_EVENTS,
  SPECIAL_ITEMS,
  STAT_OPS,
  STAT_TYPES,
  TAG_FIELDS,
  TARGET_GROUPS,
  TELEPORT_DESTINATIONS,
  WARHEAD_ACTIONS,
  WAVE_FILTERS,
  WAVE_MODES,
  WAVE_TYPES,
  WEAPON_ATTACHMENTS,
  type AttachmentSlot,
} from '../data/catalog';
import type {
  BlockCategory,
  BlockNode,
  CompareOp,
  ConditionBranch,
  Diagnostic,
  IfCondMode,
  LoadoutTemplate,
  OperandSource,
  StringSegment,
} from '../types/blocks';
import {
  checkCassieMessage,
  getLoopTokensForContext,
  replaceCassieToken,
  type LoopContext,
} from '../utils/cassieWords';
import {
  renderRichTextPreview,
  RICH_TEXT_PRESETS,
  wrapSelectionWithTag,
} from '../utils/richText';
import type { ProjectVarsInfo } from '../utils/state';

export interface DragPayload {
  kind: 'palette' | 'move';
  paletteType?: BlockNode['type'];
  blockId?: string;
}

interface BlockCardProps {
  node: BlockNode;
  index: number;
  siblingCount: number;
  isRoot: boolean;
  isSelected: boolean;
  selectedId?: string | null;
  diagnosticsByBlock: Record<string, Diagnostic[]>;
  dragPayload: DragPayload | null;
  loadoutTemplates?: LoadoutTemplate[];
  projectVars?: ProjectVarsInfo;
  loopContext?: LoopContext;
  onSelect: (id: string) => void;
  onUpdateValues: (id: string, patch: Record<string, string | number | boolean>) => void;
  onUpdateSegments?: (id: string, segments: StringSegment[]) => void;
  onToggleAdvancedText?: (id: string, enabled: boolean) => void;
  onOpenDisplayKitStudio?: (id: string) => void;
  onToggleCollapse: (id: string) => void;
  onMove: (id: string, dir: 'up' | 'down') => void;
  onDuplicate: (id: string) => void;
  onDelete: (id: string) => void;
  onAddElseIf: (id: string) => void;
  onUpdateElseIf: (blockId: string, branchId: string, patch: Partial<ConditionBranch>) => void;
  onRemoveElseIf: (blockId: string, branchId: string) => void;
  onDragStartMove: (id: string) => void;
  onDragEnd: () => void;
  onDropIntoSlot: (targetId: string, slot: 'body' | 'else' | string, insertIndex?: number) => void;
  onDropRelative: (anchorId: string, position: 'before' | 'after') => void;
}

const CATEGORY_SURFACE: Record<BlockCategory, { rail: string; label: string }> = {
  start: { rail: 'border-l-[#c28a2e]', label: 'text-[#b57c1f]' },
  ui: { rail: 'border-l-[#0284c7]', label: 'text-[#0284c7]' },
  items: { rail: 'border-l-[#4a7a96]', label: 'text-[#4a7a96]' },
  customItems: { rail: 'border-l-[#8b5a8e]', label: 'text-[#8b5a8e]' },
  customRoles: { rail: 'border-l-[#8f7848]', label: 'text-[#8f7848]' },
  players: { rail: 'border-l-[#536c99]', label: 'text-[#536c99]' },
  world: { rail: 'border-l-[#6d629c]', label: 'text-[#6d629c]' },
  logic: { rail: 'border-l-[#447c74]', label: 'text-[#447c74]' },
  variables: { rail: 'border-l-[#995766]', label: 'text-[#995766]' },
  advanced: { rail: 'border-l-[#64748b]', label: 'text-[#64748b]' },
};

const inputCls =
  'h-6 px-1.5 text-[11.5px] bg-[var(--bg-input)] border border-[var(--border-main)] rounded-[2px] text-[var(--text-main)] focus:outline-none focus:border-[var(--accent)]';
const selectCls =
  'h-6 px-1.5 text-[11.5px] bg-[var(--bg-input)] border border-[var(--border-main)] rounded-[2px] text-[var(--text-main)] focus:outline-none focus:border-[var(--accent)]';
const labelCls = 'text-[11px] text-[var(--text-muted)]';

const GroupedItemSelect: React.FC<{
  value: string;
  onChange: (val: string) => void;
  className?: string;
}> = ({ value, onChange, className }) => {
  const groups = useMemo(() => {
    const map = new Map<string, typeof ITEM_CATALOG>();
    ITEM_CATALOG.forEach((it) => {
      const list = map.get(it.group) || [];
      list.push(it);
      map.set(it.group, list);
    });
    return Array.from(map.entries());
  }, []);
  return (
    <select value={value} onChange={(e) => onChange(e.target.value)} className={className || selectCls}>
      {groups.map(([group, entries]) => (
        <optgroup key={group} label={group}>
          {entries.map((it) => (
            <option key={it.id} value={it.id}>{it.label}</option>
          ))}
        </optgroup>
      ))}
    </select>
  );
};

const DrawerSection: React.FC<{
  label: string;
  summary?: string;
  defaultOpen?: boolean;
  children: React.ReactNode;
}> = ({ label, summary, defaultOpen = false, children }) => {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="w-full border border-[var(--border-subtle)] rounded-[2px] bg-[var(--bg-nested)]/60">
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setOpen((prev) => !prev);
        }}
        className="w-full px-2 py-1 flex items-center gap-1.5 text-[10.5px] text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-[var(--bg-hover)]/50"
      >
        {open ? <ChevronDown className="w-3 h-3 shrink-0" /> : <ChevronRight className="w-3 h-3 shrink-0" />}
        <span className="font-semibold">{label}</span>
        {summary && !open && <span className="text-[10px] opacity-80 truncate ml-1">{summary}</span>}
      </button>
      {open && (
        <div className="px-2 py-1.5 border-t border-[var(--border-subtle)] flex flex-wrap items-center gap-2 text-[11px]">
          {children}
        </div>
      )}
    </div>
  );
};

// Unified text input with right-side "Advanced" button expanding inline IF/ELSE segments
const SmartTextInput: React.FC<{
  value: string;
  placeholder?: string;
  segments?: StringSegment[];
  advanced?: boolean;
  richText?: boolean;
  showAdvanced?: boolean;
  projectVars?: ProjectVarsInfo;
  loopContext?: LoopContext;
  onChangeValue: (val: string) => void;
  onToggleAdvanced?: (enabled: boolean) => void;
  onChangeSegments?: (segments: StringSegment[]) => void;
}> = ({
  value,
  placeholder,
  segments = [],
  advanced = false,
  richText = true,
  showAdvanced = true,
  projectVars,
  loopContext,
  onChangeValue,
  onToggleAdvanced,
  onChangeSegments,
}) => {
  const [activeTarget, setActiveTarget] = useState<{ id: string; field: 'text' | 'thenText' | 'elseText' } | null>(null);
  const [showPreview, setShowPreview] = useState(false);
  const [showTags, setShowTags] = useState(false);
  const [showVars, setShowVars] = useState(false);
  const mainInputRef = useRef<HTMLInputElement | null>(null);
  const activeLoopTokens = useMemo(
    () => (loopContext ? getLoopTokensForContext(loopContext) : []),
    [loopContext],
  );
  const addText = () =>
    onChangeSegments?.([...segments, { id: `seg_${Date.now()}_${Math.random()}`, kind: 'text', text: '' }]);
  const addIfElse = () =>
    onChangeSegments?.([
      ...segments,
      {
        id: `seg_${Date.now()}_${Math.random()}`,
        kind: 'ifElse',
        leftType: 'scpsLeft',
        leftValue: '0',
        op: '>',
        rightType: 'literal',
        rightValue: '0',
        thenText: 'SCPs remain',
        elseText: 'no SCPs left',
      },
    ]);
  const updateSeg = (id: string, patch: Partial<StringSegment>) =>
    onChangeSegments?.(segments.map((s) => (s.id === id ? { ...s, ...patch } : s)));
  const removeSeg = (id: string) => onChangeSegments?.(segments.filter((s) => s.id !== id));
  const insertPlaceholder = (token: string) => {
    if (!advanced) {
      const el = mainInputRef.current;
      const start = el?.selectionStart ?? value.length;
      const end = el?.selectionEnd ?? value.length;
      const next = value.slice(0, start) + token + value.slice(end);
      onChangeValue(next);
      requestAnimationFrame(() => {
        if (mainInputRef.current) {
          mainInputRef.current.focus();
          mainInputRef.current.setSelectionRange(start + token.length, start + token.length);
        }
      });
      return;
    }
    if (activeTarget) {
      const targetSeg = segments.find((s) => s.id === activeTarget.id);
      if (targetSeg) {
        const cur = String(targetSeg[activeTarget.field] || '');
        updateSeg(targetSeg.id, { [activeTarget.field]: cur + token });
        return;
      }
    }
    const lastText = [...segments].reverse().find((s) => s.kind === 'text');
    if (lastText) {
      updateSeg(lastText.id, { text: (lastText.text || '') + token });
    } else {
      onChangeSegments?.([...segments, { id: `seg_${Date.now()}_${Math.random()}`, kind: 'text', text: token }]);
    }
  };
  const applyRichTag = (open: string, close: string) => {
    if (advanced) {
      insertPlaceholder(`${open}${close}`);
      return;
    }
    const el = mainInputRef.current;
    const res = wrapSelectionWithTag(
      value,
      el?.selectionStart ?? value.length,
      el?.selectionEnd ?? value.length,
      open,
      close,
    );
    onChangeValue(res.value);
    requestAnimationFrame(() => {
      if (mainInputRef.current) {
        mainInputRef.current.focus();
        mainInputRef.current.setSelectionRange(res.selectionStart, res.selectionEnd);
      }
    });
  };
  const previewSource = advanced
    ? segments
        .map((s) => (s.kind === 'ifElse' ? s.thenText || '' : s.text || ''))
        .join('')
    : value;

  return (
    <div className="space-y-1.5 w-full">
      <div className="flex items-center gap-1">
        <input
          ref={mainInputRef}
          type="text"
          value={value}
          disabled={advanced}
          placeholder={placeholder}
          onChange={(e) => onChangeValue(e.target.value)}
          className={`${inputCls} flex-1 min-w-[160px] ${advanced ? 'opacity-45' : ''}`}
        />
        {richText && (
          <>
            <button
              type="button"
              onClick={() => setShowTags((v) => !v)}
              className={`inline-flex items-center h-6 px-1.5 text-[10px] rounded-[2px] border shrink-0 font-mono ${
                showTags
                  ? 'bg-sky-500/15 border-sky-500/60 text-sky-400'
                  : 'bg-[var(--bg-card)] border-[var(--border-main)] text-[var(--text-muted)] hover:bg-[var(--bg-hover)]'
              }`}
              title="Toggle RichText tag toolbar"
            >
              &lt;B&gt;
            </button>
            <button
              type="button"
              onClick={() => setShowPreview((v) => !v)}
              className={`inline-flex items-center h-6 px-1.5 text-[10px] rounded-[2px] border shrink-0 ${
                showPreview
                  ? 'bg-emerald-500/15 border-emerald-500/60 text-emerald-400'
                  : 'bg-[var(--bg-card)] border-[var(--border-main)] text-[var(--text-muted)] hover:bg-[var(--bg-hover)]'
              }`}
              title="Toggle live RichText preview with sample placeholders"
            >
              Preview
            </button>
          </>
        )}
        <button
          type="button"
          onClick={() => setShowVars((v) => !v)}
          className={`inline-flex items-center h-6 px-1.5 text-[10px] rounded-[2px] border shrink-0 font-mono ${
            showVars
              ? 'bg-violet-500/15 border-violet-500/60 text-violet-400'
              : 'bg-[var(--bg-card)] border-[var(--border-main)] text-[var(--text-muted)] hover:bg-[var(--bg-hover)]'
          }`}
          title="Insert variables, loop tokens, or placeholders"
        >
          &#123;&#125;
        </button>
        {showAdvanced && (
          <button
            type="button"
            onClick={() => {
              if (!advanced && segments.length === 0) {
                onChangeSegments?.([{ id: `seg_${Date.now()}`, kind: 'text', text: value }]);
              }
              onToggleAdvanced?.(!advanced);
            }}
            className={`inline-flex items-center gap-1 h-6 px-2 text-[10.5px] rounded-[2px] border shrink-0 ${
              advanced
                ? 'bg-amber-500/15 border-[var(--accent)] text-[var(--accent)]'
                : 'bg-[var(--bg-card)] border-[var(--border-main)] text-[var(--text-muted)] hover:bg-[var(--bg-hover)]'
            }`}
            title="Toggle inline IF/ELSE text segments"
          >
            <SlidersHorizontal className="w-2.5 h-2.5" />
            Advanced
          </button>
        )}
      </div>
      {showVars && (
        <div className="p-1.5 bg-[var(--bg-nested)] border border-[var(--border-subtle)] rounded-[2px] space-y-1.5">
          {activeLoopTokens.length > 0 && (
            <div className="flex flex-wrap items-center gap-1">
              <span className="text-[9.5px] uppercase tracking-wide font-semibold text-amber-400 mr-0.5">Loop:</span>
              {activeLoopTokens.map((lt) => (
                <button
                  key={lt.token}
                  type="button"
                  onClick={() => insertPlaceholder(lt.token)}
                  className="h-5 px-1.5 text-[9.5px] font-mono rounded-[2px] border border-amber-500/40 bg-amber-500/10 hover:bg-amber-500/20 text-amber-300"
                  title={`${lt.token} — ${lt.meaning}`}
                >
                  {lt.token}
                </button>
              ))}
            </div>
          )}
          {projectVars && (projectVars.numVars.length > 0 || projectVars.strVars.length > 0) && (
            <div className="flex flex-wrap items-center gap-1">
              <span className="text-[9.5px] uppercase tracking-wide text-[var(--text-muted)] mr-0.5">Vars:</span>
              {projectVars.numVars.map((vn) => (
                <button
                  key={`nv_${vn}`}
                  type="button"
                  onClick={() => insertPlaceholder(`[var:${vn}]`)}
                  className="h-5 px-1.5 text-[9.5px] font-mono rounded-[2px] border border-emerald-500/40 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400"
                  title={`Insert number variable [var:${vn}] (also supports [${vn}])`}
                >
                  [var:{vn}]
                </button>
              ))}
              {projectVars.strVars.map((vs) => (
                <button
                  key={`sv_${vs}`}
                  type="button"
                  onClick={() => insertPlaceholder(`[str:${vs}]`)}
                  className="h-5 px-1.5 text-[9.5px] font-mono rounded-[2px] border border-violet-500/40 bg-violet-500/10 hover:bg-violet-500/20 text-violet-300"
                  title={`Insert text variable [str:${vs}] (also supports [${vs}])`}
                >
                  [str:{vs}]
                </button>
              ))}
            </div>
          )}
          <div className="flex flex-wrap items-center gap-1">
            <span className="text-[9.5px] uppercase tracking-wide text-[var(--text-muted)] mr-0.5">Built-in:</span>
            {DYNAMIC_PLACEHOLDERS.map((tok) => (
              <button
                key={tok}
                type="button"
                onClick={() => insertPlaceholder(tok)}
                className="h-5 px-1.5 text-[9.5px] font-mono rounded-[2px] border border-[var(--border-main)] bg-[var(--bg-card)] hover:bg-[var(--bg-hover)] hover:border-sky-500/60 text-[#0284c7]"
                title={`Insert ${tok}`}
              >
                {tok}
              </button>
            ))}
          </div>
        </div>
      )}
      {richText && showTags && (
        <div className="flex flex-wrap gap-1 p-1.5 bg-[var(--bg-nested)] border border-[var(--border-subtle)] rounded-[2px]">
          {RICH_TEXT_PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              title={p.title}
              onClick={() => applyRichTag(p.open, p.close)}
              className={`h-5 px-1.5 text-[9.5px] rounded-[2px] border ${
                p.tmpOnly
                  ? 'border-amber-500/30 bg-amber-500/10 text-amber-300 hover:bg-amber-500/20'
                  : 'border-[var(--border-main)] bg-[var(--bg-card)] text-[var(--text-main)] hover:bg-[var(--bg-hover)] hover:border-[#38bdf8]/60'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>
      )}
      {richText && showPreview && (
        <div className="px-2 py-1.5 rounded-[2px] bg-[#090d16] border border-[var(--border-subtle)] text-[12px] text-white leading-snug break-words">
          {previewSource ? renderRichTextPreview(previewSource, { samplePlaceholders: true }) : <span className="text-[var(--text-muted)] italic">Empty text</span>}
        </div>
      )}
      {advanced && (
        <div className="p-2 bg-[var(--bg-nested)] border border-[var(--border-subtle)] rounded-[2px] space-y-1.5">
          {segments.map((seg, i) => (
            <div key={seg.id} className="flex flex-wrap items-center gap-1 text-[10.5px] bg-[var(--bg-card)] border border-[var(--border-subtle)] p-1 rounded-[2px]">
              <span className="text-[var(--text-muted)] w-11 shrink-0 font-mono">#{i + 1}</span>
              {seg.kind === 'text' ? (
                <input
                  type="text"
                  value={seg.text || ''}
                  placeholder="Text..."
                  onFocus={() => setActiveTarget({ id: seg.id, field: 'text' })}
                  onChange={(e) => updateSeg(seg.id, { text: e.target.value })}
                  className={`${inputCls} flex-1 min-w-[140px]`}
                />
              ) : (
                <div className="flex-1 flex flex-wrap items-center gap-1">
                  <span className="text-[#447c74] font-semibold">IF</span>
                  <select
                    value={seg.leftType || 'scpsLeft'}
                    onChange={(e) => updateSeg(seg.id, { leftType: e.target.value as OperandSource })}
                    className={selectCls}
                  >
                    {OPERAND_SOURCES.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
                  </select>
                  {seg.leftType === 'variable' && (
                    <input
                      type="text"
                      value={seg.leftValue || ''}
                      onChange={(e) => updateSeg(seg.id, { leftValue: e.target.value })}
                      placeholder="var"
                      className={`${inputCls} w-16`}
                    />
                  )}
                  <select
                    value={seg.op || '>'}
                    onChange={(e) => updateSeg(seg.id, { op: e.target.value as CompareOp })}
                    className={selectCls}
                  >
                    {COMPARE_OPS.map((o) => <option key={o} value={o}>{o}</option>)}
                  </select>
                  <select
                    value={seg.rightType || 'literal'}
                    onChange={(e) => updateSeg(seg.id, { rightType: e.target.value as OperandSource })}
                    className={selectCls}
                  >
                    {OPERAND_SOURCES.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
                  </select>
                  {(seg.rightType === 'literal' || seg.rightType === 'variable') && (
                    <input
                      type="text"
                      value={seg.rightValue || ''}
                      onChange={(e) => updateSeg(seg.id, { rightValue: e.target.value })}
                      className={`${inputCls} w-14`}
                    />
                  )}
                  <span className="text-[var(--syn-string)]">THEN</span>
                  <input
                    type="text"
                    value={seg.thenText || ''}
                    onFocus={() => setActiveTarget({ id: seg.id, field: 'thenText' })}
                    onChange={(e) => updateSeg(seg.id, { thenText: e.target.value })}
                    className={`${inputCls} flex-1 min-w-[150px]`}
                  />
                  <span className="text-[var(--syn-keyword)]">ELSE</span>
                  <input
                    type="text"
                    value={seg.elseText || ''}
                    onFocus={() => setActiveTarget({ id: seg.id, field: 'elseText' })}
                    onChange={(e) => updateSeg(seg.id, { elseText: e.target.value })}
                    className={`${inputCls} flex-1 min-w-[150px]`}
                  />
                </div>
              )}
              <button
                type="button"
                aria-label={`Delete segment ${i + 1}`}
                onClick={() => removeSeg(seg.id)}
                className="text-[var(--text-muted)] hover:text-[#f87171] p-0.5"
              >
                <Trash2 className="w-3 h-3" />
              </button>
            </div>
          ))}
          <div className="flex flex-wrap items-center gap-1 pt-0.5">
            <button type="button" onClick={addText} className="inline-flex items-center gap-1 h-5 px-1.5 text-[10px] rounded-[2px] border border-[var(--border-main)] bg-[var(--bg-card)] hover:bg-[var(--bg-hover)] text-[var(--text-main)]">
              <Plus className="w-2.5 h-2.5" /> Text
            </button>
            <button type="button" onClick={addIfElse} className="inline-flex items-center gap-1 h-5 px-1.5 text-[10px] rounded-[2px] border border-[#5c9189]/50 bg-[#5c9189]/15 hover:bg-[#5c9189]/25 text-[#447c74]">
              <Plus className="w-2.5 h-2.5" /> IF / ELSE Segment
            </button>
          </div>
          <div className="pt-1 border-t border-[var(--border-subtle)] space-y-1">
            <div className="text-[9.5px] uppercase tracking-wide text-[var(--text-muted)]">Insert placeholder</div>
            <div className="flex flex-wrap gap-1">
              {DYNAMIC_PLACEHOLDERS.map((tok) => (
                <button
                  key={tok}
                  type="button"
                  onClick={() => insertPlaceholder(tok)}
                  className="h-5 px-1.5 text-[10px] font-mono rounded-[2px] border border-[var(--border-main)] bg-[var(--bg-card)] hover:bg-[var(--bg-hover)] hover:border-sky-500/60 text-[#0284c7]"
                  title={`Insert ${tok}`}
                >
                  {tok}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

const OperandRow: React.FC<{
  leftType: OperandSource;
  leftValue: string;
  op: CompareOp;
  rightType: OperandSource;
  rightValue: string;
  onChange: (patch: { leftType?: OperandSource; leftValue?: string; op?: CompareOp; rightType?: OperandSource; rightValue?: string }) => void;
}> = ({ leftType, leftValue, op, rightType, rightValue, onChange }) => (
  <div className="flex flex-wrap items-center gap-1">
    <select value={leftType} onChange={(e) => onChange({ leftType: e.target.value as OperandSource })} className={selectCls}>
      {OPERAND_SOURCES.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
    </select>
    {(leftType === 'variable' || leftType === 'literal') && (
      <input type="text" value={leftValue} onChange={(e) => onChange({ leftValue: e.target.value })} placeholder={leftType === 'variable' ? 'var' : '0'} className={`${inputCls} w-16`} />
    )}
    <select value={op} onChange={(e) => onChange({ op: e.target.value as CompareOp })} className={selectCls}>
      {COMPARE_OPS.map((o) => <option key={o} value={o}>{o}</option>)}
    </select>
    <select value={rightType} onChange={(e) => onChange({ rightType: e.target.value as OperandSource })} className={selectCls}>
      {OPERAND_SOURCES.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
    </select>
    {(rightType === 'variable' || rightType === 'literal') && (
      <input type="text" value={rightValue} onChange={(e) => onChange({ rightValue: e.target.value })} placeholder={rightType === 'variable' ? 'var' : '0'} className={`${inputCls} w-16`} />
    )}
  </div>
);

const FirearmFields: React.FC<{
  weaponId: string;
  v: Record<string, string | number | boolean>;
  set: (patch: Record<string, string | number | boolean>) => void;
}> = ({ weaponId, v, set }) => {
  const rules = WEAPON_ATTACHMENTS[weaponId];
  return (
    <div className="w-full mt-1 p-2 bg-[var(--bg-nested)] border border-[var(--border-subtle)] rounded-[2px] space-y-1.5 text-[11px]">
      <div className="flex flex-wrap items-center gap-2">
        <span className={labelCls}>Mag</span>
        <input type="number" min={0} max={500} value={Number(v.ammo ?? 15)} onChange={(e) => set({ ammo: Number(e.target.value) })} className={`${inputCls} w-14`} title="Initial rounds loaded in magazine (clamped to real max mag)" />
        <span className={labelCls}>Mag Cap</span>
        <input type="number" min={0} max={500} value={Number(v.maxMagAmmo ?? 0)} onChange={(e) => set({ maxMagAmmo: Math.max(0, Math.min(500, Number(e.target.value) || 0)) })} className={`${inputCls} w-14`} title="0 = vanilla max. Values below vanilla clamp magazine capacity; cannot raise above attachment max." />
        <span className={labelCls}>Reserve</span>
        <input type="number" min={0} max={2000} value={Number(v.reserveAmmo ?? 30)} onChange={(e) => set({ reserveAmmo: Math.max(0, Math.min(2000, Number(e.target.value) || 0)) })} className={`${inputCls} w-16`} />
        <span className={labelCls}>Dmg ×</span>
        <input type="number" step="0.1" min={0} max={20} value={Number(v.damageMult ?? 1)} onChange={(e) => set({ damageMult: Number(e.target.value) })} className={`${inputCls} w-14`} />
        <label className="inline-flex items-center gap-1 text-[var(--text-main)]">
          <input type="checkbox" checked={Boolean(v.infiniteAmmo)} onChange={(e) => set({ infiniteAmmo: e.target.checked })} />
          Bottomless mag
        </label>
      </div>
      <div className="flex flex-wrap items-center gap-2 pt-0.5 border-t border-[var(--border-subtle)]">
        <span className="w-full text-[10px] text-[#0284c7]">
          Mag Cap can only lower capacity below the weapon&apos;s attachment max (SCP:SL computes MaxAmmo read-only). Attachments apply before initial mag ammo.
        </span>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <span className={labelCls}>Attachments</span>
        <select value={String(v.attMode || 'keep')} onChange={(e) => set({ attMode: e.target.value })} className={selectCls}>
          <option value="keep">Keep default</option>
          <option value="slots">Pick slots</option>
          <option value="code">Raw code (uint)</option>
        </select>
        {v.attMode === 'code' && (
          <input type="text" value={String(v.attCode || '')} onChange={(e) => set({ attCode: e.target.value })} placeholder="uint code" className={`${inputCls} w-28 font-mono`} />
        )}
      </div>
      {v.attMode === 'slots' && (
        <div className="flex flex-wrap items-center gap-1.5">
          {rules?.note && <span className="text-[10.5px] text-[var(--text-muted)] w-full">{rules.note}</span>}
          {(['sight', 'barrel', 'mag', 'side', 'stock'] as AttachmentSlot[]).map((slot) => {
            const opts = getWeaponAttachmentOptions(weaponId, slot);
            const key = ATT_SLOT_KEY[slot];
            if (opts.length <= 1) return null;
            return (
              <select key={slot} value={String(v[key] || '')} onChange={(e) => set({ [key]: e.target.value })} className={selectCls}>
                {opts.map((o) => <option key={o.id || slot} value={o.id}>{o.label}</option>)}
              </select>
            );
          })}
        </div>
      )}
    </div>
  );
};

const IfConditionControls: React.FC<{
  condMode: IfCondMode;
  negate?: boolean;
  leftType: OperandSource;
  leftValue: string;
  op: CompareOp;
  rightType: OperandSource;
  rightValue: string;
  role?: string;
  team?: string;
  customClassId?: string;
  flag?: string;
  item?: string;
  customItemId?: string;
  effect?: string;
  groupName?: string;
  onChange: (patch: Partial<ConditionBranch>) => void;
}> = ({
  condMode,
  negate,
  leftType,
  leftValue,
  op,
  rightType,
  rightValue,
  role,
  team,
  customClassId,
  flag,
  item,
  customItemId,
  effect,
  groupName,
  onChange,
}) => (
  <>
    <button
      type="button"
      onClick={() => onChange({ negate: !negate })}
      className={`h-6 px-1.5 text-[10px] font-semibold rounded-[2px] border ${
        negate
          ? 'bg-rose-500/20 border-rose-500/60 text-rose-400'
          : 'bg-[var(--bg-card)] border-[var(--border-main)] text-[var(--text-muted)] hover:bg-[var(--bg-hover)]'
      }`}
      title="Negate this condition (NOT)"
    >
      NOT
    </button>
    <select value={condMode} onChange={(e) => onChange({ condMode: e.target.value as IfCondMode })} className={selectCls}>
      <option value="compare">Compare values</option>
      <option value="playerRole">Player role is</option>
      <option value="playerTeam">Player team is</option>
      <option value="playerCustomRole">Player custom role is</option>
      <option value="playerFlag">Player flag is</option>
      <option value="itemHeld">Holding item</option>
      <option value="customItemHeld">Holding custom item ID</option>
      <option value="effectActive">Effect is active</option>
      <option value="inPlayerGroup">Player is in group</option>
      <option value="roundActive">Round is active</option>
      <option value="warheadActive">Warhead countdown active</option>
      <option value="deconActive">LCZ decontamination active</option>
    </select>
    {condMode === 'compare' && (
      <OperandRow
        leftType={leftType}
        leftValue={leftValue}
        op={op}
        rightType={rightType}
        rightValue={rightValue}
        onChange={(patch) => onChange(patch)}
      />
    )}
    {condMode === 'playerRole' && (
      <select value={role || 'ClassD'} onChange={(e) => onChange({ role: e.target.value })} className={selectCls}>
        {ROLES.map((r) => <option key={r.id} value={r.id}>{r.label}</option>)}
      </select>
    )}
    {condMode === 'playerTeam' && (
      <select value={team || 'FoundationForces'} onChange={(e) => onChange({ team: e.target.value })} className={selectCls}>
        {FF_TEAMS.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
      </select>
    )}
    {condMode === 'playerCustomRole' && (
      <input type="text" value={customClassId || ''} onChange={(e) => onChange({ customClassId: e.target.value })} placeholder="role_id" className={`${inputCls} w-28 font-mono`} />
    )}
    {condMode === 'playerFlag' && (
      <select value={flag || 'IsHuman'} onChange={(e) => onChange({ flag: e.target.value })} className={selectCls}>
        {CONDITION_FLAGS.map((f) => <option key={f.id} value={f.id}>{f.label}</option>)}
      </select>
    )}
    {condMode === 'itemHeld' && (
      <GroupedItemSelect value={item || 'KeycardO5'} onChange={(next) => onChange({ item: next })} />
    )}
    {condMode === 'customItemHeld' && (
      <input type="text" value={customItemId || ''} onChange={(e) => onChange({ customItemId: e.target.value })} placeholder="custom_id" className={`${inputCls} w-28 font-mono`} />
    )}
    {condMode === 'effectActive' && (
      <select value={effect || 'MovementBoost'} onChange={(e) => onChange({ effect: e.target.value })} className={selectCls}>
        {EFFECTS.map((ef) => <option key={ef} value={ef}>{ef}</option>)}
      </select>
    )}
    {condMode === 'inPlayerGroup' && (
      <input type="text" value={groupName || 'temp1'} onChange={(e) => onChange({ groupName: e.target.value })} placeholder="temp1" className={`${inputCls} w-28 font-mono`} />
    )}
  </>
);

const KeycardFields: React.FC<{
  v: Record<string, string | number | boolean>;
  set: (patch: Record<string, string | number | boolean>) => void;
}> = ({ v, set }) => (
  <div className="w-full mt-1 p-2 bg-[var(--bg-nested)] border border-[var(--border-subtle)] rounded-[2px] flex flex-wrap items-center gap-1.5 text-[11px]">
    <input type="text" value={String(v.cardName || '')} onChange={(e) => set({ cardName: e.target.value })} placeholder="Inventory name" className={`${inputCls} w-28`} />
    <input type="text" value={String(v.overlayLabel || '')} onChange={(e) => set({ overlayLabel: e.target.value })} placeholder="Label" className={`${inputCls} w-24`} />
    <input type="text" value={String(v.holderName || '')} onChange={(e) => set({ holderName: e.target.value })} placeholder="Holder" className={`${inputCls} w-24`} />
    <input type="text" value={String(v.serialNumber || '')} onChange={(e) => set({ serialNumber: e.target.value })} placeholder="Serial" className={`${inputCls} w-16`} />
    <span className={labelCls}>Border</span>
    <input type="color" value={String(v.cardColor || '#3b82f6')} onChange={(e) => set({ cardColor: e.target.value })} className="w-6 h-5 bg-transparent border border-[#333] cursor-pointer" />
    <span className={labelCls}>Label</span>
    <input type="color" value={String(v.labelColor || '#ffffff')} onChange={(e) => set({ labelColor: e.target.value })} className="w-6 h-5 bg-transparent border border-[#333] cursor-pointer" />
    <span className={labelCls}>Dots</span>
    <input type="color" value={String(v.permColor || '#fde047')} onChange={(e) => set({ permColor: e.target.value })} className="w-6 h-5 bg-transparent border border-[#333] cursor-pointer" />
    <span className={labelCls}>C/A/Ad</span>
    {(['containment', 'armory', 'admin'] as const).map((k) => (
      <select key={k} value={String(v[k] || '0')} onChange={(e) => set({ [k]: e.target.value })} className={selectCls}>
        {KEYCARD_LEVELS.map((l) => <option key={l.id} value={l.id}>{l.id}</option>)}
      </select>
    ))}
    <select value={String(v.circleIndex || '1')} onChange={(e) => set({ circleIndex: e.target.value })} className={selectCls} title="Circle index">
      {KEYCARD_CIRCLE_OPTIONS.map((c) => <option key={c.id} value={c.id}>Ring {c.label}</option>)}
    </select>
  </div>
);

export const BlockCard: React.FC<BlockCardProps> = (props) => {
  const {
    node,
    index,
    siblingCount,
    isRoot,
    isSelected,
    diagnosticsByBlock,
    dragPayload,
    loadoutTemplates = [],
    projectVars,
    loopContext,
    onSelect,
    onUpdateValues,
    onUpdateSegments,
    onToggleAdvancedText,
    onOpenDisplayKitStudio,
    onToggleCollapse,
    onMove,
    onDuplicate,
    onDelete,
    onAddElseIf,
    onUpdateElseIf,
    onRemoveElseIf,
    onDragStartMove,
    onDragEnd,
    onDropIntoSlot,
    onDropRelative,
  } = props;

  const [dropState, setDropState] = useState<'none' | 'before' | 'after' | 'body' | string>('none');
  const def = PALETTE_MAP[node.type];
  if (!def) return null;

  const surface = CATEGORY_SURFACE[def.category];
  const v = node.values;
  const set = (patch: Record<string, string | number | boolean>) => onUpdateValues(node.id, patch);
  const renderTargetSelect = (fallback = 'eventPlayer', targetKey = 'target', groupKey = 'targetGroup', classKey = 'targetCustomClass') => {
    const val = String(v[targetKey] || fallback);
    return (
      <>
        <select value={val} onChange={(e) => set({ [targetKey]: e.target.value })} className={selectCls}>
          {TARGET_GROUPS.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
        </select>
        {val === 'group' && (
          <input
            type="text"
            value={String(v[groupKey] || '')}
            onChange={(e) => set({ [groupKey]: e.target.value })}
            placeholder="group (e.g. temp1)"
            className={`${inputCls} w-28 font-mono`}
          />
        )}
        {val === 'customClass' && (
          <input
            type="text"
            value={String(v[classKey] || '')}
            onChange={(e) => set({ [classKey]: e.target.value })}
            placeholder="role_id"
            className={`${inputCls} w-28 font-mono`}
          />
        )}
      </>
    );
  };
  const blockDiags = diagnosticsByBlock[node.id] || [];
  const hasError = blockDiags.some((d) => d.severity === 'error');
  const hasWarn = blockDiags.some((d) => d.severity === 'warning');

  const isContainer =
    def.isHat ||
    ['ctlIf', 'ctlIfElseChain', 'ctlIfRole', 'ctlIfFlag', 'ctlIfItemHeld', 'ctlIfEffectActive', 'ctlRandomChance', 'ctlRandomSplit', 'ctlForEach', 'ctlLoop', 'ctlWait'].includes(node.type);

  const showElse =
    Boolean(v.useElse) &&
    ['ctlIf', 'ctlIfElseChain', 'ctlIfRole', 'ctlIfFlag', 'ctlIfItemHeld', 'ctlIfEffectActive', 'ctlRandomChance'].includes(node.type);

  const renderControls = () => {
    switch (node.type) {
      case 'evPlayerLifecycle': {
        const ev = String(v.event || 'join');
        return (
          <>
            <select value={ev} onChange={(e) => set({ event: e.target.value })} className={selectCls}>
              {PLAYER_EVENTS.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
            </select>
            {ev.startsWith('customRole') && (
              <input type="text" value={String(v.customRoleId || '')} onChange={(e) => set({ customRoleId: e.target.value })} placeholder="any role ID" className={`${inputCls} w-28`} />
            )}
          </>
        );
      }
      case 'evRoundLifecycle':
        return (
          <select value={String(v.event || 'start')} onChange={(e) => set({ event: e.target.value })} className={selectCls}>
            {ROUND_EVENTS.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
          </select>
        );
      case 'evFacilityEvent': {
        const ev = String(v.event || 'warheadStarted');
        const isWaveEv = ev === 'waveRespawning' || ev === 'waveRespawned';
        return (
          <div className="w-full flex flex-wrap items-center gap-1.5">
            <select value={ev} onChange={(e) => set({ event: e.target.value })} className={selectCls}>
              {FACILITY_EVENTS.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
            </select>
            {isWaveEv && (
              <>
                <span className={labelCls}>when</span>
                <select value={String(v.waveFilter || 'any')} onChange={(e) => set({ waveFilter: e.target.value })} className={selectCls}>
                  {WAVE_FILTERS.map((w) => <option key={w.id} value={w.id}>{w.label}</option>)}
                </select>
              </>
            )}
            {ev === 'waveRespawning' && (
              <label className="inline-flex items-center gap-1 text-[11px] text-[var(--text-main)] cursor-pointer ml-1">
                <input type="checkbox" checked={Boolean(v.cancelWave)} onChange={(e) => set({ cancelWave: e.target.checked })} />
                Cancel normal wave (replace it)
              </label>
            )}
          </div>
        );
      }
      case 'evItemClass':
        return (
          <>
            <select value={String(v.matchMode || 'item')} onChange={(e) => set({ matchMode: e.target.value })} className={selectCls}>
              <option value="item">Standard Item</option>
              <option value="custom">Custom Item ID</option>
            </select>
            {v.matchMode === 'custom' ? (
              <input type="text" value={String(v.customId || '')} onChange={(e) => set({ customId: e.target.value })} placeholder="custom_id" className={`${inputCls} w-28`} />
            ) : (
              <GroupedItemSelect value={String(v.item || 'Medkit')} onChange={(item) => set({ item })} />
            )}
            <select value={String(v.action || 'used')} onChange={(e) => set({ action: e.target.value })} className={selectCls}>
              {ITEM_EVENTS.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
            </select>
            {v.action === 'hit' && (
              <span className="w-full text-[10.5px] text-[#0284c7]">
                Event Player = Victim · use &apos;Attacker / Shooter (Hit Event)&apos; target for shooter
              </span>
            )}
          </>
        );
      case 'evCustomFirearmHit':
        return (
          <div className="w-full space-y-1.5">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className={labelCls}>custom_id</span>
              <input
                type="text"
                value={String(v.customId || '')}
                onChange={(e) => set({ customId: e.target.value })}
                placeholder="poison_e11"
                className={`${inputCls} w-32 font-mono`}
              />
              <span className={labelCls}>damage</span>
              <select
                value={String(v.damageMode || 'keep')}
                onChange={(e) => set({ damageMode: e.target.value })}
                className={selectCls}
              >
                <option value="keep">Keep normal</option>
                <option value="cancel">Block / Cancel hit</option>
                <option value="multiply">Multiply damage ×</option>
                <option value="set">Set exact damage</option>
              </select>
              {(v.damageMode === 'multiply' || v.damageMode === 'set') && (
                <input
                  type="number"
                  step={v.damageMode === 'multiply' ? '0.1' : '1'}
                  min={0}
                  max={1000}
                  value={Number(v.damageValue ?? (v.damageMode === 'multiply' ? 1 : 10))}
                  onChange={(e) => set({ damageValue: Math.max(0, Number(e.target.value) || 0) })}
                  className={`${inputCls} w-16`}
                />
              )}
            </div>
            <span className="block text-[10.5px] text-[#0284c7]">
              Triggers when a player is shot by a custom firearm matching this ID (ignores DOT ticks). Event Player = Victim · use &apos;Attacker / Shooter (Hit Event)&apos; target for shooter.
            </span>
          </div>
        );
      case 'evKeybind': {
        const hasCustomOpt = Boolean(v.hint) || Boolean(v.allowSpectators) || v.preventInGui === false;
        const optSummary = [
          v.preventInGui !== false ? 'Block GUI' : 'Allow GUI',
          v.allowSpectators ? 'Specs OK' : 'Alive only',
          v.hint ? 'Has hint' : '',
        ].filter(Boolean).join(' · ');
        return (
          <div className="w-full space-y-1.5">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className={labelCls}>ID</span>
              <input type="number" min={1} max={9999} value={Number(v.settingId ?? 101)} onChange={(e) => set({ settingId: Number(e.target.value) || 101 })} className={`${inputCls} w-16 font-mono`} title="Unique Server-Specific Setting ID" />
              <span className={labelCls}>Label</span>
              <input type="text" value={String(v.label || '')} onChange={(e) => set({ label: e.target.value })} placeholder="Keybind label" className={`${inputCls} w-36`} />
              <span className={labelCls}>Key</span>
              <select value={String(v.keyCode || 'K')} onChange={(e) => set({ keyCode: e.target.value })} className={selectCls}>
                {KEYBIND_KEYS.map((k) => <option key={k.id} value={k.id}>{k.id === 'None' ? k.label : `KeyCode.${k.label}`}</option>)}
              </select>
            </div>
            <DrawerSection label="Options" summary={optSummary} defaultOpen={hasCustomOpt}>
              <input type="text" value={String(v.hint || '')} onChange={(e) => set({ hint: e.target.value })} placeholder="Optional hint description" className={`${inputCls} w-48`} />
              <label className="inline-flex items-center gap-1 cursor-pointer text-[var(--text-main)]">
                <input type="checkbox" checked={v.preventInGui !== false} onChange={(e) => set({ preventInGui: e.target.checked })} />
                Block in GUI
              </label>
              <label className="inline-flex items-center gap-1 cursor-pointer text-[var(--text-main)]">
                <input type="checkbox" checked={Boolean(v.allowSpectators)} onChange={(e) => set({ allowSpectators: e.target.checked })} />
                Allow spectators
              </label>
            </DrawerSection>
            <span className="block px-2 py-1 rounded-[2px] border border-amber-500/40 bg-amber-500/10 text-[10px] text-amber-300">
              SCP:SL 15.0 caveat: The new game UI has the Server-Specific settings tab greyed out, so players cannot bind or change server keybindings in-game.
            </span>
          </div>
        );
      }
      case 'evSpecialItem':
        return (
          <div className="w-full flex flex-wrap items-center gap-1.5">
            <select value={String(v.item || 'MicroHID')} onChange={(e) => set({ item: e.target.value })} className={selectCls}>
              {SPECIAL_ITEMS.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
            </select>
            <select value={String(v.action || 'fired')} onChange={(e) => set({ action: e.target.value })} className={selectCls}>
              {SPECIAL_ITEM_EVENTS.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
            </select>
            {v.action === 'hit' && (
              <span className="w-full text-[10px] text-[#0284c7]">
                Event Player = Victim · use Attacker target for the player wielding the item.
              </span>
            )}
          </div>
        );
      case 'evCommand': {
        const allowRA = v.allowRemoteAdmin !== false;
        const allowCC = v.allowClientConsole !== false;
        const allowSC = v.allowServerConsole !== false;
        const runInSummary = [allowRA ? 'RA' : '', allowCC ? 'Console' : '', allowSC ? 'Server' : ''].filter(Boolean).join(' · ') || 'None';
        return (
          <div className="w-full space-y-1.5">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className={labelCls}>cmd</span>
              <input type="text" value={String(v.commandName || '')} onChange={(e) => set({ commandName: e.target.value })} placeholder="command" className={`${inputCls} w-24 font-mono`} />
              <span className={labelCls}>reply</span>
              <input type="text" value={String(v.reply || '')} onChange={(e) => set({ reply: e.target.value })} placeholder="Reply text" className={`${inputCls} w-36`} />
              <span className={labelCls}>perm</span>
              <select value={String(v.permission || '')} onChange={(e) => set({ permission: e.target.value })} className={selectCls} title="Required PlayerPermissions (Server Console always allowed)">
                {COMMAND_PERMISSIONS.map((p) => <option key={p.id || 'none'} value={p.id}>{p.label}</option>)}
              </select>
            </div>
            <DrawerSection label="Run in" summary={runInSummary} defaultOpen={!allowRA || !allowCC || !allowSC}>
              <label className="inline-flex items-center gap-1 cursor-pointer text-[var(--text-main)]">
                <input type="checkbox" checked={allowRA} onChange={(e) => set({ allowRemoteAdmin: e.target.checked })} />
                Remote Admin
              </label>
              <label className="inline-flex items-center gap-1 cursor-pointer text-[var(--text-main)]">
                <input type="checkbox" checked={allowCC} onChange={(e) => set({ allowClientConsole: e.target.checked })} />
                Player Console (.)
              </label>
              <label className="inline-flex items-center gap-1 cursor-pointer text-[var(--text-main)]">
                <input type="checkbox" checked={allowSC} onChange={(e) => set({ allowServerConsole: e.target.checked })} />
                Server Console
              </label>
            </DrawerSection>
          </div>
        );
      }

      // UI / DisplayKit
      case 'actBroadcast': {
        const activeLoopTokens = loopContext ? getLoopTokensForContext(loopContext) : [];
        return (
          <div className="w-full space-y-1.5">
            <div className="flex flex-wrap items-center gap-1.5">
              <select value={String(v.style || 'big')} onChange={(e) => set({ style: e.target.value })} className={selectCls}>
                <option value="big">Top (Broadcast)</option>
                <option value="small">Bottom (Hint)</option>
                <option value="console">Console</option>
              </select>
              <span className={labelCls}>for</span>
              <input type="number" min={1} max={60} value={Number(v.duration ?? 5)} onChange={(e) => set({ duration: Number(e.target.value) })} className={`${inputCls} w-12`} />
              <span className={labelCls}>s to</span>
              {renderTargetSelect('eventPlayer')}
            </div>
            <SmartTextInput
              value={String(v.message || '')}
              placeholder="Message text... (use {} to insert variables or placeholders)"
              segments={node.segments}
              advanced={Boolean(node.advancedText)}
              projectVars={projectVars}
              loopContext={loopContext}
              onChangeValue={(message) => set({ message })}
              onToggleAdvanced={(en) => onToggleAdvancedText?.(node.id, en)}
              onChangeSegments={(segs) => onUpdateSegments?.(node.id, segs)}
            />
            {activeLoopTokens.length > 0 && !node.advancedText && (
              <div className="flex flex-wrap items-center gap-1 text-[10px]">
                <span className="text-amber-400 font-semibold">Loop tokens:</span>
                {activeLoopTokens.map((lt) => (
                  <button
                    key={lt.token}
                    type="button"
                    onClick={() => set({ message: `${String(v.message || '')}${lt.token}` })}
                    className="h-4.5 px-1.5 font-mono rounded-[2px] border border-amber-500/40 bg-amber-500/10 hover:bg-amber-500/20 text-amber-300"
                    title={lt.meaning}
                  >
                    {lt.token} <span className="opacity-70 font-sans">({lt.meaning})</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        );
      }
      case 'actDisplayKit': {
        const action = String(v.action || 'show');
        const elCount = (node.displayElements || []).filter((e) => e.enabled).length;
        return (
          <div className="w-full space-y-1">
            <div className="flex flex-wrap items-center gap-1.5 w-full">
              <select value={action} onChange={(e) => set({ action: e.target.value })} className={selectCls}>
                <option value="show">Show</option>
                <option value="edit">Edit</option>
                <option value="hide">Hide</option>
              </select>
              <input type="text" value={String(v.canvasName || 'welcome_canvas')} onChange={(e) => set({ canvasName: e.target.value })} placeholder="canvas_id" className={`${inputCls} w-32 font-mono`} />
              <span className={labelCls}>for</span>
              {renderTargetSelect('wholeServer')}
              {(action === 'show' || action === 'edit') && (
                <>
                  <span className={labelCls}>auto-hide</span>
                  <input type="number" min={0} max={300} value={Number(v.duration ?? 0)} onChange={(e) => set({ duration: Number(e.target.value) })} className={`${inputCls} w-12`} />
                  <span className={labelCls}>s (0=stay)</span>
                </>
              )}
              {action !== 'hide' && (
                <button
                  type="button"
                  onClick={() => onOpenDisplayKitStudio?.(node.id)}
                  className="inline-flex items-center gap-1.5 h-6 px-2.5 text-[11px] font-medium rounded-[2px] bg-sky-500/15 border border-sky-500/45 text-[#0284c7] hover:bg-sky-500/25 ml-auto"
                >
                  <LayoutTemplate className="w-3 h-3" />
                  Open DisplayKit Studio ({elCount})
                </button>
              )}
            </div>
            <span className="block text-[10px] text-[var(--text-muted)]">
              LabAPI 15.0 · Snapshot only (placeholders update only on Show/Edit).
            </span>
          </div>
        );
      }

      // Items
      case 'actGiveItem': {
        const item = String(v.item || 'GunCOM18');
        const kind = getItemKind(item);
        return (
          <>
            <GroupedItemSelect
              value={item}
              onChange={(next) => set({ item: next, ...sanitizeWeaponAttachmentPatch(next, v) })}
            />
            <span className={labelCls}>to</span>
            {renderTargetSelect('eventPlayer')}
            {kind === 'firearm' && <FirearmFields weaponId={item} v={v} set={set} />}
            {kind === 'charge' && (
              <div className="flex items-center gap-1.5">
                <span className={labelCls}>Charge %</span>
                <input type="number" min={0} max={100} value={Number(v.charge ?? 100)} onChange={(e) => set({ charge: Number(e.target.value) })} className={`${inputCls} w-14`} />
              </div>
            )}
            {kind === 'jailbird' && (
              <div className="flex flex-wrap items-center gap-2 text-[11px] text-[var(--text-main)]">
                <label className="inline-flex items-center gap-1">
                  <input type="checkbox" checked={Boolean(v.disableCharge)} onChange={(e) => set({ disableCharge: e.target.checked })} />
                  No charge
                </label>
                <label className="inline-flex items-center gap-1">
                  <input type="checkbox" checked={Boolean(v.infiniteDurability)} onChange={(e) => set({ infiniteDurability: e.target.checked })} />
                  Infinite durability
                </label>
              </div>
            )}
            {kind === 'customKeycard' && <KeycardFields v={v} set={set} />}
          </>
        );
      }
      case 'actClearInventory':
        return (
          <>
            {renderTargetSelect('eventPlayer')}
            <label className="inline-flex items-center gap-1 text-[11px] text-[var(--text-main)]">
              <input type="checkbox" checked={Boolean(v.clearAmmo)} onChange={(e) => set({ clearAmmo: e.target.checked })} />
              Clear ammo too
            </label>
          </>
        );
      case 'actRemoveItem':
        return (
          <>
            <GroupedItemSelect value={String(v.item || 'Coin')} onChange={(item) => set({ item })} />
            <span className={labelCls}>from</span>
            {renderTargetSelect('eventPlayer')}
            <label className="inline-flex items-center gap-1 text-[11px] text-[var(--text-main)]">
              <input type="checkbox" checked={Boolean(v.removeAll)} onChange={(e) => set({ removeAll: e.target.checked })} />
              All copies
            </label>
          </>
        );
      case 'actDetain':
        return (
          <>
            <select value={String(v.mode || 'detain')} onChange={(e) => set({ mode: e.target.value })} className={selectCls}>
              <option value="detain">Detain (Cuff)</option>
              <option value="undetain">Undetain (Uncuff)</option>
            </select>
            {renderTargetSelect('eventPlayer')}
          </>
        );
      case 'actAmmo':
        return (
          <>
            <select value={String(v.mode || 'add')} onChange={(e) => set({ mode: e.target.value })} className={selectCls}>
              <option value="set">Set</option>
              <option value="add">Add</option>
              <option value="remove">Remove</option>
            </select>
            <input type="number" min={0} max={1000} value={Number(v.amount ?? 60)} onChange={(e) => set({ amount: Number(e.target.value) })} className={`${inputCls} w-16`} />
            <select value={String(v.ammoType || 'Ammo9x19')} onChange={(e) => set({ ammoType: e.target.value })} className={selectCls}>
              {AMMO_TYPES.map((a) => <option key={a.id} value={a.id}>{a.label}</option>)}
            </select>
            <span className={labelCls}>for</span>
            {renderTargetSelect('eventPlayer')}
          </>
        );

      // Custom Items
      case 'actGiveCustomItem': {
        const isKeycard = v.mode === 'keycard';
        const item = String(v.item || 'GunCOM18');
        const kind = getItemKind(item);
        const glowOn = Boolean(v.glowEnabled);
        const glowSummary = glowOn
          ? `${String(v.glowColor || '#38bdf8')} · ${Number(v.glowIntensity ?? 3)}px · ${v.glowMode === 'interval' ? `every ${Number(v.glowRefreshRate ?? 3)}s` : 'event-based'}`
          : 'Off';
        return (
          <div className="w-full space-y-1.5">
            <div className="flex flex-wrap items-center gap-1.5">
              <select value={String(v.mode || 'item')} onChange={(e) => set({ mode: e.target.value })} className={selectCls}>
                <option value="item">Item ID</option>
                <option value="keycard">Custom Keycard</option>
              </select>
              <input type="text" value={String(v.customId || '')} onChange={(e) => set({ customId: e.target.value })} placeholder="custom_id" className={`${inputCls} w-28 font-mono`} />
              {isKeycard ? (
                <select value={String(v.baseItem || 'KeycardCustomSite02')} onChange={(e) => set({ baseItem: e.target.value })} className={selectCls}>
                  {CUSTOM_KEYCARD_BASES.map((b) => <option key={b.id} value={b.id}>{b.label}</option>)}
                </select>
              ) : (
                <GroupedItemSelect value={item} onChange={(next) => set({ item: next, ...sanitizeWeaponAttachmentPatch(next, v) })} />
              )}
              <span className={labelCls}>to</span>
              {renderTargetSelect('eventPlayer')}
            </div>
            <DrawerSection label="Glow Outline" summary={glowSummary} defaultOpen={glowOn}>
              <label className="inline-flex items-center gap-1 text-[var(--text-main)] cursor-pointer">
                <input type="checkbox" checked={glowOn} onChange={(e) => set({ glowEnabled: e.target.checked })} />
                Enabled
              </label>
              {glowOn && (
                <>
                  <input type="color" value={String(v.glowColor || '#38bdf8')} onChange={(e) => set({ glowColor: e.target.value })} className="w-6 h-5 bg-transparent border border-[#333] cursor-pointer" aria-label="Glow color" />
                  <span className={labelCls}>Thickness</span>
                  <input type="number" step="0.5" min={0.5} max={10} value={Number(v.glowIntensity ?? 3)} onChange={(e) => set({ glowIntensity: Number(e.target.value) })} className={`${inputCls} w-12`} title="Outline thickness" />
                  <select value={String(v.glowMode || 'event')} onChange={(e) => set({ glowMode: e.target.value })} className={selectCls} title="Outline sync strategy">
                    <option value="event">Event-based (no loop)</option>
                    <option value="interval">Periodic refresh</option>
                  </select>
                  {v.glowMode === 'interval' && (
                    <>
                      <span className={labelCls}>Every</span>
                      <input type="number" step="0.5" min={0.5} max={30} value={Number(v.glowRefreshRate ?? 3)} onChange={(e) => set({ glowRefreshRate: Number(e.target.value) })} className={`${inputCls} w-12`} title="Refresh interval in seconds" />
                      <span className={labelCls}>s</span>
                    </>
                  )}
                  <span className="w-full text-[10px] text-[#0284c7]">
                    {v.glowMode === 'interval'
                      ? 'Applies only when changed + per-pickup refresh at your interval while on the ground.'
                      : 'Applies once per pickup only when needed (no polling loop; coalesced sync on player join).'}
                  </span>
                </>
              )}
            </DrawerSection>
            {isKeycard ? (
              <KeycardFields v={v} set={set} />
            ) : kind === 'firearm' ? (
              <FirearmFields weaponId={item} v={v} set={set} />
            ) : kind === 'charge' ? (
              <div className="flex items-center gap-1.5">
                <span className={labelCls}>Charge %</span>
                <input type="number" min={0} max={100} value={Number(v.charge ?? 100)} onChange={(e) => set({ charge: Number(e.target.value) })} className={`${inputCls} w-14`} />
              </div>
            ) : kind === 'jailbird' ? (
              <div className="flex flex-wrap items-center gap-2 text-[11px] text-[var(--text-main)]">
                <label className="inline-flex items-center gap-1">
                  <input type="checkbox" checked={Boolean(v.disableCharge)} onChange={(e) => set({ disableCharge: e.target.checked })} />
                  No charge
                </label>
                <label className="inline-flex items-center gap-1">
                  <input type="checkbox" checked={Boolean(v.infiniteDurability)} onChange={(e) => set({ infiniteDurability: e.target.checked })} />
                  Infinite durability
                </label>
              </div>
            ) : null}
          </div>
        );
      }
      case 'actSetItemGlow':
        return (
          <div className="w-full space-y-1.5">
            <div className="flex flex-wrap items-center gap-1.5">
              <input type="text" value={String(v.customId || '')} onChange={(e) => set({ customId: e.target.value })} placeholder="custom_id" className={`${inputCls} w-28 font-mono`} />
              <label className="inline-flex items-center gap-1 text-[11px] text-[var(--text-main)]">
                <input type="checkbox" checked={Boolean(v.enabled)} onChange={(e) => set({ enabled: e.target.checked })} />
                Enabled
              </label>
              <input type="color" value={String(v.glowColor || '#38bdf8')} onChange={(e) => set({ glowColor: e.target.value })} className="w-6 h-5 bg-transparent border border-[#333] cursor-pointer" aria-label="Glow color" />
              <span className={labelCls}>Thickness</span>
              <input type="number" step="0.5" min={0.5} max={10} value={Number(v.glowIntensity ?? 2.5)} onChange={(e) => set({ glowIntensity: Number(e.target.value) })} className={`${inputCls} w-12`} />
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <span className={labelCls}>Sync</span>
              <select value={String(v.glowMode || 'event')} onChange={(e) => set({ glowMode: e.target.value })} className={selectCls} title="Outline sync strategy">
                <option value="event">Event-based (no loop)</option>
                <option value="interval">Periodic refresh</option>
              </select>
              {v.glowMode === 'interval' && (
                <>
                  <span className={labelCls}>Every</span>
                  <input type="number" step="0.5" min={0.5} max={30} value={Number(v.glowRefreshRate ?? 3)} onChange={(e) => set({ glowRefreshRate: Number(e.target.value) })} className={`${inputCls} w-12`} title="Refresh interval in seconds" />
                  <span className={labelCls}>s</span>
                </>
              )}
              <span className="w-full text-[10px] text-[#0284c7]">
                {v.glowMode === 'interval'
                  ? 'Applies only when changed + per-pickup refresh at your interval while on the ground.'
                  : 'Applies once per pickup only when needed (no polling loop; coalesced sync on player join).'}
              </span>
            </div>
          </div>
        );

      // Custom Roles
      case 'actAssignCustomClass': {
        const hasNonDefaultOpt =
          Boolean(v.dontRespawn) ||
          !v.clearInventory ||
          !v.clearAmmo ||
          v.clearOnDeath === false ||
          v.clearOnRoleChange === false;
        const optSummary = [
          v.dontRespawn ? 'Keep pos/role' : '',
          v.clearInventory ? 'Clear inv' : 'Keep inv',
          v.clearAmmo ? 'Clear ammo' : 'Keep ammo',
          v.clearOnDeath === false ? 'Stay on death' : 'Auto-clear death',
          v.clearOnRoleChange === false ? 'Stay on role chg' : 'Auto-clear role chg',
        ].filter(Boolean).join(' · ');
        return (
          <div className="w-full space-y-1.5 text-[11px]">
            <div className="flex flex-wrap items-center gap-1.5">
              {renderTargetSelect('eventPlayer')}
              <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                <span className={labelCls}>ID</span>
                <input type="text" value={String(v.classId || '')} onChange={(e) => set({ classId: e.target.value })} placeholder="role_id" className={`${inputCls} w-32 font-mono`} />
              </span>
              <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                <span className={labelCls}>Name</span>
                <input type="text" value={String(v.displayName || '')} onChange={(e) => set({ displayName: e.target.value })} placeholder="Display Name" className={`${inputCls} w-32`} />
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                <span className={labelCls}>Base</span>
                <select value={String(v.role || 'FacilityGuard')} onChange={(e) => set({ role: e.target.value })} className={selectCls}>
                  {ROLES.map((r) => <option key={r.id} value={r.id}>{r.label}</option>)}
                </select>
              </span>
              <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                <span className={labelCls}>Spawn</span>
                <select value={String(v.spawnDest || 'keep')} onChange={(e) => set({ spawnDest: e.target.value })} className={selectCls}>
                  <option value="keep">Keep role spawn</option>
                  {TELEPORT_DESTINATIONS.filter((d) => d.id !== 'custom' && d.id !== 'eventPlayer').map((d) => (
                    <option key={d.id} value={d.id}>{d.label}</option>
                  ))}
                </select>
              </span>
              <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                <span className={labelCls}>Loadout</span>
                <select value={String(v.invTemplate || 'o5Agent')} onChange={(e) => set({ invTemplate: e.target.value })} className={selectCls}>
                  <option value="none">Keep role default</option>
                  <option value="empty">Empty inventory</option>
                  {loadoutTemplates.map((tpl) => <option key={tpl.id} value={tpl.id}>{tpl.label}</option>)}
                </select>
              </span>
            </div>
            <DrawerSection label="Options" summary={optSummary} defaultOpen={hasNonDefaultOpt}>
              <label className="inline-flex items-center gap-1 text-[var(--text-main)] whitespace-nowrap">
                <input type="checkbox" checked={Boolean(v.dontRespawn)} onChange={(e) => set({ dontRespawn: e.target.checked })} />
                Keep current pos/role
              </label>
              <label className="inline-flex items-center gap-1 text-[var(--text-main)] whitespace-nowrap">
                <input type="checkbox" checked={Boolean(v.clearInventory)} onChange={(e) => set({ clearInventory: e.target.checked })} />
                Clear inv
              </label>
              <label className="inline-flex items-center gap-1 text-[var(--text-main)] whitespace-nowrap">
                <input type="checkbox" checked={Boolean(v.clearAmmo)} onChange={(e) => set({ clearAmmo: e.target.checked })} />
                Clear ammo
              </label>
              <label className="inline-flex items-center gap-1 text-[var(--text-main)] whitespace-nowrap">
                <input type="checkbox" checked={v.clearOnDeath !== false} onChange={(e) => set({ clearOnDeath: e.target.checked })} />
                Auto-clear on death
              </label>
              <label className="inline-flex items-center gap-1 text-[var(--text-main)] whitespace-nowrap">
                <input type="checkbox" checked={v.clearOnRoleChange !== false} onChange={(e) => set({ clearOnRoleChange: e.target.checked })} />
                Auto-clear on role change
              </label>
              <span className="w-full text-[10px] text-[var(--text-muted)]">
                Tip: Use &ldquo;Set Tag / Badge&rdquo; for CustomInfo, &ldquo;Modify Stat&rdquo; for HP/AHP, and &ldquo;Set Player Scale&rdquo; for size.
              </span>
            </DrawerSection>
          </div>
        );
      }
      case 'actClearCustomClass':
        return (
          <>
            {renderTargetSelect('eventPlayer')}
            <label className="inline-flex items-center gap-1 text-[11px] text-[var(--text-main)]">
              <input type="checkbox" checked={Boolean(v.clearInfo)} onChange={(e) => set({ clearInfo: e.target.checked })} />
              Clear CustomInfo
            </label>
          </>
        );

      // Players
      case 'actChangeRole':
        return (
          <>
            {renderTargetSelect('eventPlayer')}
            <span className={labelCls}>to</span>
            <select value={String(v.role || 'NtfCaptain')} onChange={(e) => set({ role: e.target.value })} className={selectCls}>
              {ROLES.map((r) => <option key={r.id} value={r.id}>{r.label}</option>)}
            </select>
          </>
        );
      case 'actModifyStat': {
        const rawOp = String(v.op || 'set');
        const isLegacyHealHurt = rawOp === 'heal' || rawOp === 'hurt';
        const op = rawOp === 'heal' ? 'add' : rawOp === 'hurt' ? 'remove' : rawOp;
        const stat = isLegacyHealHurt ? 'health' : String(v.stat || 'health');
        const needsReason = stat === 'health' && op === 'remove';
        return (
          <div className="w-full space-y-1.5">
            <div className="flex flex-wrap items-center gap-1.5">
              <select value={op} onChange={(e) => set({ op: e.target.value, stat })} className={selectCls}>
                {STAT_OPS.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
              </select>
              <select value={stat} onChange={(e) => set({ stat: e.target.value, op })} className={selectCls}>
                {STAT_TYPES.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
              </select>
              <input type="number" step="any" value={Number(v.amount ?? 100)} onChange={(e) => set({ amount: Number(e.target.value) })} className={`${inputCls} w-16`} />
              <span className={labelCls}>for</span>
              {renderTargetSelect('eventPlayer')}
            </div>
            {needsReason && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className={labelCls}>Reason</span>
                <input type="text" value={String(v.reason || '')} onChange={(e) => set({ reason: e.target.value })} placeholder="Damage reason (optional)" className={`${inputCls} flex-1 min-w-[160px]`} />
              </div>
            )}
          </div>
        );
      }
      case 'actKill':
        return (
          <>
            {renderTargetSelect('eventPlayer')}
            <input type="text" value={String(v.reason || '')} onChange={(e) => set({ reason: e.target.value })} placeholder="Death reason" className={`${inputCls} w-48`} />
          </>
        );
      case 'actModifyEffect': {
        const action = String(v.action || 'add');
        return (
          <div className="w-full space-y-1.5">
            <div className="flex flex-wrap items-center gap-1.5">
              <select value={action} onChange={(e) => set({ action: e.target.value })} className={selectCls}>
                <option value="add">Add</option>
                <option value="remove">Remove</option>
                <option value="clear">Clear All</option>
              </select>
              {action !== 'clear' && (
                <select value={String(v.effect || 'MovementBoost')} onChange={(e) => set({ effect: e.target.value })} className={selectCls}>
                  {EFFECTS.map((ef) => <option key={ef} value={ef}>{ef}</option>)}
                </select>
              )}
              <span className={labelCls}>for</span>
              {renderTargetSelect('eventPlayer')}
            </div>
            {action === 'add' && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className={labelCls}>Intensity</span>
                <input type="number" min={0} max={255} value={Number(v.intensity ?? 20)} onChange={(e) => set({ intensity: Number(e.target.value) })} className={`${inputCls} w-14`} />
                <span className={labelCls}>Duration</span>
                <input type="number" step="0.5" min={0.1} value={Number(v.duration ?? 10)} onChange={(e) => set({ duration: Number(e.target.value) })} className={`${inputCls} w-14`} />
                <span className={labelCls}>s</span>
              </div>
            )}
          </div>
        );
      }
      case 'actPlayerFlag':
        return (
          <>
            <select value={String(v.state || 'enable')} onChange={(e) => set({ state: e.target.value })} className={selectCls}>
              <option value="enable">Enable</option>
              <option value="disable">Disable</option>
              <option value="toggle">Toggle</option>
            </select>
            <select value={String(v.flag || 'IsGodModeEnabled')} onChange={(e) => set({ flag: e.target.value })} className={selectCls}>
              {PLAYER_FLAGS.map((f) => <option key={f.id} value={f.id}>{f.label}</option>)}
            </select>
            {renderTargetSelect('eventPlayer')}
          </>
        );
      case 'actTeleport':
        return (
          <div className="w-full space-y-1.5">
            <div className="flex flex-wrap items-center gap-1.5">
              {renderTargetSelect('eventPlayer')}
              <span className={labelCls}>to</span>
              <select value={String(v.dest || 'Tower')} onChange={(e) => set({ dest: e.target.value })} className={selectCls}>
                {TELEPORT_DESTINATIONS.map((d) => <option key={d.id} value={d.id}>{d.label}</option>)}
              </select>
            </div>
            {v.dest === 'Coords' && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className={labelCls}>X</span>
                <input type="number" value={Number(v.x ?? 0)} onChange={(e) => set({ x: Number(e.target.value) })} className={`${inputCls} w-16`} placeholder="X" />
                <span className={labelCls}>Y</span>
                <input type="number" value={Number(v.y ?? 1000)} onChange={(e) => set({ y: Number(e.target.value) })} className={`${inputCls} w-16`} placeholder="Y" />
                <span className={labelCls}>Z</span>
                <input type="number" value={Number(v.z ?? 0)} onChange={(e) => set({ z: Number(e.target.value) })} className={`${inputCls} w-16`} placeholder="Z" />
              </div>
            )}
          </div>
        );
      case 'actSetScale':
        return (
          <>
            {renderTargetSelect('eventPlayer')}
            {(['x', 'y', 'z'] as const).map((axis) => (
              <label key={axis} className="inline-flex items-center gap-1 text-[11px] text-[var(--text-muted)]">
                {axis.toUpperCase()}
                <input type="number" step="0.1" value={Number(v[axis] ?? 1)} onChange={(e) => set({ [axis]: Number(e.target.value) })} className={`${inputCls} w-12`} />
              </label>
            ))}
          </>
        );
      case 'actSetTag':
        return (
          <div className="w-full space-y-1.5">
            <div className="flex flex-wrap items-center gap-1.5">
              <select value={String(v.field || 'CustomInfo')} onChange={(e) => set({ field: e.target.value })} className={selectCls}>
                {TAG_FIELDS.map((f) => <option key={f.id} value={f.id}>{f.label}</option>)}
              </select>
              {v.field === 'RankName' && (
                <input type="text" value={String(v.badgeColor || 'gold')} onChange={(e) => set({ badgeColor: e.target.value })} placeholder="color" className={`${inputCls} w-20`} />
              )}
              <span className={labelCls}>for</span>
              {renderTargetSelect('eventPlayer')}
            </div>
            <SmartTextInput
              value={String(v.text || '')}
              placeholder={v.field === 'RankColor' ? 'Badge color (e.g. gold, cyan, red)...' : 'Tag / badge text...'}
              segments={node.segments}
              advanced={Boolean(node.advancedText)}
              projectVars={projectVars}
              loopContext={loopContext}
              onChangeValue={(text) => set({ text })}
              onToggleAdvanced={(en) => onToggleAdvancedText?.(node.id, en)}
              onChangeSegments={(segs) => onUpdateSegments?.(node.id, segs)}
            />
          </div>
        );
      case 'actFriendlyFireRule': {
        const renderTargetPicker = (scopeKey: 'attackerScope' | 'victimScope', valKey: 'attackerValue' | 'victimValue') => {
          const scope = String(v[scopeKey] || 'team');
          return (
            <>
              <select value={scope} onChange={(e) => set({ [scopeKey]: e.target.value })} className={selectCls}>
                {FF_SCOPES.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
              </select>
              {scope === 'team' && (
                <select value={String(v[valKey] || 'FoundationForces')} onChange={(e) => set({ [valKey]: e.target.value })} className={selectCls}>
                  {FF_TEAMS.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
                </select>
              )}
              {scope === 'role' && (
                <select value={String(v[valKey] || 'ClassD')} onChange={(e) => set({ [valKey]: e.target.value })} className={selectCls}>
                  {ROLES.map((r) => <option key={r.id} value={r.id}>{r.label}</option>)}
                </select>
              )}
              {scope === 'customClass' && (
                <input type="text" value={String(v[valKey] || '')} onChange={(e) => set({ [valKey]: e.target.value })} placeholder="role_id" className={`${inputCls} w-24`} />
              )}
            </>
          );
        };
        return (
          <div className="w-full space-y-1.5">
            <div className="flex flex-wrap items-center gap-1.5">
              {renderTargetPicker('attackerScope', 'attackerValue')}
              <select value={String(v.mode || 'deny')} onChange={(e) => set({ mode: e.target.value })} className={selectCls}>
                {FF_MODES.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}
              </select>
              {v.mode === 'multiplier' && (
                <input type="number" step="0.1" min={0} max={10} value={Number(v.damageMult ?? 0.5)} onChange={(e) => set({ damageMult: Number(e.target.value) })} className={`${inputCls} w-14`} />
              )}
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <span className={labelCls}>→ shoot</span>
              {renderTargetPicker('victimScope', 'victimValue')}
            </div>
            <span className="block text-[10px] text-[var(--text-muted)]">
              Custom role rules match by role_id regardless of base role (including Tutorial).
            </span>
          </div>
        );
      }
      case 'actMute':
        return (
          <>
            <select value={String(v.mode || 'mute')} onChange={(e) => set({ mode: e.target.value })} className={selectCls}>
              <option value="mute">Mute</option>
              <option value="unmute">Unmute</option>
            </select>
            <select value={String(v.scope || 'voice')} onChange={(e) => set({ scope: e.target.value })} className={selectCls}>
              <option value="voice">Voice Chat</option>
              <option value="intercom">Intercom</option>
              <option value="both">Both</option>
            </select>
            {renderTargetSelect('eventPlayer')}
          </>
        );
      case 'actKickBan':
        return (
          <>
            <select value={String(v.action || 'kick')} onChange={(e) => set({ action: e.target.value })} className={selectCls}>
              <option value="kick">Kick</option>
              <option value="ban">Ban</option>
            </select>
            {v.action === 'ban' && (
              <>
                <input type="number" min={1} value={Number(v.minutes ?? 10)} onChange={(e) => set({ minutes: Number(e.target.value) })} className={`${inputCls} w-14`} />
                <span className={labelCls}>min</span>
              </>
            )}
            {renderTargetSelect('eventPlayer')}
            <input type="text" value={String(v.reason || '')} onChange={(e) => set({ reason: e.target.value })} placeholder="Reason" className={`${inputCls} w-36`} />
          </>
        );
      case 'actSpawnDummy':
        return (
          <div className="w-full space-y-1.5">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className={labelCls}>name</span>
              <input type="text" value={String(v.dummyName || 'Dummy')} onChange={(e) => set({ dummyName: e.target.value })} placeholder="Dummy" className={`${inputCls} w-28`} />
              <span className={labelCls}>role</span>
              <select value={String(v.role || 'ClassD')} onChange={(e) => set({ role: e.target.value })} className={selectCls}>
                {ROLES.map((r) => <option key={r.id} value={r.id}>{r.label}</option>)}
              </select>
              <span className={labelCls}>×</span>
              <input type="number" min={1} max={10} value={Number(v.count ?? 1)} onChange={(e) => set({ count: Math.max(1, Math.min(10, Number(e.target.value) || 1)) })} className={`${inputCls} w-12`} title="Count" />
              <span className={labelCls}>at</span>
              <select value={String(v.dest || 'eventPlayer')} onChange={(e) => set({ dest: e.target.value })} className={selectCls}>
                <option value="eventPlayer">Event Player</option>
                {TELEPORT_DESTINATIONS.map((d) => <option key={d.id} value={d.id}>{d.label}</option>)}
              </select>
            </div>
            {v.dest === 'Coords' && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className={labelCls}>X</span>
                <input type="number" value={Number(v.x ?? 0)} onChange={(e) => set({ x: Number(e.target.value) })} className={`${inputCls} w-16`} placeholder="X" />
                <span className={labelCls}>Y</span>
                <input type="number" value={Number(v.y ?? 1000)} onChange={(e) => set({ y: Number(e.target.value) })} className={`${inputCls} w-16`} placeholder="Y" />
                <span className={labelCls}>Z</span>
                <input type="number" value={Number(v.z ?? 0)} onChange={(e) => set({ z: Number(e.target.value) })} className={`${inputCls} w-16`} placeholder="Z" />
              </div>
            )}
          </div>
        );

      // World
      case 'actSpawnWave':
        return (
          <>
            <select value={String(v.waveType || 'foundation')} onChange={(e) => set({ waveType: e.target.value })} className={selectCls}>
              {WAVE_TYPES.map((w) => <option key={w.id} value={w.id}>{w.label}</option>)}
            </select>
            <select value={String(v.mode || 'animation')} onChange={(e) => set({ mode: e.target.value })} className={selectCls}>
              {WAVE_MODES.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}
            </select>
          </>
        );
      case 'actWaveInfo': {
        const metric = String(v.metric || 'influence');
        const op = String(v.op || 'read');
        return (
          <div className="flex flex-wrap items-center gap-1.5 w-full">
            <select value={metric} onChange={(e) => set({ metric: e.target.value })} className={selectCls}>
              <option value="influence">Influence (Primary)</option>
              <option value="tokens">Tokens (Mini Wave)</option>
              <option value="timer">Timer (s)</option>
            </select>
            <select value={String(v.faction || 'foundation')} onChange={(e) => set({ faction: e.target.value })} className={selectCls}>
              <option value="foundation">MTF (Foundation)</option>
              <option value="chaos">Chaos Insurgency</option>
            </select>
            <select value={op} onChange={(e) => set({ op: e.target.value })} className={selectCls}>
              <option value="read">Read into var</option>
              <option value="set">Set</option>
              <option value="add">Add</option>
              <option value="remove">Subtract</option>
            </select>
            {op === 'read' ? (
              <input type="text" value={String(v.targetVar || 'waveInfo')} onChange={(e) => set({ targetVar: e.target.value })} placeholder="varName" className={`${inputCls} w-24 font-mono`} />
            ) : (
              <input type="number" step={metric === 'tokens' ? '1' : 'any'} min={0} max={9999} value={Number(v.amount ?? 1)} onChange={(e) => set({ amount: Number(e.target.value) })} className={`${inputCls} w-16`} />
            )}
          </div>
        );
      }
      case 'actWarhead':
        return (
          <>
            <select value={String(v.action || 'start')} onChange={(e) => set({ action: e.target.value })} className={selectCls}>
              {WARHEAD_ACTIONS.map((a) => <option key={a.id} value={a.id}>{a.label}</option>)}
            </select>
            {v.action === 'setTime' && (
              <input type="number" min={1} value={Number(v.seconds ?? 90)} onChange={(e) => set({ seconds: Number(e.target.value) })} className={`${inputCls} w-16`} />
            )}
          </>
        );
      case 'actDecontamination':
        return (
          <select value={String(v.action || 'disable')} onChange={(e) => set({ action: e.target.value })} className={selectCls}>
            {DECON_ACTIONS.map((a) => <option key={a.id} value={a.id}>{a.label}</option>)}
          </select>
        );
      case 'actCleanup':
        return (
          <>
            <select value={String(v.cleanupType || 'all')} onChange={(e) => set({ cleanupType: e.target.value })} className={selectCls}>
              {CLEANUP_TYPES.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
            </select>
            <span className={labelCls}>max</span>
            <input type="number" min={0} max={500} value={Number(v.amount ?? 0)} onChange={(e) => set({ amount: Math.max(0, Number(e.target.value) || 0) })} className={`${inputCls} w-14`} title="0 = remove all" />
            <span className="text-[10px] text-[var(--text-muted)]">{Number(v.amount ?? 0) === 0 ? '(all)' : ''}</span>
          </>
        );
      case 'actCassie': {
        const legacySub = v.subtitles === false ? 'off' : 'auto';
        const subMode = String(v.subtitleMode || legacySub);
        const pitchVal = Number(v.pitch ?? 1);
        const yieldVal = Number(v.yieldSeconds ?? 0);
        const insertCassieTag = (tok: string) => {
          const cur = String(v.message || '');
          set({ message: cur && !cur.endsWith(' ') ? `${cur} ${tok}` : `${cur}${tok}` });
        };
        const previewMsg = [
          yieldVal > 0.01 ? `yield_${Number(yieldVal.toFixed(2))}` : '',
          Math.abs(pitchVal - 1) > 0.01 ? `pitch_${Number(pitchVal.toFixed(2))}` : '',
          String(v.message || ''),
        ].filter(Boolean).join(' ');
        const rawCassieMsg = String(v.message || '');
        const cassieCheck = !node.advancedText ? checkCassieMessage(rawCassieMsg) : null;
        return (
          <div className="w-full space-y-1.5">
            <SmartTextInput
              value={rawCassieMsg}
              placeholder="CASSIE announcement..."
              segments={node.segments}
              advanced={Boolean(node.advancedText)}
              richText={false}
              projectVars={projectVars}
              loopContext={loopContext}
              onChangeValue={(message) => set({ message })}
              onToggleAdvanced={(en) => onToggleAdvancedText?.(node.id, en)}
              onChangeSegments={(segs) => onUpdateSegments?.(node.id, segs)}
            />
            {cassieCheck && rawCassieMsg.trim() && (
              <div
                className={`p-1.5 rounded-[2px] border text-[10px] space-y-1 ${
                  cassieCheck.unknownTokens.length > 0
                    ? 'border-amber-500/45 bg-amber-500/10 text-amber-200'
                    : 'border-emerald-500/35 bg-emerald-500/10 text-emerald-300'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold">
                    {cassieCheck.unknownTokens.length > 0
                      ? `CASSIE word check: ${cassieCheck.unknownTokens.length} unknown word${cassieCheck.unknownTokens.length === 1 ? '' : 's'} (${cassieCheck.validCount}/${cassieCheck.totalSpeakable} valid)`
                      : `CASSIE word check: All ${cassieCheck.validCount} word${cassieCheck.validCount === 1 ? '' : 's'} recognized`}
                  </span>
                  <span className="text-[9.5px] opacity-75">Verify in-game: RA &quot;cassiewords&quot;</span>
                </div>
                {cassieCheck.unknownTokens.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {cassieCheck.unknownTokens.slice(0, 8).map((tok, ti) => (
                      <div key={`${tok.raw}_${ti}`} className="inline-flex flex-wrap items-center gap-1 bg-black/25 px-1.5 py-0.5 rounded-[2px] border border-amber-500/35">
                        <span className="font-mono text-amber-300">{tok.raw}</span>
                        {(tok.suggestions || []).length > 0 && (
                          <>
                            <span className="opacity-65">→</span>
                            {(tok.suggestions || []).map((sug) => (
                              <button
                                key={sug}
                                type="button"
                                onClick={() => set({ message: replaceCassieToken(rawCassieMsg, tok.raw, sug) })}
                                className="px-1 py-0 text-[9.5px] font-mono rounded-[2px] bg-emerald-500/20 hover:bg-emerald-500/35 border border-emerald-500/40 text-emerald-200"
                                title={`Replace "${tok.raw}" with "${sug}"`}
                              >
                                {sug}
                              </button>
                            ))}
                          </>
                        )}
                      </div>
                    ))}
                  </div>
                )}
                {cassieCheck.placeholderTokens.length > 0 && (
                  <div className="text-[9.5px] opacity-80">
                    Dynamic placeholders ({cassieCheck.placeholderTokens.map((t) => t.raw).join(', ')}) are resolved at runtime; non-dictionary values may be skipped by CASSIE.
                  </div>
                )}
              </div>
            )}
            <DrawerSection
              label="Voice & Subtitles"
              summary={`pitch ${pitchVal} · yield ${yieldVal}s · ${v.noisy ? 'noisy' : 'clean'} · sub: ${subMode}`}
              defaultOpen={Math.abs(pitchVal - 1) > 0.01 || yieldVal > 0.01 || subMode !== 'auto' || !v.noisy}
            >
              <div className="w-full flex flex-wrap items-center gap-1">
                <span className="text-[9.5px] uppercase text-[var(--text-muted)] mr-0.5">Tags:</span>
                {[
                  { label: 'Pause (.)', tok: '.' },
                  { label: 'yield_1', tok: 'yield_1' },
                  { label: 'pitch_0.8', tok: 'pitch_0.8' },
                  { label: 'pitch_1.3', tok: 'pitch_1.3' },
                  { label: 'jam_050_2', tok: 'jam_050_2' },
                  { label: '.g1', tok: '.g1' },
                  { label: '.g3', tok: '.g3' },
                  { label: '.g6', tok: '.g6' },
                ].map((t) => (
                  <button
                    key={t.label}
                    type="button"
                    onClick={() => insertCassieTag(t.tok)}
                    className="h-5 px-1.5 text-[9.5px] font-mono rounded-[2px] border border-[var(--border-main)] bg-[var(--bg-card)] hover:bg-[var(--bg-hover)] text-[var(--text-main)]"
                  >
                    {t.label}
                  </button>
                ))}
              </div>
              <div className="w-full flex flex-wrap items-center gap-2 text-[11px] text-[var(--text-main)]">
                <span className={labelCls}>Pitch</span>
                <input type="number" step="0.1" min={0.1} max={3} value={pitchVal} onChange={(e) => set({ pitch: Number(e.target.value) || 1 })} className={`${inputCls} w-14`} />
                <span className={labelCls}>Yield (s)</span>
                <input type="number" step="0.25" min={0} max={30} value={yieldVal} onChange={(e) => set({ yieldSeconds: Number(e.target.value) || 0 })} className={`${inputCls} w-14`} title="Prepend yield_X pause before speech" />
                <label className="inline-flex items-center gap-1">
                  <input type="checkbox" checked={Boolean(v.noisy)} onChange={(e) => set({ noisy: e.target.checked })} />
                  Noisy / Glitch
                </label>
                <span className={labelCls}>Subtitles</span>
                <select value={subMode} onChange={(e) => set({ subtitleMode: e.target.value, subtitles: e.target.value !== 'off' })} className={selectCls}>
                  <option value="auto">Auto (stripped tags)</option>
                  <option value="custom">Custom text</option>
                  <option value="off">Off</option>
                </select>
              </div>
              {subMode === 'custom' && (
                <div className="w-full space-y-1">
                  <span className="text-[10px] text-[var(--text-muted)]">Custom Subtitle (supports RichText &amp; placeholders)</span>
                  <SmartTextInput
                    value={String(v.customSubtitle || '')}
                    placeholder="Subtitle shown to players..."
                    richText={true}
                    showAdvanced={false}
                    projectVars={projectVars}
                    loopContext={loopContext}
                    onChangeValue={(customSubtitle) => set({ customSubtitle })}
                  />
                </div>
              )}
              <div className="w-full text-[10px] font-mono text-[var(--text-muted)] truncate" title={previewMsg}>
                Sent: {previewMsg}
              </div>
            </DrawerSection>
          </div>
        );
      }
      case 'actClearCassie':
        return <span className="text-[11px] text-[var(--text-muted)]">Stops and clears queued announcements</span>;
      case 'actLights':
        return (
          <>
            <select value={String(v.action || 'color')} onChange={(e) => set({ action: e.target.value })} className={selectCls}>
              {LIGHT_ACTIONS.map((a) => <option key={a.id} value={a.id}>{a.label}</option>)}
            </select>
            <select value={String(v.zone || 'All')} onChange={(e) => set({ zone: e.target.value })} className={selectCls}>
              {FACILITY_ZONES.map((z) => <option key={z.id} value={z.id}>{z.label}</option>)}
            </select>
            {v.action === 'color' && (
              <input type="color" value={String(v.color || '#3b82f6')} onChange={(e) => set({ color: e.target.value })} className="w-6 h-5 bg-transparent border border-[#333] cursor-pointer" />
            )}
            {(v.action === 'off' || v.action === 'blackout' || v.action === 'flicker') && (
              <>
                <span className={labelCls}>for</span>
                <input type="number" min={0.5} step="0.5" value={Number(v.duration ?? 10)} onChange={(e) => set({ duration: Number(e.target.value) })} className={`${inputCls} w-14`} />
                <span className={labelCls}>s</span>
              </>
            )}
          </>
        );
      case 'actDoors':
        return (
          <>
            <select value={String(v.action || 'openAll')} onChange={(e) => set({ action: e.target.value })} className={selectCls}>
              {DOOR_ACTIONS.map((a) => <option key={a.id} value={a.id}>{a.label}</option>)}
            </select>
            <select value={String(v.zone || 'All')} onChange={(e) => set({ zone: e.target.value })} className={selectCls}>
              {FACILITY_ZONES.map((z) => <option key={z.id} value={z.id}>{z.label}</option>)}
            </select>
          </>
        );

      // Logic
      case 'ctlIf': {
        const mode = String(v.condMode || 'compare') as IfCondMode;
        const secondJoin = String(v.secondJoin || 'none');
        return (
          <div className="flex flex-col gap-1.5 w-full">
            <div className="flex flex-wrap items-center gap-1.5 w-full">
              <IfConditionControls
                condMode={mode}
                negate={Boolean(v.negate)}
                leftType={(v.leftType || 'scpsLeft') as OperandSource}
                leftValue={String(v.leftValue || '')}
                op={(v.op || '>') as CompareOp}
                rightType={(v.rightType || 'literal') as OperandSource}
                rightValue={String(v.rightValue || '0')}
                role={String(v.role || 'ClassD')}
                team={String(v.team || 'FoundationForces')}
                customClassId={String(v.customClassId || '')}
                flag={String(v.flag || 'IsHuman')}
                item={String(v.item || 'KeycardO5')}
                customItemId={String(v.customItemId || '')}
                effect={String(v.effect || 'MovementBoost')}
                groupName={String(v.groupName || 'temp1')}
                onChange={(patch) => set(patch as Record<string, string | number | boolean>)}
              />
              <select
                value={secondJoin}
                onChange={(e) => set({ secondJoin: e.target.value })}
                className={selectCls}
                title="Add a compound AND / OR condition"
              >
                <option value="none">+ AND/OR</option>
                <option value="and">AND</option>
                <option value="or">OR</option>
              </select>
              <button
                type="button"
                onClick={() => onAddElseIf(node.id)}
                className="inline-flex items-center gap-1 h-6 px-1.5 text-[10.5px] rounded-[2px] border border-[#5c9189]/50 bg-[#5c9189]/15 hover:bg-[#5c9189]/25 text-[#447c74] ml-auto"
              >
                <Plus className="w-2.5 h-2.5" /> Else If
              </button>
              <label className="inline-flex items-center gap-1 text-[11px] text-[var(--text-muted)]">
                <input type="checkbox" checked={Boolean(v.useElse)} onChange={(e) => set({ useElse: e.target.checked })} />
                Else
              </label>
            </div>
            {(secondJoin === 'and' || secondJoin === 'or') && (
              <div className="flex flex-wrap items-center gap-1.5 pl-3 border-l-2 border-[#5c9189]/50">
                <span className="text-[10px] font-semibold uppercase text-[#447c74]">{secondJoin}</span>
                <IfConditionControls
                  condMode={String(v.secondCondMode || 'compare') as IfCondMode}
                  negate={Boolean(v.secondNegate)}
                  leftType={(v.secondLeftType || 'humansLeft') as OperandSource}
                  leftValue={String(v.secondLeftValue || '')}
                  op={(v.secondOp || '>') as CompareOp}
                  rightType={(v.secondRightType || 'literal') as OperandSource}
                  rightValue={String(v.secondRightValue || '0')}
                  role={String(v.secondRole || 'Scientist')}
                  team={String(v.secondTeam || 'Scientists')}
                  customClassId={String(v.secondCustomClassId || '')}
                  flag={String(v.secondFlag || 'IsAlive')}
                  item={String(v.secondItem || 'Medkit')}
                  customItemId={String(v.secondCustomItemId || '')}
                  effect={String(v.secondEffect || 'MovementBoost')}
                  groupName={String(v.secondGroupName || 'temp1')}
                  onChange={(patch) => {
                    const mapped: Record<string, string | number | boolean> = {};
                    Object.entries(patch).forEach(([k, val]) => {
                      if (val === undefined) return;
                      const secKey = `second${k[0].toUpperCase()}${k.slice(1)}`;
                      mapped[secKey] = val as string | number | boolean;
                    });
                    set(mapped);
                  }}
                />
              </div>
            )}
          </div>
        );
      }
      case 'ctlIfElseChain':
        return (
          <div className="flex flex-wrap items-center gap-1.5 w-full">
            <OperandRow
              leftType={(v.leftType || 'variable') as OperandSource}
              leftValue={String(v.leftValue || '')}
              op={(v.op || '>') as CompareOp}
              rightType={(v.rightType || 'literal') as OperandSource}
              rightValue={String(v.rightValue || '0')}
              onChange={(patch) => set(patch)}
            />
            <button type="button" onClick={() => onAddElseIf(node.id)} className="inline-flex items-center gap-1 h-6 px-1.5 text-[10.5px] rounded-[2px] border border-[#5c9189]/50 bg-[#5c9189]/15 text-[#447c74]">
              <Plus className="w-2.5 h-2.5" /> Else If
            </button>
            <label className="inline-flex items-center gap-1 text-[11px] text-[var(--text-muted)]">
              <input type="checkbox" checked={Boolean(v.useElse)} onChange={(e) => set({ useElse: e.target.checked })} />
              Else
            </label>
          </div>
        );
      case 'ctlIfRole':
        return (
          <>
            <select value={String(v.role || 'ClassD')} onChange={(e) => set({ role: e.target.value })} className={selectCls}>
              {ROLES.map((r) => <option key={r.id} value={r.id}>{r.label}</option>)}
            </select>
            <label className="inline-flex items-center gap-1 text-[11px] text-[var(--text-muted)]"><input type="checkbox" checked={Boolean(v.useElse)} onChange={(e) => set({ useElse: e.target.checked })} /> Else</label>
          </>
        );
      case 'ctlIfFlag':
        return (
          <>
            <select value={String(v.flag || 'IsHuman')} onChange={(e) => set({ flag: e.target.value })} className={selectCls}>
              {CONDITION_FLAGS.map((f) => <option key={f.id} value={f.id}>{f.label}</option>)}
            </select>
            <label className="inline-flex items-center gap-1 text-[11px] text-[var(--text-muted)]"><input type="checkbox" checked={Boolean(v.useElse)} onChange={(e) => set({ useElse: e.target.checked })} /> Else</label>
          </>
        );
      case 'ctlIfItemHeld':
        return (
          <>
            <select value={String(v.matchMode || 'item')} onChange={(e) => set({ matchMode: e.target.value })} className={selectCls}>
              <option value="item">ItemType</option>
              <option value="custom">Custom ID</option>
            </select>
            {v.matchMode === 'custom' ? (
              <input type="text" value={String(v.customId || '')} onChange={(e) => set({ customId: e.target.value })} placeholder="custom_id" className={`${inputCls} w-28 font-mono`} />
            ) : (
              <GroupedItemSelect value={String(v.item || 'KeycardO5')} onChange={(item) => set({ item })} />
            )}
            <label className="inline-flex items-center gap-1 text-[11px] text-[var(--text-muted)]"><input type="checkbox" checked={Boolean(v.useElse)} onChange={(e) => set({ useElse: e.target.checked })} /> Else</label>
          </>
        );
      case 'ctlIfEffectActive':
        return (
          <>
            <select value={String(v.effect || 'MovementBoost')} onChange={(e) => set({ effect: e.target.value })} className={selectCls}>
              {EFFECTS.map((ef) => <option key={ef} value={ef}>{ef}</option>)}
            </select>
            <label className="inline-flex items-center gap-1 text-[11px] text-[var(--text-muted)]"><input type="checkbox" checked={Boolean(v.useElse)} onChange={(e) => set({ useElse: e.target.checked })} /> Else</label>
          </>
        );
      case 'ctlRandomChance': {
        const rawMin = Math.max(0, Math.min(100, Math.round(Number(v.minPct ?? 0))));
        const rawMax = Math.max(0, Math.min(100, Math.round(Number(v.maxPct ?? 25))));
        const lo = Math.min(rawMin, rawMax);
        const hi = Math.max(rawMin, rawMax);
        const pct = lo <= 0 && hi <= 0 ? 0 : Math.max(0, hi - Math.max(1, lo) + 1);
        return (
          <>
            <input type="number" min={0} max={100} value={Number(v.minPct ?? 0)} onChange={(e) => set({ minPct: Number(e.target.value) })} className={`${inputCls} w-12`} />
            <span className={labelCls}>% –</span>
            <input type="number" min={0} max={100} value={Number(v.maxPct ?? 25)} onChange={(e) => set({ maxPct: Number(e.target.value) })} className={`${inputCls} w-12`} />
            <span className={labelCls}>%</span>
            <span className={`text-[10.5px] font-mono ${rawMin > rawMax ? 'text-amber-500' : 'text-[var(--text-muted)]'}`}>
              ({pct}% odds{rawMin > rawMax ? ' · swapped' : ''})
            </span>
            <label className="inline-flex items-center gap-1 text-[11px] text-[var(--text-muted)]"><input type="checkbox" checked={Boolean(v.useElse)} onChange={(e) => set({ useElse: e.target.checked })} /> Else</label>
          </>
        );
      }
      case 'ctlRandomSplit': {
        const total = 1 + (node.elseIfs?.length || 0);
        const oddsStr = total === 1 ? '100%' : `${Number((100 / total).toFixed(1))}%`;
        return (
          <div className="flex flex-wrap items-center gap-1.5 w-full">
            <span className="text-[10.5px] font-semibold uppercase text-[#447c74]">1/{total} ({oddsStr} each)</span>
            <input
              type="text"
              value={String(v.firstLabel ?? 'Outcome 1')}
              onChange={(e) => set({ firstLabel: e.target.value })}
              placeholder="Outcome 1"
              className={`${inputCls} w-32`}
              aria-label="Outcome 1 label"
            />
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onAddElseIf(node.id);
              }}
              className="ml-auto inline-flex items-center gap-1 px-2 py-0.5 border border-[var(--border-main)] hover:border-[var(--accent)] rounded-[2px] text-[10.5px] text-[var(--text-main)] bg-[var(--bg-panel)]"
            >
              <Plus className="w-3 h-3" /> Outcome
            </button>
          </div>
        );
      }
      case 'ctlForEach': {
        const src = String(v.source || 'playerEffects');
        const needsTarget = src === 'playerEffects' || src === 'playerItems';
        const isWorldSource = src === 'rooms' || src === 'doors' || src === 'pickups';
        const isPlayerLoop = !needsTarget && !isWorldSource;
        const tokens = getLoopTokensForContext({ kind: 'forEach', source: src });
        const filterStr = String(v.filterText || '');
        const limitNum = Number(v.limit ?? 0) || 0;
        const orderStr = String(v.order || 'default');
        const exclSelf = Boolean(v.excludeSelf);
        const hasOpt = Boolean(filterStr) || limitNum > 0 || orderStr !== 'default' || exclSelf;
        const optSummary = [
          filterStr ? `filter: "${filterStr}"` : '',
          limitNum > 0 ? `limit: ${limitNum}` : '',
          orderStr !== 'default' ? orderStr : '',
          exclSelf && !isWorldSource ? 'exclude self' : '',
        ].filter(Boolean).join(' · ') || 'No filter · all · default order';
        return (
          <div className="w-full space-y-1.5">
            <div className="flex flex-wrap items-center gap-1.5">
              <select value={src} onChange={(e) => set({ source: e.target.value })} className={selectCls}>
                {FOR_EACH_SOURCES.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
              </select>
              {needsTarget && renderTargetSelect('eventPlayer')}
              {src === 'playerGroup' && (
                <input type="text" value={String(v.groupName || 'temp1')} onChange={(e) => set({ groupName: e.target.value })} placeholder="temp1" className={`${inputCls} w-28 font-mono`} />
              )}
              {src === 'customClassPlayers' && (
                <input type="text" value={String(v.customClassId || '')} onChange={(e) => set({ customClassId: e.target.value })} placeholder="role_id" className={`${inputCls} w-28 font-mono`} />
              )}
            </div>
            <div className="flex flex-wrap items-center gap-1 text-[10px]">
              {tokens.map((t) => (
                <span
                  key={t.token}
                  className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-[2px] border border-amber-500/35 bg-amber-500/10 text-amber-300"
                  title={FOR_EACH_TOKEN_DOCS[src] || ''}
                >
                  <code className="font-mono font-semibold">{t.token}</code>
                  <span className="text-[var(--text-muted)]">→ {t.meaning}</span>
                </span>
              ))}
              <span className="text-[var(--text-muted)] ml-1">
                {isPlayerLoop
                  ? '· "Event Player" inside becomes each looped player'
                  : '· Keeps outer Event Player inside'}
              </span>
            </div>
            <DrawerSection label="Options" summary={optSummary} defaultOpen={hasOpt}>
              <span className={labelCls}>Filter</span>
              <input type="text" value={filterStr} onChange={(e) => set({ filterText: e.target.value })} placeholder="contains..." className={`${inputCls} w-28`} />
              <span className={labelCls}>Limit</span>
              <input type="number" min={0} max={500} value={limitNum} onChange={(e) => set({ limit: Number(e.target.value) || 0 })} className={`${inputCls} w-12`} title="0 = no limit" />
              <span className={labelCls}>Order</span>
              <select value={orderStr} onChange={(e) => set({ order: e.target.value })} className={selectCls}>
                <option value="default">Default</option>
                <option value="reverse">Reverse</option>
                <option value="random">Random</option>
              </select>
              {!isWorldSource && (
                <label className="inline-flex items-center gap-1 text-[var(--text-main)]">
                  <input type="checkbox" checked={exclSelf} onChange={(e) => set({ excludeSelf: e.target.checked })} />
                  Exclude self
                </label>
              )}
            </DrawerSection>
          </div>
        );
      }
      case 'ctlLoop': {
        const countSource = String(v.countSource || 'literal');
        const startNum = Number(v.start ?? 0) || 0;
        const stepNum = Math.max(1, Number(v.step ?? 1) || 1);
        const countNum = Math.max(1, Math.min(500, Number(v.count ?? 3) || 3));
        const loopTokens = getLoopTokensForContext({
          kind: 'loop',
          varName: String(v.varName || 'i'),
          start: startNum,
          step: stepNum,
          count: countNum,
        });
        const sampleSeq = countSource === 'literal'
          ? Array.from({ length: Math.min(5, countNum) }, (_, k) => startNum + k * stepNum).join(', ') + (countNum > 5 ? ', …' : '')
          : null;
        return (
          <div className="w-full space-y-1.5">
            <div className="flex flex-wrap items-center gap-1.5">
              <select value={countSource} onChange={(e) => set({ countSource: e.target.value })} className={selectCls}>
                <option value="literal">Count</option>
                <option value="variable">Variable</option>
              </select>
              {countSource === 'variable' ? (
                <input type="text" value={String(v.countVar || 'count')} onChange={(e) => set({ countVar: e.target.value })} placeholder="var" className={`${inputCls} w-20 font-mono`} />
              ) : (
                <input type="number" min={1} max={500} value={Number(v.count ?? 3)} onChange={(e) => set({ count: Number(e.target.value) })} className={`${inputCls} w-14`} />
              )}
              <span className={labelCls}>times · var</span>
              <input type="text" value={String(v.varName || 'i')} onChange={(e) => set({ varName: e.target.value })} className={`${inputCls} w-12 font-mono`} />
              {sampleSeq && (
                <span className="text-[10px] text-[var(--text-muted)] font-mono ml-1">({sampleSeq})</span>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-1 text-[10px]">
              {loopTokens.map((t) => (
                <span
                  key={t.token}
                  className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-[2px] border border-amber-500/35 bg-amber-500/10 text-amber-300"
                >
                  <code className="font-mono font-semibold">{t.token}</code>
                  <span className="text-[var(--text-muted)]">→ {t.meaning}</span>
                </span>
              ))}
            </div>
            <DrawerSection label="Range" summary={`start ${startNum} · step ${stepNum}`} defaultOpen={startNum !== 0 || stepNum !== 1}>
              <span className={labelCls}>Start</span>
              <input type="number" value={startNum} onChange={(e) => set({ start: Number(e.target.value) || 0 })} className={`${inputCls} w-14`} />
              <span className={labelCls}>Step</span>
              <input type="number" min={1} value={stepNum} onChange={(e) => set({ step: Number(e.target.value) || 1 })} className={`${inputCls} w-14`} />
            </DrawerSection>
          </div>
        );
      }
      case 'ctlWait':
        return (
          <>
            <input type="number" step="0.05" min={0.05} max={300} value={Number(v.seconds ?? 0.35)} onChange={(e) => set({ seconds: Number(e.target.value) })} className={`${inputCls} w-16`} />
            <span className={labelCls}>seconds</span>
          </>
        );

      // Variables
      case 'varSet':
        return (
          <>
            <input type="text" value={String(v.name || 'score')} onChange={(e) => set({ name: e.target.value })} className={`${inputCls} w-24 font-mono`} />
            <span className={labelCls}>=</span>
            <input type="number" step="any" value={Number(v.value ?? 0)} onChange={(e) => set({ value: Number(e.target.value) })} className={`${inputCls} w-20`} />
          </>
        );
      case 'varChange':
        return (
          <>
            <input type="text" value={String(v.name || 'score')} onChange={(e) => set({ name: e.target.value })} className={`${inputCls} w-24 font-mono`} />
            <span className={labelCls}>+=</span>
            <input type="number" step="any" value={Number(v.delta ?? 1)} onChange={(e) => set({ delta: Number(e.target.value) })} className={`${inputCls} w-20`} />
          </>
        );
      case 'varSetString':
        return (
          <div className="w-full space-y-1.5">
            <div className="flex flex-wrap items-center gap-1.5">
              <select value={String(v.mode || 'set')} onChange={(e) => set({ mode: e.target.value })} className={selectCls}>
                <option value="set">Set</option>
                <option value="append">Append</option>
              </select>
              <input type="text" value={String(v.name || 'announcement')} onChange={(e) => set({ name: e.target.value })} className={`${inputCls} w-28 font-mono`} />
              {v.mode === 'append' && (
                <>
                  <span className={labelCls}>sep</span>
                  <input type="text" value={String(v.separator ?? '\\n')} onChange={(e) => set({ separator: e.target.value })} placeholder="\n" className={`${inputCls} w-16 font-mono`} title="Separator placed between existing text and appended text (use \n for newline)" />
                </>
              )}
            </div>
            <SmartTextInput
              value={String(v.value ?? '')}
              placeholder="Text value..."
              segments={node.segments}
              advanced={Boolean(node.advancedText)}
              projectVars={projectVars}
              loopContext={loopContext}
              onChangeValue={(value) => set({ value })}
              onToggleAdvanced={(en) => onToggleAdvancedText?.(node.id, en)}
              onChangeSegments={(segs) => onUpdateSegments?.(node.id, segs)}
            />
          </div>
        );
      case 'varPlayerGroup': {
        const action = String(v.action || 'add');
        return (
          <div className="flex flex-wrap items-center gap-1.5 w-full">
            <select value={action} onChange={(e) => set({ action: e.target.value })} className={selectCls}>
              <option value="add">Add</option>
              <option value="remove">Remove</option>
              <option value="replace">Set (Replace)</option>
              <option value="clear">Clear Group</option>
            </select>
            {action !== 'clear' && (
              <>
                {renderTargetSelect('spectators')}
                <span className={labelCls}>{action === 'remove' ? 'from group' : action === 'replace' ? 'as group' : 'to group'}</span>
              </>
            )}
            <input
              type="text"
              value={String(v.groupName || 'temp1')}
              onChange={(e) => set({ groupName: e.target.value })}
              placeholder="temp1"
              className={`${inputCls} w-28 font-mono`}
            />
          </div>
        );
      }

      // Advanced
      case 'actDebugLog':
        return (
          <div className="w-full">
            <SmartTextInput
              value={String(v.message || '')}
              placeholder="Console log message..."
              segments={node.segments}
              advanced={Boolean(node.advancedText)}
              projectVars={projectVars}
              loopContext={loopContext}
              onChangeValue={(message) => set({ message })}
              onToggleAdvanced={(en) => onToggleAdvancedText?.(node.id, en)}
              onChangeSegments={(segs) => onUpdateSegments?.(node.id, segs)}
            />
          </div>
        );
      case 'ctlComment':
        return <input type="text" value={String(v.text || '')} onChange={(e) => set({ text: e.target.value })} placeholder="Comment note..." className={`${inputCls} flex-1 min-w-[200px] italic text-[#9fa6b2]`} />;
      case 'actRunCommand':
        return <input type="text" value={String(v.command || '')} onChange={(e) => set({ command: e.target.value })} placeholder="RA / console command" className={`${inputCls} flex-1 min-w-[200px] font-mono`} />;
      case 'actWebhook':
        return (
          <div className="w-full space-y-1.5">
            <input type="text" value={String(v.url || '')} onChange={(e) => set({ url: e.target.value })} placeholder="https://discord.com/api/webhooks/..." className={`${inputCls} w-full font-mono`} />
            <div className="flex flex-wrap items-center gap-1.5">
              <input type="text" value={String(v.title || '')} onChange={(e) => set({ title: e.target.value })} placeholder="Embed title" className={`${inputCls} w-32`} />
              <input type="text" value={String(v.message || '')} onChange={(e) => set({ message: e.target.value })} placeholder="Message body" className={`${inputCls} flex-1 min-w-[140px]`} />
              <input type="color" value={String(v.color || '#c27803')} onChange={(e) => set({ color: e.target.value })} className="w-6 h-6 bg-transparent border border-[#333] cursor-pointer" aria-label="Embed color" />
              <input type="text" value={String(v.username || '')} onChange={(e) => set({ username: e.target.value })} placeholder="Username (opt)" className={`${inputCls} w-28`} />
            </div>
          </div>
        );
      case 'actWriteLogFile':
        return (
          <>
            <input type="text" value={String(v.fileName || 'plugin-events.log')} onChange={(e) => set({ fileName: e.target.value })} className={`${inputCls} w-36 font-mono`} />
            <input type="text" value={String(v.message || '')} onChange={(e) => set({ message: e.target.value })} placeholder="Log entry" className={`${inputCls} flex-1 min-w-[160px]`} />
          </>
        );
      case 'actRawHint':
        return (
          <div className="w-full space-y-1.5">
            <div className="flex items-center gap-1.5">
              {renderTargetSelect('eventPlayer')}
              <span className={labelCls}>for</span>
              <input type="number" step="0.5" min={0.5} value={Number(v.duration ?? 5)} onChange={(e) => set({ duration: Number(e.target.value) })} className={`${inputCls} w-14`} />
              <span className={labelCls}>s</span>
            </div>
            <SmartTextInput
              value={String(v.markup || '')}
              placeholder="<align=center><color=#f59e0b>[player]</color></align>"
              richText={true}
              showAdvanced={false}
              projectVars={projectVars}
              loopContext={loopContext}
              onChangeValue={(markup) => set({ markup })}
            />
          </div>
        );
      default:
        return null;
    }
  };

  const renderSlot = (slot: 'body' | 'else' | string, children: BlockNode[], label?: string) => {
    const childLoopContext: LoopContext | undefined =
      slot === 'body' && node.type === 'ctlForEach'
        ? { kind: 'forEach', source: String(v.source || 'playerEffects') }
        : slot === 'body' && node.type === 'ctlLoop'
          ? {
              kind: 'loop',
              varName: String(v.varName || 'i'),
              start: Number(v.start ?? 0) || 0,
              step: Math.max(1, Number(v.step ?? 1) || 1),
              count: Number(v.count ?? 3) || 3,
            }
          : props.loopContext;
    return (
      <div
        key={slot}
        onDragOver={(e) => {
          if (!dragPayload) return;
          e.preventDefault();
          e.stopPropagation();
          setDropState(slot);
        }}
        onDragLeave={(e) => {
          e.stopPropagation();
          if (dropState === slot) setDropState('none');
        }}
        onDrop={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setDropState('none');
          onDropIntoSlot(node.id, slot);
        }}
        className={`pl-3 pr-2 py-2 space-y-1.5 border-t border-[var(--border-subtle)] ${
          dropState === slot ? 'bg-[var(--accent)]/10 outline outline-1 outline-dashed outline-[var(--accent)]/70' : 'bg-[var(--bg-nested)]'
        }`}
      >
        {label && <div className="text-[10.5px] font-semibold uppercase tracking-wide text-[#447c74]">{label}</div>}
        {children.length === 0 ? (
          <div className="h-7 border border-dashed border-[var(--border-main)] rounded-[2px] flex items-center justify-center text-[10.5px] text-[var(--text-muted)]">
            Drop blocks here
          </div>
        ) : (
          children.map((child, ci) => (
            <BlockCard
              {...props}
              key={child.id}
              node={child}
              index={ci}
              siblingCount={children.length}
              isRoot={false}
              isSelected={props.selectedId ? props.selectedId === child.id : false}
              projectVars={props.projectVars}
              loopContext={childLoopContext}
            />
          ))
        )}
      </div>
    );
  };

  return (
    <div
      id={`block-${node.id}`}
      draggable
      onDragStart={(e) => {
        e.stopPropagation();
        e.dataTransfer.setData('application/x-block-move', node.id);
        e.dataTransfer.effectAllowed = 'move';
        onDragStartMove(node.id);
      }}
      onDragEnd={(e) => {
        e.stopPropagation();
        setDropState('none');
        onDragEnd();
      }}
      onDragOver={(e) => {
        if (isRoot || !dragPayload) return;
        e.preventDefault();
        e.stopPropagation();
        const rect = e.currentTarget.getBoundingClientRect();
        setDropState(e.clientY - rect.top < rect.height / 2 ? 'before' : 'after');
      }}
      onDragLeave={() => {
        if (dropState === 'before' || dropState === 'after') setDropState('none');
      }}
      onDrop={(e) => {
        if (isRoot || !dragPayload) return;
        e.preventDefault();
        e.stopPropagation();
        const pos = dropState === 'before' ? 'before' : 'after';
        setDropState('none');
        onDropRelative(node.id, pos);
      }}
      onClick={(e) => {
        e.stopPropagation();
        onSelect(node.id);
      }}
      className={`relative rounded-[2px] border border-l-2 ${surface.rail} ${
        isSelected ? 'border-[var(--accent)]' : 'border-[var(--border-main)]'
      } bg-[var(--bg-card)] text-[var(--text-main)]`}
    >
      {dropState === 'before' && <div className="absolute -top-1 left-0 right-0 h-0.5 bg-[var(--accent)]" />}
      {dropState === 'after' && <div className="absolute -bottom-1 left-0 right-0 h-0.5 bg-[var(--accent)]" />}

      {/* Header */}
      <div className="px-2 py-1.5 flex items-center gap-1.5 bg-[var(--bg-panel)] border-b border-[var(--border-subtle)]">
        <GripVertical className="w-3 h-3 text-[var(--text-muted)] opacity-60 shrink-0 cursor-grab" />
        {isContainer && (
          <button
            type="button"
            aria-label={`${node.collapsed ? 'Expand' : 'Collapse'} ${def.title}`}
            aria-expanded={!node.collapsed}
            onClick={(e) => {
              e.stopPropagation();
              onToggleCollapse(node.id);
            }}
            className="text-[var(--text-muted)] hover:text-[var(--text-main)]"
          >
            {node.collapsed ? <ChevronRight className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>
        )}
        <span className={`text-[11.5px] font-semibold ${surface.label} shrink-0`}>{def.title}</span>
        {(hasError || hasWarn) && (
          <AlertTriangle
            className={`w-3.5 h-3.5 shrink-0 ${hasError ? 'text-rose-500' : 'text-amber-500'}`}
            aria-label={blockDiags.map((d) => d.message).join('\n')}
          />
        )}
        <div className="flex-1" />
        <div className="flex items-center gap-0.5">
          <button type="button" aria-label={`Move ${def.title} up`} disabled={index === 0} onClick={(e) => { e.stopPropagation(); onMove(node.id, 'up'); }} className="p-0.5 text-[var(--text-muted)] hover:text-[var(--text-main)] disabled:opacity-25"><ArrowUp className="w-3 h-3" /></button>
          <button type="button" aria-label={`Move ${def.title} down`} disabled={index === siblingCount - 1} onClick={(e) => { e.stopPropagation(); onMove(node.id, 'down'); }} className="p-0.5 text-[var(--text-muted)] hover:text-[var(--text-main)] disabled:opacity-25"><ArrowDown className="w-3 h-3" /></button>
          <button type="button" aria-label={`Duplicate ${def.title}`} onClick={(e) => { e.stopPropagation(); onDuplicate(node.id); }} className="p-0.5 text-[var(--text-muted)] hover:text-[var(--text-main)]"><Copy className="w-3 h-3" /></button>
          <button type="button" aria-label={`Delete ${def.title}`} onClick={(e) => { e.stopPropagation(); onDelete(node.id); }} className="p-0.5 text-[var(--text-muted)] hover:text-rose-500"><Trash2 className="w-3 h-3" /></button>
        </div>
      </div>

      {/* Inline controls */}
      <div className="px-2.5 py-2 flex flex-wrap items-center gap-1.5">{renderControls()}</div>

      {/* Nested slots */}
      {isContainer && !node.collapsed && (
        <>
          {renderSlot('body', node.body)}
          {(node.type === 'ctlIf' || node.type === 'ctlIfElseChain') &&
            (node.elseIfs || []).map((br) => (
              <div key={br.id} className="border-t border-[var(--border-subtle)]">
                <div className="px-2.5 py-1.5 flex flex-wrap items-center gap-1.5 bg-[var(--bg-panel)]">
                  <span className="text-[10.5px] font-semibold uppercase text-[#447c74]">Else If</span>
                  <IfConditionControls
                    condMode={(br.condMode || 'compare') as IfCondMode}
                    negate={br.negate}
                    leftType={br.leftType}
                    leftValue={br.leftValue}
                    op={br.op}
                    rightType={br.rightType}
                    rightValue={br.rightValue}
                    role={br.role}
                    team={br.team}
                    customClassId={br.customClassId}
                    flag={br.flag}
                    item={br.item}
                    customItemId={br.customItemId}
                    effect={br.effect}
                    groupName={br.groupName}
                    onChange={(patch) => onUpdateElseIf(node.id, br.id, patch)}
                  />
                  <select
                    value={br.secondJoin || 'none'}
                    onChange={(e) => onUpdateElseIf(node.id, br.id, { secondJoin: e.target.value as 'none' | 'and' | 'or' })}
                    className={selectCls}
                    title="Add a compound AND / OR condition"
                  >
                    <option value="none">+ AND/OR</option>
                    <option value="and">AND</option>
                    <option value="or">OR</option>
                  </select>
                  <button
                    type="button"
                    aria-label="Remove Else If branch"
                    onClick={() => onRemoveElseIf(node.id, br.id)}
                    className="ml-auto text-[var(--text-muted)] hover:text-rose-500"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                  {(br.secondJoin === 'and' || br.secondJoin === 'or') && (
                    <div className="w-full flex flex-wrap items-center gap-1.5 pl-3 border-l-2 border-[#5c9189]/50 mt-1">
                      <span className="text-[10px] font-semibold uppercase text-[#447c74]">{br.secondJoin}</span>
                      <IfConditionControls
                        condMode={(br.secondCondMode || 'compare') as IfCondMode}
                        negate={br.secondNegate}
                        leftType={(br.secondLeftType || 'humansLeft') as OperandSource}
                        leftValue={br.secondLeftValue || ''}
                        op={(br.secondOp || '>') as CompareOp}
                        rightType={(br.secondRightType || 'literal') as OperandSource}
                        rightValue={br.secondRightValue || '0'}
                        role={br.secondRole || 'Scientist'}
                        team={br.secondTeam || 'Scientists'}
                        customClassId={br.secondCustomClassId || ''}
                        flag={br.secondFlag || 'IsAlive'}
                        item={br.secondItem || 'Medkit'}
                        customItemId={br.secondCustomItemId || ''}
                        effect={br.secondEffect || 'MovementBoost'}
                        groupName={br.secondGroupName || 'temp1'}
                        onChange={(patch) => {
                          const mapped: Partial<ConditionBranch> = {};
                          Object.entries(patch).forEach(([k, val]) => {
                            const secKey = `second${k[0].toUpperCase()}${k.slice(1)}` as keyof ConditionBranch;
                            (mapped as Record<string, unknown>)[secKey] = val;
                          });
                          onUpdateElseIf(node.id, br.id, mapped);
                        }}
                      />
                    </div>
                  )}
                </div>
                {renderSlot(br.id, br.body)}
              </div>
            ))}
          {node.type === 'ctlRandomSplit' && (() => {
            const total = 1 + (node.elseIfs?.length || 0);
            const oddsStr = total === 1 ? '100%' : `${Number((100 / total).toFixed(1))}%`;
            return (node.elseIfs || []).map((br, bi) => (
              <div key={br.id} className="border-t border-[var(--border-subtle)]">
                <div className="px-2.5 py-1.5 flex flex-wrap items-center gap-1.5 bg-[var(--bg-panel)]">
                  <span className="text-[10.5px] font-semibold uppercase text-[#447c74]">1/{total} ({oddsStr})</span>
                  <input
                    type="text"
                    value={String(br.label ?? `Outcome ${bi + 2}`)}
                    onChange={(e) => onUpdateElseIf(node.id, br.id, { label: e.target.value })}
                    placeholder={`Outcome ${bi + 2}`}
                    className={`${inputCls} w-32`}
                    aria-label={`Outcome ${bi + 2} label`}
                  />
                  <button
                    type="button"
                    aria-label={`Remove Outcome ${bi + 2}`}
                    onClick={() => onRemoveElseIf(node.id, br.id)}
                    className="ml-auto text-[var(--text-muted)] hover:text-rose-500"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
                {renderSlot(br.id, br.body)}
              </div>
            ));
          })()}
          {showElse && renderSlot('else', node.elseBody || [], 'Else')}
        </>
      )}
    </div>
  );
};
