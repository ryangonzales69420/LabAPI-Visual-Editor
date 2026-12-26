import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Code2,
  Copy,
  Download,
  FolderOpen,
  Info,
  Plus,
  Redo2,
  Save,
  Undo2,
  WrapText,
} from 'lucide-react';
import { BlockCard, type DragPayload } from './components/BlockCard';
import { BuildKitView, SyntaxCodeView } from './components/BuildKitView';
import { DisplayKitStudio } from './components/DisplayKitStudio';
import { MappingsEditor } from './components/MappingsEditor';
import { Palette } from './components/Palette';
import { SettingsView } from './components/SettingsView';
import {
  createBlock,
  createElseIfBranch,
  defaultDisplayKitCanvas,
  PALETTE_MAP,
} from './data/catalog';
import { cloneMappings, DEFAULT_MAPPINGS } from './data/mappings';
import type {
  AllMappings,
  BlockNode,
  BlockType,
  ConditionBranch,
  Diagnostic,
  DisplayKitCanvasConfig,
  DisplayKitElement,
  EditorSettings,
  ProjectState,
  StringSegment,
} from './types/blocks';
import { buildKitFiles, createZipBlob, triggerDownload } from './utils/exportKit';
import { generatePluginCode, getEditorBrandName } from './utils/generator';
import {
  addElseIfInTree,
  collectProjectVars,
  containsDescendant,
  findLoopContextForNode,
  DEFAULT_SETTINGS,
  deleteNodeFromTree,
  duplicateSiblingInTree,
  extractNodeFromTree,
  findNodeById,
  getCanvasMaxWidthClass,
  getThemeCssVars,
  insertIntoSlotInTree,
  insertRelativeInTree,
  mergeSettings,
  moveSiblingInTree,
  normalizeBlockTree,
  removeElseIfInTree,
  toggleAdvancedTextInTree,
  toggleCollapseInTree,
  updateDisplayKitInTree,
  updateElseIfInTree,
  updateSegmentsInTree,
  updateValuesInTree,
} from './utils/state';

const STORAGE_PROJECT_KEY = 'scpsl_editor_project_v2';
const STORAGE_MAPPINGS_KEY = 'scpsl_editor_mappings_v2';
const STORAGE_SETTINGS_KEY = 'scpsl_editor_settings_v2';

type AppTab = 'editor' | 'mappings' | 'build' | 'settings';
type InspectorTab = 'code' | 'checks' | 'json';

function pruneUnknownBlocks(list: BlockNode[]): BlockNode[] {
  return list
    .filter((n) => n && Boolean(PALETTE_MAP[n.type]))
    .map((n) => ({
      ...n,
      body: Array.isArray(n.body) ? pruneUnknownBlocks(n.body) : [],
      elseIfs: n.elseIfs?.map((b) => ({ ...b, body: Array.isArray(b.body) ? pruneUnknownBlocks(b.body) : [] })),
      elseBody: n.elseBody ? pruneUnknownBlocks(n.elseBody) : undefined,
    }));
}

function loadInitialProject(): ProjectState {
  try {
    const raw = localStorage.getItem(STORAGE_PROJECT_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as ProjectState;
      if (parsed && Array.isArray(parsed.scripts)) {
        return {
          ...parsed,
          target: 'labapi',
          scripts: normalizeBlockTree(pruneUnknownBlocks(parsed.scripts)),
        };
      }
    }
  } catch {
    // fallback to template
  }
  const initialSettings = loadInitialSettings();
  const firstTpl = initialSettings.editorTemplates[0];
  if (firstTpl) {
    return JSON.parse(JSON.stringify({ ...firstTpl.project, target: 'labapi' })) as ProjectState;
  }
  return {
    name: 'MyPlugin',
    author: 'ServerOwner',
    version: '1.0.0',
    description: 'Built with SCP:SL LabAPI Editor.',
    target: 'labapi',
    scripts: [],
  };
}

function loadInitialMappings(): AllMappings {
  try {
    const raw = localStorage.getItem(STORAGE_MAPPINGS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<AllMappings>;
      if (parsed?.labapi?.events && parsed?.labapi?.snippets) {
        return { labapi: { ...parsed.labapi, target: 'labapi' } };
      }
    }
  } catch {
    // fallback to defaults
  }
  return cloneMappings(DEFAULT_MAPPINGS);
}

