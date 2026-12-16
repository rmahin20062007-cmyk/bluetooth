import { PYTHON_SOURCE } from '../protocol/deviceAuth';

interface PythonSourceWalkthroughProps {
  highlightedLine: number | null;
}

const SECURITY_PILLARS = [
  {
    index: '01.',
    title: 'Zero Plaintext Password Storage',
    summary:
      'Device.__init__ generates a 16-byte random salt via os.urandom(16) and runs PBKDF2-HMAC-SHA256 for 200,000 iterations. Only the derived 256-bit key and salt remain in memory.',
    symbol: 'derive_key(password, self.salt)',
  },
  {
    index: '02.',
    title: 'Fresh Nonce Against Replay Attacks',
    summary:
      'Every call to challenge(host) mints a brand-new 16-byte nonce using secrets.token_bytes(16). Captured HMAC responses from earlier sessions cannot be replayed.',
    symbol: 'self.nonce = secrets.token_bytes(16)',
  },
  {
    index: '03.',
    title: 'Constant-Time Verification & Clean Handoff',
    summary:
      'verify() uses hmac.compare_digest() to prevent timing side-channels. When a new trusted host authenticates, the previous active_host link closes cleanly with no conflict.',
    symbol: 'hmac.compare_digest(expected, response)',
  },
  {
    index: '04.',
    title: 'Pre-Challenge Brute-Force Lockout',
    summary:
      'After MAX_ATTEMPTS = 3 failed verifications, the host identifier is added to self.locked. Subsequent challenge() calls return None immediately—even if the attacker later guesses the right password.',
    symbol: 'if host in self.locked: return None',
  },
];

export function PythonSourceWalkthrough({ highlightedLine }: PythonSourceWalkthroughProps) {
  const lines = PYTHON_SOURCE.split('\n');

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Source Code Listing */}
      <div
        id="python-source"
        className="lg:col-span-7 bg-slate-950 text-slate-200 rounded-xl border border-slate-800 overflow-hidden"
      >
        <div className="px-4 py-3 border-b border-slate-800 bg-slate-900/80 flex items-center justify-between gap-4">
          <div className="text-xs font-mono text-slate-300">device_auth.py</div>
          <div className="text-xs font-mono text-slate-400 tabular-nums">
            {lines.length} lines · Python 3 stdlib
          </div>
        </div>
        <div className="p-4 overflow-x-auto text-[12.5px] leading-6 font-mono">
          {lines.map((line, idx) => {
            const lineNumber = idx + 1;
            const isActive = highlightedLine === lineNumber;
            return (
              <div
                key={lineNumber}
                className={`flex gap-4 px-2 rounded ${
                  isActive ? 'bg-sky-900/50 text-white' : 'hover:bg-slate-900/70'
                }`}
              >
                <span className="w-6 text-right select-none text-slate-500 shrink-0 tabular-nums">
                  {lineNumber}
                </span>
                <pre className="whitespace-pre text-slate-200">{line || ' '}</pre>
              </div>
            );
          })}
        </div>
      </div>

      {/* Background & Architecture Explanation */}
      <div id="background" className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6">
        <h3 className="text-lg font-semibold text-slate-900">
          Protocol Background &amp; Threat Model
        </h3>
        <p className="text-sm text-slate-600 mt-1.5 leading-relaxed">
          How the Python script establishes authenticated single-host pairing without exposing
          credentials over the air or permitting brute-force guessing.
        </p>

        <div className="mt-6 divide-y divide-slate-200">
          {SECURITY_PILLARS.map((pillar) => (
            <div key={pillar.index} className="py-4 first:pt-0 last:pb-0">
              <div className="text-sm font-semibold text-slate-900">
                {pillar.index} {pillar.title}
              </div>
              <p className="text-sm text-slate-600 mt-1 leading-relaxed">{pillar.summary}</p>
              <div className="mt-2 text-xs font-mono text-sky-700">{pillar.symbol}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
