import { CheckCircle2, XCircle, ShieldOff, ArrowRightLeft } from 'lucide-react';
import type { HandshakeRecord } from '../protocol/deviceAuth';

interface HandshakeInspectorProps {
  records: HandshakeRecord[];
  selectedId: string | null;
  onSelect: (id: string) => void;
}

export function HandshakeInspector({
  records,
  selectedId,
  onSelect,
}: HandshakeInspectorProps) {
  const selected = records.find((r) => r.id === selectedId) ?? records[records.length - 1] ?? null;

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col h-full">
      <div className="flex flex-wrap items-baseline justify-between gap-4 pb-4 border-b border-slate-100">
        <div>
          <h3 className="text-lg font-semibold text-slate-900">
            Cryptographic Handshake Inspector
          </h3>
          <p className="text-sm text-slate-600 mt-0.5">
            Real PBKDF2-SHA256 &amp; HMAC-SHA256 values computed via Web Crypto for each call.
          </p>
        </div>
        {selected && (
          <div className="text-xs font-mono text-slate-500 tabular-nums">
            Attempt #{selected.sequenceNumber} · {selected.durationMs} ms
          </div>
        )}
      </div>

      {/* Attempt Selector Strip */}
      {records.length > 0 && (
        <div className="mt-4 flex flex-wrap gap-1.5" role="tablist" aria-label="Handshake attempts">
          {records.map((rec) => {
            const active = selected?.id === rec.id;
            const outcomeTone =
              rec.outcome === 'connected'
                ? 'text-emerald-700'
                : rec.outcome === 'denied_locked_out'
                  ? 'text-red-700'
                  : 'text-amber-700';

            return (
              <button
                key={rec.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onSelect(rec.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-mono border transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                }`}
              >
                <span className="tabular-nums">#{rec.sequenceNumber}</span>{' '}
                <span>{rec.host}</span>{' '}
                <span className={active ? 'text-slate-300' : outcomeTone}>
                  {rec.outcome === 'connected' ? 'OK' : rec.outcome === 'denied_locked_out' ? 'LOCKED' : 'DENIED'}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {!selected ? (
        <div className="py-12 text-center text-sm text-slate-500">
          Run the script or send a connection request to inspect its challenge-response bytes.
        </div>
      ) : (
        <div className="mt-5 space-y-4 flex-1">
          {/* Summary Banner */}
          <div className="flex flex-wrap items-center justify-between gap-3 py-3 px-4 rounded-lg bg-slate-50 border border-slate-200">
            <div className="flex items-center gap-2.5">
              {selected.outcome === 'connected' ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" aria-hidden="true" />
              ) : selected.outcome === 'denied_locked_out' ? (
                <ShieldOff className="w-4 h-4 text-red-600 shrink-0" aria-hidden="true" />
              ) : (
                <XCircle className="w-4 h-4 text-amber-600 shrink-0" aria-hidden="true" />
              )}
              <div>
                <div className="text-sm font-semibold text-slate-900">
                  {selected.host} → {selected.deviceName}
                </div>
                <div className="text-xs text-slate-600 mt-0.5">{selected.note}</div>
              </div>
            </div>

            <div className="text-xs font-mono font-semibold whitespace-nowrap">
              {selected.outcome === 'connected' && (
                <span className="text-emerald-700">CONNECTED</span>
              )}
              {selected.outcome === 'denied_wrong_password' && (
                <span className="text-amber-700">
                  DENIED · WRONG PASSWORD ({selected.failedCountAfter}/3)
                </span>
              )}
              {selected.outcome === 'denied_locked_out' && (
                <span className="text-red-700">DENIED · HOST LOCKED OUT</span>
              )}
            </div>
          </div>

          {selected.switchedFrom && (
            <div className="flex items-center gap-2 text-xs text-slate-700 bg-sky-50 border border-sky-200 rounded-lg px-3.5 py-2.5 font-mono">
              <ArrowRightLeft className="w-3.5 h-3.5 text-sky-700 shrink-0" aria-hidden="true" />
              <span>
                Single-link handoff: closed {selected.switchedFrom} → promoted {selected.host}
              </span>
            </div>
          )}

          {/* Crypto Data Table */}
          <div className="border border-slate-200 rounded-lg divide-y divide-slate-200 text-xs font-mono">
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 px-4 py-2.5">
              <div className="sm:col-span-4 text-slate-500">1. Device Salt (16B)</div>
              <div className="sm:col-span-8 text-slate-900 break-all">{selected.saltHex}</div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 px-4 py-2.5">
              <div className="sm:col-span-4 text-slate-500">2. Challenge Nonce (16B)</div>
              <div className="sm:col-span-8 text-slate-900 break-all">
                {selected.nonceHex ?? 'None — challenge() blocked because host is in device.locked'}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 px-4 py-2.5">
              <div className="sm:col-span-4 text-slate-500">3. Device Key (PBKDF2)</div>
              <div className="sm:col-span-8 text-slate-900 break-all">{selected.deviceKeyHex}</div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 px-4 py-2.5">
              <div className="sm:col-span-4 text-slate-500">4. Host Key (PBKDF2)</div>
              <div className="sm:col-span-8 text-slate-900 break-all">
                {selected.clientKeyHex ?? 'Skipped (pre-challenge lockout)'}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 px-4 py-2.5">
              <div className="sm:col-span-4 text-slate-500">5. Expected HMAC-SHA256</div>
              <div className="sm:col-span-8 text-slate-900 break-all">
                {selected.expectedHmacHex ?? '—'}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 px-4 py-2.5">
              <div className="sm:col-span-4 text-slate-500">6. Host Response HMAC</div>
              <div
                className={`sm:col-span-8 break-all ${
                  selected.constantTimeMatch === true
                    ? 'text-emerald-700 font-medium'
                    : selected.constantTimeMatch === false
                      ? 'text-red-700 font-medium'
                      : 'text-slate-500'
                }`}
              >
                {selected.clientHmacHex ?? '—'}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
