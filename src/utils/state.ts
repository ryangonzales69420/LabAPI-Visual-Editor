import type {
  BlockNode,
  ConditionBranch,
  DisplayKitCanvasConfig,
  DisplayKitElement,
  EditorSettings,
  LoadoutTemplate,
  PluginDefaults,
  SavedEditorTemplate,
  StringSegment,
  ThemePreset,
} from '../types/blocks';
import { cloneBlockDeep, getDefaultEditorTemplates } from '../data/catalog';
import type { LoopContext } from './cassieWords';

// ---------- Settings & Defaults ----------

export const DEFAULT_LOADOUT_TEMPLATES: LoadoutTemplate[] = [
  { id: 'classD', label: 'Class-D (Coin)', items: ['Coin'], ammo: [], builtIn: true },
  { id: 'scientist', label: 'Scientist (Keycard + Medkit)', items: ['KeycardScientist', 'Medkit'], ammo: [], builtIn: true },
  {
    id: 'guard',
    label: 'Facility Guard Loadout',
    items: ['KeycardGuard', 'GunFSP9', 'Medkit', 'GrenadeFlash', 'Radio', 'ArmorLight'],
    ammo: [{ ammoType: 'Ammo9x19', amount: 60 }],
    builtIn: true,
  },
  {
    id: 'mtfPrivate',
    label: 'MTF Private Loadout',
    items: ['KeycardMTFPrivate', 'GunCrossvec', 'Medkit', 'Radio', 'ArmorCombat'],
    ammo: [{ ammoType: 'Ammo9x19', amount: 120 }],
    builtIn: true,
  },
  {
    id: 'mtfSergeant',
    label: 'MTF Sergeant Loadout',
    items: ['KeycardMTFOperative', 'GunE11SR', 'Medkit', 'GrenadeHE', 'Radio', 'ArmorCombat'],
    ammo: [{ ammoType: 'Ammo556x45', amount: 120 }],
    builtIn: true,
  },
  {
    id: 'mtfCaptain',
    label: 'MTF Captain Loadout',
    items: ['KeycardMTFCaptain', 'GunFRMG0', 'Adrenaline', 'Medkit', 'GrenadeHE', 'Radio', 'ArmorHeavy'],
    ammo: [{ ammoType: 'Ammo556x45', amount: 200 }],
    builtIn: true,
  },
  {
    id: 'chaosConscript',
    label: 'Chaos Conscript Loadout',
    items: ['KeycardChaosInsurgency', 'GunAK', 'Painkillers', 'ArmorCombat'],
    ammo: [{ ammoType: 'Ammo762x39', amount: 90 }],
    builtIn: true,
  },
  {
    id: 'chaosRifleman',
    label: 'Chaos Rifleman Loadout',
    items: ['KeycardChaosInsurgency', 'GunAK', 'Medkit', 'Painkillers', 'ArmorCombat'],
    ammo: [{ ammoType: 'Ammo762x39', amount: 120 }],
    builtIn: true,
  },
  {
    id: 'chaosMarauder',
    label: 'Chaos Marauder Loadout',
    items: ['KeycardChaosInsurgency', 'GunShotgun', 'GunRevolver', 'Medkit', 'Painkillers', 'ArmorHeavy'],
    ammo: [{ ammoType: 'Ammo12gauge', amount: 28 }, { ammoType: 'Ammo44cal', amount: 18 }],
    builtIn: true,
  },
  {
    id: 'chaosRepressor',
    label: 'Chaos Repressor Loadout',
    items: ['KeycardChaosInsurgency', 'GunLogicer', 'Medkit', 'Painkillers', 'ArmorHeavy'],
    ammo: [{ ammoType: 'Ammo762x39', amount: 200 }],
    builtIn: true,
  },
  {
    id: 'o5Agent',
    label: 'O5 Agent (O5 Card + Pistol + Medkit)',
    items: ['KeycardO5', 'GunCOM18', 'Medkit', 'Radio', 'ArmorCombat'],
    ammo: [{ ammoType: 'Ammo9x19', amount: 60 }],
    builtIn: true,
  },
];

