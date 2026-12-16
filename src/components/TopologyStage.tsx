import { Headphones, Laptop, Smartphone, ShieldAlert, Lock, Link2, Ban } from 'lucide-react';
import type { HandshakeRecord, HostState } from '../protocol/deviceAuth';
import { MAX_ATTEMPTS } from '../protocol/deviceAuth';

interface TopologyStageProps {
  deviceName: string;
  saltHex: string;
  keyHex: string;
  activeHost: string | null;
  hosts: HostState[];
  selectedHandshake: HandshakeRecord | null;
  isBusy: boolean;
  onQuickConnect: (host: string) => void;
}

function getHostIcon(hostName: string) {
  const lower = hostName.toLowerCase();
  if (lower.includes('laptop') || lower.includes('desktop') || lower.includes('pc')) {
    return Laptop;
  }
  if (lower.includes('stranger') || lower.includes('attacker')) {
    return ShieldAlert;
  }
  return Smartphone;
}

function getHostStatusText(host: HostState): {
  label: string;
  toneClass: string;
  icon: 'active' | 'locked' | 'failed' | 'idle';
} {
  if (host.isLocked) {
    return {
      label: `LOCKED (${host.failedAttempts}/${MAX_ATTEMPTS})`,
      toneClass: 'text-red-700',
      icon: 'locked',
    };
  }
  if (host.isActive) {
    return {
      label: 'ACTIVE LINK',
      toneClass: 'text-emerald-700',
      icon: 'active',
    };
  }
  if (host.failedAttempts > 0) {
    return {
      label: `DENIED (${host.failedAttempts}/${MAX_ATTEMPTS})`,
      toneClass: 'text-amber-700',
      icon: 'failed',
    };
  }
  if (host.lastOutcome === 'connected') {
    return {
      label: 'LINK CLOSED',
      toneClass: 'text-slate-600',
      icon: 'idle',
    };
  }
  return {
    label: 'STANDBY',
    toneClass: 'text-slate-500',
    icon: 'idle',
  };
}

