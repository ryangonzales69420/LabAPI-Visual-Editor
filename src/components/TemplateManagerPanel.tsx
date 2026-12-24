import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  Copy,
  Download,
  Play,
  Plus,
  RotateCcw,
  Trash2,
  Upload,
} from 'lucide-react';
import { getDefaultEditorTemplates } from '../data/catalog';
import type { ProjectState, SavedEditorTemplate } from '../types/blocks';
import { triggerDownload } from '../utils/exportKit';
import { normalizeBlockTree } from '../utils/state';

interface TemplateManagerPanelProps {
  templates: SavedEditorTemplate[];
  onChange: (next: SavedEditorTemplate[]) => void;
  onLoadIntoEditor?: (templateId: string) => void;
  currentProject?: ProjectState;
  onNotify: (msg: string) => void;
}

const inputBaseCls =
  'h-7 px-2 text-[11.5px] rounded-[2px] border focus:outline-none focus:border-[var(--accent)]';
const inputBaseStyle: React.CSSProperties = {
  backgroundColor: 'var(--bg-input)',
  borderColor: 'var(--border-main)',
  color: 'var(--text-main)',
};

function sanitizeSlug(raw: string): string {
  return (raw || 'template')
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'template';
}

function makeUniqueId(base: string, existing: SavedEditorTemplate[]): string {
  const slug = sanitizeSlug(base);
  if (!existing.some((t) => t.id === slug)) return slug;
  let i = 2;
  while (existing.some((t) => t.id === `${slug}-${i}`)) i++;
  return `${slug}-${i}`;
}