export const DEFAULT_PLUGIN_DEFAULTS: PluginDefaults = {
  author: 'ServerOwner',
  version: '1.0.0',
  target: 'labapi',
  broadcastDuration: 5,
  spawnDelay: 0.35,
  defaultKeycardBorder: '#3b82f6',
};

export const DEFAULT_LOW_TIER_ITEMS: string[] = [
  'Coin',
  'Flashlight',
  'KeycardJanitor',
  'KeycardScientist',
  'KeycardZoneManager',
  'Painkillers',
  'Radio',
];

export function cloneDefaultLoadouts(): LoadoutTemplate[] {
  return JSON.parse(JSON.stringify(DEFAULT_LOADOUT_TEMPLATES)) as LoadoutTemplate[];
}

export const DEFAULT_SETTINGS: EditorSettings = {
  includeInstallBat: true,
  batAutoInstall: true,
  batInstallDir: '',
  batConfig: 'Release',
  batOpenFolder: false,
  includePs1: true,
  includeSh: true,
  includeReadme: true,
  includeMappingsJson: true,
  includeProjectJson: true,
  includeCommentsInCs: true,
  verboseLogs: true,
  openPluginsOnSuccess: false,

  layoutOrder: 'palette-canvas-code',
  paletteWidth: 236,
  inspectorWidth: 430,
  showPalette: true,
  showInspector: true,
  canvasMaxWidth: 'standard',
  uiScale: 'normal',
  blockSpacing: 'normal',
  paletteRowHeight: 24,
  codeFontSize: 12,
  categoriesStartExpanded: false,

  theme: 'charcoal',
  accentColor: '#c27803',

  loadoutTemplates: cloneDefaultLoadouts(),
  editorTemplates: getDefaultEditorTemplates(),
  lowTierItems: [...DEFAULT_LOW_TIER_ITEMS],
  pluginDefaults: { ...DEFAULT_PLUGIN_DEFAULTS },
};

