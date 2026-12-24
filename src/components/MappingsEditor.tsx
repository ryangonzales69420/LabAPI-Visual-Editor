import React, { useRef, useState } from 'react';
import { Download, RotateCcw, Upload, Check, AlertCircle, CheckCircle2, Info } from 'lucide-react';
import type { AllMappings, ApiTarget, MappingProfile } from '../types/blocks';
import { LABAPI_API_NOTES } from '../data/mappings';
import { triggerDownload } from '../utils/exportKit';

interface MappingsEditorProps {
  mappings: AllMappings;
  activeTarget: ApiTarget;
  onChangeMappings: (next: AllMappings) => void;
  onResetMappings: () => void;
  onNotify: (msg: string) => void;
}

function parseMappingsInput(raw: string): AllMappings | null {
  const parsed = JSON.parse(raw) as Partial<AllMappings> & Partial<MappingProfile>;
  if (parsed?.labapi?.events) {
    return { labapi: { ...parsed.labapi, target: 'labapi' } };
  }
  if (parsed?.events && parsed?.snippets) {
    return { labapi: { ...(parsed as MappingProfile), target: 'labapi' } };
  }
  return null;
}

export const MappingsEditor: React.FC<MappingsEditorProps> = ({
  mappings,
  onChangeMappings,
  onResetMappings,
  onNotify,
}) => {
  const [mode, setMode] = useState<'form' | 'json'>('form');
  const [rawJson, setRawJson] = useState('');
  const [jsonError, setJsonError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const profile = mappings.labapi;

  const updateProfile = (patch: Partial<MappingProfile>) => {
    onChangeMappings({
      labapi: {
        ...profile,
        ...patch,
        target: 'labapi',
      },
    });
  };

  const updateEvent = (key: string, field: string, value: string | boolean) => {
    updateProfile({
      events: {
        ...profile.events,
        [key]: {
          ...profile.events[key],
          [field]: value,
        },
      },
    });
  };

  const updateSnippet = (key: keyof MappingProfile['snippets'], value: string) => {
    updateProfile({
      snippets: {
        ...profile.snippets,
        [key]: value,
      },
    });
  };

  const switchToJson = () => {
    setRawJson(JSON.stringify(mappings, null, 2));
    setJsonError(null);
    setMode('json');
  };

  const applyRawJson = () => {
    try {
      const parsed = parseMappingsInput(rawJson);
      if (!parsed) {
        setJsonError('JSON must contain a "labapi" mapping profile with "events" and "snippets".');
        return;
      }
      onChangeMappings(parsed);
      setJsonError(null);
      onNotify('Applied custom LabAPI block mappings.');
    } catch (e) {
      setJsonError(e instanceof Error ? e.message : 'Invalid JSON syntax.');
    }
  };

  const handleExport = () => {
    triggerDownload(
      new Blob([JSON.stringify(mappings, null, 2)], { type: 'application/json' }),
      'block-definitions.json',
    );
    onNotify('Exported block-definitions.json');
  };

  const handleImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = parseMappingsInput(String(reader.result));
        if (!parsed) {
          onNotify('File is not a valid LabAPI block-definitions.json profile.');
          return;
        }
        onChangeMappings(parsed);
        if (mode === 'json') setRawJson(JSON.stringify(parsed, null, 2));
        onNotify('Imported LabAPI block-definitions.json');
      } catch {
        onNotify('Could not parse that JSON file.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const inputStyle: React.CSSProperties = {
    backgroundColor: 'var(--bg-input)',
    borderColor: 'var(--border-main)',
    color: 'var(--text-main)',
  };

  return (
    <div
      className="flex flex-col flex-1 w-full h-full min-h-0"
      style={{ backgroundColor: 'var(--bg-canvas)', color: 'var(--text-main)' }}
    >
      {/* Toolbar */}
      <div
        className="px-4 py-2.5 border-b flex flex-wrap items-center justify-between gap-3 shrink-0"
        style={{ backgroundColor: 'var(--bg-bar)', borderColor: 'var(--border-subtle)' }}
      >
        <div>
          <h2 className="text-[12.5px] font-semibold">LabAPI 15.0 Mappings &amp; API Reference</h2>
          <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
            Double-check verified LabAPI hooks or edit event signatures and C# snippets without rebuilding.
          </p>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          <span
            className="px-2 py-0.5 text-[11px] font-medium rounded-[2px] border whitespace-nowrap"
            style={{
              backgroundColor: 'var(--bg-card)',
              borderColor: 'var(--border-main)',
              color: 'var(--accent)',
            }}
          >
            {profile.label}
          </span>

          <div
            className="flex items-center gap-0.5 p-0.5 border rounded-[2px]"
            style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border-main)' }}
          >
            <button
              type="button"
              onClick={() => setMode('form')}
              className="px-2 py-0.5 text-[11px] font-medium rounded-[2px] whitespace-nowrap transition-colors"
              style={{
                backgroundColor: mode === 'form' ? 'var(--bg-hover)' : 'transparent',
                color: mode === 'form' ? 'var(--text-main)' : 'var(--text-muted)',
              }}
            >
              Fields
            </button>
            <button
              type="button"
              onClick={switchToJson}
              className="px-2 py-0.5 text-[11px] font-medium rounded-[2px] whitespace-nowrap transition-colors"
              style={{
                backgroundColor: mode === 'json' ? 'var(--bg-hover)' : 'transparent',
                color: mode === 'json' ? 'var(--text-main)' : 'var(--text-muted)',
              }}
            >
              Raw JSON
            </button>
          </div>

          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="inline-flex items-center gap-1 h-7 px-2 text-[11px] font-medium rounded-[2px] border hover:bg-[var(--bg-hover)] whitespace-nowrap"
            style={{
              backgroundColor: 'var(--bg-card)',
              borderColor: 'var(--border-main)',
              color: 'var(--text-main)',
            }}
          >
            <Upload className="w-3 h-3" />
            Import
          </button>
          <input ref={fileRef} type="file" accept=".json" hidden onChange={handleImport} />

          <button
            type="button"
            onClick={handleExport}
            className="inline-flex items-center gap-1 h-7 px-2 text-[11px] font-medium rounded-[2px] border hover:bg-[var(--bg-hover)] whitespace-nowrap"
            style={{
              backgroundColor: 'var(--bg-card)',
              borderColor: 'var(--border-main)',
              color: 'var(--text-main)',
            }}
          >
            <Download className="w-3 h-3" />
            Export JSON
          </button>

          <button
            type="button"
            onClick={onResetMappings}
            className="inline-flex items-center gap-1 h-7 px-2 text-[11px] font-medium rounded-[2px] border hover:border-rose-500/60 hover:text-rose-500 whitespace-nowrap"
            style={{
              backgroundColor: 'var(--bg-card)',
              borderColor: 'var(--border-main)',
              color: 'var(--text-main)',
            }}
          >
            <RotateCcw className="w-3 h-3" />
            Reset
          </button>
        </div>
      </div>

      {/* Body */}
      <div className="flex-1 overflow-y-auto p-4">
        {mode === 'json' ? (
          <div className="max-w-5xl mx-auto space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                Editing LabAPI 15.0 JSON block definitions.
              </span>
              <button
                type="button"
                onClick={applyRawJson}
                className="inline-flex items-center gap-1.5 h-7 px-2.5 text-[11px] font-medium rounded-[2px] text-white hover:brightness-110"
                style={{ backgroundColor: 'var(--accent)' }}
              >
                <Check className="w-3 h-3" />
                Apply JSON
              </button>
            </div>
            {jsonError && (
              <div className="flex items-center gap-2 text-[11.5px] text-rose-500 bg-rose-500/10 border border-rose-500/40 rounded-[2px] px-3 py-1.5">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                <span>{jsonError}</span>
              </div>
            )}
            <textarea
              value={rawJson}
              onChange={(e) => setRawJson(e.target.value)}
              spellCheck={false}
              className="w-full h-[540px] p-3 font-mono text-[11.5px] border rounded-[2px] focus:outline-none focus:border-[var(--accent)] leading-relaxed"
              style={inputStyle}
            />
          </div>
        ) : (
          <div className="max-w-5xl mx-auto space-y-6">
            {/* LabAPI Verification Summary */}
            <section className="space-y-2">
              <h3 className="text-[11.5px] font-semibold">API Verification Checklist (LabAPI 15.0)</h3>
              <div
                className="grid grid-cols-1 md:grid-cols-2 gap-2 border rounded-[2px] p-3"
                style={{ backgroundColor: 'var(--bg-panel)', borderColor: 'var(--border-subtle)' }}
              >
                {LABAPI_API_NOTES.map((note) => (
                  <div
                    key={note.area}
                    className="flex items-start gap-2 p-2 rounded-[2px] border"
                    style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-subtle)' }}
                  >
                    {note.status === 'verified' ? (
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0 mt-0.5" />
                    ) : (
                      <Info className="w-3.5 h-3.5 text-amber-500 shrink-0 mt-0.5" />
                    )}
                    <div className="min-w-0">
                      <div className="text-[11.5px] font-semibold">{note.area}</div>
                      <div className="text-[11px] leading-snug mt-0.5" style={{ color: 'var(--text-muted)' }}>
                        {note.summary}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {/* Deploy paths & base class */}
            <section className="space-y-2">
              <h3 className="text-[11.5px] font-semibold">
                Framework &amp; Deployment Paths ({profile.label})
              </h3>
              <div
                className="grid grid-cols-1 md:grid-cols-2 gap-3 border rounded-[2px] p-3"
                style={{ backgroundColor: 'var(--bg-panel)', borderColor: 'var(--border-subtle)' }}
              >
                <label className="space-y-1">
                  <span className="text-[10.5px]" style={{ color: 'var(--text-muted)' }}>Base Class</span>
                  <input
                    type="text"
                    value={profile.pluginBaseClass}
                    onChange={(e) => updateProfile({ pluginBaseClass: e.target.value })}
                    className="w-full h-7 px-2 text-[11.5px] font-mono border rounded-[2px] focus:outline-none focus:border-[var(--accent)]"
                    style={inputStyle}
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[10.5px]" style={{ color: 'var(--text-muted)' }}>Ready Players List Expression</span>
                  <input
                    type="text"
                    value={profile.readyListExpr}
                    onChange={(e) => updateProfile({ readyListExpr: e.target.value })}
                    className="w-full h-7 px-2 text-[11.5px] font-mono border rounded-[2px] focus:outline-none focus:border-[var(--accent)]"
                    style={inputStyle}
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[10.5px]" style={{ color: 'var(--text-muted)' }}>Windows Plugins Folder (build.bat)</span>
                  <input
                    type="text"
                    value={profile.pluginsFolderWin}
                    onChange={(e) => updateProfile({ pluginsFolderWin: e.target.value })}
                    className="w-full h-7 px-2 text-[11.5px] font-mono border rounded-[2px] focus:outline-none focus:border-[var(--accent)]"
                    style={inputStyle}
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[10.5px]" style={{ color: 'var(--text-muted)' }}>Linux Plugins Folder (build.sh)</span>
                  <input
                    type="text"
                    value={profile.pluginsFolderLinux}
                    onChange={(e) => updateProfile({ pluginsFolderLinux: e.target.value })}
                    className="w-full h-7 px-2 text-[11.5px] font-mono border rounded-[2px] focus:outline-none focus:border-[var(--accent)]"
                    style={inputStyle}
                  />
                </label>
              </div>
            </section>

            {/* Event mappings */}
            <section className="space-y-2">
              <h3 className="text-[11.5px] font-semibold">Event Handler Mappings</h3>
              <div
                className="border rounded-[2px] overflow-x-auto"
                style={{ backgroundColor: 'var(--bg-panel)', borderColor: 'var(--border-subtle)' }}
              >
                <table className="w-full text-left text-[11.5px]">
                  <thead>
                    <tr
                      className="border-b"
                      style={{
                        backgroundColor: 'var(--bg-card)',
                        borderColor: 'var(--border-subtle)',
                        color: 'var(--text-muted)',
                      }}
                    >
                      <th className="py-1.5 px-3 font-medium">Event Key</th>
                      <th className="py-1.5 px-3 font-medium">Handler Symbol</th>
                      <th className="py-1.5 px-3 font-medium">EventArgs Type</th>
                      <th className="py-1.5 px-3 font-medium">Player Expr</th>
                    </tr>
                  </thead>
                  <tbody>
                    {Object.entries(profile.events).map(([key, ev]) => (
                      <tr
                        key={key}
                        className="border-t hover:bg-[var(--bg-hover)]/35 align-top"
                        style={{ borderColor: 'var(--border-subtle)' }}
                      >
                        <td className="py-1.5 px-3 whitespace-nowrap">
                          <div className="font-mono" style={{ color: 'var(--syn-key)' }}>{key}</div>
                          {ev.note && (
                            <div className="text-[10px] max-w-[240px] whitespace-normal mt-0.5 leading-snug" style={{ color: 'var(--text-muted)' }}>
                              {ev.note}
                            </div>
                          )}
                        </td>
                        <td className="py-1.5 px-3">
                          <input
                            type="text"
                            value={ev.handler}
                            onChange={(e) => updateEvent(key, 'handler', e.target.value)}
                            className="w-full h-6 px-2 font-mono text-[11px] border rounded-[2px] focus:outline-none focus:border-[var(--accent)]"
                            style={inputStyle}
                          />
                        </td>
                        <td className="py-1.5 px-3">
                          <input
                            type="text"
                            value={ev.args}
                            onChange={(e) => updateEvent(key, 'args', e.target.value)}
                            placeholder="(none)"
                            className="w-full h-6 px-2 font-mono text-[11px] border rounded-[2px] focus:outline-none focus:border-[var(--accent)]"
                            style={inputStyle}
                          />
                        </td>
                        <td className="py-1.5 px-3">
                          <input
                            type="text"
                            value={ev.playerExpr}
                            onChange={(e) => updateEvent(key, 'playerExpr', e.target.value)}
                            placeholder="(server event)"
                            className="w-full h-6 px-2 font-mono text-[11px] border rounded-[2px] focus:outline-none focus:border-[var(--accent)]"
                            style={inputStyle}
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            {/* Action snippet templates */}
            <section className="space-y-2 pb-6">
              <div className="flex items-center justify-between">
                <h3 className="text-[11.5px] font-semibold">Action C# Snippet Templates</h3>
                <span className="text-[10.5px] font-mono" style={{ color: 'var(--text-muted)' }}>
                  Tokens: {'{p} {msg} {secs} {role} {item} {effect} {intensity} {val} {instant}'}
                </span>
              </div>
              <div
                className="grid grid-cols-1 gap-2.5 border rounded-[2px] p-3"
                style={{ backgroundColor: 'var(--bg-panel)', borderColor: 'var(--border-subtle)' }}
              >
                {Object.entries(profile.snippets).map(([key, tpl]) => (
                  <label key={key} className="space-y-1">
                    <span className="text-[11px] font-mono" style={{ color: 'var(--syn-key)' }}>{key}</span>
                    <textarea
                      rows={tpl.includes('\n') ? 2 : 1}
                      value={tpl}
                      onChange={(e) =>
                        updateSnippet(key as keyof MappingProfile['snippets'], e.target.value)
                      }
                      spellCheck={false}
                      className="w-full px-2 py-1 font-mono text-[11px] border rounded-[2px] focus:outline-none focus:border-[var(--accent)] resize-y"
                      style={inputStyle}
                    />
                  </label>
                ))}
              </div>
            </section>
          </div>
        )}
      </div>
    </div>
  );
};