function loadInitialSettings(): EditorSettings {
  try {
    const raw = localStorage.getItem(STORAGE_SETTINGS_KEY);
    if (raw) return mergeSettings(JSON.parse(raw) as Partial<EditorSettings>);
  } catch {
    // ignore
  }
  return mergeSettings(DEFAULT_SETTINGS);
}

export default function App() {
  const [project, setProject] = useState<ProjectState>(loadInitialProject);
  const [history, setHistory] = useState<ProjectState[]>([]);
  const [future, setFuture] = useState<ProjectState[]>([]);
  const [mappings, setMappings] = useState<AllMappings>(loadInitialMappings);
  const [settings, setSettings] = useState<EditorSettings>(loadInitialSettings);

  const [activeTab, setActiveTab] = useState<AppTab>('editor');
  const [inspectorTab, setInspectorTab] = useState<InspectorTab>('code');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [dragPayload, setDragPayload] = useState<DragPayload | null>(null);
  const [wrapCode, setWrapCode] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [canvasOver, setCanvasOver] = useState(false);
  const [displayKitBlockId, setDisplayKitBlockId] = useState<string | null>(null);

  const loadInputRef = useRef<HTMLInputElement>(null);
  const toastTimerRef = useRef<number | null>(null);
  const exportBypassRef = useRef<{ count: number; lastAt: number }>({ count: 0, lastAt: 0 });

  const notify = (msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2400);
  };

  useEffect(() => {
    try { localStorage.setItem(STORAGE_PROJECT_KEY, JSON.stringify(project)); } catch { /* ignore */ }
  }, [project]);
  useEffect(() => {
    try { localStorage.setItem(STORAGE_MAPPINGS_KEY, JSON.stringify(mappings)); } catch { /* ignore */ }
  }, [mappings]);
  useEffect(() => {
    try { localStorage.setItem(STORAGE_SETTINGS_KEY, JSON.stringify(settings)); } catch { /* ignore */ }
  }, [settings]);

  const appTitle = getEditorBrandName(project.target);
  useEffect(() => { document.title = appTitle; }, [appTitle]);

  const commitProject = (updater: (prev: ProjectState) => ProjectState) => {
    setProject((prev) => {
      const next = updater(prev);
      setHistory((h) => [...h.slice(-29), prev]);
      setFuture([]);
      return next;
    });
  };

  const handleUndo = () => {
    if (history.length === 0) return;
    const prev = history[history.length - 1];
    setHistory((h) => h.slice(0, -1));
    setFuture((f) => [project, ...f.slice(0, 29)]);
    setProject(prev);
  };

  const handleRedo = () => {
    if (future.length === 0) return;
    const next = future[0];
    setFuture((f) => f.slice(1));
    setHistory((h) => [...h.slice(-29), project]);
    setProject(next);
  };

  const genResult = useMemo(
    () => generatePluginCode(project, mappings, settings),
    [project, mappings, settings],
  );

  const kitFiles = useMemo(
    () => buildKitFiles(project, genResult.code, mappings, settings),
    [project, genResult.code, mappings, settings],
  );

  const diagnosticsByBlock = useMemo(() => {
    const map: Record<string, Diagnostic[]> = {};
    genResult.diagnostics.forEach((d) => {
      if (!d.blockId) return;
      (map[d.blockId] = map[d.blockId] || []).push(d);
    });
    return map;
  }, [genResult.diagnostics]);

  const errorCount = genResult.diagnostics.filter((d) => d.severity === 'error').length;
  const warnCount = genResult.diagnostics.filter((d) => d.severity === 'warning').length;

  const handleAddFromPalette = (type: BlockType) => {
    const def = PALETTE_MAP[type];
    const newNode = createBlock(type);
    if (def.isHat) {
      commitProject((prev) => ({ ...prev, scripts: [...prev.scripts, newNode] }));
      setSelectedId(newNode.id);
      return;
    }
    commitProject((prev) => {
      if (selectedId) {
        const sel = findNodeById(prev.scripts, selectedId);
        if (sel && (PALETTE_MAP[sel.type]?.isHat || ['ctlIf', 'ctlIfElseChain', 'ctlIfRole', 'ctlIfFlag', 'ctlIfItemHeld', 'ctlIfEffectActive', 'ctlRandomChance', 'ctlRandomSplit', 'ctlForEach', 'ctlLoop', 'ctlWait'].includes(sel.type))) {
          return { ...prev, scripts: insertIntoSlotInTree(prev.scripts, sel.id, 'body', newNode) };
        }
        if (sel) return { ...prev, scripts: insertRelativeInTree(prev.scripts, sel.id, 'after', newNode) };
      }
      if (prev.scripts.length > 0) {
        return { ...prev, scripts: insertIntoSlotInTree(prev.scripts, prev.scripts[prev.scripts.length - 1].id, 'body', newNode) };
      }
      const ev = createBlock('evPlayerLifecycle');
      ev.body = [newNode];
      return { ...prev, scripts: [ev] };
    });
    setSelectedId(newNode.id);
  };

  const handleDropIntoSlot = (targetId: string, slot: 'body' | 'else' | string, insertIndex?: number) => {
    if (!dragPayload) return;
    if (dragPayload.kind === 'palette' && dragPayload.paletteType) {
      if (PALETTE_MAP[dragPayload.paletteType].isHat) return;
      const newNode = createBlock(dragPayload.paletteType);
      commitProject((prev) => ({ ...prev, scripts: insertIntoSlotInTree(prev.scripts, targetId, slot, newNode, insertIndex) }));
      setSelectedId(newNode.id);
    } else if (dragPayload.kind === 'move' && dragPayload.blockId) {
      const draggedId = dragPayload.blockId;
      if (draggedId === targetId) return;
      const draggedNode = findNodeById(project.scripts, draggedId);
      if (!draggedNode || containsDescendant(draggedNode, targetId)) return;
      commitProject((prev) => {
        const { next, extracted } = extractNodeFromTree(prev.scripts, draggedId);
        if (!extracted) return prev;
        return { ...prev, scripts: insertIntoSlotInTree(next, targetId, slot, extracted, insertIndex) };
      });
    }
    setDragPayload(null);
  };

  const handleDropRelative = (anchorId: string, position: 'before' | 'after') => {
    if (!dragPayload) return;
    if (dragPayload.kind === 'palette' && dragPayload.paletteType) {
      if (PALETTE_MAP[dragPayload.paletteType].isHat) return;
      const newNode = createBlock(dragPayload.paletteType);
      commitProject((prev) => ({ ...prev, scripts: insertRelativeInTree(prev.scripts, anchorId, position, newNode) }));
      setSelectedId(newNode.id);
    } else if (dragPayload.kind === 'move' && dragPayload.blockId) {
      const draggedId = dragPayload.blockId;
      if (draggedId === anchorId) return;
      const draggedNode = findNodeById(project.scripts, draggedId);
      if (!draggedNode || containsDescendant(draggedNode, anchorId)) return;
      commitProject((prev) => {
        const { next, extracted } = extractNodeFromTree(prev.scripts, draggedId);
        if (!extracted) return prev;
        return { ...prev, scripts: insertRelativeInTree(next, anchorId, position, extracted) };
      });
    }
    setDragPayload(null);
  };

  const handleCanvasDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setCanvasOver(false);
    if (!dragPayload) return;
    if (dragPayload.kind === 'palette' && dragPayload.paletteType) {
      handleAddFromPalette(dragPayload.paletteType);
    }
    setDragPayload(null);
  };

  const handleExportZip = () => {
    if (errorCount > 0) {
      const now = Date.now();
      if (now - exportBypassRef.current.lastAt > 1500) {
        exportBypassRef.current = { count: 1, lastAt: now };
      } else {
        exportBypassRef.current = { count: exportBypassRef.current.count + 1, lastAt: now };
      }

      if (exportBypassRef.current.count < 3) {
        const remaining = 3 - exportBypassRef.current.count;
        setActiveTab('editor');
        setInspectorTab('checks');
        notify(
          exportBypassRef.current.count === 1
            ? `Export blocked: ${errorCount} error${errorCount === 1 ? '' : 's'} found. Fix them or triple-click Export ZIP to force (${remaining} more).`
            : `1 more click to force-export with ${errorCount} error${errorCount === 1 ? '' : 's'}.`,
        );
        return;
      }

      exportBypassRef.current = { count: 0, lastAt: 0 };
      const zipBlob = createZipBlob(kitFiles.map((f) => ({ path: f.path, content: f.content })));
      triggerDownload(zipBlob, `${genResult.className}.zip`);
      notify(`Force-exported ${genResult.className}.zip with ${errorCount} error${errorCount === 1 ? '' : 's'}.`);
      return;
    }

    exportBypassRef.current = { count: 0, lastAt: 0 };
    const zipBlob = createZipBlob(kitFiles.map((f) => ({ path: f.path, content: f.content })));
    triggerDownload(zipBlob, `${genResult.className}.zip`);
    notify(`Exported ${genResult.className}.zip`);
  };

  const handleSaveJson = () => {
    triggerDownload(
      new Blob([JSON.stringify(project, null, 2)], { type: 'application/json' }),
      `${genResult.className}.json`,
    );
    notify(`Saved ${genResult.className}.json`);
  };

  const handleLoadJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as ProjectState;
        if (!parsed || !Array.isArray(parsed.scripts)) {
          notify('Invalid project file.');
          return;
        }
        commitProject(() => ({
          name: parsed.name || 'ImportedPlugin',
          author: parsed.author || 'Unknown',
          version: parsed.version || '1.0.0',
          description: parsed.description || 'Imported project',
          target: 'labapi',
          scripts: normalizeBlockTree(pruneUnknownBlocks(parsed.scripts)),
        }));
        notify(`Loaded ${parsed.name || file.name}`);
      } catch {
        notify('Could not read JSON file.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleCopyCode = async () => {
    await navigator.clipboard.writeText(genResult.code);
    setCopiedCode(true);
    notify('Copied C# code');
    setTimeout(() => setCopiedCode(false), 1400);
  };

  const handleApplyTemplate = (templateId: string) => {
    const tpl = settings.editorTemplates.find((t) => t.id === templateId);
    if (!tpl) return;
    commitProject(() => {
      const cloned = JSON.parse(JSON.stringify(tpl.project)) as ProjectState;
      return {
        ...cloned,
        target: 'labapi',
        scripts: normalizeBlockTree(pruneUnknownBlocks(cloned.scripts)),
        author: settings.pluginDefaults.author || cloned.author,
        version: settings.pluginDefaults.version || cloned.version,
      };
    });
    setSelectedId(null);
    notify(`Loaded ${tpl.name}`);
  };

  const jumpToBlock = (blockId?: string) => {
    if (!blockId) return;
    setActiveTab('editor');
    setSelectedId(blockId);
    window.setTimeout(() => {
      document.getElementById(`block-${blockId}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 50);
  };

  const themeVars = useMemo(() => getThemeCssVars(settings), [settings]);
  const canvasWidthCls = getCanvasMaxWidthClass(settings.canvasMaxWidth);
  const blockGapCls =
    settings.blockSpacing === 'tight' ? 'space-y-1.5' : settings.blockSpacing === 'relaxed' ? 'space-y-5' : 'space-y-3';

  const editorGridCols = useMemo(() => {
    const p = settings.showPalette ? `${settings.paletteWidth}px` : '';
    const i = settings.showInspector ? `${settings.inspectorWidth}px` : '';
    if (settings.layoutOrder === 'code-canvas-palette') return [i, '1fr', p].filter(Boolean).join(' ');
    if (settings.layoutOrder === 'palette-code-canvas') return [p, i, '1fr'].filter(Boolean).join(' ');
    return [p, '1fr', i].filter(Boolean).join(' ');
  }, [settings.showPalette, settings.showInspector, settings.paletteWidth, settings.inspectorWidth, settings.layoutOrder]);

  const panelOrder =
    settings.layoutOrder === 'code-canvas-palette'
      ? { inspector: 1, canvas: 2, palette: 3 }
      : settings.layoutOrder === 'palette-code-canvas'
        ? { palette: 1, inspector: 2, canvas: 3 }
        : { palette: 1, canvas: 2, inspector: 3 };

  const activeStudioNode = displayKitBlockId ? findNodeById(project.scripts, displayKitBlockId) : null;
  const projectVars = useMemo(() => collectProjectVars(project.scripts), [project.scripts]);
  const activeStudioLoopContext = useMemo(
    () => (activeStudioNode ? findLoopContextForNode(project.scripts, activeStudioNode.id) : undefined),
    [project.scripts, activeStudioNode],
  );

  return (
    <div style={themeVars as React.CSSProperties} className="flex flex-col h-screen overflow-hidden">
      {/* Top Menu Bar */}
      <header
        className="h-10 px-3 flex items-center justify-between gap-6 border-b shrink-0"
        style={{ backgroundColor: 'var(--bg-bar)', borderColor: 'var(--border-subtle)', color: 'var(--text-main)' }}
      >
        <span className="text-[12.5px] font-semibold tracking-tight whitespace-nowrap shrink-0">{appTitle}</span>

        <nav className="flex items-center gap-5 text-[11.5px] font-medium h-full">
          {([['editor', 'Editor'], ['mappings', 'Mappings'], ['build', 'Build Kit'], ['settings', 'Settings']] as [AppTab, string][]).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setActiveTab(id)}
              style={{
                borderBottomColor: activeTab === id ? 'var(--accent)' : 'transparent',
                color: activeTab === id ? 'var(--text-main)' : 'var(--text-muted)',
              }}
              className="h-full border-b-2 transition-colors whitespace-nowrap shrink-0"
            >
              {label}
            </button>
          ))}
        </nav>

        <div className="flex items-center gap-1.5 shrink-0">
          {errorCount > 0 && (
            <button
              type="button"
              onClick={() => {
                setActiveTab('editor');
                setInspectorTab('checks');
              }}
              className="inline-flex items-center gap-1 h-7 px-2 rounded-[2px] border border-rose-500/60 bg-rose-500/10 text-rose-500 text-[11px] font-medium hover:bg-rose-500/20"
            >
              <AlertTriangle className="w-3 h-3" />
              {errorCount} Error{errorCount === 1 ? '' : 's'}
            </button>
          )}
          <button
            type="button"
            onClick={handleExportZip}
            title={
              errorCount > 0
                ? `${errorCount} error(s) found — fix them or click 3 times quickly to force export.`
                : 'Export plugin Build Kit ZIP'
            }
            style={errorCount > 0 ? undefined : { backgroundColor: 'var(--accent)' }}
            className={`inline-flex items-center gap-1.5 h-7 px-3 rounded-[2px] text-white text-[11.5px] font-semibold hover:brightness-110 ${
              errorCount > 0 ? 'bg-rose-600' : ''
            }`}
          >
            {errorCount > 0 ? <AlertTriangle className="w-3.5 h-3.5" /> : <Download className="w-3.5 h-3.5" />}
            {errorCount > 0 ? `Export ZIP (${errorCount} error${errorCount === 1 ? '' : 's'})` : 'Export ZIP'}
          </button>
        </div>
      </header>

      {/* Sub-bar (Editor tab) */}
      {activeTab === 'editor' && (
        <div
          className="h-9 px-3 flex items-center justify-between gap-3 border-b shrink-0 text-[11.5px]"
          style={{ backgroundColor: 'var(--bg-panel)', borderColor: 'var(--border-subtle)', color: 'var(--text-main)' }}
        >
          <div className="flex items-center gap-2 min-w-0">
            <input
              type="text"
              value={project.name}
              onChange={(e) => setProject((p) => ({ ...p, name: e.target.value }))}
              className="h-6 w-36 px-1.5 border rounded-[2px] text-[11.5px] font-medium focus:outline-none focus:border-[var(--accent)]"
              style={{
                backgroundColor: 'var(--bg-input)',
                borderColor: 'var(--border-main)',
                color: 'var(--text-main)',
              }}
              placeholder="PluginName"
            />
            <span
              className="h-6 px-2 inline-flex items-center border rounded-[2px] text-[11px] font-medium whitespace-nowrap"
              style={{
                backgroundColor: 'var(--bg-card)',
                borderColor: 'var(--border-main)',
                color: 'var(--accent)',
              }}
            >
              {mappings.labapi.label}
            </span>
            <select
              value=""
              onChange={(e) => { if (e.target.value) handleApplyTemplate(e.target.value); }}
              className="h-6 px-1.5 border rounded-[2px] text-[11.5px] focus:outline-none focus:border-[var(--accent)]"
              style={{
                backgroundColor: 'var(--bg-input)',
                borderColor: 'var(--border-main)',
                color: 'var(--text-muted)',
              }}
            >
              <option value="">Templates...</option>
              {settings.editorTemplates.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
            </select>
          </div>

          <div className="flex items-center gap-1">
            <button type="button" onClick={handleUndo} disabled={history.length === 0} title="Undo" className="h-6 w-6 flex items-center justify-center rounded-[2px] hover:bg-[var(--bg-hover)] disabled:opacity-30"><Undo2 className="w-3.5 h-3.5" /></button>
            <button type="button" onClick={handleRedo} disabled={future.length === 0} title="Redo" className="h-6 w-6 flex items-center justify-center rounded-[2px] hover:bg-[var(--bg-hover)] disabled:opacity-30"><Redo2 className="w-3.5 h-3.5" /></button>
            <button type="button" onClick={handleSaveJson} title="Save JSON" className="inline-flex items-center gap-1 h-6 px-2 rounded-[2px] hover:bg-[var(--bg-hover)]" style={{ color: 'var(--text-muted)' }}><Save className="w-3 h-3" /> Save</button>
            <button type="button" onClick={() => loadInputRef.current?.click()} title="Open JSON" className="inline-flex items-center gap-1 h-6 px-2 rounded-[2px] hover:bg-[var(--bg-hover)]" style={{ color: 'var(--text-muted)' }}><FolderOpen className="w-3 h-3" /> Open</button>
            <input ref={loadInputRef} type="file" accept=".json" onChange={handleLoadJson} className="hidden" />
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1 min-h-0 flex overflow-hidden" style={{ backgroundColor: 'var(--bg-canvas)' }}>
        {activeTab === 'editor' && (
          <div className="flex-1 min-h-0 grid" style={{ gridTemplateColumns: editorGridCols }}>
            {settings.showPalette && (
              <div className="min-h-0 flex flex-col" style={{ order: panelOrder.palette }}>
                <Palette
                  onAddBlock={handleAddFromPalette}
                  onDragStartPalette={(paletteType) => setDragPayload({ kind: 'palette', paletteType })}
                  onDragEnd={() => setDragPayload(null)}
                  rowHeight={settings.paletteRowHeight}
                  startExpanded={settings.categoriesStartExpanded}
                />
              </div>
            )}

            {/* Block Canvas */}
            <section
              style={{ order: panelOrder.canvas, backgroundColor: 'var(--bg-canvas)' }}
              onDragOver={(e) => {
                if (!dragPayload) return;
                e.preventDefault();
                setCanvasOver(true);
              }}
              onDragLeave={() => setCanvasOver(false)}
              onDrop={handleCanvasDrop}
              onClick={() => setSelectedId(null)}
              className={`min-h-0 overflow-y-auto p-4 ide-canvas-grid ${canvasOver ? 'ring-1 ring-inset ring-[var(--accent)]/60' : ''}`}
            >
              <div className={`mx-auto ${canvasWidthCls} ${blockGapCls}`}>
                {project.scripts.length === 0 ? (
                  <div
                    className="border border-dashed rounded-[2px] p-10 text-center space-y-3"
                    style={{ borderColor: 'var(--border-main)', backgroundColor: 'var(--bg-panel)' }}
                  >
                    <p className="text-[12.5px]" style={{ color: 'var(--text-muted)' }}>
                      Start by adding a trigger block from the left palette.
                    </p>
                    <button
                      type="button"
                      onClick={() => handleAddFromPalette('evPlayerLifecycle')}
                      style={{ backgroundColor: 'var(--accent)' }}
                      className="inline-flex items-center gap-1.5 h-7 px-3 rounded-[2px] text-white text-[11.5px] font-semibold hover:brightness-110"
                    >
                      <Plus className="w-3 h-3" /> Add Player Event
                    </button>
                  </div>
                ) : (
                  project.scripts.map((script, idx) => (
                    <BlockCard
                      key={script.id}
                      node={script}
                      index={idx}
                      siblingCount={project.scripts.length}
                      isRoot
                      isSelected={selectedId === script.id}
                      selectedId={selectedId}
                      diagnosticsByBlock={diagnosticsByBlock}
                      dragPayload={dragPayload}
                      loadoutTemplates={settings.loadoutTemplates}
                      projectVars={projectVars}
                      onSelect={setSelectedId}
                      onUpdateValues={(id, patch) => commitProject((prev) => ({ ...prev, scripts: updateValuesInTree(prev.scripts, id, patch) }))}
                      onUpdateSegments={(id, segments: StringSegment[]) => commitProject((prev) => ({ ...prev, scripts: updateSegmentsInTree(prev.scripts, id, segments) }))}
                      onToggleAdvancedText={(id, enabled: boolean) => commitProject((prev) => ({ ...prev, scripts: toggleAdvancedTextInTree(prev.scripts, id, enabled) }))}
                      onOpenDisplayKitStudio={(id) => setDisplayKitBlockId(id)}
                      onToggleCollapse={(id) => setProject((prev) => ({ ...prev, scripts: toggleCollapseInTree(prev.scripts, id) }))}
                      onMove={(id, dir) => commitProject((prev) => ({ ...prev, scripts: moveSiblingInTree(prev.scripts, id, dir) }))}
                      onDuplicate={(id) => commitProject((prev) => ({ ...prev, scripts: duplicateSiblingInTree(prev.scripts, id) }))}
                      onDelete={(id) => {
                        commitProject((prev) => ({ ...prev, scripts: deleteNodeFromTree(prev.scripts, id) }));
                        if (selectedId === id) setSelectedId(null);
                      }}
                      onAddElseIf={(id) => commitProject((prev) => ({ ...prev, scripts: addElseIfInTree(prev.scripts, id, createElseIfBranch()) }))}
                      onUpdateElseIf={(bid, brid, patch) => commitProject((prev) => ({ ...prev, scripts: updateElseIfInTree(prev.scripts, bid, brid, patch) }))}
                      onRemoveElseIf={(bid, brid) => commitProject((prev) => ({ ...prev, scripts: removeElseIfInTree(prev.scripts, bid, brid) }))}
                      onDragStartMove={(blockId) => setDragPayload({ kind: 'move', blockId })}
                      onDragEnd={() => setDragPayload(null)}
                      onDropIntoSlot={handleDropIntoSlot}
                      onDropRelative={handleDropRelative}
                    />
                  ))
                )}
              </div>
            </section>

            {/* Right Inspector */}
            {settings.showInspector && (
              <aside
                style={{ order: panelOrder.inspector, backgroundColor: 'var(--bg-panel)', borderColor: 'var(--border-subtle)' }}
                className="min-h-0 flex flex-col border-l"
              >
                <div
                  className="h-8 px-2 flex items-center justify-between border-b shrink-0"
                  style={{ borderColor: 'var(--border-subtle)' }}
                >
                  <div className="flex items-center gap-3 text-[11px] font-medium h-full">
                    <button
                      type="button"
                      onClick={() => setInspectorTab('code')}
                      style={{
                        borderBottomColor: inspectorTab === 'code' ? 'var(--accent)' : 'transparent',
                        color: inspectorTab === 'code' ? 'var(--text-main)' : 'var(--text-muted)',
                      }}
                      className="h-full border-b-2 inline-flex items-center gap-1"
                    >
                      <Code2 className="w-3 h-3" /> C# Code
                    </button>
                    <button
                      type="button"
                      onClick={() => setInspectorTab('checks')}
                      style={{
                        borderBottomColor: inspectorTab === 'checks' ? 'var(--accent)' : 'transparent',
                        color: inspectorTab === 'checks' ? 'var(--text-main)' : 'var(--text-muted)',
                      }}
                      className="h-full border-b-2 inline-flex items-center gap-1"
                    >
                      Checks
                      {(errorCount > 0 || warnCount > 0) && (
                        <span className={`px-1 rounded-[2px] text-[10px] ${errorCount > 0 ? 'bg-rose-500/20 text-rose-500' : 'bg-amber-500/20 text-amber-600'}`}>
                          {errorCount + warnCount}
                        </span>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => setInspectorTab('json')}
                      style={{
                        borderBottomColor: inspectorTab === 'json' ? 'var(--accent)' : 'transparent',
                        color: inspectorTab === 'json' ? 'var(--text-main)' : 'var(--text-muted)',
                      }}
                      className="h-full border-b-2"
                    >
                      JSON
                    </button>
                  </div>
                  {inspectorTab === 'code' && (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setWrapCode((w) => !w)}
                        title="Wrap lines"
                        style={{
                          backgroundColor: wrapCode ? 'var(--bg-hover)' : 'transparent',
                          color: wrapCode ? 'var(--text-main)' : 'var(--text-muted)',
                        }}
                        className="p-1 rounded-[2px] hover:bg-[var(--bg-hover)]"
                      >
                        <WrapText className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={handleCopyCode}
                        title="Copy C#"
                        style={{ color: 'var(--text-muted)' }}
                        className="p-1 rounded-[2px] hover:bg-[var(--bg-hover)]"
                      >
                        {copiedCode ? <Check className="w-3 h-3 text-emerald-500" /> : <Copy className="w-3 h-3" />}
                      </button>
                    </div>
                  )}
                </div>

                <div className="flex-1 overflow-auto" style={{ backgroundColor: 'var(--bg-canvas)' }}>
                  {inspectorTab === 'code' && <SyntaxCodeView code={genResult.code} language="csharp" wrap={wrapCode} />}
                  {inspectorTab === 'json' && <SyntaxCodeView code={JSON.stringify(project, null, 2)} language="json" wrap={wrapCode} />}
                  {inspectorTab === 'checks' && (
                    <div className="p-3 space-y-2 text-[11.5px]">
                      {genResult.diagnostics.length === 0 ? (
                        <p className="flex items-center gap-1.5" style={{ color: 'var(--text-muted)' }}>
                          <Check className="w-3.5 h-3.5 text-emerald-500" /> No warnings or errors.
                        </p>
                      ) : (
                        genResult.diagnostics.map((d) => (
                          <button
                            key={d.id}
                            type="button"
                            onClick={() => jumpToBlock(d.blockId)}
                            className={`w-full text-left p-2 rounded-[2px] border hover:bg-[var(--bg-hover)] flex items-start gap-2 ${
                              d.severity === 'error' ? 'border-rose-500/60 bg-rose-500/10' : ''
                            }`}
                            style={
                              d.severity === 'error'
                                ? { color: 'var(--text-main)' }
                                : {
                                    borderColor: 'var(--border-main)',
                                    backgroundColor: 'var(--bg-card)',
                                    color: 'var(--text-main)',
                                  }
                            }
                          >
                            {d.severity === 'info' ? (
                              <Info className="w-3.5 h-3.5 text-sky-500 shrink-0 mt-0.5" />
                            ) : (
                              <AlertTriangle className={`w-3.5 h-3.5 shrink-0 mt-0.5 ${d.severity === 'error' ? 'text-rose-500' : 'text-amber-500'}`} />
                            )}
                            <div className="min-w-0">
                              {d.severity === 'error' && (
                                <div className="text-[10px] font-semibold uppercase tracking-wide text-rose-500 mb-0.5">
                                  Error — Blocks Export (Triple-click Export ZIP to force)
                                </div>
                              )}
                              <span className="leading-snug">{d.message}</span>
                            </div>
                          </button>
                        ))
                      )}
                    </div>
                  )}
                </div>
              </aside>
            )}
          </div>
        )}

        {activeTab === 'mappings' && (
          <MappingsEditor
            mappings={mappings}
            activeTarget={project.target}
            onChangeMappings={(next) => setMappings(next)}
            onResetMappings={() => setMappings(cloneMappings(DEFAULT_MAPPINGS))}
            onNotify={notify}
          />
        )}

        {activeTab === 'build' && (
          <BuildKitView
            project={project}
            mappings={mappings}
            files={kitFiles}
            pluginClassName={genResult.className}
            targetLabel={mappings.labapi.label}
            errorCount={errorCount}
            onJumpToChecks={() => {
              setActiveTab('editor');
              setInspectorTab('checks');
            }}
            settings={settings}
            onOpenSettings={() => setActiveTab('settings')}
            onExportZip={handleExportZip}
            onNotify={notify}
          />
        )}

        {activeTab === 'settings' && (
          <SettingsView
            settings={settings}
            currentProject={project}
            onLoadTemplate={(templateId) => {
              handleApplyTemplate(templateId);
              setActiveTab('editor');
            }}
            onChange={(patch) => setSettings((prev) => mergeSettings({ ...prev, ...patch }))}
            onReset={() => setSettings(mergeSettings(DEFAULT_SETTINGS))}
            onNotify={notify}
          />
        )}
      </main>

      {/* DisplayKit Studio Modal (only opens from a DisplayKit block) */}
      {activeStudioNode && (
        <DisplayKitStudio
          canvasName={String(activeStudioNode.values.canvasName || 'welcome_canvas')}
          canvas={activeStudioNode.displayCanvas || defaultDisplayKitCanvas()}
          elements={activeStudioNode.displayElements || []}
          projectVars={projectVars}
          loopContext={activeStudioLoopContext}
          onSave={(canvas: DisplayKitCanvasConfig, elements: DisplayKitElement[]) => {
            commitProject((prev) => ({
              ...prev,
              scripts: updateDisplayKitInTree(prev.scripts, activeStudioNode.id, canvas, elements),
            }));
            notify('Saved DisplayKit canvas');
          }}
          onClose={() => setDisplayKitBlockId(null)}
        />
      )}

      {toast && (
        <div
          role="status"
          className="fixed bottom-3 right-3 z-50 px-3 py-1.5 rounded-[2px] border text-[11.5px] shadow-md"
          style={{
            backgroundColor: 'var(--bg-card)',
            borderColor: 'var(--border-main)',
            color: 'var(--text-main)',
          }}
        >
          {toast}
        </div>
      )}
    </div>
  );
}
