import React, { useMemo, useState } from 'react';
import { AlertTriangle, Check, Copy, Download, FileCode, FolderArchive, Settings2 } from 'lucide-react';
import type { AllMappings, EditorSettings, ProjectState } from '../types/blocks';
import { triggerDownload, type BuildKitFile } from '../utils/exportKit';

// ---------- Lightweight C# / JSON Syntax Highlighting ----------

const CS_KEYWORDS = new Set([
  'using', 'namespace', 'public', 'private', 'protected', 'static', 'readonly',
  'override', 'class', 'void', 'return', 'new', 'var', 'if', 'else', 'for',
  'foreach', 'in', 'switch', 'case', 'default', 'break', 'null', 'true', 'false',
  'out', 'string', 'int', 'float', 'ushort', 'byte', 'bool', 'object', 'base',
]);

function highlightCSharpLine(line: string): React.ReactNode[] {
  if (line.trimStart().startsWith('//')) {
    return [<span key="c" className="italic" style={{ color: 'var(--syn-comment)' }}>{line}</span>];
  }
  const tokens: React.ReactNode[] = [];
  const regex = /(\/\/.*$|"(?:\\.|[^"\\])*"|\b\d+(?:\.\d+)?f?\b|\b[A-Za-z_][A-Za-z0-9_]*\b|[^\s"A-Za-z0-9_]+|\s+)/g;
  let match: RegExpExecArray | null;
  let key = 0;
  while ((match = regex.exec(line)) !== null) {
    const tok = match[0];
    if (tok.startsWith('//')) tokens.push(<span key={key++} className="italic" style={{ color: 'var(--syn-comment)' }}>{tok}</span>);
    else if (tok.startsWith('"')) tokens.push(<span key={key++} style={{ color: 'var(--syn-string)' }}>{tok}</span>);
    else if (/^\d/.test(tok)) tokens.push(<span key={key++} style={{ color: 'var(--syn-number)' }}>{tok}</span>);
    else if (CS_KEYWORDS.has(tok)) tokens.push(<span key={key++} className="font-medium" style={{ color: 'var(--syn-keyword)' }}>{tok}</span>);
    else if (/^[A-Z][A-Za-z0-9_]*$/.test(tok)) tokens.push(<span key={key++} style={{ color: 'var(--syn-type)' }}>{tok}</span>);
    else tokens.push(<span key={key++} style={{ color: 'var(--syn-plain)' }}>{tok}</span>);
  }
  return tokens;
}

