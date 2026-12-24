import React from 'react';

export interface RichTextPreset {
  id: string;
  label: string;
  title: string;
  open: string;
  close: string;
  tmpOnly?: boolean;
  group: 'style' | 'color' | 'size' | 'layout';
}

export const RICH_TEXT_PRESETS: RichTextPreset[] = [
  { id: 'bold', label: 'B', title: 'Bold', open: '<b>', close: '</b>', group: 'style' },
  { id: 'italic', label: 'I', title: 'Italic', open: '<i>', close: '</i>', group: 'style' },
  { id: 'underline', label: 'U', title: 'Underline', open: '<u>', close: '</u>', group: 'style' },
  { id: 'strike', label: 'S', title: 'Strikethrough', open: '<s>', close: '</s>', group: 'style' },
  { id: 'upper', label: 'AA', title: 'Uppercase', open: '<uppercase>', close: '</uppercase>', group: 'style' },
  { id: 'lower', label: 'aa', title: 'Lowercase', open: '<lowercase>', close: '</lowercase>', group: 'style' },
  { id: 'smallcaps', label: 'Sc', title: 'Small caps', open: '<smallcaps>', close: '</smallcaps>', group: 'style' },
  { id: 'red', label: 'Red', title: 'Red text', open: '<color=#FF4D4D>', close: '</color>', group: 'color' },
  { id: 'amber', label: 'Amber', title: 'Amber text', open: '<color=#F59E0B>', close: '</color>', group: 'color' },
  { id: 'green', label: 'Green', title: 'Green text', open: '<color=#4ADE80>', close: '</color>', group: 'color' },
  { id: 'cyan', label: 'Cyan', title: 'Cyan text', open: '<color=#38BDF8>', close: '</color>', group: 'color' },
  { id: 'white', label: 'White', title: 'White text', open: '<color=#FFFFFF>', close: '</color>', group: 'color' },
  { id: 'mark', label: 'Mark', title: 'Highlight background', open: '<mark=#F59E0B44>', close: '</mark>', group: 'color' },
  { id: 'size16', label: '16px', title: 'Small text (16)', open: '<size=16>', close: '</size>', group: 'size' },
  { id: 'size24', label: '24px', title: 'Medium text (24)', open: '<size=24>', close: '</size>', group: 'size' },
  { id: 'size32', label: '32px', title: 'Large text (32)', open: '<size=32>', close: '</size>', group: 'size' },
  { id: 'size80p', label: '80%', title: 'Relative size 80%', open: '<size=80%>', close: '</size>', group: 'size' },
  { id: 'br', label: '↵', title: 'Line break', open: '<br>', close: '', group: 'layout' },
  { id: 'alignC', label: 'Center', title: 'Align center (TMP only — works in hints/broadcasts)', open: '<align=center>', close: '</align>', tmpOnly: true, group: 'layout' },
  { id: 'alignL', label: 'Left', title: 'Align left (TMP only — works in hints/broadcasts)', open: '<align=left>', close: '</align>', tmpOnly: true, group: 'layout' },
  { id: 'alignR', label: 'Right', title: 'Align right (TMP only — works in hints/broadcasts)', open: '<align=right>', close: '</align>', tmpOnly: true, group: 'layout' },
  { id: 'voff', label: 'voff', title: 'Vertical offset (TMP only — works in hints/broadcasts)', open: '<voffset=-4em>', close: '</voffset>', tmpOnly: true, group: 'layout' },
  { id: 'space', label: 'space', title: 'Horizontal spacing (TMP only)', open: '<space=1em>', close: '', tmpOnly: true, group: 'layout' },
  { id: 'pos', label: 'pos', title: 'Cursor X position (TMP only)', open: '<pos=20%>', close: '', tmpOnly: true, group: 'layout' },
];

export interface WrapResult {
  value: string;
  selectionStart: number;
  selectionEnd: number;
}

export function wrapSelectionWithTag(
  text: string,
  start: number,
  end: number,
  openTag: string,
  closeTag: string,
): WrapResult {
  const safeStart = Math.max(0, Math.min(start, text.length));
  const safeEnd = Math.max(safeStart, Math.min(end, text.length));
  const before = text.slice(0, safeStart);
  const selected = text.slice(safeStart, safeEnd);
  const after = text.slice(safeEnd);

  if (!closeTag) {
    const value = `${before}${openTag}${selected}${after}`;
    const cursor = safeStart + openTag.length + selected.length;
    return { value, selectionStart: cursor, selectionEnd: cursor };
  }

  const value = `${before}${openTag}${selected}${closeTag}${after}`;
  if (selected.length > 0) {
    return {
      value,
      selectionStart: safeStart + openTag.length,
      selectionEnd: safeStart + openTag.length + selected.length,
    };
  }
  const cursor = safeStart + openTag.length;
  return { value, selectionStart: cursor, selectionEnd: cursor };
}