export const THEME_PRESETS: {
  id: ThemePreset;
  label: string;
  desc: string;
  vars: Record<string, string>;
}[] = [
  {
    id: 'charcoal',
    label: 'Matte Charcoal',
    desc: 'Default neutral desktop IDE dark',
    vars: {
      '--bg-canvas': '#0f0f0f',
      '--bg-bar': '#141414',
      '--bg-panel': '#161616',
      '--bg-card': '#181818',
      '--bg-nested': '#121212',
      '--bg-input': '#101010',
      '--bg-hover': '#242424',
      '--border-subtle': '#232323',
      '--border-main': '#2f2f2f',
      '--text-main': '#e5e5e5',
      '--text-muted': '#8f8f8f',
      '--grid-line': 'rgba(255,255,255,0.032)',
      '--syn-comment': '#6f737a',
      '--syn-string': '#9ec186',
      '--syn-number': '#d4a36a',
      '--syn-keyword': '#cf8e6d',
      '--syn-type': '#b8b8c2',
      '--syn-plain': '#d4d4d4',
      '--syn-key': '#d4a36a',
      '--syn-line-num': '#555555',
    },
  },
  {
    id: 'oled',
    label: 'True Black',
    desc: 'High-contrast OLED black workspace',
    vars: {
      '--bg-canvas': '#000000',
      '--bg-bar': '#070707',
      '--bg-panel': '#0a0a0a',
      '--bg-card': '#0d0d0d',
      '--bg-nested': '#050505',
      '--bg-input': '#050505',
      '--bg-hover': '#1a1a1a',
      '--border-subtle': '#1a1a1a',
      '--border-main': '#2a2a2a',
      '--text-main': '#f2f2f2',
      '--text-muted': '#8c8c8c',
      '--grid-line': 'rgba(255,255,255,0.04)',
      '--syn-comment': '#70747c',
      '--syn-string': '#a5d687',
      '--syn-number': '#e0ad70',
      '--syn-keyword': '#e09670',
      '--syn-type': '#c5c5d0',
      '--syn-plain': '#e5e5e5',
      '--syn-key': '#e0ad70',
      '--syn-line-num': '#525252',
    },
  },
  {
    id: 'slate',
    label: 'Warm Graphite',
    desc: 'Slightly softer mid-dark graphite',
    vars: {
      '--bg-canvas': '#1c1d1f',
      '--bg-bar': '#212225',
      '--bg-panel': '#242529',
      '--bg-card': '#28292e',
      '--bg-nested': '#1e1f23',
      '--bg-input': '#18191c',
      '--bg-hover': '#313338',
      '--border-subtle': '#2e3035',
      '--border-main': '#3c3e45',
      '--text-main': '#ececed',
      '--text-muted': '#a0a2a8',
      '--grid-line': 'rgba(255,255,255,0.035)',
      '--syn-comment': '#828791',
      '--syn-string': '#a7cf8f',
      '--syn-number': '#deb078',
      '--syn-keyword': '#e09a75',
      '--syn-type': '#c7cad4',
      '--syn-plain': '#e6e6e8',
      '--syn-key': '#deb078',
      '--syn-line-num': '#686b73',
    },
  },
  {
    id: 'light',
    label: 'Daylight',
    desc: 'Clean neutral light desktop theme',
    vars: {
      '--bg-canvas': '#f2f2f0',
      '--bg-bar': '#e8e8e5',
      '--bg-panel': '#f7f7f5',
      '--bg-card': '#ffffff',
      '--bg-nested': '#f0f0ec',
      '--bg-input': '#ffffff',
      '--bg-hover': '#e5e5e1',
      '--border-subtle': '#dcdcd7',
      '--border-main': '#c8c8c2',
      '--text-main': '#1b1b1a',
      '--text-muted': '#5c5c57',
      '--grid-line': 'rgba(0,0,0,0.045)',
      '--syn-comment': '#6e7781',
      '--syn-string': '#116329',
      '--syn-number': '#953800',
      '--syn-keyword': '#a40e26',
      '--syn-type': '#0550ae',
      '--syn-plain': '#1f2328',
      '--syn-key': '#0550ae',
      '--syn-line-num': '#8c959f',
    },
  },
];

export const ACCENT_PRESETS: { name: string; hex: string }[] = [
  { name: 'Amber', hex: '#c27803' },
  { name: 'Steel', hex: '#3b82f6' },
  { name: 'Sage', hex: '#3f8f63' },
  { name: 'Crimson', hex: '#b84444' },
  { name: 'Plum', hex: '#8b5ea8' },
  { name: 'Teal', hex: '#2e8b8b' },
];

function clampNum(v: unknown, min: number, max: number, fallback: number): number {
  const n = Number(v);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, Math.round(n)));
}

