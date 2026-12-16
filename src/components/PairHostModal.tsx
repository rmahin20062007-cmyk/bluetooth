import { useEffect, useState } from 'react';
import { Lock, ShieldAlert, X, ArrowRight } from 'lucide-react';

interface PairHostModalProps {
  isOpen: boolean;
  deviceName: string;
  initialHost: string;
  isLocked: boolean;
  failedAttempts: number;
  maxAttempts: number;
  devicePasswordHint: string;
  isBusy: boolean;
  lastError: string | null;
  onClose: () => void;
  onSubmit: (host: string, password: string) => Promise<boolean>;
}

export function PairHostModal({
  isOpen,
  deviceName,
  initialHost,
  isLocked,
  failedAttempts,
  maxAttempts,
  devicePasswordHint,
  isBusy,
  lastError,
  onClose,
  onSubmit,
}: PairHostModalProps) {
  const [host, setHost] = useState(initialHost);
  const [password, setPassword] = useState('');

  useEffect(() => {
    if (isOpen) {
      setHost(initialHost);
      setPassword('');
    }
  }, [isOpen, initialHost]);

  if (!isOpen) return null;

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanHost = host.trim();
    if (!cleanHost || isBusy) return;
    const ok = await onSubmit(cleanHost, password);
    if (ok) {
      onClose();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/50 backdrop-blur-xs p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pair-modal-title"
    >
      <div className="w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-2xl border border-slate-200 p-6">
        <div className="w-10 h-1 bg-slate-300 rounded-full mx-auto mb-4 sm:hidden" aria-hidden="true" />

        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id="pair-modal-title" className="text-lg font-semibold text-slate-900">
              Pair Host to {deviceName}
            </h2>
            <p className="text-sm text-slate-600 mt-0.5">
              Verifies a fresh 16-byte challenge nonce via HMAC-SHA256.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close pairing dialog"
            className="min-h-[44px] min-w-[44px] -mr-2 -mt-2 flex items-center justify-center text-slate-500 hover:text-slate-900 rounded-lg"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {isLocked && (
          <div className="mt-4 flex items-start gap-2.5 p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800">
            <ShieldAlert className="w-4 h-4 text-red-600 shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <div className="font-semibold">Host Locked Out ({failedAttempts}/{maxAttempts})</div>
              <div className="mt-0.5">
                {host} is blocked from requesting new challenges. Unlock it from the device list or
                try connecting anyway to verify lockout enforcement.
              </div>
            </div>
          </div>
        )}

        {lastError && !isLocked && (
          <div className="mt-4 p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs font-medium text-amber-800">
            {lastError}
          </div>
        )}

        <form onSubmit={(e) => void handleFormSubmit(e)} className="mt-5 space-y-4">
          <div>
            <label htmlFor="pair-host-name" className="block text-xs font-medium text-slate-700 mb-1.5">
              Host Device Name
            </label>
            <input
              id="pair-host-name"
              type="text"
              required
              value={host}
              onChange={(e) => setHost(e.target.value)}
              placeholder="e.g. Laptop, Phone, Tablet"
              className="w-full min-h-[44px] px-3.5 py-2 text-sm bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-600 focus:border-sky-600"
            />
          </div>

          <div>
            <label htmlFor="pair-host-secret" className="block text-xs font-medium text-slate-700 mb-1.5">
              Pairing Passkey
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" aria-hidden="true" />
              <input
                id="pair-host-secret"
                type="text"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter device passkey"
                autoFocus
                className="w-full min-h-[44px] pl-10 pr-3.5 py-2 text-sm font-mono bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-600 focus:border-sky-600"
              />
            </div>

            <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-slate-500">
              <span>Test passkeys:</span>
              <button
                type="button"
                onClick={() => setPassword(devicePasswordHint)}
                className="font-mono text-sky-700 hover:underline py-1"
              >
                Use valid ({devicePasswordHint})
              </button>
              <span aria-hidden="true">·</span>
              <button
                type="button"
                onClick={() => setPassword('guess123')}
                className="font-mono text-amber-700 hover:underline py-1"
              >
                Use wrong (guess123)
              </button>
            </div>
          </div>

          <div className="pt-2 flex items-center gap-3">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 min-h-[44px] px-4 py-2.5 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isBusy || !host.trim()}
              className="flex-1 min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-xl transition-colors disabled:opacity-60"
            >
              <span>{isBusy ? 'Verifying…' : 'Verify & Connect'}</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