export function replaceSamplePlaceholders(raw: string): string {
  return String(raw ?? '')
    .replace(/\[targetPlayer\]/g, 'TargetAgent')
    .replace(/\[targetRole\]/g, 'Scientist')
    .replace(/\[targetCustomRole\]/g, 'Vanguard')
    .replace(/\[player\]/g, 'D-9341')
    .replace(/\[hp\]/g, '87')
    .replace(/\[maxHp\]/g, '100')
    .replace(/\[role\]/g, 'ClassD')
    .replace(/\[customRole\]/g, 'Insurgent')
    .replace(/\[playersOnline\]/g, '18')
    .replace(/\[loopIndex\]/g, '0')
    .replace(/\[loopItem\]/g, 'D-9341')
    .replace(/\[loopValue\]/g, '100')
    .replace(/\[loopDuration\]/g, '10')
    .replace(/\[var:([a-zA-Z0-9_]+)\]/g, (_m, name) => `${name}:42`);
}

interface RichTextStyleState {
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  strike?: boolean;
  color?: string;
  mark?: string;
  sizePx?: number;
  sizePct?: number;
  alpha?: number;
  textCase?: 'upper' | 'lower' | 'smallcaps';
  align?: 'left' | 'center' | 'right';
}

const NAMED_COLORS: Record<string, string> = {
  black: '#000000',
  blue: '#3b82f6',
  green: '#22c55e',
  orange: '#f97316',
  purple: '#a855f7',
  red: '#ef4444',
  white: '#ffffff',
  yellow: '#facc15',
  cyan: '#22d3ee',
  grey: '#9ca3af',
  gray: '#9ca3af',
  magenta: '#e879f9',
  aqua: '#22d3ee',
  lime: '#84cc16',
};

