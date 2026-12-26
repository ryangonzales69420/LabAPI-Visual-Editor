import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, Code2, Copy, Eye, EyeOff, Plus, Sparkles, Trash2, X } from 'lucide-react';
import {
  createDisplayKitElement,
  createDisplayKitFrame,
  defaultDisplayKitCanvas,
  DISPLAYKIT_ALIGNS,
  DISPLAYKIT_FONTS,
  DISPLAYKIT_JUSTIFY,
  DISPLAYKIT_TEXT_ANCHORS,
  DYNAMIC_PLACEHOLDERS,
  SCP_SL_HUD_ANCHORS,
} from '../data/catalog';
import type {
  DisplayKitAlign,
  DisplayKitCanvasConfig,
  DisplayKitElement,
  DisplayKitFont,
  DisplayKitJustify,
  DisplayKitTextAnchor,
} from '../types/blocks';
import { getLoopTokensForContext, type LoopContext } from '../utils/cassieWords';
import {
  hasTmpOnlyTags,
  renderRichTextPreview,
  RICH_TEXT_PRESETS,
  wrapSelectionWithTag,
} from '../utils/richText';
import { resolveDisplayKitAbsEdges, type ProjectVarsInfo } from '../utils/state';

interface DisplayKitStudioProps {
  canvasName: string;
  canvas: DisplayKitCanvasConfig;
  elements: DisplayKitElement[];
  projectVars?: ProjectVarsInfo;
  loopContext?: LoopContext;
  onSave: (canvas: DisplayKitCanvasConfig, elements: DisplayKitElement[]) => void;
  onClose: () => void;
}

function hexToRgb01(hex: string): [number, number, number] {
  const clean = (hex || '#000000').replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean.padEnd(6, '0');
  const n = parseInt(full.slice(0, 6), 16);
  const r = ((n >> 16) & 255) / 255;
  const g = ((n >> 8) & 255) / 255;
  const b = (n & 255) / 255;
  return [Number(r.toFixed(2)), Number(g.toFixed(2)), Number(b.toFixed(2))];
}

function hexToRgbaCss(hex: string, opacityPct: number): string {
  const clean = (hex || '#000000').replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean.padEnd(6, '0');
  const n = parseInt(full.slice(0, 6), 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  return `rgba(${r}, ${g}, ${b}, ${Math.max(0, Math.min(1, opacityPct / 100))})`;
}

function anchorToFlexAlign(anchor: DisplayKitTextAnchor): { alignItems: string; justifyContent: string; textAlign: 'left' | 'center' | 'right' } {
  const textAlign = anchor.includes('Left') ? 'left' : anchor.includes('Right') ? 'right' : 'center';
  const alignItems = anchor.includes('Left') ? 'flex-start' : anchor.includes('Right') ? 'flex-end' : 'center';
  const justifyContent = anchor.startsWith('Upper') ? 'flex-start' : anchor.startsWith('Lower') ? 'flex-end' : 'center';
  return { alignItems, justifyContent, textAlign };
}

const SAMPLE_TOKENS: Array<[RegExp, string]> = [
  [/[\[{]player[\]}]/gi, 'AgentAlex'],
  [/[\[{]role[\]}]/gi, 'NtfSergeant'],
  [/[\[{]customClass[\]}]/gi, 'GOC Operative'],
  [/[\[{]customRole[\]}]/gi, 'GOC Operative'],
  [/[\[{]targetPlayer[\]}]/gi, 'TargetGuard'],
  [/[\[{]targetRole[\]}]/gi, 'FacilityGuard'],
  [/[\[{]targetCustomRole[\]}]/gi, 'O5 Agent'],
  [/[\[{]online[\]}]/gi, '14'],
  [/[\[{]playersOnline[\]}]/gi, '14'],
  [/[\[{]SCPsLeft[\]}]/gi, '2'],
  [/[\[{]humansLeft[\]}]/gi, '11'],
  [/[\[{]specCount[\]}]/gi, '3'],
  [/[\[{]roundTime[\]}]/gi, '04:32'],
  [/[\[{]time[\]}]/gi, '11:45:00'],
  [/[\[{]hp[\]}]/gi, '100'],
  [/[\[{]maxHp[\]}]/gi, '120'],
  [/[\[{]ahp[\]}]/gi, '25'],
  [/[\[{]loopIndex[\]}]/gi, '1'],
  [/[\[{]loopItem[\]}]/gi, 'Poisoned'],
  [/[\[{]loopValue[\]}]/gi, '1'],
  [/[\[{]loopDuration[\]}]/gi, '8.2s'],
  [/[\[{]str:[^\]}]+[\]}]/gi, '• Poisoned  x1  —  8.2s\n• MovementBoost  x20  —  14.0s'],
  [/[\[{]var:[^\]}]+[\]}]/gi, '3'],
];

function applySampleTokens(text: string): string {
  let out = text;
  for (const [re, val] of SAMPLE_TOKENS) out = out.replace(re, val);
  return out;
}