function highlightJsonLine(line: string): React.ReactNode[] {
  const tokens: React.ReactNode[] = [];
  const regex = /("(?:\\.|[^"\\])*"(?=\s*:)|"(?:\\.|[^"\\])*"|\b(?:true|false|null)\b|-?\d+(?:\.\d+)?|[^\s"]+|\s+)/g;
  let match: RegExpExecArray | null;
  let key = 0;
  while ((match = regex.exec(line)) !== null) {
    const tok = match[0];
    if (tok.startsWith('"')) {
      const rest = line.slice(regex.lastIndex);
      tokens.push(<span key={key++} style={{ color: /^\s*:/.test(rest) ? 'var(--syn-key)' : 'var(--syn-string)' }}>{tok}</span>);
    } else if (/^(true|false|null)$/.test(tok)) tokens.push(<span key={key++} style={{ color: 'var(--syn-keyword)' }}>{tok}</span>);
    else if (/^-?\d/.test(tok)) tokens.push(<span key={key++} style={{ color: 'var(--syn-number)' }}>{tok}</span>);
    else tokens.push(<span key={key++} style={{ color: 'var(--text-muted)' }}>{tok}</span>);
  }
  return tokens;
}

export const SyntaxCodeView: React.FC<{
  code: string;
  language?: 'csharp' | 'json' | 'xml' | 'batch' | 'text';
  wrap?: boolean;
}> = ({ code, language = 'csharp', wrap = false }) => {
  const lines = useMemo(() => code.split('\n'), [code]);
  return (
    <div className="font-mono leading-[1.55] select-text" style={{ fontSize: 'var(--code-font-size, 12px)' }}>
      <table className="w-full border-collapse">
        <tbody>
          {lines.map((line, i) => (
            <tr key={i} className="hover:bg-[var(--bg-hover)]/40">
              <td
                className="w-10 pr-3 pl-3 text-right select-none align-top tabular-nums"
                style={{ color: 'var(--syn-line-num)' }}
              >
                {i + 1}
              </td>
              <td
                className={`pr-4 align-top ${wrap ? 'whitespace-pre-wrap break-words' : 'whitespace-pre'}`}
                style={{ color: 'var(--syn-plain)' }}
              >
                {language === 'csharp'
                  ? highlightCSharpLine(line)
                  : language === 'json'
                    ? highlightJsonLine(line)
                    : line || ' '}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};

// ---------- Build Kit View ----------

interface BuildKitViewProps {
  project: ProjectState;
  mappings: AllMappings;
  files: BuildKitFile[];
  pluginClassName: string;
  targetLabel: string;
  errorCount?: number;
  onJumpToChecks?: () => void;
  settings?: EditorSettings;
  onOpenSettings?: () => void;
  onExportZip: () => void;
  onNotify: (msg: string) => void;
}

export const BuildKitView: React.FC<BuildKitViewProps> = ({
  files,
  pluginClassName,
  targetLabel,
  errorCount = 0,
  onJumpToChecks,
  settings,
  onOpenSettings,
  onExportZip,
  onNotify,
}) => {
  const [selectedPath, setSelectedPath] = useState(files[0]?.path || '');
  const [copied, setCopied] = useState(false);

  const activeFile = files.find((f) => f.path === selectedPath) ?? files[0];

  const handleCopy = async () => {
    if (!activeFile) return;
    await navigator.clipboard.writeText(activeFile.content);
    setCopied(true);
    onNotify(`Copied ${activeFile.name}`);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div
      className="flex-1 min-h-0 flex flex-col"
      style={{ backgroundColor: 'var(--bg-canvas)', color: 'var(--text-main)' }}
    >
      <div
        className="h-11 px-4 flex items-center justify-between gap-4 border-b shrink-0"
        style={{ backgroundColor: 'var(--bg-panel)', borderColor: 'var(--border-subtle)' }}
      >
        <div className="flex items-center gap-3 min-w-0">
          <FolderArchive className="w-4 h-4 shrink-0" style={{ color: 'var(--accent)' }} />
          <div className="min-w-0">
            <div className="text-[12.5px] font-semibold truncate">
              {pluginClassName} Build Kit
            </div>
            <div className="text-[11px] truncate" style={{ color: 'var(--text-muted)' }}>
              {targetLabel} · {files.length} files · {settings?.batAutoInstall === false ? 'Compile DLL only' : 'Build & Auto-Install'}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {onOpenSettings && (
            <button
              type="button"
              onClick={onOpenSettings}
              className="inline-flex items-center gap-1.5 h-7 px-2.5 text-[11.5px] rounded-[2px] border hover:bg-[var(--bg-hover)]"
              style={{
                backgroundColor: 'var(--bg-card)',
                borderColor: 'var(--border-main)',
                color: 'var(--text-main)',
              }}
            >
              <Settings2 className="w-3.5 h-3.5" />
              Settings
            </button>
          )}
          {errorCount > 0 && onJumpToChecks && (
            <button
              type="button"
              onClick={onJumpToChecks}
              className="inline-flex items-center gap-1.5 h-7 px-2.5 text-[11.5px] font-medium rounded-[2px] border border-rose-500/60 bg-rose-500/10 text-rose-500 hover:bg-rose-500/20"
            >
              <AlertTriangle className="w-3.5 h-3.5" />
              {errorCount} Error{errorCount === 1 ? '' : 's'}
            </button>
          )}
          <button
            type="button"
            onClick={onExportZip}
            title={
              errorCount > 0
                ? `${errorCount} error(s) found — fix them or click 3 times quickly to force export.`
                : 'Download Build Kit ZIP'
            }
            className={`inline-flex items-center gap-1.5 h-7 px-3 text-[11.5px] font-semibold rounded-[2px] text-white hover:brightness-110 ${
              errorCount > 0 ? 'bg-rose-600' : ''
            }`}
            style={errorCount > 0 ? undefined : { backgroundColor: 'var(--accent)' }}
          >
            {errorCount > 0 ? <AlertTriangle className="w-3.5 h-3.5" /> : <Download className="w-3.5 h-3.5" />}
            {errorCount > 0 ? `Download ZIP (${errorCount} error${errorCount === 1 ? '' : 's'})` : 'Download ZIP'}
          </button>
        </div>
      </div>

      <div className="flex-1 min-h-0 grid grid-cols-[240px_1fr]">
        <div
          className="border-r overflow-y-auto p-2 space-y-0.5"
          style={{ backgroundColor: 'var(--bg-bar)', borderColor: 'var(--border-subtle)' }}
        >
          {files.map((f) => {
            const active = activeFile?.path === f.path;
            return (
              <button
                key={f.path}
                type="button"
                onClick={() => setSelectedPath(f.path)}
                className={`w-full px-2 py-1.5 flex items-center gap-2 text-left rounded-[2px] text-[11.5px] hover:bg-[var(--bg-hover)] ${active ? 'font-medium' : ''}`}
                style={{
                  backgroundColor: active ? 'var(--bg-hover)' : 'transparent',
                  color: active ? 'var(--text-main)' : 'var(--text-muted)',
                }}
              >
                <FileCode className="w-3.5 h-3.5 shrink-0" style={{ color: active ? 'var(--accent)' : 'var(--text-muted)' }} />
                <span className="truncate flex-1">{f.path}</span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-col min-h-0" style={{ backgroundColor: 'var(--bg-canvas)' }}>
          {activeFile && (
            <>
              <div
                className="h-9 px-3 flex items-center justify-between border-b shrink-0"
                style={{ backgroundColor: 'var(--bg-panel)', borderColor: 'var(--border-subtle)' }}
              >
                <span className="text-[11.5px] font-mono truncate" style={{ color: 'var(--text-main)' }}>
                  {activeFile.path}
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handleCopy}
                    className="inline-flex items-center gap-1 h-6 px-2 text-[11px] rounded-[2px] border hover:bg-[var(--bg-hover)]"
                    style={{
                      backgroundColor: 'var(--bg-card)',
                      borderColor: 'var(--border-main)',
                      color: 'var(--text-main)',
                    }}
                  >
                    {copied ? <Check className="w-3 h-3 text-emerald-500" /> : <Copy className="w-3 h-3" />}
                    {copied ? 'Copied' : 'Copy'}
                  </button>
                  <button
                    type="button"
                    onClick={() => triggerDownload(new Blob([activeFile.content], { type: 'text/plain;charset=utf-8' }), activeFile.name)}
                    className="inline-flex items-center gap-1 h-6 px-2 text-[11px] rounded-[2px] border hover:bg-[var(--bg-hover)]"
                    style={{
                      backgroundColor: 'var(--bg-card)',
                      borderColor: 'var(--border-main)',
                      color: 'var(--text-main)',
                    }}
                  >
                    <Download className="w-3 h-3" />
                    Save File
                  </button>
                </div>
              </div>
              <div className="flex-1 overflow-auto py-2">
                <SyntaxCodeView code={activeFile.content} language={activeFile.language} />
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