export const TemplateManagerPanel: React.FC<TemplateManagerPanelProps> = ({
  templates,
  onChange,
  onLoadIntoEditor,
  currentProject,
  onNotify,
}) => {
  const [selectedId, setSelectedId] = useState<string>(templates[0]?.id || '');
  const [rawJson, setRawJson] = useState<string>('');
  const [jsonError, setJsonError] = useState<string | null>(null);
  const [jsonDirty, setJsonDirty] = useState(false);
  const importRef = useRef<HTMLInputElement>(null);

  const selected = templates.find((t) => t.id === selectedId) || templates[0] || null;

  useEffect(() => {
    if (!selected) {
      setRawJson('');
      setJsonError(null);
      setJsonDirty(false);
      return;
    }
    if (selected.id !== selectedId) {
      setSelectedId(selected.id);
    }
    setRawJson(JSON.stringify(selected.project, null, 2));
    setJsonError(null);
    setJsonDirty(false);
  }, [selected?.id, templates.length]); // eslint-disable-line react-hooks/exhaustive-deps

  const patchSelected = (patch: Partial<SavedEditorTemplate>) => {
    if (!selected) return;
    onChange(templates.map((t) => (t.id === selected.id ? { ...t, ...patch } : t)));
  };

  const patchSelectedProject = (patch: Partial<ProjectState>) => {
    if (!selected) return;
    const nextProject: ProjectState = {
      ...selected.project,
      ...patch,
      target: 'labapi',
    };
    patchSelected({ project: nextProject });
    setRawJson(JSON.stringify(nextProject, null, 2));
    setJsonDirty(false);
    setJsonError(null);
  };

  const handleApplyJson = () => {
    if (!selected) return;
    try {
      const parsed = JSON.parse(rawJson) as ProjectState;
      if (!parsed || !Array.isArray(parsed.scripts)) {
        setJsonError('Project JSON must be an object with a "scripts" array.');
        return;
      }
      const nextProject: ProjectState = {
        name: parsed.name || selected.project.name || 'CustomTemplate',
        author: parsed.author || selected.project.author || 'Developer',
        version: parsed.version || selected.project.version || '1.0.0',
        description: parsed.description || '',
        target: 'labapi',
        scripts: normalizeBlockTree(parsed.scripts),
      };
      patchSelected({ project: nextProject });
      setRawJson(JSON.stringify(nextProject, null, 2));
      setJsonError(null);
      setJsonDirty(false);
      onNotify(`Saved block JSON for "${selected.name}".`);
    } catch (e) {
      setJsonError(e instanceof Error ? e.message : 'Invalid JSON syntax.');
    }
  };

  const handleCreateBlank = () => {
    const id = makeUniqueId('custom-template', templates);
    const created: SavedEditorTemplate = {
      id,
      name: `Custom Template (${templates.length + 1})`,
      summary: 'User-created LabAPI plugin starter template.',
      builtIn: false,
      project: {
        name: 'CustomTemplate',
        author: 'Developer',
        version: '1.0.0',
        description: 'Custom LabAPI starter template.',
        target: 'labapi',
        scripts: [
          {
            id: `ev_${Date.now().toString(36)}`,
            type: 'evPlayerLifecycle',
            values: { event: 'join', customRoleId: '' },
            body: [],
          },
        ],
      },
    };
    onChange([...templates, created]);
    setSelectedId(created.id);
    setRawJson(JSON.stringify(created.project, null, 2));
    setJsonDirty(false);
    setJsonError(null);
    onNotify(`Created template "${created.name}".`);
  };

  const handleSaveCurrentAsTemplate = () => {
    if (!currentProject) return;
    const id = makeUniqueId(currentProject.name || 'workspace', templates);
    const cloned = JSON.parse(JSON.stringify(currentProject)) as ProjectState;
    const created: SavedEditorTemplate = {
      id,
      name: `${currentProject.name || 'Workspace'} (Snapshot)`,
      summary: currentProject.description || 'Saved from active editor workspace.',
      builtIn: false,
      project: { ...cloned, target: 'labapi' },
    };
    onChange([...templates, created]);
    setSelectedId(created.id);
    setRawJson(JSON.stringify(created.project, null, 2));
    setJsonDirty(false);
    setJsonError(null);
    onNotify(`Saved current workspace as "${created.name}".`);
  };

  const handleDuplicate = () => {
    if (!selected) return;
    const id = makeUniqueId(`${selected.id}-copy`, templates);
    const copy: SavedEditorTemplate = {
      id,
      name: `${selected.name} (Copy)`,
      summary: selected.summary,
      builtIn: false,
      project: JSON.parse(JSON.stringify({ ...selected.project, target: 'labapi' })) as ProjectState,
    };
    onChange([...templates, copy]);
    setSelectedId(copy.id);
    setRawJson(JSON.stringify(copy.project, null, 2));
    setJsonDirty(false);
    setJsonError(null);
    onNotify(`Duplicated "${selected.name}".`);
  };

  const handleDelete = () => {
    if (!selected) return;
    if (templates.length <= 1) {
      onNotify('Keep at least one editor template.');
      return;
    }
    const next = templates.filter((t) => t.id !== selected.id);
    onChange(next);
    setSelectedId(next[0].id);
    onNotify(`Deleted template "${selected.name}".`);
  };

  const handleResetBuiltIn = () => {
    if (!selected) return;
    const defaults = getDefaultEditorTemplates();
    const match = defaults.find((d) => d.id === selected.id);
    if (!match) return;
    patchSelected({
      name: match.name,
      summary: match.summary,
      project: match.project,
      builtIn: true,
    });
    setRawJson(JSON.stringify(match.project, null, 2));
    setJsonDirty(false);
    setJsonError(null);
    onNotify(`Restored built-in template "${match.name}".`);
  };

  const handleRestoreAll = () => {
    const defaults = getDefaultEditorTemplates();
    onChange(defaults);
    setSelectedId(defaults[0]?.id || '');
    if (defaults[0]) setRawJson(JSON.stringify(defaults[0].project, null, 2));
    setJsonDirty(false);
    setJsonError(null);
    onNotify('Restored all built-in editor templates.');
  };

  const handleExportOne = () => {
    if (!selected) return;
    triggerDownload(
      new Blob([JSON.stringify(selected, null, 2)], { type: 'application/json' }),
      `template-${sanitizeSlug(selected.id)}.json`,
    );
    onNotify(`Exported template "${selected.name}".`);
  };

  const handleExportAll = () => {
    triggerDownload(
      new Blob([JSON.stringify(templates, null, 2)], { type: 'application/json' }),
      'editor-templates.json',
    );
    onNotify(`Exported ${templates.length} templates.`);
  };

  const handleImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        const nextList = [...templates];
        let importedCount = 0;

        const addTemplateObj = (item: unknown) => {
          if (!item || typeof item !== 'object') return;
          const obj = item as Partial<SavedEditorTemplate> & Partial<ProjectState>;
          // Format 1: SavedEditorTemplate ({ name, summary, project: { scripts } })
          if (obj.project && Array.isArray(obj.project.scripts)) {
            const baseId = obj.id || obj.name || 'imported';
            const id = makeUniqueId(String(baseId), nextList);
            nextList.push({
              id,
              name: String(obj.name || obj.project.name || 'Imported Template'),
              summary: String(obj.summary || obj.project.description || ''),
              builtIn: false,
              project: {
                name: String(obj.project.name || 'ImportedPlugin'),
                author: String(obj.project.author || 'Developer'),
                version: String(obj.project.version || '1.0.0'),
                description: String(obj.project.description || ''),
                target: 'labapi',
                scripts: normalizeBlockTree(obj.project.scripts),
              },
            });
            importedCount++;
            return;
          }
          // Format 2: Raw ProjectState ({ name, scripts })
          if (Array.isArray(obj.scripts)) {
            const id = makeUniqueId(String(obj.name || 'imported'), nextList);
            nextList.push({
              id,
              name: String(obj.name || 'Imported Template'),
              summary: String(obj.description || 'Imported project JSON'),
              builtIn: false,
              project: {
                name: String(obj.name || 'ImportedPlugin'),
                author: String(obj.author || 'Developer'),
                version: String(obj.version || '1.0.0'),
                description: String(obj.description || ''),
                target: 'labapi',
                scripts: normalizeBlockTree(obj.scripts),
              },
            });
            importedCount++;
          }
        };

        if (Array.isArray(parsed)) {
          parsed.forEach(addTemplateObj);
        } else {
          addTemplateObj(parsed);
        }

        if (importedCount === 0) {
          onNotify('No valid template or project JSON found in that file.');
          return;
        }
        onChange(nextList);
        const last = nextList[nextList.length - 1];
        setSelectedId(last.id);
        setRawJson(JSON.stringify(last.project, null, 2));
        setJsonDirty(false);
        setJsonError(null);
        onNotify(`Imported ${importedCount} template${importedCount === 1 ? '' : 's'}.`);
      } catch {
        onNotify('Could not parse that template JSON file.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const builtInExists = selected
    ? getDefaultEditorTemplates().some((d) => d.id === selected.id)
    : false;

  return (
    <section
      className="rounded-[2px] border p-4 space-y-3"
      style={{ backgroundColor: 'var(--bg-panel)', borderColor: 'var(--border-subtle)' }}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="text-[12.5px] font-semibold">Editor Templates (Starter Projects)</div>
          <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
            Edit built-in templates like Effect Guns Pack or GOC Faction Spawn, add your own, or import/export template JSON. Changes immediately update the Editor&apos;s Templates dropdown.
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => importRef.current?.click()}
            className="h-7 px-2 inline-flex items-center gap-1 text-[11px] font-medium rounded-[2px] border hover:bg-[var(--bg-hover)]"
            style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-main)', color: 'var(--text-main)' }}
          >
            <Upload className="w-3 h-3" />
            Import JSON
          </button>
          <input ref={importRef} type="file" accept=".json" hidden onChange={handleImport} />
          <button
            type="button"
            onClick={handleExportAll}
            className="h-7 px-2 inline-flex items-center gap-1 text-[11px] font-medium rounded-[2px] border hover:bg-[var(--bg-hover)]"
            style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-main)', color: 'var(--text-main)' }}
          >
            <Download className="w-3 h-3" />
            Export All
          </button>
          <button
            type="button"
            onClick={handleRestoreAll}
            className="h-7 px-2 inline-flex items-center gap-1 text-[11px] font-medium rounded-[2px] border hover:bg-[var(--bg-hover)]"
            style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-main)', color: 'var(--text-main)' }}
          >
            <RotateCcw className="w-3 h-3" />
            Restore Built-ins
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-[240px_1fr] gap-3">
        {/* Left template list */}
        <div
          className="border rounded-[2px] flex flex-col max-h-[540px]"
          style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-subtle)' }}
        >
          <div
            className="p-2 border-b flex flex-wrap gap-1"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            <button
              type="button"
              onClick={handleCreateBlank}
              className="flex-1 h-6 px-2 inline-flex items-center justify-center gap-1 text-[11px] font-medium rounded-[2px] text-white hover:brightness-110"
              style={{ backgroundColor: 'var(--accent)' }}
            >
              <Plus className="w-3 h-3" />
              New
            </button>
            {currentProject && (
              <button
                type="button"
                onClick={handleSaveCurrentAsTemplate}
                className="flex-1 h-6 px-2 inline-flex items-center justify-center gap-1 text-[11px] font-medium rounded-[2px] border hover:bg-[var(--bg-hover)] whitespace-nowrap"
                style={{ backgroundColor: 'var(--bg-panel)', borderColor: 'var(--border-main)', color: 'var(--text-main)' }}
                title="Save your currently open Editor project as a template"
              >
                <Download className="w-3 h-3" />
                From Open
              </button>
            )}
          </div>
          <div className="overflow-y-auto p-1.5 space-y-1 flex-1">
            {templates.map((tpl) => {
              const active = selected?.id === tpl.id;
              return (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => setSelectedId(tpl.id)}
                  className="w-full text-left px-2 py-1.5 rounded-[2px] border transition-colors"
                  style={{
                    backgroundColor: active ? 'var(--bg-hover)' : 'transparent',
                    borderColor: active ? 'var(--accent)' : 'transparent',
                    color: active ? 'var(--text-main)' : 'var(--text-muted)',
                  }}
                >
                  <div className="text-[11.5px] font-medium truncate" style={{ color: active ? 'var(--text-main)' : undefined }}>
                    {tpl.name}
                  </div>
                  <div className="text-[10px] font-mono truncate opacity-80">
                    {tpl.project.scripts.length} script{tpl.project.scripts.length === 1 ? '' : 's'} · {tpl.builtIn ? 'built-in' : 'custom'}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Right editor pane */}
        {selected && (
          <div
            className="border rounded-[2px] p-3 space-y-3 min-w-0"
            style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-subtle)' }}
          >
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b" style={{ borderColor: 'var(--border-subtle)' }}>
              <span className="text-[11px] font-mono" style={{ color: 'var(--text-muted)' }}>
                id: {selected.id}
              </span>
              <div className="flex flex-wrap items-center gap-1">
                {onLoadIntoEditor && (
                  <button
                    type="button"
                    onClick={() => onLoadIntoEditor(selected.id)}
                    className="h-6 px-2 inline-flex items-center gap-1 text-[11px] font-medium rounded-[2px] text-white hover:brightness-110"
                    style={{ backgroundColor: 'var(--accent)' }}
                  >
                    <Play className="w-3 h-3" />
                    Load in Editor
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleDuplicate}
                  className="h-6 px-2 inline-flex items-center gap-1 text-[11px] rounded-[2px] border hover:bg-[var(--bg-hover)]"
                  style={{ backgroundColor: 'var(--bg-panel)', borderColor: 'var(--border-main)', color: 'var(--text-main)' }}
                >
                  <Copy className="w-3 h-3" />
                  Duplicate
                </button>
                <button
                  type="button"
                  onClick={handleExportOne}
                  className="h-6 px-2 inline-flex items-center gap-1 text-[11px] rounded-[2px] border hover:bg-[var(--bg-hover)]"
                  style={{ backgroundColor: 'var(--bg-panel)', borderColor: 'var(--border-main)', color: 'var(--text-main)' }}
                >
                  <Download className="w-3 h-3" />
                  Export
                </button>
                {builtInExists && (
                  <button
                    type="button"
                    onClick={handleResetBuiltIn}
                    className="h-6 px-2 inline-flex items-center gap-1 text-[11px] rounded-[2px] border hover:bg-[var(--bg-hover)]"
                    style={{ backgroundColor: 'var(--bg-panel)', borderColor: 'var(--border-main)', color: 'var(--text-main)' }}
                  >
                    <RotateCcw className="w-3 h-3" />
                    Reset
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleDelete}
                  className="h-6 px-2 inline-flex items-center gap-1 text-[11px] rounded-[2px] border hover:border-rose-500/60 hover:text-rose-500"
                  style={{ backgroundColor: 'var(--bg-panel)', borderColor: 'var(--border-main)', color: 'var(--text-main)' }}
                >
                  <Trash2 className="w-3 h-3" />
                  Delete
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-[11.5px]">
              <label className="space-y-1 sm:col-span-2">
                <span style={{ color: 'var(--text-muted)' }}>Template Name (shown in dropdown)</span>
                <input
                  type="text"
                  value={selected.name}
                  onChange={(e) => patchSelected({ name: e.target.value })}
                  className={`${inputBaseCls} w-full`}
                  style={inputBaseStyle}
                />
              </label>
              <label className="space-y-1 sm:col-span-2">
                <span style={{ color: 'var(--text-muted)' }}>Summary</span>
                <input
                  type="text"
                  value={selected.summary}
                  onChange={(e) => patchSelected({ summary: e.target.value })}
                  className={`${inputBaseCls} w-full`}
                  style={inputBaseStyle}
                />
              </label>
              <label className="space-y-1">
                <span style={{ color: 'var(--text-muted)' }}>Plugin Class Name</span>
                <input
                  type="text"
                  value={selected.project.name}
                  onChange={(e) => patchSelectedProject({ name: e.target.value })}
                  className={`${inputBaseCls} w-full font-mono`}
                  style={inputBaseStyle}
                />
              </label>
              <label className="space-y-1">
                <span style={{ color: 'var(--text-muted)' }}>Author / Version</span>
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    value={selected.project.author}
                    onChange={(e) => patchSelectedProject({ author: e.target.value })}
                    className={`${inputBaseCls} flex-1 min-w-0`}
                    style={inputBaseStyle}
                    placeholder="Author"
                  />
                  <input
                    type="text"
                    value={selected.project.version}
                    onChange={(e) => patchSelectedProject({ version: e.target.value })}
                    className={`${inputBaseCls} w-20 font-mono`}
                    style={inputBaseStyle}
                    placeholder="1.0.0"
                  />
                </div>
              </label>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-medium" style={{ color: 'var(--text-muted)' }}>
                  Template Project JSON (blocks &amp; scripts)
                  {jsonDirty && <span className="ml-1.5 text-amber-500">(unsaved edits)</span>}
                </span>
                <button
                  type="button"
                  onClick={handleApplyJson}
                  className="h-6 px-2.5 inline-flex items-center gap-1 text-[11px] font-medium rounded-[2px] text-white hover:brightness-110"
                  style={{ backgroundColor: 'var(--accent)' }}
                >
                  <Check className="w-3 h-3" />
                  Apply JSON
                </button>
              </div>
              {jsonError && (
                <div className="flex items-center gap-1.5 text-[11px] text-rose-500 bg-rose-500/10 border border-rose-500/40 rounded-[2px] px-2.5 py-1.5">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  <span>{jsonError}</span>
                </div>
              )}
              <textarea
                value={rawJson}
                onChange={(e) => {
                  setRawJson(e.target.value);
                  setJsonDirty(true);
                  setJsonError(null);
                }}
                spellCheck={false}
                className="w-full h-[300px] p-2.5 font-mono text-[11px] border rounded-[2px] focus:outline-none focus:border-[var(--accent)] leading-relaxed resize-y"
                style={inputBaseStyle}
              />
            </div>
          </div>
        )}
      </div>
    </section>
  );
};