export function mergeSettings(partial?: Partial<EditorSettings> | null): EditorSettings {
  if (!partial || typeof partial !== 'object') {
    return {
      ...DEFAULT_SETTINGS,
      loadoutTemplates: cloneDefaultLoadouts(),
      editorTemplates: getDefaultEditorTemplates(),
      pluginDefaults: { ...DEFAULT_PLUGIN_DEFAULTS },
    };
  }
  const loadouts =
    Array.isArray(partial.loadoutTemplates) && partial.loadoutTemplates.length > 0
      ? partial.loadoutTemplates.filter((t) => t && typeof t.id === 'string' && Array.isArray(t.items))
      : cloneDefaultLoadouts();
  const editorTemplates: SavedEditorTemplate[] =
    Array.isArray(partial.editorTemplates) && partial.editorTemplates.length > 0
      ? partial.editorTemplates
          .filter(
            (t): t is SavedEditorTemplate =>
              Boolean(t) &&
              typeof t.id === 'string' &&
              typeof t.name === 'string' &&
              Boolean(t.project) &&
              Array.isArray(t.project.scripts),
          )
          .map((t) => ({
            ...t,
            summary: typeof t.summary === 'string' ? t.summary : '',
            project: {
              ...t.project,
              target: 'labapi',
              scripts: normalizeBlockTree(t.project.scripts),
            },
          }))
      : getDefaultEditorTemplates();
  const rawLegacy = partial as Record<string, unknown>;
  const batAutoInstall =
    typeof partial.batAutoInstall === 'boolean'
      ? partial.batAutoInstall
      : rawLegacy.defaultBatMode === 'dllonly'
        ? false
        : DEFAULT_SETTINGS.batAutoInstall;
  const batConfig = partial.batConfig === 'Debug' ? 'Debug' : 'Release';
  return {
    ...DEFAULT_SETTINGS,
    ...partial,
    batAutoInstall,
    batInstallDir: typeof partial.batInstallDir === 'string' ? partial.batInstallDir : '',
    batConfig,
    batOpenFolder:
      typeof partial.batOpenFolder === 'boolean'
        ? partial.batOpenFolder
        : Boolean(partial.openPluginsOnSuccess),
    paletteWidth: clampNum(partial.paletteWidth, 180, 380, DEFAULT_SETTINGS.paletteWidth),
    inspectorWidth: clampNum(partial.inspectorWidth, 260, 680, DEFAULT_SETTINGS.inspectorWidth),
    paletteRowHeight: clampNum(partial.paletteRowHeight, 20, 34, DEFAULT_SETTINGS.paletteRowHeight),
    codeFontSize: clampNum(partial.codeFontSize, 10, 18, DEFAULT_SETTINGS.codeFontSize),
    loadoutTemplates: loadouts.length > 0 ? loadouts : cloneDefaultLoadouts(),
    editorTemplates: editorTemplates.length > 0 ? editorTemplates : getDefaultEditorTemplates(),
    lowTierItems:
      Array.isArray(partial.lowTierItems)
        ? partial.lowTierItems.filter((x): x is string => typeof x === 'string' && x.length > 0)
        : [...DEFAULT_LOW_TIER_ITEMS],
    pluginDefaults: {
      ...DEFAULT_PLUGIN_DEFAULTS,
      ...(partial.pluginDefaults || {}),
      target: 'labapi',
    },
  };
}

/** Migrate legacy single-purpose If variants into the unified ctlIf block. */
export function normalizeBlockTree(nodes: BlockNode[]): BlockNode[] {
  return nodes.map((raw) => {
    const body = normalizeBlockTree(raw.body || []);
    const elseBody = raw.elseBody ? normalizeBlockTree(raw.elseBody) : undefined;
    const elseIfs = raw.elseIfs?.map((br) => ({
      ...br,
      condMode: br.condMode || 'compare',
      body: normalizeBlockTree(br.body || []),
    }));

    if (raw.type === 'ctlIfElseChain') {
      return {
        ...raw,
        type: 'ctlIf',
        values: { ...raw.values, condMode: 'compare' },
        body,
        elseIfs: elseIfs || [],
        elseBody: elseBody || [],
      };
    }
    if (raw.type === 'ctlIfRole') {
      return {
        ...raw,
        type: 'ctlIf',
        values: { ...raw.values, condMode: 'playerRole', role: String(raw.values.role || 'ClassD') },
        body,
        elseIfs: elseIfs || [],
        elseBody: elseBody || [],
      };
    }
    if (raw.type === 'ctlIfFlag') {
      return {
        ...raw,
        type: 'ctlIf',
        values: { ...raw.values, condMode: 'playerFlag', flag: String(raw.values.flag || 'IsHuman') },
        body,
        elseIfs: elseIfs || [],
        elseBody: elseBody || [],
      };
    }
    if (raw.type === 'ctlIfItemHeld') {
      const isCustom = raw.values.matchMode === 'custom';
      return {
        ...raw,
        type: 'ctlIf',
        values: {
          ...raw.values,
          condMode: isCustom ? 'customItemHeld' : 'itemHeld',
          customItemId: String(raw.values.customId || raw.values.customItemId || ''),
        },
        body,
        elseIfs: elseIfs || [],
        elseBody: elseBody || [],
      };
    }
    if (raw.type === 'ctlIfEffectActive') {
      return {
        ...raw,
        type: 'ctlIf',
        values: { ...raw.values, condMode: 'effectActive', effect: String(raw.values.effect || 'MovementBoost') },
        body,
        elseIfs: elseIfs || [],
        elseBody: elseBody || [],
      };
    }
    if (raw.type === 'ctlIf') {
      return {
        ...raw,
        body,
        elseIfs: elseIfs || [],
        elseBody: elseBody || [],
      };
    }
    const displayElements = raw.displayElements
      ? raw.displayElements.filter((el) => el && (el.kind === 'text' || el.kind === 'frame'))
      : undefined;

    return {
      ...raw,
      body,
      ...(elseIfs ? { elseIfs } : {}),
      ...(elseBody ? { elseBody } : {}),
      ...(displayElements ? { displayElements } : {}),
    };
  });
}

