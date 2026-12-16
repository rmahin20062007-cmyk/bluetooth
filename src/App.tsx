import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Headphones,
  Laptop,
  Smartphone,
  ShieldAlert,
  ShieldCheck,
  Activity,
  Settings,
  Unlock,
  Plus,
  Link2,
  Ban,
  Unplug,
  Play,
  KeyRound,
  RotateCcw,
  ChevronRight,
  Code2,
  Server,
} from 'lucide-react';
import {
  DEFAULT_SCRIPT_CALLS,
  MAX_ATTEMPTS,
  VirtualDevice,
  detectClientPlatform,
  runConnect,
  type ConsoleLine,
  type HandshakeRecord,
  type HostState,
  type MasterMeta,
  type MasterStatePayload,
  type PersistedDeviceState,
} from './protocol/deviceAuth';
import {
  fetchMasterState,
  masterConnect,
  masterDisconnect,
  masterInit,
  masterUnlock,
} from './protocol/masterClient';
import { TopologyStage } from './components/TopologyStage';
import { TerminalConsole } from './components/TerminalConsole';
import { HandshakeInspector } from './components/HandshakeInspector';
import { PythonSourceWalkthrough } from './components/PythonSourceWalkthrough';
import { PairHostModal } from './components/PairHostModal';
import { PWAInstallButton } from './components/PWAInstallButton';
import { OfflineIndicator } from './components/OfflineIndicator';

type AppTab = 'devices' | 'activity' | 'security' | 'settings';
type ActivityFilter = 'all' | 'connected' | 'denied' | 'locked';

const STORAGE_KEY = 'linkguard_vault_v1';

interface StoredVault {
  device: PersistedDeviceState;
  records: HandshakeRecord[];
  consoleLines: ConsoleLine[];
  passwordHint: string;
}

function getHostIcon(hostName: string) {
  const lower = hostName.toLowerCase();
  if (lower.includes('laptop') || lower.includes('windows') || lower.includes('pc') || lower.includes('mac')) {
    return Laptop;
  }
  if (lower.includes('stranger') || lower.includes('attacker') || lower.includes('unknown')) {
    return ShieldAlert;
  }
  return Smartphone;
}