function sanitizeColor(raw: string): string | undefined {
  const cleaned = raw.trim().replace(/^["']|["']$/g, '').toLowerCase();
  if (/^#[0-9a-f]{3}$/.test(cleaned) || /^#[0-9a-f]{4}$/.test(cleaned) || /^#[0-9a-f]{6}$/.test(cleaned) || /^#[0-9a-f]{8}$/.test(cleaned)) {
    return cleaned;
  }
  return NAMED_COLORS[cleaned];
}

function parseAlpha(raw: string): number | undefined {
  const cleaned = raw.trim().replace(/^#/, '');
  if (!/^[0-9a-f]{2}$/i.test(cleaned)) return undefined;
  return Math.max(0, Math.min(1, parseInt(cleaned, 16) / 255));
}

function applySizeStyle(state: RichTextStyleState, scale: number): React.CSSProperties {
  const style: React.CSSProperties = {};
  if (state.bold) style.fontWeight = 700;
  if (state.italic) style.fontStyle = 'italic';
  const dec: string[] = [];
  if (state.underline) dec.push('underline');
  if (state.strike) dec.push('line-through');
  if (dec.length) style.textDecoration = dec.join(' ');
  if (state.color) style.color = state.color;
  if (state.mark) {
    style.backgroundColor = state.mark;
    style.borderRadius = '2px';
    style.padding = '0 2px';
  }
  if (typeof state.sizePx === 'number') {
    style.fontSize = `${Math.max(8, Math.round(state.sizePx * scale))}px`;
  } else if (typeof state.sizePct === 'number') {
    style.fontSize = `${Math.max(40, Math.min(250, state.sizePct))}%`;
  }
  if (typeof state.alpha === 'number') {
    style.opacity = state.alpha;
  }
  if (state.textCase === 'upper') style.textTransform = 'uppercase';
  if (state.textCase === 'lower') style.textTransform = 'lowercase';
  if (state.textCase === 'smallcaps') style.fontVariant = 'small-caps';
  return style;
}

const TOKEN_RE = /<(\/?)(b|i|u|s|color|size|mark|alpha|br|uppercase|lowercase|smallcaps|align|space|voffset|pos)(?:=([^>]*))?>/gi;

export interface RichTextPreviewOptions {
  scale?: number;
  samplePlaceholders?: boolean;
}

export interface RichTextNodeSegment {
  text: string;
  style: RichTextStyleState;
  isBreak?: boolean;
  spaceEm?: number;
}

export function parseRichTextSegments(raw: string): RichTextNodeSegment[] {
  const input = String(raw ?? '').replace(/\r\n/g, '\n');
  const stack: Array<{ tag: string; prev: RichTextStyleState }> = [];
  let current: RichTextStyleState = {};
  const segments: RichTextNodeSegment[] = [];

  const pushText = (text: string) => {
    if (!text) return;
    const parts = text.split('\n');
    parts.forEach((part, idx) => {
      if (part) segments.push({ text: part, style: { ...current } });
      if (idx < parts.length - 1) segments.push({ text: '', style: { ...current }, isBreak: true });
    });
  };

  let lastIndex = 0;
  TOKEN_RE.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = TOKEN_RE.exec(input)) !== null) {
    if (match.index > lastIndex) {
      pushText(input.slice(lastIndex, match.index));
    }
    const isClose = match[1] === '/';
    const tag = match[2].toLowerCase();
    const arg = (match[3] || '').trim();

    if (tag === 'br') {
      segments.push({ text: '', style: { ...current }, isBreak: true });
    } else if (tag === 'space' && !isClose) {
      const m = arg.match(/^(-?\d+(?:\.\d+)?)(em|px|%)?$/i);
      const em = m ? Math.max(0, Math.min(8, parseFloat(m[1]) * (m[2]?.toLowerCase() === 'px' ? 0.06 : 1))) : 1;
      segments.push({ text: '', style: { ...current }, spaceEm: em });
    } else if (tag === 'voffset' || tag === 'pos') {
      // Ignored in flat inline flow preview; preserved as visual hint elsewhere.
    } else if (isClose) {
      for (let i = stack.length - 1; i >= 0; i--) {
        if (stack[i].tag === tag) {
          current = stack[i].prev;
          stack.splice(i, 1);
          break;
        }
      }
    } else {
      stack.push({ tag, prev: { ...current } });
      if (tag === 'b') current = { ...current, bold: true };
      else if (tag === 'i') current = { ...current, italic: true };
      else if (tag === 'u') current = { ...current, underline: true };
      else if (tag === 's') current = { ...current, strike: true };
      else if (tag === 'uppercase') current = { ...current, textCase: 'upper' };
      else if (tag === 'lowercase') current = { ...current, textCase: 'lower' };
      else if (tag === 'smallcaps') current = { ...current, textCase: 'smallcaps' };
      else if (tag === 'color') {
        const c = sanitizeColor(arg);
        if (c) current = { ...current, color: c };
      } else if (tag === 'mark') {
        const c = sanitizeColor(arg);
        if (c) current = { ...current, mark: c };
      } else if (tag === 'alpha') {
        const a = parseAlpha(arg);
        if (a !== undefined) current = { ...current, alpha: a };
      } else if (tag === 'size') {
        const pct = arg.match(/^(\d+(?:\.\d+)?)%$/);
        const px = arg.match(/^(\d+(?:\.\d+)?)(?:px)?$/i);
        if (pct) current = { ...current, sizePct: parseFloat(pct[1]), sizePx: undefined };
        else if (px) current = { ...current, sizePx: parseFloat(px[1]), sizePct: undefined };
      } else if (tag === 'align') {
        const al = arg.replace(/^["']|["']$/g, '').toLowerCase();
        if (al === 'left' || al === 'center' || al === 'right') {
          current = { ...current, align: al };
        }
      }
    }
    lastIndex = TOKEN_RE.lastIndex;
  }
  if (lastIndex < input.length) {
    pushText(input.slice(lastIndex));
  }
  return segments;
}

export function renderRichTextPreview(
  raw: string,
  options: RichTextPreviewOptions | number = 1,
): React.ReactNode {
  const opts: RichTextPreviewOptions =
    typeof options === 'number' ? { scale: options } : options;
  const scale = opts.scale ?? 1;
  const processed = opts.samplePlaceholders ? replaceSamplePlaceholders(raw) : String(raw ?? '');
  const segments = parseRichTextSegments(processed);
  return segments.map((seg, i) => {
    if (seg.isBreak) return <br key={i} />;
    if (typeof seg.spaceEm === 'number') {
      return <span key={i} style={{ display: 'inline-block', width: `${seg.spaceEm}em` }} />;
    }
    const style = applySizeStyle(seg.style, scale);
    const hasStyle = Object.keys(style).length > 0;
    return hasStyle ? (
      <span key={i} style={style}>
        {seg.text}
      </span>
    ) : (
      <React.Fragment key={i}>{seg.text}</React.Fragment>
    );
  });
}

export function hasTmpOnlyTags(raw: string): boolean {
  return /<\/?(align|voffset|pos|space)(?:=[^>]+)?>/i.test(String(raw ?? ''));
}
