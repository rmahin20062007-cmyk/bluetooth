import { useState } from 'react';
import { Copy, Check, Terminal } from 'lucide-react';
import type { ConsoleLine } from '../protocol/deviceAuth';

interface TerminalConsoleProps {
  lines: ConsoleLine[];
  activeHost: string | null;
  isComplete: boolean;
  selectedHandshakeId: string | null;
  onSelectHandshake: (id: string) => void;
}

export function TerminalConsole({
  lines,
  activeHost,
  isComplete,
  selectedHandshakeId,
  onSelectHandshake,
}: TerminalConsoleProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    const fullText = [
      ...lines.map((l) => l.text),
      ...(isComplete ? [`Active host: ${activeHost ?? 'None'}`] : []),
    ].join('\n');
    try {
      await navigator.clipboard.writeText(fullText);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard blocked in restricted context
    }
  };

  return (
    <div className="bg-slate-950 text-slate-100 rounded-xl border border-slate-800 overflow-hidden flex flex-col h-full">
      <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between gap-4 bg-slate-900/80">
        <div className="flex items-center gap-2 text-xs font-mono text-slate-300">
          <Terminal className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
          <span>Program Output (stdout)</span>
        </div>
        <button
          type="button"
          onClick={handleCopy}
          disabled={lines.length === 0}
          className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-slate-300 hover:text-white bg-slate-800 hover:bg-slate-700 rounded-md transition-colors whitespace-nowrap shrink-0 disabled:opacity-40"
        >
          {copied ? (
            <>
              <Check className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
              <span>Copied</span>
            </>
          ) : (
            <>
              <Copy className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Copy</span>
            </>
          )}
        </button>
      </div>

      <div className="p-4 font-mono text-[13px] leading-relaxed overflow-y-auto flex-1 min-h-[300px] max-h-[420px]">
        {lines.length === 0 ? (
          <div className="text-slate-500 py-8 text-center">
            No execution logs yet. Click Run Script or Step Next to execute.
          </div>
        ) : (
          <div className="space-y-0.5">
            {lines.map((line) => {
              const isSelected = line.handshakeId && line.handshakeId === selectedHandshakeId;
              const toneClass =
                line.tone === 'success'
                  ? 'text-emerald-400'
                  : line.tone === 'warning'
                    ? 'text-amber-300'
                    : line.tone === 'error'
                      ? 'text-rose-400'
                      : line.tone === 'summary'
                        ? 'text-sky-300 font-semibold'
                        : 'text-slate-200';

              return (
                <button
                  key={line.id}
                  type="button"
                  onClick={() => line.handshakeId && onSelectHandshake(line.handshakeId)}
                  className={`block w-full text-left whitespace-pre-wrap break-words px-2 py-0.5 rounded transition-colors ${toneClass} ${
                    isSelected ? 'bg-slate-800/90' : 'hover:bg-slate-900'
                  }`}
                >
                  {line.text}
                </button>
              );
            })}
            {isComplete && (
              <div className="pt-2 mt-2 border-t border-slate-800 text-sky-300 px-2 font-semibold">
                Active host: {activeHost ?? 'None'}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