export function getThemeCssVars(settings: EditorSettings): Record<string, string> {
  const theme = THEME_PRESETS.find((t) => t.id === settings.theme) ?? THEME_PRESETS[0];
  return {
    ...theme.vars,
    '--accent': settings.accentColor || DEFAULT_SETTINGS.accentColor,
    '--code-font-size': `${settings.codeFontSize}px`,
  };
}

export function getCanvasMaxWidthClass(preset: EditorSettings['canvasMaxWidth']): string {
  switch (preset) {
    case 'compact':
      return 'max-w-[700px]';
    case 'wide':
      return 'max-w-[1220px]';
    case 'full':
      return 'max-w-none';
    case 'standard':
    default:
      return 'max-w-[920px]';
  }
}

// ---------- Block Tree Operations ----------

function updateNodeList(
  list: BlockNode[],
  targetId: string,
  fn: (n: BlockNode) => BlockNode | null,
): BlockNode[] {
  const result: BlockNode[] = [];
  for (const node of list) {
    if (node.id === targetId) {
      const updated = fn(node);
      if (updated) result.push(updated);
      continue;
    }
    const nextBody = updateNodeList(node.body, targetId, fn);
    const nextElseIfs = node.elseIfs?.map((br) => ({
      ...br,
      body: updateNodeList(br.body, targetId, fn),
    }));
    const nextElse = node.elseBody ? updateNodeList(node.elseBody, targetId, fn) : undefined;
    if (
      nextBody !== node.body ||
      nextElse !== node.elseBody ||
      (nextElseIfs && node.elseIfs && nextElseIfs.some((b, i) => b.body !== node.elseIfs![i].body))
    ) {
      result.push({
        ...node,
        body: nextBody,
        ...(nextElseIfs ? { elseIfs: nextElseIfs } : {}),
        ...(nextElse !== undefined ? { elseBody: nextElse } : {}),
      });
    } else {
      result.push(node);
    }
  }
  return result;
}

export function findNodeById(list: BlockNode[], id: string): BlockNode | null {
  for (const node of list) {
    if (node.id === id) return node;
    const inBody = findNodeById(node.body, id);
    if (inBody) return inBody;
    if (node.elseIfs) {
      for (const br of node.elseIfs) {
        const inBr = findNodeById(br.body, id);
        if (inBr) return inBr;
      }
    }
    if (node.elseBody) {
      const inElse = findNodeById(node.elseBody, id);
      if (inElse) return inElse;
    }
  }
  return null;
}