export function TopologyStage({
  deviceName,
  saltHex,
  keyHex,
  activeHost,
  hosts,
  selectedHandshake,
  isBusy,
  onQuickConnect,
}: TopologyStageProps) {
  return (
    <div className="bg-white border border-slate-200 rounded-xl p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-4 pb-5 border-b border-slate-100">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">
            Live Link Topology &amp; Device State
          </h2>
          <p className="text-sm text-slate-600 mt-1">
            Only one host holds an active link at a time. Click any host to test a connection attempt.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 font-mono tabular-nums">
          <span>MAX_ATTEMPTS = {MAX_ATTEMPTS}</span>
          <span aria-hidden="true">·</span>
          <span>PBKDF2 = 200,000</span>
          <span aria-hidden="true">·</span>
          <span>Active: {activeHost ?? 'None'}</span>
        </div>
      </div>

      <div className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
        {/* Hosts Column */}
        <div className="lg:col-span-5 flex flex-col divide-y divide-slate-200 border border-slate-200 rounded-lg overflow-hidden">
          {hosts.map((host) => {
            const Icon = getHostIcon(host.host);
            const status = getHostStatusText(host);
            const isHighlighted = selectedHandshake?.host === host.host;

            return (
              <button
                key={host.host}
                type="button"
                disabled={isBusy}
                onClick={() => onQuickConnect(host.host)}
                className={`w-full text-left px-4 py-3.5 transition-colors flex items-center justify-between gap-4 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-sky-600 ${
                  isHighlighted ? 'bg-sky-50/70' : 'bg-white hover:bg-slate-50'
                } disabled:opacity-60`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 border ${
                      host.isActive
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                        : host.isLocked
                          ? 'bg-red-50 border-red-200 text-red-700'
                          : 'bg-slate-50 border-slate-200 text-slate-600'
                    }`}
                  >
                    <Icon className="w-4 h-4" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-slate-900 truncate">
                      {host.host}
                    </div>
                    <div className="text-xs text-slate-500 font-mono tabular-nums mt-0.5">
                      Attempts: {host.connectionCount} · Fails: {host.failedAttempts}/{MAX_ATTEMPTS}
                    </div>
                  </div>
                </div>

                <div className={`flex items-center gap-1.5 text-xs font-mono font-medium shrink-0 ${status.toneClass}`}>
                  {status.icon === 'active' && <Link2 className="w-3.5 h-3.5" aria-hidden="true" />}
                  {status.icon === 'locked' && <Ban className="w-3.5 h-3.5" aria-hidden="true" />}
                  {status.icon === 'failed' && <Lock className="w-3.5 h-3.5" aria-hidden="true" />}
                  <span className="whitespace-nowrap">{status.label}</span>
                </div>
              </button>
            );
          })}
        </div>

        {/* Signal Link Diagram */}
        <div className="lg:col-span-2 flex flex-col items-center justify-center py-2">
          <svg
            viewBox="0 0 180 120"
            className="w-full max-w-[180px] h-24 hidden lg:block"
            aria-label="Challenge-response signal flow"
          >
            <line
              x1="10"
              y1="42"
              x2="170"
              y2="42"
              stroke={activeHost ? '#0284C7' : '#CBD5E1'}
              strokeWidth="2"
              strokeDasharray={activeHost ? 'none' : '4 4'}
            />
            <polygon
              points="164,37 174,42 164,47"
              fill={activeHost ? '#0284C7' : '#CBD5E1'}
            />
            <line
              x1="170"
              y1="78"
              x2="10"
              y2="78"
              stroke="#64748B"
              strokeWidth="1.5"
              strokeDasharray="4 4"
            />
            <polygon points="16,73 6,78 16,83" fill="#64748B" />
            <text
              x="90"
              y="32"
              textAnchor="middle"
              className="fill-slate-600 text-[10px] font-mono"
            >
              HMAC(key, nonce)
            </text>
            <text
              x="90"
              y="96"
              textAnchor="middle"
              className="fill-slate-500 text-[10px] font-mono"
            >
              salt + nonce
            </text>
          </svg>
          <div className="lg:hidden text-xs font-mono text-slate-500 text-center">
            Challenge (salt + nonce) ⇄ Response HMAC
          </div>
        </div>

        {/* Target Device Node */}
        <div className="lg:col-span-5 border border-slate-200 rounded-lg p-5 bg-slate-50/60">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-slate-900 text-white flex items-center justify-center shrink-0">
                <Headphones className="w-5 h-5" aria-hidden="true" />
              </div>
              <div>
                <div className="text-xs font-medium text-slate-500">Target Device</div>
                <div className="text-base font-semibold text-slate-900">{deviceName}</div>
              </div>
            </div>
            <div className="text-right">
              <div className="text-xs text-slate-500">Active Host</div>
              <div
                className={`text-sm font-mono font-semibold mt-0.5 ${
                  activeHost ? 'text-emerald-700' : 'text-slate-500'
                }`}
              >
                {activeHost ?? 'None'}
              </div>
            </div>
          </div>

          <div className="mt-5 pt-4 border-t border-slate-200 space-y-2.5 text-xs font-mono">
            <div className="flex items-center justify-between gap-3">
              <span className="text-slate-500 shrink-0">Plaintext Password</span>
              <span className="text-slate-700 font-medium">Not stored (PBKDF2 only)</span>
            </div>
            <div className="flex items-center justify-between gap-3">
              <span className="text-slate-500 shrink-0">Device Salt (16B)</span>
              <span className="text-slate-800 truncate" title={saltHex}>
                {saltHex.slice(0, 16)}…{saltHex.slice(-8)}
              </span>
            </div>
            <div className="flex items-center justify-between gap-3">
              <span className="text-slate-500 shrink-0">Derived Key (32B)</span>
              <span className="text-slate-800 truncate" title={keyHex}>
                {keyHex.slice(0, 16)}…{keyHex.slice(-8)}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