export const DisplayKitStudio: React.FC<DisplayKitStudioProps> = ({
  canvasName,
  canvas: initialCanvas,
  elements: initialElements,
  projectVars,
  loopContext,
  onSave,
  onClose,
}) => {
  const [canvas, setCanvas] = useState<DisplayKitCanvasConfig>(() => ({
    ...defaultDisplayKitCanvas(),
    ...initialCanvas,
  }));
  const [elements, setElements] = useState<DisplayKitElement[]>(() => {
    const cleaned = initialElements.filter((e) => e && (e.kind === 'text' || e.kind === 'frame'));
    return cleaned.length > 0 ? cleaned : [createDisplayKitElement()];
  });
  const [selectedId, setSelectedId] = useState<string | null>(() => {
    const cleaned = initialElements.filter((e) => e && (e.kind === 'text' || e.kind === 'frame'));
    return cleaned[0]?.id ?? null;
  });
  const [showCode, setShowCode] = useState(false);
  const [showHudGuide, setShowHudGuide] = useState(true);
  const [samplePreview, setSamplePreview] = useState(false);
  const stageHostRef = useRef<HTMLDivElement | null>(null);
  const textAreaRef = useRef<HTMLTextAreaElement | null>(null);
  const [stageScale, setStageScale] = useState(640 / 1920);
  const dragRef = useRef<{
    id: string;
    startClientX: number;
    startClientY: number;
    anchorX: 'left' | 'right';
    anchorY: 'top' | 'bottom';
    startXVal: number;
    startYVal: number;
  } | null>(null);
  const loopTokens = useMemo(
    () => (loopContext ? getLoopTokensForContext(loopContext) : []),
    [loopContext],
  );

  useEffect(() => {
    const el = stageHostRef.current;
    if (!el) return;
    const update = () => {
      const w = el.clientWidth;
      if (w > 0) setStageScale(w / 1920);
    };
    update();
    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', update);
      return () => window.removeEventListener('resize', update);
    }
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [showCode]);

  const selected = elements.find((e) => e.id === selectedId) ?? elements[0] ?? null;
  const frames = elements.filter((e) => e.kind === 'frame');

  const updateEl = (id: string, patch: Partial<DisplayKitElement>) => {
    setElements((prev) => prev.map((e) => (e.id === id ? { ...e, ...patch } : e)));
  };

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      const drag = dragRef.current;
      if (!drag) return;
      const dx = Math.round((e.clientX - drag.startClientX) / (stageScale || 1));
      const dy = Math.round((e.clientY - drag.startClientY) / (stageScale || 1));
      const nextX = drag.anchorX === 'right' ? drag.startXVal - dx : drag.startXVal + dx;
      const nextY = drag.anchorY === 'bottom' ? drag.startYVal - dy : drag.startYVal + dy;
      const clampedX = Math.max(-400, Math.min(1920, nextX));
      const clampedY = Math.max(-400, Math.min(1080, nextY));
      const patch: Partial<DisplayKitElement> = {
        posX: drag.anchorX,
        posY: drag.anchorY,
      };
      if (drag.anchorX === 'right') {
        patch.marginRight = clampedX;
        patch.marginLeft = 0;
      } else {
        patch.marginLeft = clampedX;
        patch.marginRight = 0;
      }
      if (drag.anchorY === 'bottom') {
        patch.marginBottom = clampedY;
        patch.marginTop = 0;
      } else {
        patch.marginTop = clampedY;
        patch.marginBottom = 0;
      }
      setElements((prev) => prev.map((el) => (el.id === drag.id ? { ...el, ...patch } : el)));
    };
    const onUp = () => {
      dragRef.current = null;
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
  }, [stageScale]);

  const startDragAbs = (e: React.PointerEvent, el: DisplayKitElement) => {
    if (el.positionMode !== 'absolute' || e.button !== 0) return;
    e.stopPropagation();
    setSelectedId(el.id);
    const edges = resolveDisplayKitAbsEdges(el);
    const anchorX: 'left' | 'right' = edges.anchorX === 'right' ? 'right' : 'left';
    const anchorY: 'top' | 'bottom' = edges.anchorY === 'bottom' ? 'bottom' : 'top';
    dragRef.current = {
      id: el.id,
      startClientX: e.clientX,
      startClientY: e.clientY,
      anchorX,
      anchorY,
      startXVal: anchorX === 'right' ? (edges.right ?? 0) : (edges.left ?? 0),
      startYVal: anchorY === 'bottom' ? (edges.bottom ?? 0) : (edges.top ?? 0),
    };
  };

  const insertTokenAtCursor = (el: DisplayKitElement, token: string) => {
    const ta = textAreaRef.current;
    const cur = el.text || '';
    const start = ta?.selectionStart ?? cur.length;
    const end = ta?.selectionEnd ?? cur.length;
    const next = cur.slice(0, start) + token + cur.slice(end);
    updateEl(el.id, { text: next });
    requestAnimationFrame(() => {
      if (textAreaRef.current) {
        textAreaRef.current.focus();
        textAreaRef.current.setSelectionRange(start + token.length, start + token.length);
      }
    });
  };

  const resolveParentFrameId = () =>
    selected?.kind === 'frame'
      ? selected.id
      : selected?.parentId && frames.some((f) => f.id === selected.parentId)
        ? selected.parentId
        : '';

  const addText = () => {
    const el = createDisplayKitElement('New DisplayText', resolveParentFrameId());
    el.name = `Text ${elements.length + 1}`;
    el.fontSize = 24;
    el.font = 'RobotoRegular';
    setElements((prev) => [...prev, el]);
    setSelectedId(el.id);
  };

  const addFrame = () => {
    const el = createDisplayKitFrame(`Frame ${elements.length + 1}`);
    setElements((prev) => [...prev, el]);
    setSelectedId(el.id);
  };

  const duplicateEl = (id: string) => {
    setElements((prev) => {
      const idx = prev.findIndex((e) => e.id === id);
      if (idx === -1) return prev;
      const src = prev[idx];
      const newId = `${src.kind}_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
      const copy: DisplayKitElement = { ...src, id: newId, name: `${src.name || src.kind} Copy` };
      const next = [...prev];
      next.splice(idx + 1, 0, copy);
      setSelectedId(newId);
      return next;
    });
  };

  const moveEl = (id: string, dir: -1 | 1) => {
    setElements((prev) => {
      const src = prev.find((e) => e.id === id);
      if (!src) return prev;
      const validIds = new Set(prev.filter((e) => e.kind === 'frame').map((e) => e.id));
      const parentOf = (e: DisplayKitElement) => (e.parentId && validIds.has(e.parentId) && e.parentId !== e.id ? e.parentId : '');
      const myParent = parentOf(src);
      const siblingIndices = prev
        .map((e, i) => ({ e, i }))
        .filter(({ e }) => parentOf(e) === myParent)
        .map(({ i }) => i);
      const pos = siblingIndices.indexOf(prev.findIndex((e) => e.id === id));
      const swapPos = pos + dir;
      if (pos === -1 || swapPos < 0 || swapPos >= siblingIndices.length) return prev;
      const next = [...prev];
      const a = siblingIndices[pos];
      const b = siblingIndices[swapPos];
      [next[a], next[b]] = [next[b], next[a]];
      return next;
    });
  };

  const applyPreset = (presetId: string) => {
    if (!presetId) return;
    if (presetId === 'hp-bar') {
      const hpAnchor = SCP_SL_HUD_ANCHORS.find((a) => a.id === 'hpBar')!;
      const frame = createDisplayKitFrame('HP Bar Overlay');
      frame.positionMode = 'absolute';
      frame.posX = 'left';
      frame.posY = 'bottom';
      frame.marginTop = 0;
      frame.marginRight = 0;
      frame.marginBottom = hpAnchor.bottom ?? 52;
      frame.marginLeft = hpAnchor.left ?? 72;
      frame.width = hpAnchor.width;
      frame.height = hpAnchor.height;
      frame.padding = 4;
      frame.bgColor = '#7f1d1d';
      frame.bgOpacity = 85;
      frame.borderColor = '#ef4444';
      frame.borderWidth = 1;
      frame.borderRadius = 4;
      frame.alignItems = 'FlexStart';
      frame.justifyContent = 'Center';
      const txt = createDisplayKitElement('[hp] / [maxHp] HP', frame.id);
      txt.name = 'HP Text';
      txt.font = 'RobotoBold';
      txt.fontSize = 15;
      txt.color = '#ffffff';
      txt.align = 'MiddleLeft';
      txt.marginLeft = 6;
      setCanvas((c) => ({ ...c, bgColor: '#000000', bgOpacity: 0, alignItems: 'FlexStart', justifyContent: 'FlexEnd' }));
      setElements([frame, txt]);
      setSelectedId(frame.id);
    } else if (presetId === 'above-hp') {
      const slot = SCP_SL_HUD_ANCHORS.find((a) => a.id === 'aboveHp')!;
      const frame = createDisplayKitFrame('Above HP Status');
      frame.positionMode = 'absolute';
      frame.posX = 'left';
      frame.posY = 'bottom';
      frame.marginTop = 0;
      frame.marginRight = 0;
      frame.marginBottom = slot.bottom ?? 84;
      frame.marginLeft = slot.left ?? 72;
      frame.width = slot.width;
      frame.height = slot.height;
      frame.padding = 2;
      frame.bgColor = '#0f172a';
      frame.bgOpacity = 80;
      frame.borderColor = '#38bdf8';
      frame.borderWidth = 1;
      frame.borderRadius = 4;
      frame.alignItems = 'FlexStart';
      frame.justifyContent = 'Center';
      const txt = createDisplayKitElement('[targetPlayer] · [targetRole]', frame.id);
      txt.name = 'Role Line';
      txt.font = 'RobotoRegular';
      txt.fontSize = 13;
      txt.color = '#e0f2fe';
      txt.align = 'MiddleLeft';
      txt.marginLeft = 6;
      setCanvas((c) => ({ ...c, bgColor: '#000000', bgOpacity: 0, alignItems: 'FlexStart', justifyContent: 'FlexEnd' }));
      setElements([frame, txt]);
      setSelectedId(frame.id);
    } else if (presetId === 'top-alert') {
      const frame = createDisplayKitFrame('Alert Frame');
      frame.width = 480;
      frame.height = 92;
      frame.padding = 12;
      frame.bgColor = '#0b1220';
      frame.bgOpacity = 90;
      frame.borderColor = '#38bdf8';
      frame.borderWidth = 2;
      frame.borderRadius = 8;
      frame.marginTop = 28;
      const title = createDisplayKitElement('FACILITY ALERT — [roundTime]', frame.id);
      title.name = 'Alert Title';
      title.fontSize = 24;
      title.color = '#7dd3fc';
      title.textOutlineWidth = 1;
      title.marginBottom = 4;
      const sub = createDisplayKitElement('Online: [online]  ·  SCPs Left: [SCPsLeft]', frame.id);
      sub.name = 'Alert Sub';
      sub.font = 'RobotoRegular';
      sub.fontSize = 16;
      sub.color = '#e2e8f0';
      setCanvas((c) => ({ ...c, bgColor: '#000000', bgOpacity: 0, alignItems: 'Center', justifyContent: 'FlexStart' }));
      setElements([frame, title, sub]);
      setSelectedId(frame.id);
    } else if (presetId === 'corner-status') {
      const frame = createDisplayKitFrame('Status Card');
      frame.width = 360;
      frame.height = 0;
      frame.padding = 14;
      frame.bgColor = '#0f172a';
      frame.bgOpacity = 88;
      frame.borderColor = '#a78bfa';
      frame.borderWidth = 2;
      frame.borderRadius = 6;
      frame.positionMode = 'absolute';
      frame.posX = 'left';
      frame.posY = 'top';
      frame.marginTop = 24;
      frame.marginLeft = 24;
      const title = createDisplayKitElement('ACTIVE STATUS', frame.id);
      title.name = 'Card Title';
      title.fontSize = 18;
      title.color = '#c4b5fd';
      title.align = 'MiddleLeft';
      title.marginBottom = 6;
      const body = createDisplayKitElement('[player] · [role]\n[str:fxList]', frame.id);
      body.name = 'Status Body';
      body.font = 'RobotoRegular';
      body.fontSize = 15;
      body.color = '#f1f5f9';
      body.align = 'UpperLeft';
      setCanvas((c) => ({ ...c, bgColor: '#000000', bgOpacity: 0, alignItems: 'FlexStart', justifyContent: 'FlexStart' }));
      setElements([frame, title, body]);
      setSelectedId(frame.id);
    }
  };

  const snapElementToHud = (elId: string, anchorId: string) => {
    const anchor = SCP_SL_HUD_ANCHORS.find((a) => a.id === anchorId);
    if (!anchor) return;
    updateEl(elId, {
      positionMode: 'absolute',
      parentId: '',
      posX: anchor.right !== undefined ? 'right' : 'left',
      posY: anchor.bottom !== undefined ? 'bottom' : 'top',
      marginTop: anchor.top ?? 0,
      marginRight: anchor.right ?? 0,
      marginBottom: anchor.bottom ?? 0,
      marginLeft: anchor.left ?? 0,
      width: anchor.width,
      height: anchor.height,
    });
  };

  const removeEl = (id: string) => {
    setElements((prev) => {
      const next = prev
        .filter((e) => e.id !== id)
        .map((e) => (e.parentId === id ? { ...e, parentId: '' } : e));
      if (selectedId === id) setSelectedId(next[0]?.id ?? null);
      return next;
    });
  };

  const previewCode = useMemo(() => {
    const [br, bg, bb] = hexToRgb01(canvas.bgColor);
    const ba = Number((canvas.bgOpacity / 100).toFixed(2));
    const lines = [
      'using DisplayKit.Elements;',
      'using DisplayKit.Enums;',
      'using UnityEngine;',
      'using UnityEngine.UIElements;',
      '',
      `// Canvas: ${canvasName || 'custom_canvas'} (LabAPI 15.0 DisplayKit)`,
      'DisplayCanvas canvas = DisplayCanvas.Create();',
      `canvas.SortOrder = ${Math.round(Number(canvas.sortOrder ?? 0))};`,
      'canvas.Flex.Shrink = 0f;',
      'canvas.Flex.Grow = 1f;',
      'canvas.Flex.Direction = FlexDirection.Column;',
      `canvas.Background.Color = new Color(${br}f, ${bg}f, ${bb}f, ${ba}f);`,
      `canvas.Align.AlignItems = Align.${canvas.alignItems};`,
      `canvas.Align.JustifyContent = Justify.${canvas.justifyContent};`,
    ];

    const enabled = elements.filter((e) => e.enabled);
    const varMap = new Map<string, string>();
    const emitElementCode = (el: DisplayKitElement, idx: number, parentExpr: string) => {
      const isFrame = el.kind === 'frame';
      const varName = `${isFrame ? 'frame' : 'text'}${idx + 1}`;
      varMap.set(el.id, varName);
      const [fr, fg, fb] = hexToRgb01(el.bgColor || '#0f172a');
      const fa = Number(((el.bgOpacity ?? (isFrame ? 85 : 0)) / 100).toFixed(2));
      const [sr, sg, sb] = hexToRgb01(el.borderColor || '#38bdf8');
      const bw = el.borderWidth ?? 0;
      const brd = el.borderRadius ?? 0;
      const rot = el.rotation ?? 0;
      const w = el.width ?? 0;
      const h = el.height ?? 0;
      const pd = el.padding ?? 0;
      const posMode = el.positionMode || 'flow';
      const fontEnum = el.font === 'RobotoBlack' ? 'RobotoBold' : el.font;

      lines.push('');
      if (isFrame) {
        lines.push(`DisplayElement ${varName} = ${parentExpr}.AddElement();`);
        lines.push(`${varName}.Flex.Direction = FlexDirection.${el.flexDirection === 'Row' ? 'Row' : 'Column'};`);
        lines.push(`${varName}.Align.AlignItems = Align.${el.alignItems || 'Center'};`);
        lines.push(`${varName}.Align.JustifyContent = Justify.${el.justifyContent || 'Center'};`);
      } else {
        const [r, g, b] = hexToRgb01(el.color);
        const escaped = el.text.replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\r/g, '').replace(/\n/g, '\\n');
        lines.push(`DisplayText ${varName} = ${parentExpr}.AddText("${escaped}");`);
        lines.push(`${varName}.Text.Font = FontType.${fontEnum};`);
        lines.push(`${varName}.Text.FontSize = ${el.fontSize}f;`);
        lines.push(`${varName}.Text.Color = new Color(${r}f, ${g}f, ${b}f, 1f);`);
        lines.push(`${varName}.Text.Align = TextAnchor.${el.align};`);
        lines.push(`${varName}.Text.Wrap = WhiteSpace.${el.textWrap === false ? 'NoWrap' : 'Normal'};`);
        lines.push(`${varName}.Text.Overflow = TextOverflow.Clip;`);
        const tow = el.textOutlineWidth ?? 0;
        if (tow > 0) {
          const [or, og, ob] = hexToRgb01(el.textOutlineColor || '#000000');
          lines.push(`${varName}.Text.OutlineWidth = ${tow}f;`);
          lines.push(`${varName}.Text.OutlineColor = new Color(${or}f, ${og}f, ${ob}f, 1f);`);
        }
      }

      if (fa > 0) lines.push(`${varName}.Background.Color = new Color(${fr}f, ${fg}f, ${fb}f, ${fa}f);`);
      if (bw > 0) {
        lines.push(`${varName}.Border.Width = ${bw}f;`);
        lines.push(`${varName}.Border.Color = new Color(${sr}f, ${sg}f, ${sb}f, 1f);`);
      }
      if (brd > 0) lines.push(`${varName}.Border.Radius = ${brd}f;`);
      if (w > 0) lines.push(`${varName}.Size.Width = ${w}f;`);
      if (h > 0) lines.push(`${varName}.Size.Height = ${h}f;`);
      if (pd > 0) {
        lines.push(`${varName}.Spacing.PaddingTop = ${pd}f; ${varName}.Spacing.PaddingRight = ${pd}f; ${varName}.Spacing.PaddingBottom = ${pd}f; ${varName}.Spacing.PaddingLeft = ${pd}f;`);
      }
      const mt = Number(el.marginTop ?? 0);
      const mr = Number(el.marginRight ?? 0);
      const mb = Number(el.marginBottom ?? 0);
      const ml = Number(el.marginLeft ?? 0);
      if (posMode === 'absolute') {
        lines.push(`${varName}.Position.Position = Position.Absolute;`);
        const edges = resolveDisplayKitAbsEdges(el);
        if (edges.top !== undefined) lines.push(`${varName}.Position.Top = ${edges.top}f;`);
        if (edges.right !== undefined) lines.push(`${varName}.Position.Right = ${edges.right}f;`);
        if (edges.bottom !== undefined) lines.push(`${varName}.Position.Bottom = ${edges.bottom}f;`);
        if (edges.left !== undefined) lines.push(`${varName}.Position.Left = ${edges.left}f;`);
      } else {
        if (mt !== 0) lines.push(`${varName}.Spacing.MarginTop = ${mt}f;`);
        if (mr !== 0) lines.push(`${varName}.Spacing.MarginRight = ${mr}f;`);
        if (mb !== 0) lines.push(`${varName}.Spacing.MarginBottom = ${mb}f;`);
        if (ml !== 0) lines.push(`${varName}.Spacing.MarginLeft = ${ml}f;`);
      }
      if (Math.abs(rot) > 0.01) {
        lines.push(`${varName}.Transform.Rotate = new UnityEngine.UIElements.Rotate(${rot}f);`);
      }
    };

    // Emit root elements first, then parented children
    const rootEls = enabled.filter((e) => !e.parentId || !enabled.some((p) => p.id === e.parentId && p.kind === 'frame' && p.id !== e.id));
    let seq = 0;
    const visit = (el: DisplayKitElement, parentExpr: string) => {
      const idx = seq++;
      emitElementCode(el, idx, parentExpr);
      const myVar = varMap.get(el.id) || 'canvas';
      if (el.kind === 'frame') {
        enabled
          .filter((child) => child.parentId === el.id && child.id !== el.id)
          .forEach((child) => visit(child, myVar));
      }
    };
    rootEls.forEach((el) => visit(el, 'canvas'));

    lines.push('');
    lines.push('canvas.Spawn();');
    return lines.join('\n');
  }, [canvas, canvasName, elements]);

  const alignCss = DISPLAYKIT_ALIGNS.find((a) => a.id === canvas.alignItems)?.css ?? 'center';
  const justifyCss = DISPLAYKIT_JUSTIFY.find((j) => j.id === canvas.justifyContent)?.css ?? 'center';

  const inputCls =
    'h-6 px-1.5 text-[11px] bg-[var(--bg-input)] border border-[var(--border-main)] rounded-[2px] text-[var(--text-main)] focus:outline-none focus:border-[#38bdf8]';

  // Ordered sidebar list: root items followed immediately by their children
  const validFrameIds = new Set(frames.map((f) => f.id));
  const sidebarRootEls = elements.filter((e) => !e.parentId || !validFrameIds.has(e.parentId) || e.parentId === e.id);
  const sidebarOrdered: Array<{ el: DisplayKitElement; nested: boolean }> = [];
  sidebarRootEls.forEach((el) => {
    sidebarOrdered.push({ el, nested: false });
    if (el.kind === 'frame') {
      elements
        .filter((c) => c.parentId === el.id && c.id !== el.id)
        .forEach((child) => sidebarOrdered.push({ el: child, nested: true }));
    }
  });

  const enabledElements = elements.filter((e) => e.enabled);
  const enabledFrameIds = new Set(enabledElements.filter((e) => e.kind === 'frame').map((e) => e.id));
  const rootPreviewEls = enabledElements.filter((e) => !e.parentId || !enabledFrameIds.has(e.parentId) || e.parentId === e.id);

  const renderPreviewElement = (el: DisplayKitElement): React.ReactNode => {
    const normalizedFont = el.font === 'RobotoBlack' ? 'RobotoBold' : el.font;
    const fontMeta = DISPLAYKIT_FONTS.find((f) => f.id === normalizedFont) ?? DISPLAYKIT_FONTS[0];
    const isSelected = selected?.id === el.id;
    const isFrame = el.kind === 'frame';
    const rot = el.rotation ?? 0;
    const bw = el.borderWidth ?? 0;
    const brd = el.borderRadius ?? 0;
    const bgOp = el.bgOpacity ?? (isFrame ? 85 : 0);
    const isAbs = el.positionMode === 'absolute';
    const absEdges = isAbs ? resolveDisplayKitAbsEdges(el) : null;
    const tow = el.textOutlineWidth ?? 0;

    // Rendered at native 1920×1080 virtual pixels inside a scaled stage so sizes match Unity UI Toolkit 1:1.
    const sharedStyle: React.CSSProperties = {
      boxSizing: 'border-box',
      position: isAbs ? 'absolute' : 'relative',
      backgroundColor: bgOp > 0 ? hexToRgbaCss(el.bgColor || '#0f172a', bgOp) : 'transparent',
      borderStyle: bw > 0 ? 'solid' : 'none',
      borderWidth: bw > 0 ? `${bw}px` : '0px',
      borderColor: el.borderColor || '#38bdf8',
      borderRadius: `${brd}px`,
      width: el.width && el.width > 0 ? `${el.width}px` : undefined,
      height: el.height && el.height > 0 ? `${el.height}px` : undefined,
      padding: el.padding ? `${el.padding}px` : undefined,
      overflow: el.kind === 'text' ? 'hidden' : undefined,
      ...(isAbs && absEdges
        ? {
            top: absEdges.top !== undefined ? `${absEdges.top}px` : undefined,
            right: absEdges.right !== undefined ? `${absEdges.right}px` : undefined,
            bottom: absEdges.bottom !== undefined ? `${absEdges.bottom}px` : undefined,
            left: absEdges.left !== undefined ? `${absEdges.left}px` : undefined,
          }
        : {
            marginTop: `${el.marginTop}px`,
            marginBottom: `${el.marginBottom}px`,
            marginLeft: `${el.marginLeft}px`,
            marginRight: `${el.marginRight}px`,
          }),
      transform: rot !== 0 ? `rotate(${rot}deg)` : undefined,
      transformOrigin: 'center center',
    };

    if (isFrame) {
      const children = enabledElements.filter((c) => c.parentId === el.id && c.id !== el.id);
      const isRow = el.flexDirection === 'Row';
      const frameAlignCss = DISPLAYKIT_ALIGNS.find((a) => a.id === (el.alignItems || 'Center'))?.css ?? 'center';
      const frameJustifyCss = DISPLAYKIT_JUSTIFY.find((j) => j.id === (el.justifyContent || 'Center'))?.css ?? 'center';
      return (
        <div
          key={el.id}
          onPointerDown={(e) => startDragAbs(e, el)}
          onClick={(e) => {
            e.stopPropagation();
            setSelectedId(el.id);
          }}
          className={`${isAbs ? 'cursor-move' : 'cursor-pointer'} flex ${isRow ? 'flex-row' : 'flex-col'} ${
            isSelected ? 'outline outline-2 outline-dashed outline-[#38bdf8]' : ''
          }`}
          style={{ ...sharedStyle, alignItems: frameAlignCss, justifyContent: frameJustifyCss }}
        >
          {children.map((child) => renderPreviewElement(child))}
        </div>
      );
    }

    const anchorCss = anchorToFlexAlign(el.align);
    const wraps = el.textWrap !== false;
    const displayText = samplePreview ? applySampleTokens(el.text || '') : (el.text || '');
    return (
      <div
        key={el.id}
        onPointerDown={(e) => startDragAbs(e, el)}
        onClick={(e) => {
          e.stopPropagation();
          setSelectedId(el.id);
        }}
        className={`${isAbs ? 'cursor-move' : 'cursor-pointer'} flex flex-col ${
          isSelected ? 'outline outline-2 outline-dashed outline-[#38bdf8]' : ''
        }`}
        style={{
          ...sharedStyle,
          color: el.color,
          fontFamily: el.font.includes('Mono') ? 'ui-monospace, SFMono-Regular, monospace' : "'IBM Plex Sans', Roboto, sans-serif",
          fontWeight: fontMeta.weight,
          fontStyle: fontMeta.style,
          fontSize: `${el.fontSize}px`,
          lineHeight: 1.2,
          textAlign: anchorCss.textAlign,
          justifyContent: anchorCss.justifyContent,
          alignItems: anchorCss.alignItems,
          whiteSpace: wraps ? 'pre-wrap' : 'nowrap',
          overflowWrap: wraps ? 'anywhere' : 'normal',
          wordBreak: wraps ? 'break-word' : 'normal',
          WebkitTextStroke: tow > 0 ? `${tow}px ${el.textOutlineColor || '#000000'}` : undefined,
          paintOrder: tow > 0 ? 'stroke fill' : undefined,
        }}
      >
        {renderRichTextPreview(displayText)}
      </div>
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
      <div
        className="w-full max-w-[1160px] h-[680px] flex flex-col border rounded-[2px] overflow-hidden"
        style={{ backgroundColor: 'var(--bg-panel)', borderColor: 'var(--border-main)', color: 'var(--text-main)' }}
      >
        {/* Header */}
        <div
          className="h-10 px-3 flex items-center justify-between border-b shrink-0"
          style={{ backgroundColor: 'var(--bg-bar)', borderColor: 'var(--border-subtle)' }}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-2 h-2 bg-[#38bdf8]" />
            <span className="text-[12.5px] font-semibold truncate">
              DisplayKit Studio — {canvasName || 'canvas'}
            </span>
            <span className="text-[10.5px] font-mono hidden sm:inline" style={{ color: 'var(--text-muted)' }}>
              LabAPI 15.0
            </span>
          </div>
          <div className="flex items-center gap-2">
            <select
              value=""
              onChange={(e) => {
                applyPreset(e.target.value);
                e.target.value = '';
              }}
              aria-label="Quick HUD preset"
              className="h-6 px-1.5 text-[11px] bg-[var(--bg-card)] border border-[var(--border-main)] rounded-[2px] text-[var(--text-main)] hover:bg-[var(--bg-hover)] focus:outline-none focus:border-[#38bdf8]"
            >
              <option value="">Quick HUD Presets...</option>
              <option value="hp-bar">HP Bar (Bottom-Left)</option>
              <option value="above-hp">Above HP / AHP Status</option>
              <option value="top-alert">Top Alert Banner</option>
              <option value="corner-status">Corner Status Card</option>
            </select>
            <button
              type="button"
              onClick={() => setShowHudGuide((s) => !s)}
              className={`inline-flex items-center gap-1 h-6 px-2 text-[11px] rounded-[2px] border ${
                showHudGuide
                  ? 'bg-red-500/15 border-red-500/50 text-red-400'
                  : 'bg-[var(--bg-card)] border-[var(--border-main)] text-[var(--text-main)] hover:bg-[var(--bg-hover)]'
              }`}
              title="Show real SCP:SL 1920×1080 HUD positions (HP bar, AHP, Stamina, Ammo, Broadcast)"
            >
              HUD Guide
            </button>
            <button
              type="button"
              onClick={() => setSamplePreview((s) => !s)}
              className={`inline-flex items-center gap-1 h-6 px-2 text-[11px] rounded-[2px] border ${
                samplePreview
                  ? 'bg-emerald-500/15 border-emerald-500/50 text-emerald-500'
                  : 'bg-[var(--bg-card)] border-[var(--border-main)] text-[var(--text-main)] hover:bg-[var(--bg-hover)]'
              }`}
              title="Preview placeholders with sample values"
            >
              <Sparkles className="w-3 h-3" />
              Sample Data
            </button>
            <button
              type="button"
              onClick={() => setShowCode((s) => !s)}
              className={`inline-flex items-center gap-1 h-6 px-2 text-[11px] rounded-[2px] border ${
                showCode
                  ? 'bg-sky-500/15 border-sky-500/50 text-sky-500'
                  : 'bg-[var(--bg-card)] border-[var(--border-main)] text-[var(--text-main)] hover:bg-[var(--bg-hover)]'
              }`}
            >
              <Code2 className="w-3 h-3" />
              C# Preview
            </button>
            <button
              type="button"
              onClick={() => {
                onSave(canvas, elements);
                onClose();
              }}
              className="h-6 px-3 text-[11px] font-semibold rounded-[2px] bg-[#0284c7] hover:bg-[#0369a1] text-white"
            >
              Save Canvas
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close studio"
              className="w-6 h-6 flex items-center justify-center rounded-[2px] hover:bg-[var(--bg-hover)]"
              style={{ color: 'var(--text-muted)' }}
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Snapshot notice */}
        <div
          className="px-3 py-1.5 border-b text-[11px] flex items-center gap-2 shrink-0"
          style={{ backgroundColor: 'var(--bg-nested)', borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}
        >
          <span className="font-semibold text-amber-500">Snapshot only:</span>
          <span>
            Placeholders are evaluated once when Show or Edit runs — they do not live-refresh automatically.
          </span>
        </div>

        {/* Body */}
        <div className="flex-1 min-h-0 grid grid-cols-[260px_1fr_285px]">
          {/* Left: Elements */}
          <div
            className="border-r flex flex-col min-h-0"
            style={{ backgroundColor: 'var(--bg-bar)', borderColor: 'var(--border-subtle)' }}
          >
            <div className="p-2 border-b space-y-1.5" style={{ borderColor: 'var(--border-subtle)' }}>
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold">Elements</span>
                <span className="text-[10px] font-mono" style={{ color: 'var(--text-muted)' }}>{elements.length} items</span>
              </div>
              <div className="grid grid-cols-2 gap-1">
                <button
                  type="button"
                  onClick={addText}
                  className="inline-flex items-center justify-center gap-0.5 h-6 px-1.5 text-[10px] font-medium rounded-[2px] bg-[#0284c7]/20 border border-[#0284c7]/40 text-[#0284c7] hover:bg-[#0284c7]/30"
                >
                  <Plus className="w-3 h-3" />
                  Text
                </button>
                <button
                  type="button"
                  onClick={addFrame}
                  className="inline-flex items-center justify-center gap-0.5 h-6 px-1.5 text-[10px] font-medium rounded-[2px] bg-[#7c3aed]/20 border border-[#a78bfa]/40 text-[#7c3aed] hover:bg-[#7c3aed]/30"
                >
                  <Plus className="w-3 h-3" />
                  Frame
                </button>
              </div>
            </div>
            <div className="flex-1 overflow-y-auto p-1.5 space-y-1">
              {sidebarOrdered.map(({ el, nested }) => {
                const badgeCls =
                  el.kind === 'frame'
                    ? 'bg-[#7c3aed]/25 text-[#7c3aed]'
                    : 'bg-[#0284c7]/20 text-[#0284c7]';
                const badgeChar = el.kind === 'frame' ? 'F' : 'T';
                const elLabel = el.name || el.text || el.kind;
                return (
                  <div
                    key={el.id}
                    onClick={() => setSelectedId(el.id)}
                    className={`px-1.5 py-1.5 rounded-[2px] border cursor-pointer flex items-center gap-1 ${nested ? 'ml-3' : ''} ${
                      selected?.id === el.id
                        ? 'bg-[var(--bg-hover)] border-[#38bdf8]/70 text-[var(--text-main)]'
                        : 'bg-[var(--bg-card)] border-[var(--border-subtle)] text-[var(--text-muted)] hover:bg-[var(--bg-hover)]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        updateEl(el.id, { enabled: !el.enabled });
                      }}
                      className="text-[var(--text-muted)] hover:text-white shrink-0"
                      aria-label={`${el.enabled ? 'Hide' : 'Show'} ${elLabel}`}
                      title={el.enabled ? 'Hide' : 'Show'}
                    >
                      {el.enabled ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                    </button>
                    <span className={`text-[10px] font-mono px-1 rounded-[2px] shrink-0 ${badgeCls}`}>
                      {badgeChar}
                    </span>
                    <span className={`text-[11px] truncate flex-1 min-w-0 ${!el.enabled ? 'line-through opacity-50' : ''}`}>
                      {elLabel}
                    </span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        moveEl(el.id, -1);
                      }}
                      className="text-[var(--text-muted)] hover:text-white shrink-0"
                      aria-label={`Move ${elLabel} up`}
                      title="Move up"
                    >
                      <ArrowUp className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        moveEl(el.id, 1);
                      }}
                      className="text-[var(--text-muted)] hover:text-white shrink-0"
                      aria-label={`Move ${elLabel} down`}
                      title="Move down"
                    >
                      <ArrowDown className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        duplicateEl(el.id);
                      }}
                      className="text-[var(--text-muted)] hover:text-[#0284c7] shrink-0"
                      aria-label={`Duplicate ${elLabel}`}
                      title="Duplicate element"
                    >
                      <Copy className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        removeEl(el.id);
                      }}
                      className="text-[var(--text-muted)] hover:text-[#f87171] shrink-0"
                      aria-label={`Delete ${elLabel}`}
                      title="Delete element"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Center: 16:9 Live Preview */}
          <div
            className="flex flex-col min-h-0 p-4 gap-3 overflow-auto items-center justify-center"
            style={{ backgroundColor: 'var(--bg-canvas)' }}
          >
            {showCode ? (
              <pre
                className="w-full h-full overflow-auto p-4 border rounded-[2px] font-mono text-[11.5px] leading-relaxed select-text"
                style={{
                  backgroundColor: 'var(--bg-input)',
                  borderColor: 'var(--border-main)',
                  color: 'var(--syn-plain)',
                }}
              >
                {previewCode}
              </pre>
            ) : (
              <div ref={stageHostRef} className="w-full max-w-[640px] aspect-video relative border border-[#333] bg-[#1a1d22] overflow-hidden">
                {/* Subtle simulated SCP:SL backdrop */}
                <div className="absolute inset-0 bg-gradient-to-b from-[#16191f] via-[#101216] to-[#0a0b0d]" />
                {/* Native 1920×1080 DisplayCanvas stage scaled uniformly to fit preview */}
                <div
                  className="absolute top-0 left-0 flex flex-col"
                  style={{
                    width: '1920px',
                    height: '1080px',
                    transform: `scale(${stageScale})`,
                    transformOrigin: 'top left',
                    backgroundColor: hexToRgbaCss(canvas.bgColor, canvas.bgOpacity),
                    alignItems: alignCss,
                    justifyContent: justifyCss,
                  }}
                >
                  {showHudGuide && (
                    <div className="pointer-events-none absolute inset-0">
                      {/* Simulated subtle SCP:SL bottom-left HP heart icon silhouette */}
                      <div
                        style={{
                          position: 'absolute',
                          bottom: '50px',
                          left: '34px',
                          width: '28px',
                          height: '28px',
                          borderRadius: '4px',
                          border: '2px solid rgba(239,68,68,0.55)',
                          backgroundColor: 'rgba(239,68,68,0.16)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          color: 'rgba(255,255,255,0.75)',
                          fontSize: '16px',
                          fontWeight: 700,
                        }}
                      >
                        +
                      </div>
                      {SCP_SL_HUD_ANCHORS.filter((a) => a.showInGuide).map((a) => (
                        <div
                          key={a.id}
                          style={{
                            position: 'absolute',
                            top: a.top !== undefined ? `${a.top}px` : undefined,
                            right: a.right !== undefined ? `${a.right}px` : undefined,
                            bottom: a.bottom !== undefined ? `${a.bottom}px` : undefined,
                            left: a.left !== undefined ? `${a.left}px` : undefined,
                            width: `${a.width}px`,
                            height: `${a.height}px`,
                            border: `2px dashed ${a.color}`,
                            backgroundColor: `${a.color}18`,
                            display: 'flex',
                            alignItems: 'center',
                            paddingLeft: '8px',
                            fontSize: '13px',
                            fontWeight: 600,
                            color: a.color,
                            fontFamily: 'ui-monospace, SFMono-Regular, monospace',
                            boxSizing: 'border-box',
                          }}
                        >
                          {a.label}
                        </div>
                      ))}
                      {/* Real crosshair center dot */}
                      <div
                        style={{
                          position: 'absolute',
                          top: '536px',
                          left: '956px',
                          width: '8px',
                          height: '8px',
                          borderRadius: '9999px',
                          border: '2px solid rgba(255,255,255,0.65)',
                        }}
                      />
                    </div>
                  )}
                  {rootPreviewEls.map((el) => renderPreviewElement(el))}
                </div>
              </div>
            )}
            <div className="text-[10.5px] font-mono" style={{ color: 'var(--text-muted)' }}>
              Exact 1920×1080 stage ({Math.round(stageScale * 100)}%) · Drag absolute elements to move · SortOrder {Math.round(Number(canvas.sortOrder ?? 0))}
            </div>
          </div>

          {/* Right: Properties */}
          <div
            className="border-l overflow-y-auto p-3 space-y-4 text-[11px]"
            style={{ backgroundColor: 'var(--bg-bar)', borderColor: 'var(--border-subtle)' }}
          >
            <section className="space-y-2">
              <div className="text-[10.5px] font-semibold uppercase tracking-wide text-[#0284c7]">
                DisplayCanvas
              </div>
              <label className="block space-y-1">
                <span style={{ color: 'var(--text-muted)' }}>SortOrder (layering)</span>
                <input
                  type="number"
                  step={1}
                  value={Math.round(Number(canvas.sortOrder ?? 0))}
                  onChange={(e) => setCanvas((c) => ({ ...c, sortOrder: Math.round(Number(e.target.value) || 0) }))}
                  className={`${inputCls} w-full tabular-nums`}
                  title="Higher SortOrder renders on top of lower canvases"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-[var(--text-muted)]">Background.Color</span>
                <div className="flex items-center gap-1.5">
                  <input
                    type="color"
                    value={canvas.bgColor}
                    onChange={(e) => setCanvas((c) => ({ ...c, bgColor: e.target.value }))}
                    className="w-7 h-6 bg-[var(--bg-input)] border border-[var(--border-main)] rounded-[2px] cursor-pointer"
                  />
                  <input
                    type="text"
                    value={canvas.bgColor}
                    onChange={(e) => setCanvas((c) => ({ ...c, bgColor: e.target.value }))}
                    className={`${inputCls} flex-1 font-mono`}
                  />
                </div>
              </label>
              <label className="block space-y-1">
                <div className="flex justify-between text-[var(--text-muted)]">
                  <span>Background Opacity</span>
                  <span className="tabular-nums">{canvas.bgOpacity}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={canvas.bgOpacity}
                  onChange={(e) => setCanvas((c) => ({ ...c, bgOpacity: Number(e.target.value) }))}
                  className="w-full accent-[#38bdf8]"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-[var(--text-muted)]">Align.AlignItems</span>
                <select
                  value={canvas.alignItems}
                  onChange={(e) => setCanvas((c) => ({ ...c, alignItems: e.target.value as DisplayKitAlign }))}
                  className={`${inputCls} w-full`}
                >
                  {DISPLAYKIT_ALIGNS.map((a) => (
                    <option key={a.id} value={a.id}>{a.label}</option>
                  ))}
                </select>
              </label>
              <label className="block space-y-1">
                <span className="text-[var(--text-muted)]">Align.JustifyContent</span>
                <select
                  value={canvas.justifyContent}
                  onChange={(e) => setCanvas((c) => ({ ...c, justifyContent: e.target.value as DisplayKitJustify }))}
                  className={`${inputCls} w-full`}
                >
                  {DISPLAYKIT_JUSTIFY.map((j) => (
                    <option key={j.id} value={j.id}>{j.label}</option>
                  ))}
                </select>
              </label>
            </section>

            {selected && (
              <section className="space-y-2 pt-3 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
                <div className="text-[10.5px] font-semibold uppercase tracking-wide">
                  {selected.kind === 'frame' ? 'DisplayElement (Frame)' : 'DisplayText'}
                </div>
                <label className="block space-y-1">
                  <span style={{ color: 'var(--text-muted)' }}>Label</span>
                  <input
                    type="text"
                    value={selected.name}
                    onChange={(e) => updateEl(selected.id, { name: e.target.value })}
                    className={`${inputCls} w-full`}
                  />
                </label>
                {frames.some((f) => f.id !== selected.id) && (
                  <label className="block space-y-1">
                    <span style={{ color: 'var(--text-muted)' }}>Parent Container</span>
                    <select
                      value={selected.parentId || ''}
                      onChange={(e) => updateEl(selected.id, { parentId: e.target.value })}
                      className={`${inputCls} w-full`}
                    >
                      <option value="">Canvas (Root)</option>
                      {frames
                        .filter((f) => f.id !== selected.id)
                        .map((f) => (
                          <option key={f.id} value={f.id}>Inside Frame: {f.name || f.id}</option>
                        ))}
                    </select>
                  </label>
                )}
                {selected.kind === 'frame' && (
                  <>
                    <label className="block space-y-1">
                      <span style={{ color: 'var(--text-muted)' }}>Flex.Direction</span>
                      <select
                        value={selected.flexDirection || 'Column'}
                        onChange={(e) => updateEl(selected.id, { flexDirection: e.target.value as 'Column' | 'Row' })}
                        className={`${inputCls} w-full`}
                      >
                        <option value="Column">Column (Vertical Stack)</option>
                        <option value="Row">Row (Horizontal)</option>
                      </select>
                    </label>
                    <label className="block space-y-1">
                      <span style={{ color: 'var(--text-muted)' }}>Align.AlignItems</span>
                      <select
                        value={selected.alignItems || 'Center'}
                        onChange={(e) => updateEl(selected.id, { alignItems: e.target.value as DisplayKitAlign })}
                        className={`${inputCls} w-full`}
                      >
                        {DISPLAYKIT_ALIGNS.map((a) => (
                          <option key={a.id} value={a.id}>{a.label}</option>
                        ))}
                      </select>
                    </label>
                    <label className="block space-y-1">
                      <span style={{ color: 'var(--text-muted)' }}>Align.JustifyContent</span>
                      <select
                        value={selected.justifyContent || 'Center'}
                        onChange={(e) => updateEl(selected.id, { justifyContent: e.target.value as DisplayKitJustify })}
                        className={`${inputCls} w-full`}
                      >
                        {DISPLAYKIT_JUSTIFY.map((j) => (
                          <option key={j.id} value={j.id}>{j.label}</option>
                        ))}
                      </select>
                    </label>
                  </>
                )}
                {selected.kind === 'text' && (
                  <>
                    <div className="space-y-1">
                      <span className="text-[9.5px] uppercase tracking-wide text-[var(--text-muted)]">RichText Formatting</span>
                      <div className="flex flex-wrap gap-1">
                        {RICH_TEXT_PRESETS.filter((p) => !p.tmpOnly).map((p) => (
                          <button
                            key={p.id}
                            type="button"
                            title={p.title}
                            onClick={() => {
                              const ta = textAreaRef.current;
                              const cur = selected.text || '';
                              const res = wrapSelectionWithTag(
                                cur,
                                ta?.selectionStart ?? cur.length,
                                ta?.selectionEnd ?? cur.length,
                                p.open,
                                p.close,
                              );
                              updateEl(selected.id, { text: res.value });
                              requestAnimationFrame(() => {
                                if (textAreaRef.current) {
                                  textAreaRef.current.focus();
                                  textAreaRef.current.setSelectionRange(res.selectionStart, res.selectionEnd);
                                }
                              });
                            }}
                            className="h-5 px-1.5 text-[9.5px] font-medium rounded-[2px] border border-[var(--border-main)] bg-[var(--bg-card)] hover:bg-[var(--bg-hover)] hover:border-[#38bdf8]/60 text-[var(--text-main)]"
                          >
                            {p.label}
                          </button>
                        ))}
                      </div>
                      {hasTmpOnlyTags(selected.text || '') && (
                        <div className="text-[9.5px] text-amber-400">
                          Note: &lt;align&gt;, &lt;voffset&gt;, &lt;pos&gt;, and &lt;space&gt; are TextMeshPro-only (hints/broadcasts) and may not work in DisplayKit UI Toolkit Text.
                        </div>
                      )}
                    </div>
                    <label className="block space-y-1">
                      <span className="text-[var(--text-muted)]">Text</span>
                      <textarea
                        ref={textAreaRef}
                        rows={2}
                        value={selected.text}
                        onChange={(e) => updateEl(selected.id, { text: e.target.value })}
                        className="w-full px-1.5 py-1 text-[11px] bg-[var(--bg-input)] border border-[var(--border-main)] rounded-[2px] text-[var(--text-main)] focus:outline-none focus:border-[#38bdf8] resize-none"
                      />
                    </label>
                    <div className="space-y-1.5">
                      {loopTokens.length > 0 && (
                        <div className="space-y-1 p-1.5 rounded-[2px] border border-amber-500/35 bg-amber-500/10">
                          <span className="text-[9.5px] uppercase tracking-wide font-semibold text-amber-400">
                            Active Loop Tokens (click to insert)
                          </span>
                          <div className="flex flex-wrap gap-1">
                            {loopTokens.map((lt) => (
                              <button
                                key={lt.token}
                                type="button"
                                onClick={() => insertTokenAtCursor(selected, lt.token)}
                                className="h-5 px-1.5 text-[9.5px] font-mono rounded-[2px] border border-amber-500/40 bg-[var(--bg-card)] hover:bg-amber-500/20 text-amber-300"
                                title={lt.meaning}
                              >
                                {lt.token}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                      {projectVars && (projectVars.numVars.length > 0 || projectVars.strVars.length > 0) && (
                        <div className="space-y-1">
                          <span className="text-[9.5px] uppercase tracking-wide text-[var(--text-muted)]">Project Variables</span>
                          <div className="flex flex-wrap gap-1">
                            {projectVars.numVars.map((vn) => (
                              <button
                                key={`num_${vn}`}
                                type="button"
                                onClick={() => insertTokenAtCursor(selected, `[var:${vn}]`)}
                                className="h-5 px-1.5 text-[9.5px] font-mono rounded-[2px] border border-emerald-500/40 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400"
                                title={`Insert number variable [var:${vn}]`}
                              >
                                [var:{vn}]
                              </button>
                            ))}
                            {projectVars.strVars.map((vs) => (
                              <button
                                key={`str_${vs}`}
                                type="button"
                                onClick={() => insertTokenAtCursor(selected, `[str:${vs}]`)}
                                className="h-5 px-1.5 text-[9.5px] font-mono rounded-[2px] border border-violet-500/40 bg-violet-500/10 hover:bg-violet-500/20 text-violet-300"
                                title={`Insert text variable [str:${vs}]`}
                              >
                                [str:{vs}]
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                      <span className="text-[9.5px] uppercase tracking-wide text-[var(--text-muted)] block">Insert placeholder (also works with &#123;...&#125;)</span>
                      <div className="flex flex-wrap gap-1">
                        {DYNAMIC_PLACEHOLDERS.map((tok) => (
                          <button
                            key={tok}
                            type="button"
                            onClick={() => insertTokenAtCursor(selected, tok)}
                            className="h-5 px-1.5 text-[9.5px] font-mono rounded-[2px] border border-[var(--border-main)] bg-[var(--bg-card)] hover:bg-[var(--bg-hover)] hover:border-[#38bdf8]/60 text-[#0284c7]"
                            title={`Insert ${tok}`}
                          >
                            {tok}
                          </button>
                        ))}
                      </div>
                    </div>
                    <label className="block space-y-1">
                      <span className="text-[var(--text-muted)]">Text.Font (FontType)</span>
                      <select
                        value={selected.font}
                        onChange={(e) => updateEl(selected.id, { font: e.target.value as DisplayKitFont })}
                        className={`${inputCls} w-full`}
                      >
                        {DISPLAYKIT_FONTS.map((f) => (
                          <option key={f.id} value={f.id}>{f.label}</option>
                        ))}
                      </select>
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      <label className="block space-y-1">
                        <span className="text-[var(--text-muted)]">Text.FontSize</span>
                        <input
                          type="number"
                          min={6}
                          max={160}
                          value={selected.fontSize}
                          onChange={(e) => updateEl(selected.id, { fontSize: Math.max(6, Math.min(160, Number(e.target.value) || 24)) })}
                          className={`${inputCls} w-full`}
                        />
                      </label>
                      <label className="block space-y-1">
                        <span className="text-[var(--text-muted)]">Text.Color</span>
                        <div className="flex items-center gap-1">
                          <input
                            type="color"
                            value={selected.color}
                            onChange={(e) => updateEl(selected.id, { color: e.target.value })}
                            className="w-6 h-6 bg-[var(--bg-input)] border border-[var(--border-main)] rounded-[2px] cursor-pointer"
                          />
                          <input
                            type="text"
                            value={selected.color}
                            onChange={(e) => updateEl(selected.id, { color: e.target.value })}
                            className={`${inputCls} w-full font-mono`}
                          />
                        </div>
                      </label>
                    </div>
                    <div className="grid grid-cols-2 gap-2 items-end">
                      <label className="block space-y-1">
                        <span className="text-[var(--text-muted)]">Text.Align</span>
                        <select
                          value={selected.align}
                          onChange={(e) => updateEl(selected.id, { align: e.target.value as DisplayKitTextAnchor })}
                          className={`${inputCls} w-full`}
                        >
                          {DISPLAYKIT_TEXT_ANCHORS.map((a) => (
                            <option key={a.id} value={a.id}>{a.label}</option>
                          ))}
                        </select>
                      </label>
                      <label className="inline-flex items-center gap-1.5 h-6 text-[var(--text-main)] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={selected.textWrap !== false}
                          onChange={(e) => updateEl(selected.id, { textWrap: e.target.checked })}
                        />
                        <span>Text Wrap</span>
                      </label>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <label className="block space-y-1">
                        <span className="text-[var(--text-muted)]">Text Stroke px</span>
                        <input
                          type="number"
                          min={0}
                          max={20}
                          step={0.5}
                          value={selected.textOutlineWidth ?? 0}
                          onChange={(e) => updateEl(selected.id, { textOutlineWidth: Math.max(0, Number(e.target.value) || 0) })}
                          className={`${inputCls} w-full`}
                        />
                      </label>
                      <label className="block space-y-1">
                        <span className="text-[var(--text-muted)]">Text Stroke Color</span>
                        <input
                          type="color"
                          value={selected.textOutlineColor || '#000000'}
                          onChange={(e) => updateEl(selected.id, { textOutlineColor: e.target.value })}
                          className="w-full h-6 bg-[var(--bg-input)] border border-[var(--border-main)] rounded-[2px] cursor-pointer"
                        />
                      </label>
                    </div>
                  </>
                )}

                {/* Frame / Box Fill / Border Stroke / Radius / Size / Rotation */}
                <div className="pt-2 border-t border-[var(--border-subtle)] space-y-2">
                  <div className="text-[10px] font-semibold uppercase tracking-wide text-[#7c3aed]">
                    Box Fill, Border &amp; Transform
                  </div>
                  <div className="space-y-2">
                    <label className="block space-y-1 min-w-0">
                      <span className="text-[var(--text-muted)]">Fill Color</span>
                      <div className="flex items-center gap-1.5 min-w-0">
                        <input
                          type="color"
                          value={selected.bgColor || '#0f172a'}
                          onChange={(e) => updateEl(selected.id, { bgColor: e.target.value })}
                          className="w-7 h-6 shrink-0 bg-[var(--bg-input)] border border-[var(--border-main)] rounded-[2px] cursor-pointer"
                        />
                        <input
                          type="text"
                          value={selected.bgColor || '#0f172a'}
                          onChange={(e) => updateEl(selected.id, { bgColor: e.target.value })}
                          className={`${inputCls} flex-1 min-w-0 font-mono`}
                        />
                      </div>
                    </label>
                    <label className="block space-y-1 min-w-0">
                      <div className="flex items-center justify-between text-[var(--text-muted)]">
                        <span>Fill Opacity</span>
                        <span className="font-mono text-[#7c3aed]">{selected.bgOpacity ?? 0}%</span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={100}
                        value={selected.bgOpacity ?? 0}
                        onChange={(e) => updateEl(selected.id, { bgOpacity: Number(e.target.value) })}
                        className="w-full accent-[#a78bfa]"
                      />
                    </label>
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    <label className="block space-y-1">
                      <span className="text-[var(--text-muted)]">Border</span>
                      <input
                        type="color"
                        value={selected.borderColor || '#38bdf8'}
                        onChange={(e) => updateEl(selected.id, { borderColor: e.target.value })}
                        className="w-full h-6 bg-[var(--bg-input)] border border-[var(--border-main)] rounded-[2px] cursor-pointer"
                      />
                    </label>
                    <label className="block space-y-1">
                      <span className="text-[var(--text-muted)]">Border px</span>
                      <input
                        type="number"
                        min={0}
                        max={40}
                        value={selected.borderWidth ?? 0}
                        onChange={(e) => updateEl(selected.id, { borderWidth: Math.max(0, Number(e.target.value) || 0) })}
                        className={`${inputCls} w-full`}
                      />
                    </label>
                    <label className="block space-y-1">
                      <span className="text-[var(--text-muted)]">Radius px</span>
                      <input
                        type="number"
                        min={0}
                        max={120}
                        value={selected.borderRadius ?? 0}
                        onChange={(e) => updateEl(selected.id, { borderRadius: Math.max(0, Number(e.target.value) || 0) })}
                        className={`${inputCls} w-full`}
                      />
                    </label>
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    <label className="block space-y-1">
                      <span className="text-[var(--text-muted)]">Width</span>
                      <input
                        type="number"
                        min={0}
                        max={1920}
                        value={selected.width ?? 0}
                        onChange={(e) => updateEl(selected.id, { width: Math.max(0, Number(e.target.value) || 0) })}
                        className={`${inputCls} w-full`}
                        title="0 = auto"
                      />
                    </label>
                    <label className="block space-y-1">
                      <span className="text-[var(--text-muted)]">Height</span>
                      <input
                        type="number"
                        min={0}
                        max={1080}
                        value={selected.height ?? 0}
                        onChange={(e) => updateEl(selected.id, { height: Math.max(0, Number(e.target.value) || 0) })}
                        className={`${inputCls} w-full`}
                        title="0 = auto"
                      />
                    </label>
                    <label className="block space-y-1">
                      <span className="text-[var(--text-muted)]">Padding</span>
                      <input
                        type="number"
                        min={0}
                        max={120}
                        value={selected.padding ?? 0}
                        onChange={(e) => updateEl(selected.id, { padding: Math.max(0, Number(e.target.value) || 0) })}
                        className={`${inputCls} w-full`}
                      />
                    </label>
                  </div>
                  <label className="block space-y-1">
                    <div className="flex justify-between text-[var(--text-muted)]">
                      <span>Rotation (deg)</span>
                      <span className="tabular-nums">{selected.rotation ?? 0}°</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        type="range"
                        min={-180}
                        max={180}
                        value={selected.rotation ?? 0}
                        onChange={(e) => updateEl(selected.id, { rotation: Number(e.target.value) })}
                        className="flex-1 accent-[#a78bfa]"
                      />
                      <input
                        type="number"
                        min={-360}
                        max={360}
                        value={selected.rotation ?? 0}
                        onChange={(e) => updateEl(selected.id, { rotation: Number(e.target.value) || 0 })}
                        className={`${inputCls} w-14`}
                      />
                    </div>
                  </label>
                </div>

                <div className="pt-2 border-t border-[var(--border-subtle)] space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                      {selected.positionMode === 'absolute' ? 'Position (Top/Right/Bottom/Left)' : 'Margin (Top/Right/Bottom/Left)'}
                    </span>
                    <select
                      value={selected.positionMode || 'flow'}
                      onChange={(e) => {
                        const mode = e.target.value as 'flow' | 'absolute';
                        if (mode === 'absolute') {
                          const edges = resolveDisplayKitAbsEdges(selected);
                          updateEl(selected.id, {
                            positionMode: mode,
                            posX: edges.anchorX === 'auto' ? 'left' : edges.anchorX,
                            posY: edges.anchorY === 'auto' ? 'top' : edges.anchorY,
                          });
                        } else {
                          updateEl(selected.id, { positionMode: mode });
                        }
                      }}
                      className={`${inputCls} text-[10px]`}
                    >
                      <option value="flow">Flow (Margin)</option>
                      <option value="absolute">Absolute (Pos)</option>
                    </select>
                  </div>
                  {selected.positionMode === 'absolute' && (() => {
                    const edges = resolveDisplayKitAbsEdges(selected);
                    const btnCls = (active: boolean) =>
                      `h-5 px-1.5 text-[9.5px] rounded-[2px] border transition-colors ${
                        active
                          ? 'bg-[#0284c7]/20 border-[#38bdf8] text-[#7dd3fc] font-semibold'
                          : 'bg-[var(--bg-card)] border-[var(--border-main)] text-[var(--text-muted)] hover:bg-[var(--bg-hover)]'
                      }`;
                    return (
                      <div className="grid grid-cols-2 gap-1.5">
                        <div className="space-y-0.5">
                          <span className="text-[9.5px] text-[var(--text-muted)] uppercase">X Anchor</span>
                          <div className="grid grid-cols-3 gap-0.5">
                            {(['left', 'auto', 'right'] as const).map((ax) => (
                              <button
                                key={ax}
                                type="button"
                                onClick={() => updateEl(selected.id, { posX: ax })}
                                className={btnCls(edges.anchorX === ax)}
                              >
                                {ax === 'auto' ? 'Auto' : ax === 'left' ? 'Left' : 'Right'}
                              </button>
                            ))}
                          </div>
                        </div>
                        <div className="space-y-0.5">
                          <span className="text-[9.5px] text-[var(--text-muted)] uppercase">Y Anchor</span>
                          <div className="grid grid-cols-3 gap-0.5">
                            {(['top', 'auto', 'bottom'] as const).map((ay) => (
                              <button
                                key={ay}
                                type="button"
                                onClick={() => updateEl(selected.id, { posY: ay })}
                                className={btnCls(edges.anchorY === ay)}
                              >
                                {ay === 'auto' ? 'Auto' : ay === 'top' ? 'Top' : 'Btm'}
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>
                    );
                  })()}
                  <select
                    value=""
                    onChange={(e) => {
                      if (e.target.value) snapElementToHud(selected.id, e.target.value);
                      e.target.value = '';
                    }}
                    aria-label="Snap element to SCP:SL HUD position"
                    className={`${inputCls} w-full`}
                  >
                    <option value="">Snap to real SCP:SL HUD position (1920×1080)...</option>
                    {SCP_SL_HUD_ANCHORS.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.label} ({[
                          a.top !== undefined ? `Top ${a.top}` : '',
                          a.right !== undefined ? `Right ${a.right}` : '',
                          a.bottom !== undefined ? `Bottom ${a.bottom}` : '',
                          a.left !== undefined ? `Left ${a.left}` : '',
                        ].filter(Boolean).join(', ')})
                      </option>
                    ))}
                  </select>
                  <div className="grid grid-cols-4 gap-1.5">
                    {(['marginTop', 'marginRight', 'marginBottom', 'marginLeft'] as const).map((k) => {
                      const isAbs = selected.positionMode === 'absolute';
                      const edges = isAbs ? resolveDisplayKitAbsEdges(selected) : null;
                      const isPinned =
                        !isAbs ||
                        (k === 'marginTop' && edges?.anchorY === 'top') ||
                        (k === 'marginBottom' && edges?.anchorY === 'bottom') ||
                        (k === 'marginLeft' && edges?.anchorX === 'left') ||
                        (k === 'marginRight' && edges?.anchorX === 'right');
                      const autoPinPatch = (val: number): Partial<DisplayKitElement> => {
                        if (!isAbs) return { [k]: val };
                        if (k === 'marginTop') return { marginTop: val, posY: 'top' };
                        if (k === 'marginBottom') return { marginBottom: val, posY: 'bottom' };
                        if (k === 'marginLeft') return { marginLeft: val, posX: 'left' };
                        return { marginRight: val, posX: 'right' };
                      };
                      return (
                        <label key={k} className={`block space-y-0.5 ${isPinned ? '' : 'opacity-45'}`}>
                          <span className={`text-[9.5px] uppercase ${isAbs && isPinned ? 'text-[#38bdf8] font-semibold' : 'text-[var(--text-muted)]'}`}>
                            {k.replace('margin', '')}
                          </span>
                          <input
                            type="number"
                            value={selected[k]}
                            onChange={(e) => updateEl(selected.id, autoPinPatch(Number(e.target.value) || 0))}
                            className={`${inputCls} w-full ${isAbs && isPinned ? 'border-[#38bdf8]/60' : ''}`}
                          />
                        </label>
                      );
                    })}
                  </div>
                </div>
              </section>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