export function containsDescendant(parent: BlockNode, candidateId: string): boolean {
  if (parent.id === candidateId) return true;
  if (parent.body.some((c) => containsDescendant(c, candidateId))) return true;
  if (parent.elseIfs?.some((br) => br.body.some((c) => containsDescendant(c, candidateId)))) return true;
  if (parent.elseBody?.some((c) => containsDescendant(c, candidateId))) return true;
  return false;
}

export function updateValuesInTree(
  list: BlockNode[],
  id: string,
  patch: Record<string, string | number | boolean>,
): BlockNode[] {
  return updateNodeList(list, id, (node) => ({
    ...node,
    values: { ...node.values, ...patch },
  }));
}

export function updateSegmentsInTree(
  list: BlockNode[],
  id: string,
  segments: StringSegment[],
): BlockNode[] {
  return updateNodeList(list, id, (node) => ({
    ...node,
    segments,
  }));
}

export function toggleAdvancedTextInTree(
  list: BlockNode[],
  id: string,
  enabled: boolean,
): BlockNode[] {
  return updateNodeList(list, id, (node) => ({
    ...node,
    advancedText: enabled,
  }));
}

export function updateDisplayKitInTree(
  list: BlockNode[],
  id: string,
  displayCanvas: DisplayKitCanvasConfig,
  displayElements: DisplayKitElement[],
): BlockNode[] {
  return updateNodeList(list, id, (node) => ({
    ...node,
    displayCanvas,
    displayElements,
  }));
}

export function toggleCollapseInTree(list: BlockNode[], id: string): BlockNode[] {
  return updateNodeList(list, id, (node) => ({
    ...node,
    collapsed: !node.collapsed,
  }));
}

export function deleteNodeFromTree(list: BlockNode[], id: string): BlockNode[] {
  return updateNodeList(list, id, () => null);
}

export function addElseIfInTree(
  list: BlockNode[],
  blockId: string,
  branch: ConditionBranch,
): BlockNode[] {
  return updateNodeList(list, blockId, (node) => ({
    ...node,
    elseIfs: [...(node.elseIfs || []), branch],
  }));
}

export function updateElseIfInTree(
  list: BlockNode[],
  blockId: string,
  branchId: string,
  patch: Partial<ConditionBranch>,
): BlockNode[] {
  return updateNodeList(list, blockId, (node) => ({
    ...node,
    elseIfs: (node.elseIfs || []).map((br) =>
      br.id === branchId ? { ...br, ...patch } : br,
    ),
  }));
}

export function removeElseIfInTree(
  list: BlockNode[],
  blockId: string,
  branchId: string,
): BlockNode[] {
  return updateNodeList(list, blockId, (node) => ({
    ...node,
    elseIfs: (node.elseIfs || []).filter((br) => br.id !== branchId),
  }));
}

export function moveSiblingInTree(
  list: BlockNode[],
  id: string,
  direction: 'up' | 'down',
): BlockNode[] {
  const idx = list.findIndex((n) => n.id === id);
  if (idx !== -1) {
    const swapIdx = direction === 'up' ? idx - 1 : idx + 1;
    if (swapIdx < 0 || swapIdx >= list.length) return list;
    const copy = [...list];
    const [item] = copy.splice(idx, 1);
    copy.splice(swapIdx, 0, item);
    return copy;
  }
  return list.map((node) => ({
    ...node,
    body: moveSiblingInTree(node.body, id, direction),
    elseIfs: node.elseIfs?.map((br) => ({
      ...br,
      body: moveSiblingInTree(br.body, id, direction),
    })),
    elseBody: node.elseBody ? moveSiblingInTree(node.elseBody, id, direction) : undefined,
  }));
}