export default function App() {
  const [activeTab, setActiveTab] = useState<AppTab>('devices');
  const [activityFilter, setActivityFilter] = useState<ActivityFilter>('all');
  const [showRawConsole, setShowRawConsole] = useState(false);
  const [showPythonRef, setShowPythonRef] = useState(false);

  const [device, setDevice] = useState<VirtualDevice | null>(null);
  const [devicePasswordHint, setDevicePasswordHint] = useState('MyS3cret!');
  const [records, setRecords] = useState<HandshakeRecord[]>([]);
  const [consoleLines, setConsoleLines] = useState<ConsoleLine[]>([]);
  const [selectedHandshakeId, setSelectedHandshakeId] = useState<string | null>(null);
  const [masterMeta, setMasterMeta] = useState<MasterMeta | null>(null);
  const [isMasterSynced, setIsMasterSynced] = useState(false);
  const [isBusy, setIsBusy] = useState(false);
  const [statusBanner, setStatusBanner] = useState<{
    message: string;
    tone: 'info' | 'success' | 'warning' | 'error';
  } | null>(null);
  const [stateTick, setStateTick] = useState(0);

  // Pairing modal state
  const [pairModalOpen, setPairModalOpen] = useState(false);
  const [pairModalHost, setPairModalHost] = useState('Windows-Laptop');
  const [pairModalError, setPairModalError] = useState<string | null>(null);

  // Settings form state
  const [draftName, setDraftName] = useState('Headphones');
  const [draftSecret, setDraftSecret] = useState('MyS3cret!');

  const runTokenRef = useRef(0);
  const clientPlatform = useMemo(() => detectClientPlatform(), []);

  const persistVault = useCallback(
    (
      dev: VirtualDevice,
      nextRecords: HandshakeRecord[],
      nextLines: ConsoleLine[],
      hint: string
    ) => {
      try {
        const payload: StoredVault = {
          device: dev.serialize(),
          records: nextRecords.slice(-50),
          consoleLines: nextLines.slice(-150),
          passwordHint: hint,
        };
        localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
      } catch {
        // Ignore storage quota errors
      }
    },
    []
  );

  const applyMasterPayload = useCallback(
    (payload: MasterStatePayload) => {
      const dev = VirtualDevice.fromPersisted(payload.device);
      setDevice(dev);
      setDevicePasswordHint(payload.passwordHint || 'MyS3cret!');
      setDraftName(dev.name);
      setDraftSecret(payload.passwordHint || 'MyS3cret!');
      setRecords(payload.records || []);
      setConsoleLines(payload.consoleLines || []);
      if (payload.records.length > 0) {
        setSelectedHandshakeId((prev) =>
          payload.records.some((r) => r.id === prev)
            ? prev
            : payload.records[payload.records.length - 1].id
        );
      } else {
        setSelectedHandshakeId(null);
      }
      setMasterMeta(payload.masterMeta ?? null);
      setIsMasterSynced(true);
      setStateTick((t) => t + 1);
      persistVault(dev, payload.records, payload.consoleLines, payload.passwordHint || 'MyS3cret!');
    },
    [persistVault]
  );

  const runDemoScenario = useCallback(
    async (name = 'Headphones', secret = 'MyS3cret!') => {
      const token = ++runTokenRef.current;
      setIsBusy(true);
      setStatusBanner({
        message: `Initializing ${name} on Master Process and running Windows/Android demo…`,
        tone: 'info',
      });

      const remoteState = await masterInit(name, secret, true);
      if (runTokenRef.current !== token) return;

      if (remoteState) {
        applyMasterPayload(remoteState);
        setStatusBanner({
          message:
            'Master Process seeded: Android-Phone active (Windows-Laptop closed) · Stranger-Phone locked after 3 failed attempts.',
          tone: 'success',
        });
        setIsBusy(false);
        return;
      }

      // Offline fallback if Master server is unreachable
      const dev = await VirtualDevice.create(name, secret);
      if (runTokenRef.current !== token) return;

      let nextRecords: HandshakeRecord[] = [];
      let nextLines: ConsoleLine[] = [];

      const demoCalls = [
        { ...DEFAULT_SCRIPT_CALLS[0], host: 'Windows-Laptop', platform: 'Windows' as const },
        { ...DEFAULT_SCRIPT_CALLS[1], host: 'Android-Phone', platform: 'Android' as const },
        { ...DEFAULT_SCRIPT_CALLS[2], platform: 'Android' as const },
        { ...DEFAULT_SCRIPT_CALLS[3], platform: 'Android' as const },
        { ...DEFAULT_SCRIPT_CALLS[4], platform: 'Android' as const },
        { ...DEFAULT_SCRIPT_CALLS[5], platform: 'Android' as const },
      ];

      for (let i = 0; i < demoCalls.length; i++) {
        if (runTokenRef.current !== token) return;
        const call = demoCalls[i];
        const attemptPassword =
          call.password === 'MyS3cret!' && secret !== 'MyS3cret!' ? secret : call.password;

        const { record, lines } = await runConnect(
          dev,
          call.host,
          attemptPassword,
          i + 1,
          call.comment
        );
        if (runTokenRef.current !== token) return;

        record.clientPlatform = call.platform;
        nextRecords = [...nextRecords, record];
        nextLines = [...nextLines, ...lines];
      }

      setDevice(dev);
      setDevicePasswordHint(secret);
      setDraftName(name);
      setDraftSecret(secret);
      setRecords(nextRecords);
      setConsoleLines(nextLines);
      setSelectedHandshakeId(nextRecords[nextRecords.length - 1]?.id ?? null);
      setIsMasterSynced(false);
      setStateTick((t) => t + 1);
      persistVault(dev, nextRecords, nextLines, secret);

      setStatusBanner({
        message:
          'Local Demo Complete: Android-Phone active (Windows-Laptop closed) · Stranger-Phone locked after 3 attempts.',
        tone: 'success',
      });
      setIsBusy(false);
    },
    [applyMasterPayload, persistVault]
  );

  // Boot: connect to Master Process first, then fall back to localStorage/offline
  useEffect(() => {
    let active = true;
    (async () => {
      const masterPayload = await fetchMasterState();
      if (!active) return;
      if (masterPayload) {
        applyMasterPayload(masterPayload);
        return;
      }

      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as StoredVault;
          if (parsed?.device?.saltHex && parsed?.device?.keyHex) {
            const restored = VirtualDevice.fromPersisted(parsed.device);
            setDevice(restored);
            setDraftName(restored.name);
            setDevicePasswordHint(parsed.passwordHint || 'MyS3cret!');
            setDraftSecret(parsed.passwordHint || 'MyS3cret!');
            setRecords(parsed.records || []);
            setConsoleLines(parsed.consoleLines || []);
            setSelectedHandshakeId(parsed.records?.[parsed.records.length - 1]?.id ?? null);
            setIsMasterSynced(false);
            setStateTick((t) => t + 1);
            return;
          }
        }
      } catch {
        // Fall through to demo boot
      }
      await runDemoScenario('Headphones', 'MyS3cret!');
    })();

    return () => {
      active = false;
      runTokenRef.current++;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Background sync poll with Master Process so Windows and Android stay synchronized
  useEffect(() => {
    const interval = setInterval(async () => {
      if (isBusy) return;
      const latest = await fetchMasterState();
      if (latest) {
        applyMasterPayload(latest);
      } else {
        setIsMasterSynced(false);
      }
    }, 4500);
    return () => clearInterval(interval);
  }, [applyMasterPayload, isBusy]);

  const hosts: HostState[] = useMemo(() => {
    const defaultHosts = ['Windows-Laptop', 'Android-Phone', 'Stranger-Phone'];
    const set = new Set<string>(defaultHosts);
    for (const r of records) {
      set.add(r.host);
    }

    return Array.from(set).map((host) => {
      const hostRecs = records.filter((r) => r.host === host);
      const last = hostRecs[hostRecs.length - 1] ?? null;
      return {
        host,
        kind:
          host === 'Stranger-Phone'
            ? 'attacker'
            : defaultHosts.includes(host)
              ? 'trusted'
              : 'custom',
        failedAttempts: device?.failed.get(host) ?? 0,
        isLocked: device?.locked.has(host) ?? false,
        isActive: device?.activeHost === host,
        lastOutcome: last?.outcome ?? null,
        connectionCount: hostRecs.length,
      };
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [device, records, stateTick]);

  const handleOpenPairModal = (hostName = 'Windows-PC') => {
    setPairModalHost(hostName);
    setPairModalError(null);
    setPairModalOpen(true);
  };

  const handlePairSubmit = async (host: string, password: string): Promise<boolean> => {
    if (!device || isBusy) return false;
    setIsBusy(true);
    setPairModalError(null);

    try {
      const remoteState = await masterConnect(host, password, clientPlatform);
      if (remoteState) {
        applyMasterPayload(remoteState);
        const lastRec = remoteState.records[remoteState.records.length - 1];
        if (lastRec?.outcome === 'connected') {
          setStatusBanner({
            message: lastRec.switchedFrom
              ? `Master switched active link from ${lastRec.switchedFrom} to ${host} (old link closed).`
              : `${host} authenticated via Master Process and connected to ${remoteState.device.name}.`,
            tone: 'success',
          });
          return true;
        }
        if (lastRec?.outcome === 'denied_locked_out') {
          const msg = `${host} is locked out on Master Process. Challenge blocked.`;
          setPairModalError(msg);
          setStatusBanner({ message: msg, tone: 'error' });
          return false;
        }
        const fails = lastRec?.failedCountAfter ?? 1;
        const remaining = Math.max(0, MAX_ATTEMPTS - fails);
        const msg = lastRec?.lockedAfter
          ? `${host} failed ${MAX_ATTEMPTS} attempts and is now locked out on Master Process.`
          : `Incorrect passkey for ${host}. ${remaining} attempt${remaining === 1 ? '' : 's'} left before lockout.`;
        setPairModalError(msg);
        setStatusBanner({ message: msg, tone: lastRec?.lockedAfter ? 'error' : 'warning' });
        return false;
      }

      // Offline local fallback
      const { record, lines } = await runConnect(device, host, password, records.length + 1);
      record.clientPlatform = clientPlatform;
      const nextRecords = [...records, record];
      const nextLines = [...consoleLines, ...lines];

      setRecords(nextRecords);
      setConsoleLines(nextLines);
      setSelectedHandshakeId(record.id);
      setIsMasterSynced(false);
      setStateTick((t) => t + 1);
      persistVault(device, nextRecords, nextLines, devicePasswordHint);

      if (record.outcome === 'connected') {
        setStatusBanner({
          message: record.switchedFrom
            ? `Switched active link from ${record.switchedFrom} to ${host} (old link closed).`
            : `${host} authenticated and connected to ${device.name}.`,
          tone: 'success',
        });
        return true;
      }
      if (record.outcome === 'denied_locked_out') {
        const msg = `${host} is locked out. Challenge was refused before key derivation.`;
        setPairModalError(msg);
        setStatusBanner({ message: msg, tone: 'error' });
        return false;
      }
      const remaining = Math.max(0, MAX_ATTEMPTS - record.failedCountAfter);
      const msg = record.lockedAfter
        ? `${host} failed ${MAX_ATTEMPTS} attempts and is now locked out.`
        : `Incorrect passkey for ${host}. ${remaining} attempt${remaining === 1 ? '' : 's'} remaining.`;
      setPairModalError(msg);
      setStatusBanner({ message: msg, tone: record.lockedAfter ? 'error' : 'warning' });
      return false;
    } finally {
      setIsBusy(false);
    }
  };

  const handleDisconnectActive = async () => {
    if (!device || isBusy) return;
    setIsBusy(true);
    try {
      const remoteState = await masterDisconnect();
      if (remoteState) {
        applyMasterPayload(remoteState);
        setStatusBanner({
          message: `Disconnected active host on Master Process. ${remoteState.device.name} is on standby.`,
          tone: 'info',
        });
        return;
      }
      const prev = device.disconnectActiveHost();
      if (!prev) return;
      const nextLines: ConsoleLine[] = [
        ...consoleLines,
        {
          id: `disc-${Date.now()}`,
          text: `   [${device.name}] disconnected active link from ${prev}`,
          tone: 'warning',
        },
      ];
      setConsoleLines(nextLines);
      setStateTick((t) => t + 1);
      persistVault(device, records, nextLines, devicePasswordHint);
      setStatusBanner({
        message: `Disconnected ${prev}. ${device.name} is now on standby.`,
        tone: 'info',
      });
    } finally {
      setIsBusy(false);
    }
  };

  const handleUnlockHost = async (host: string) => {
    if (!device || isBusy) return;
    setIsBusy(true);
    try {
      const remoteState = await masterUnlock(host);
      if (remoteState) {
        applyMasterPayload(remoteState);
        setStatusBanner({
          message: `Master Process cleared lockout for ${host}. Failed attempts reset to 0/${MAX_ATTEMPTS}.`,
          tone: 'info',
        });
        return;
      }
      device.unlockHost(host);
      const nextLines: ConsoleLine[] = [
        ...consoleLines,
        {
          id: `unlock-${Date.now()}`,
          text: `   [${device.name}] owner cleared lockout for ${host}`,
          tone: 'summary',
        },
      ];
      setConsoleLines(nextLines);
      setStateTick((t) => t + 1);
      persistVault(device, records, nextLines, devicePasswordHint);
      setStatusBanner({
        message: `Lockout cleared for ${host}. Failed attempts reset to 0/${MAX_ATTEMPTS}.`,
        tone: 'info',
      });
    } finally {
      setIsBusy(false);
    }
  };

  const handleApplySettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isBusy) return;
    const cleanName = draftName.trim() || 'Headphones';
    const cleanSecret = draftSecret || 'MyS3cret!';
    setIsBusy(true);
    try {
      const remoteState = await masterInit(cleanName, cleanSecret, false);
      if (remoteState) {
        applyMasterPayload(remoteState);
        setStatusBanner({
          message: `Master Process rotated ${cleanName} with a fresh 16-byte salt and new PBKDF2 key.`,
          tone: 'success',
        });
        setActiveTab('devices');
        return;
      }
      const dev = await VirtualDevice.create(cleanName, cleanSecret);
      setDevice(dev);
      setDevicePasswordHint(cleanSecret);
      setRecords([]);
      setConsoleLines([]);
      setSelectedHandshakeId(null);
      setStateTick((t) => t + 1);
      persistVault(dev, [], [], cleanSecret);
      setStatusBanner({
        message: `Updated ${cleanName} with a fresh 16-byte salt and new PBKDF2-SHA256 derived key.`,
        tone: 'success',
      });
      setActiveTab('devices');
    } finally {
      setIsBusy(false);
    }
  };

  const filteredRecords = useMemo(() => {
    const ordered = [...records].reverse();
    if (activityFilter === 'all') return ordered;
    if (activityFilter === 'connected') return ordered.filter((r) => r.outcome === 'connected');
    if (activityFilter === 'denied')
      return ordered.filter((r) => r.outcome === 'denied_wrong_password');
    return ordered.filter((r) => r.outcome === 'denied_locked_out');
  }, [records, activityFilter]);

  const lockedCount = hosts.filter((h) => h.isLocked).length;
  const selectedModalHostState = hosts.find((h) => h.host === pairModalHost);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col pb-20 md:pb-0">
      {/* Top Bar Contract (Desktop 3-zone) + Compact Mobile Header */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200">
        <div className="max-w-[1320px] mx-auto px-4 sm:px-6 h-14 md:h-16 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => setActiveTab('devices')}
            className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 text-left"
          >
            LinkGuard
          </button>

          <nav
            aria-label="Primary sections"
            className="hidden md:flex items-center gap-6 text-sm font-medium"
          >
            {(
              [
                { id: 'devices', label: 'Devices' },
                { id: 'activity', label: 'Activity' },
                { id: 'security', label: 'Security' },
                { id: 'settings', label: 'Settings' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`py-1 transition-colors whitespace-nowrap shrink-0 border-b-2 ${
                  activeTab === tab.id
                    ? 'text-slate-900 border-slate-900'
                    : 'text-slate-500 border-transparent hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </nav>

          <button
            type="button"
            disabled={isBusy || !device}
            onClick={() => handleOpenPairModal(`${clientPlatform}-Client`)}
            className="inline-flex items-center gap-2 px-4 py-2 min-h-[40px] text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0 disabled:opacity-60"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Pair Host</span>
          </button>
        </div>
      </header>

      <main className="max-w-[1320px] w-full mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6 flex-1">
        {/* Status Toast / Feedback Banner */}
        {statusBanner && (
          <div
            role="status"
            className={`px-4 py-3 rounded-xl border text-sm flex items-center justify-between gap-4 ${
              statusBanner.tone === 'success'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                : statusBanner.tone === 'error'
                  ? 'bg-red-50 border-red-200 text-red-900'
                  : statusBanner.tone === 'warning'
                    ? 'bg-amber-50 border-amber-200 text-amber-900'
                    : 'bg-sky-50 border-sky-200 text-sky-900'
            }`}
          >
            <span>{statusBanner.message}</span>
            <button
              type="button"
              onClick={() => setStatusBanner(null)}
              className="text-xs font-semibold underline shrink-0 py-1 px-2"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* VIEW 1: DEVICES */}
        {activeTab === 'devices' && (
          <div className="space-y-6">
            {/* Primary Device Hero Card */}
            <section className="bg-white border border-slate-200 rounded-2xl p-6">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
                <div className="flex items-start sm:items-center gap-4">
                  <div className="w-14 h-14 rounded-2xl bg-slate-900 text-white flex items-center justify-center shrink-0">
                    <Headphones className="w-7 h-7" aria-hidden="true" />
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <span>Windows &amp; Android Companion</span>
                      <span aria-hidden="true">·</span>
                      <span className="inline-flex items-center gap-1 font-mono text-slate-700">
                        <Server className="w-3 h-3" aria-hidden="true" />
                        <span>
                          {isMasterSynced && masterMeta
                            ? `Master Process PID ${masterMeta.pid}`
                            : 'Local Offline Mode'}
                        </span>
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">{lockedCount} locked</span>
                    </div>
                    <h1 className="text-2xl font-bold tracking-tight text-slate-900 mt-0.5">
                      {device?.name ?? 'Headphones'}
                    </h1>
                    <div className="mt-1 flex items-center gap-2 text-sm">
                      {device?.activeHost ? (
                        <span className="inline-flex items-center gap-1.5 font-medium text-emerald-700">
                          <Link2 className="w-4 h-4" aria-hidden="true" />
                          <span>Active Link: {device.activeHost}</span>
                        </span>
                      ) : (
                        <span className="text-slate-500">Standby · No host connected</span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <PWAInstallButton
                    deviceName={device?.name ?? 'Headphones'}
                    passwordHint={devicePasswordHint}
                  />

                  {device?.activeHost && (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void handleDisconnectActive()}
                      className="inline-flex items-center gap-2 px-4 py-2 min-h-[40px] text-xs font-semibold text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 disabled:opacity-60"
                    >
                      <Unplug className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Disconnect</span>
                    </button>
                  )}

                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => void runDemoScenario(device?.name ?? 'Headphones', devicePasswordHint)}
                    className="inline-flex items-center gap-2 px-4 py-2 min-h-[40px] text-xs font-semibold text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0 disabled:opacity-60"
                  >
                    <Play className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Re-seed Demo</span>
                  </button>
                </div>
              </div>
            </section>

            {/* 2-Column App Grid: Hosts List + Recent Activity */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Hosts List */}
              <section className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl overflow-hidden">
                <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between gap-4">
                  <div>
                    <h2 className="text-base font-semibold text-slate-900">
                      Windows &amp; Android Hosts
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Master Process enforces one active host at a time across platforms.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleOpenPairModal(`${clientPlatform}-Host`)}
                    className="text-xs font-semibold text-sky-700 hover:text-sky-800 whitespace-nowrap shrink-0 py-2 px-2"
                  >
                    + Add Host
                  </button>
                </div>

                <div className="divide-y divide-slate-100">
                  {hosts.map((host) => {
                    const Icon = getHostIcon(host.host);
                    return (
                      <div
                        key={host.host}
                        className="px-6 py-4 flex flex-wrap sm:flex-nowrap items-center justify-between gap-4 hover:bg-slate-50/70 transition-colors"
                      >
                        <div className="flex items-center gap-3.5 min-w-0">
                          <div
                            className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border ${
                              host.isActive
                                ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                                : host.isLocked
                                  ? 'bg-red-50 border-red-200 text-red-700'
                                  : 'bg-slate-50 border-slate-200 text-slate-600'
                            }`}
                          >
                            <Icon className="w-5 h-5" aria-hidden="true" />
                          </div>
                          <div className="min-w-0">
                            <div className="text-sm font-semibold text-slate-900 truncate">
                              {host.host}
                            </div>
                            <div className="text-xs mt-0.5 flex flex-wrap items-center gap-1.5 font-mono tabular-nums">
                              {host.isActive ? (
                                <span className="text-emerald-700 font-semibold">ACTIVE LINK</span>
                              ) : host.isLocked ? (
                                <span className="text-red-700 font-semibold">
                                  LOCKED ({host.failedAttempts}/{MAX_ATTEMPTS})
                                </span>
                              ) : host.failedAttempts > 0 ? (
                                <span className="text-amber-700 font-medium">
                                  FAILED ({host.failedAttempts}/{MAX_ATTEMPTS})
                                </span>
                              ) : host.lastOutcome === 'connected' ? (
                                <span className="text-slate-500">PREVIOUSLY PAIRED</span>
                              ) : (
                                <span className="text-slate-500">STANDBY</span>
                              )}
                              <span className="text-slate-300" aria-hidden="true">
                                ·
                              </span>
                              <span className="text-slate-500">
                                {host.connectionCount} {host.connectionCount === 1 ? 'event' : 'events'}
                              </span>
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          {host.isLocked && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleUnlockHost(host.host)}
                              className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[40px] text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap disabled:opacity-60"
                            >
                              <Unlock className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Unlock</span>
                            </button>
                          )}

                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleOpenPairModal(host.host)}
                            className={`inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                              host.isActive
                                ? 'text-emerald-800 bg-emerald-50 hover:bg-emerald-100'
                                : host.isLocked
                                  ? 'text-red-700 bg-red-50 hover:bg-red-100'
                                  : 'text-white bg-slate-900 hover:bg-slate-800'
                            }`}
                          >
                            {host.isActive ? (
                              <span>Re-verify</span>
                            ) : host.isLocked ? (
                              <>
                                <Ban className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>Test Lock</span>
                              </>
                            ) : device?.activeHost ? (
                              <span>Switch Link</span>
                            ) : (
                              <span>Connect</span>
                            )}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>

              {/* Recent Activity Card */}
              <section className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl overflow-hidden">
                <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between gap-4">
                  <h2 className="text-base font-semibold text-slate-900">Recent Events</h2>
                  <button
                    type="button"
                    onClick={() => setActiveTab('activity')}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-sky-700 hover:text-sky-800 whitespace-nowrap py-2"
                  >
                    <span>View All</span>
                    <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>

                {records.length === 0 ? (
                  <div className="px-6 py-10 text-center text-sm text-slate-500">
                    No connection attempts yet. Pair a host or re-seed the demo.
                  </div>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {[...records]
                      .reverse()
                      .slice(0, 5)
                      .map((rec) => (
                        <button
                          key={rec.id}
                          type="button"
                          onClick={() => {
                            setSelectedHandshakeId(rec.id);
                            setActiveTab('security');
                          }}
                          className="w-full text-left px-6 py-3.5 hover:bg-slate-50 transition-colors flex items-center justify-between gap-3"
                        >
                          <div className="min-w-0">
                            <div className="text-sm font-medium text-slate-900 truncate">
                              {rec.host}
                              {rec.switchedFrom ? ` (closed ${rec.switchedFrom})` : ''}
                            </div>
                            <div className="text-xs text-slate-500 truncate mt-0.5">{rec.note}</div>
                          </div>
                          <span
                            className={`text-xs font-mono font-semibold shrink-0 ${
                              rec.outcome === 'connected'
                                ? 'text-emerald-700'
                                : rec.outcome === 'denied_locked_out'
                                  ? 'text-red-700'
                                  : 'text-amber-700'
                            }`}
                          >
                            {rec.outcome === 'connected'
                              ? 'CONNECTED'
                              : rec.outcome === 'denied_locked_out'
                                ? 'LOCKED'
                                : 'DENIED'}
                          </span>
                        </button>
                      ))}
                  </div>
                )}
              </section>
            </div>
          </div>
        )}

        {/* VIEW 2: ACTIVITY */}
        {activeTab === 'activity' && (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h1 className="text-2xl font-bold tracking-tight text-slate-900">
                  Connection Activity
                </h1>
                <p className="text-sm text-slate-600 mt-0.5">
                  Synchronized authentication events across Windows, Android, and Master Process.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
                  {(
                    [
                      { id: 'all', label: 'All' },
                      { id: 'connected', label: 'Connected' },
                      { id: 'denied', label: 'Denied' },
                      { id: 'locked', label: 'Locked' },
                    ] as const
                  ).map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setActivityFilter(f.id)}
                      className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                        activityFilter === f.id
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => setShowRawConsole((v) => !v)}
                  className="px-3.5 py-2 text-xs font-medium bg-white border border-slate-300 text-slate-700 hover:bg-slate-50 rounded-lg whitespace-nowrap shrink-0"
                >
                  {showRawConsole ? 'Hide Console Log' : 'Show Console Log'}
                </button>
              </div>
            </div>

            {showRawConsole && (
              <TerminalConsole
                lines={consoleLines}
                activeHost={device?.activeHost ?? null}
                isComplete={records.length > 0}
                selectedHandshakeId={selectedHandshakeId}
                onSelectHandshake={(id) => {
                  setSelectedHandshakeId(id);
                  setActiveTab('security');
                }}
              />
            )}

            <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
              {filteredRecords.length === 0 ? (
                <div className="px-6 py-12 text-center text-sm text-slate-500">
                  No matching connection events.
                </div>
              ) : (
                <div className="divide-y divide-slate-100">
                  {filteredRecords.map((rec) => (
                    <button
                      key={rec.id}
                      type="button"
                      onClick={() => {
                        setSelectedHandshakeId(rec.id);
                        setActiveTab('security');
                      }}
                      className="w-full text-left px-6 py-4 hover:bg-slate-50 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-mono text-slate-400 tabular-nums">
                            #{rec.sequenceNumber}
                          </span>
                          <span className="text-sm font-semibold text-slate-900">{rec.host}</span>
                          <span className="text-xs text-slate-400">→</span>
                          <span className="text-sm text-slate-700">{rec.deviceName}</span>
                          {rec.clientPlatform && (
                            <>
                              <span className="text-xs text-slate-300" aria-hidden="true">
                                ·
                              </span>
                              <span className="text-xs text-slate-500">{rec.clientPlatform}</span>
                            </>
                          )}
                        </div>
                        <p className="text-xs text-slate-600">{rec.note}</p>
                      </div>

                      <div className="flex items-center gap-4 shrink-0 font-mono text-xs tabular-nums">
                        <span className="text-slate-500">{rec.durationMs} ms</span>
                        <span
                          className={`font-semibold ${
                            rec.outcome === 'connected'
                              ? 'text-emerald-700'
                              : rec.outcome === 'denied_locked_out'
                                ? 'text-red-700'
                                : 'text-amber-700'
                          }`}
                        >
                          {rec.outcome === 'connected'
                            ? 'CONNECTED'
                            : rec.outcome === 'denied_locked_out'
                              ? 'LOCKED OUT'
                              : `DENIED (${rec.failedCountAfter}/${MAX_ATTEMPTS})`}
                        </span>
                        <ChevronRight className="w-4 h-4 text-slate-400" aria-hidden="true" />
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* VIEW 3: SECURITY AUDIT */}
        {activeTab === 'security' && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h1 className="text-2xl font-bold tracking-tight text-slate-900">
                  Cryptographic Security Audit
                </h1>
                <p className="text-sm text-slate-600 mt-0.5">
                  Inspect live challenge nonces, PBKDF2-SHA256 derived keys, and HMAC verification.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowPythonRef((v) => !v)}
                className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg whitespace-nowrap shrink-0"
              >
                <Code2 className="w-4 h-4" aria-hidden="true" />
                <span>{showPythonRef ? 'Hide Reference Code' : 'View Reference Code'}</span>
              </button>
            </div>

            <TopologyStage
              deviceName={device?.name ?? 'Headphones'}
              saltHex={device?.saltHex ?? ''}
              keyHex={device?.keyHex ?? ''}
              activeHost={device?.activeHost ?? null}
              hosts={hosts}
              selectedHandshake={
                records.find((r) => r.id === selectedHandshakeId) ??
                records[records.length - 1] ??
                null
              }
              isBusy={isBusy}
              onQuickConnect={(host) => handleOpenPairModal(host)}
            />

            <HandshakeInspector
              records={records}
              selectedId={selectedHandshakeId}
              onSelect={setSelectedHandshakeId}
            />

            {showPythonRef && <PythonSourceWalkthrough highlightedLine={null} />}
          </div>
        )}

        {/* VIEW 4: SETTINGS */}
        {activeTab === 'settings' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <form
              onSubmit={(e) => void handleApplySettings(e)}
              className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-6 space-y-5"
            >
              <div>
                <h1 className="text-xl font-bold tracking-tight text-slate-900">
                  Device Identity &amp; Passkey
                </h1>
                <p className="text-sm text-slate-600 mt-1">
                  Updating the device name or passkey generates a fresh 16-byte random salt on the
                  Master Process and re-derives the 256-bit key.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="set-dev-name" className="block text-xs font-medium text-slate-700 mb-1.5">
                    Device Name
                  </label>
                  <input
                    id="set-dev-name"
                    type="text"
                    required
                    value={draftName}
                    onChange={(e) => setDraftName(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 py-2 text-sm bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-600 focus:border-sky-600"
                  />
                </div>
                <div>
                  <label htmlFor="set-dev-secret" className="block text-xs font-medium text-slate-700 mb-1.5">
                    New Pairing Passkey
                  </label>
                  <input
                    id="set-dev-secret"
                    type="text"
                    required
                    value={draftSecret}
                    onChange={(e) => setDraftSecret(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 py-2 text-sm font-mono bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-600 focus:border-sky-600"
                  />
                </div>
              </div>

              <div className="pt-2 flex flex-wrap items-center gap-3">
                <button
                  type="submit"
                  disabled={isBusy}
                  className="inline-flex items-center gap-2 px-5 py-2.5 min-h-[44px] text-sm font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-xl transition-colors whitespace-nowrap shrink-0 disabled:opacity-60"
                >
                  <KeyRound className="w-4 h-4" aria-hidden="true" />
                  <span>Save &amp; Rotate Key</span>
                </button>

                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => void runDemoScenario('Headphones', 'MyS3cret!')}
                  className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors whitespace-nowrap shrink-0 disabled:opacity-60"
                >
                  <RotateCcw className="w-4 h-4" aria-hidden="true" />
                  <span>Reset &amp; Re-seed Demo</span>
                </button>
              </div>
            </form>

            <div className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
              <h2 className="text-base font-semibold text-slate-900">Master Process &amp; Platforms</h2>
              <div className="divide-y divide-slate-100 text-xs font-mono">
                <div className="py-2.5 flex items-center justify-between gap-4">
                  <span className="text-slate-500">Authority</span>
                  <span className={isMasterSynced ? 'text-emerald-700 font-semibold' : 'text-amber-700 font-semibold'}>
                    {isMasterSynced && masterMeta
                      ? `Master Daemon (PID ${masterMeta.pid})`
                      : 'Local Offline Fallback'}
                  </span>
                </div>
                <div className="py-2.5 flex items-center justify-between gap-4">
                  <span className="text-slate-500">This Client</span>
                  <span className="text-slate-900">{clientPlatform}</span>
                </div>
                <div className="py-2.5 flex items-center justify-between gap-4">
                  <span className="text-slate-500">Key Derivation</span>
                  <span className="text-slate-900">PBKDF2-HMAC-SHA256 (200k)</span>
                </div>
                <div className="py-2.5 flex items-center justify-between gap-4">
                  <span className="text-slate-500">Lockout Threshold</span>
                  <span className="text-slate-900 tabular-nums">{MAX_ATTEMPTS} failed attempts</span>
                </div>
              </div>

              <div className="pt-2">
                <PWAInstallButton
                  deviceName={device?.name ?? 'Headphones'}
                  passwordHint={devicePasswordHint}
                />
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Mobile Bottom Tab Bar (Thumb Zone) */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-30 bg-white/95 backdrop-blur-md border-t border-slate-200 h-16 grid grid-cols-4 items-center"
      >
        {(
          [
            { id: 'devices', label: 'Devices', icon: Headphones },
            { id: 'activity', label: 'Activity', icon: Activity },
            { id: 'security', label: 'Security', icon: ShieldCheck },
            { id: 'settings', label: 'Settings', icon: Settings },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const isCurrent = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 transition-colors ${
                isCurrent ? 'text-sky-600' : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              <Icon className="w-5 h-5" aria-hidden="true" />
              <span className="text-[11px] font-medium tracking-tight">{tab.label}</span>
            </button>
          );
        })}
      </nav>

      <PairHostModal
        isOpen={pairModalOpen}
        deviceName={device?.name ?? 'Headphones'}
        initialHost={pairModalHost}
        isLocked={selectedModalHostState?.isLocked ?? false}
        failedAttempts={selectedModalHostState?.failedAttempts ?? 0}
        maxAttempts={MAX_ATTEMPTS}
        devicePasswordHint={devicePasswordHint}
        isBusy={isBusy}
        lastError={pairModalError}
        onClose={() => setPairModalOpen(false)}
        onSubmit={handlePairSubmit}
      />

      <OfflineIndicator />
    </div>
  );
}