export function duplicateSiblingInTree(list: BlockNode[], id: string): BlockNode[] {
  const idx = list.findIndex((n) => n.id === id);
  if (idx !== -1) {
    const copy = [...list];
    copy.splice(idx + 1, 0, cloneBlockDeep(list[idx]));
    return copy;
  }
  return list.map((node) => ({
    ...node,
    body: duplicateSiblingInTree(node.body, id),
    elseIfs: node.elseIfs?.map((br) => ({
      ...br,
      body: duplicateSiblingInTree(br.body, id),
    })),
    elseBody: node.elseBody ? duplicateSiblingInTree(node.elseBody, id) : undefined,
  }));
}

export function extractNodeFromTree(
  list: BlockNode[],
  id: string,
): { next: BlockNode[]; extracted: BlockNode | null } {
  let extracted: BlockNode | null = null;
  const walk = (arr: BlockNode[]): BlockNode[] => {
    const idx = arr.findIndex((n) => n.id === id);
    if (idx !== -1) {
      extracted = arr[idx];
      return [...arr.slice(0, idx), ...arr.slice(idx + 1)];
    }
    return arr.map((node) => ({
      ...node,
      body: walk(node.body),
      elseIfs: node.elseIfs?.map((br) => ({ ...br, body: walk(br.body) })),
      elseBody: node.elseBody ? walk(node.elseBody) : undefined,
    }));
  };
  const next = walk(list);
  return { next, extracted };
}

export function insertIntoSlotInTree(
  list: BlockNode[],
  targetId: string,
  slot: 'body' | 'else' | string,
  nodeToInsert: BlockNode,
  insertIndex?: number,
): BlockNode[] {
  return updateNodeList(list, targetId, (node) => {
    const insertAt = (arr: BlockNode[]) => {
      const idx = insertIndex === undefined ? arr.length : Math.max(0, Math.min(arr.length, insertIndex));
      return [...arr.slice(0, idx), nodeToInsert, ...arr.slice(idx)];
    };
    if (slot === 'body') {
      return { ...node, collapsed: false, body: insertAt(node.body) };
    }
    if (slot === 'else') {
      return { ...node, collapsed: false, elseBody: insertAt(node.elseBody || []) };
    }
    return {
      ...node,
      collapsed: false,
      elseIfs: (node.elseIfs || []).map((br) =>
        br.id === slot ? { ...br, body: insertAt(br.body) } : br,
      ),
    };
  });
}

export function insertRelativeInTree(
  list: BlockNode[],
  anchorId: string,
  position: 'before' | 'after',
  nodeToInsert: BlockNode,
): BlockNode[] {
  const idx = list.findIndex((n) => n.id === anchorId);
  if (idx !== -1) {
    const targetIdx = position === 'before' ? idx : idx + 1;
    return [...list.slice(0, targetIdx), nodeToInsert, ...list.slice(targetIdx)];
  }
  return list.map((node) => ({
    ...node,
    body: insertRelativeInTree(node.body, anchorId, position, nodeToInsert),
    elseIfs: node.elseIfs?.map((br) => ({
      ...br,
      body: insertRelativeInTree(br.body, anchorId, position, nodeToInsert),
    })),
    elseBody: node.elseBody
      ? insertRelativeInTree(node.elseBody, anchorId, position, nodeToInsert)
      : undefined,
  }));
}

export interface ResolvedAbsEdges {
  top?: number;
  right?: number;
  bottom?: number;
  left?: number;
  anchorX: 'auto' | 'left' | 'right';
  anchorY: 'auto' | 'top' | 'bottom';
}

/**
 * Resolves the exact absolute edge offsets emitted in BOTH the DisplayKit Studio
 * preview and the generated LabAPI Unity UI Toolkit code, so 0px edges are never
 * dropped and both views agree 1:1.
 */
export function resolveDisplayKitAbsEdges(el: DisplayKitElement): ResolvedAbsEdges {
  const mt = Number(el.marginTop ?? 0) || 0;
  const mr = Number(el.marginRight ?? 0) || 0;
  const mb = Number(el.marginBottom ?? 0) || 0;
  const ml = Number(el.marginLeft ?? 0) || 0;
  const allZero = mt === 0 && mr === 0 && mb === 0 && ml === 0;

  let anchorX: 'auto' | 'left' | 'right';
  if (el.posX === 'left' || el.posX === 'right' || el.posX === 'auto') {
    anchorX = el.posX;
  } else if (mr !== 0 && ml === 0) {
    anchorX = 'right';
  } else if (ml !== 0) {
    anchorX = 'left';
  } else if (allZero) {
    anchorX = 'left';
  } else {
    anchorX = 'auto';
  }

  let anchorY: 'auto' | 'top' | 'bottom';
  if (el.posY === 'top' || el.posY === 'bottom' || el.posY === 'auto') {
    anchorY = el.posY;
  } else if (mb !== 0 && mt === 0) {
    anchorY = 'bottom';
  } else if (mt !== 0) {
    anchorY = 'top';
  } else if (allZero) {
    anchorY = 'top';
  } else {
    anchorY = 'auto';
  }

  const out: ResolvedAbsEdges = { anchorX, anchorY };
  if (anchorX === 'left') out.left = ml;
  else if (anchorX === 'right') out.right = mr;
  if (anchorY === 'top') out.top = mt;
  else if (anchorY === 'bottom') out.bottom = mb;
  return out;
}

export interface ProjectVarsInfo {
  numVars: string[];
  strVars: string[];
}

/** Collects all declared/referenced numeric and text variables across the script tree. */
export function collectProjectVars(scripts: BlockNode[]): ProjectVarsInfo {
  const numSet = new Set<string>();
  const strSet = new Set<string>();
  const walk = (nodes: BlockNode[]) => {
    for (const node of nodes) {
      const v = node.values;
      if (node.type === 'varSet' || node.type === 'varChange') {
        const name = String(v.name || '').trim().replace(/[^A-Za-z0-9_]/g, '');
        if (name) numSet.add(name);
      } else if (node.type === 'varSetString') {
        const name = String(v.name || '').trim().replace(/[^A-Za-z0-9_]/g, '');
        if (name) strSet.add(name);
      }
      if (node.body?.length) walk(node.body);
      if (node.elseIfs?.length) {
        for (const br of node.elseIfs) {
          if (br.body?.length) walk(br.body);
        }
      }
      if (node.elseBody?.length) walk(node.elseBody);
    }
  };
  walk(scripts);
  return {
    numVars: Array.from(numSet).sort((a, b) => a.localeCompare(b)),
    strVars: Array.from(strSet).sort((a, b) => a.localeCompare(b)),
  };
}

/** Returns the innermost active loop context enclosing a target block node, if any. */
export function findLoopContextForNode(
  scripts: BlockNode[],
  targetId: string,
): LoopContext | undefined {
  const walk = (nodes: BlockNode[], current?: LoopContext): LoopContext | undefined => {
    for (const node of nodes) {
      if (node.id === targetId) return current;
      let nextCtx = current;
      if (node.type === 'ctlForEach') {
        nextCtx = {
          kind: 'forEach',
          source: String(node.values.source || 'playerEffects'),
        };
      } else if (node.type === 'ctlLoop') {
        nextCtx = {
          kind: 'loop',
          varName: String(node.values.varName || 'i'),
          start: Number(node.values.start ?? 0) || 0,
          step: Math.max(1, Number(node.values.step ?? 1) || 1),
          count: Number(node.values.count ?? 3) || 3,
        };
      }
      if (node.body?.length) {
        const found = walk(node.body, nextCtx);
        if (found) return found;
      }
      if (node.elseIfs?.length) {
        for (const br of node.elseIfs) {
          if (br.body?.length) {
            const found = walk(br.body, current);
            if (found) return found;
          }
        }
      }
      if (node.elseBody?.length) {
        const found = walk(node.elseBody, current);
        if (found) return found;
      }
    }
    return undefined;
  };
  return walk(scripts, undefined);
}

