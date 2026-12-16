export interface ConsoleLine {
  id: string;
  text: string;
  tone: 'request' | 'success' | 'warning' | 'error' | 'summary';
  handshakeId?: string;
}

export interface HandshakeRecord {
  id: string;
  sequenceNumber: number;
  host: string;
  passwordAttempt: string;
  deviceName: string;
  outcome: 'connected' | 'denied_wrong_password' | 'denied_locked_out';
  switchedFrom: string | null;
  saltHex: string;
  nonceHex: string | null;
  deviceKeyHex: string;
  clientKeyHex: string | null;
  expectedHmacHex: string | null;
  clientHmacHex: string | null;
  constantTimeMatch: boolean | null;
  failedCountAfter: number;
  lockedAfter: boolean;
  durationMs: number;
  note: string;
  clientPlatform?: 'Windows' | 'Android' | 'Web';
}

export interface MasterMeta {
  pid: number;
  uptimeSeconds: number;
  nodeVersion: string;
  startedAt: string;
}

export interface MasterStatePayload {
  device: PersistedDeviceState;
  records: HandshakeRecord[];
  consoleLines: ConsoleLine[];
  passwordHint: string;
  masterMeta?: MasterMeta;
}

export function detectClientPlatform(): 'Windows' | 'Android' | 'Web' {
  if (typeof navigator === 'undefined') return 'Web';
  const ua = navigator.userAgent.toLowerCase();
  if (ua.includes('android')) return 'Android';
  if (ua.includes('windows')) return 'Windows';
  return 'Web';
}

export interface HostState {
  host: string;
  kind: 'trusted' | 'attacker' | 'custom';
  failedAttempts: number;
  isLocked: boolean;
  isActive: boolean;
  lastOutcome: HandshakeRecord['outcome'] | null;
  connectionCount: number;
}

export interface ScriptCall {
  id: string;
  host: string;
  password: string;
  comment: string;
  lineRef: number;
}

export const MAX_ATTEMPTS = 3;
export const PBKDF2_ITERATIONS = 200_000;

export const PYTHON_SOURCE = `import hashlib, hmac, os, secrets

def derive_key(password: str, salt: bytes) -> bytes:
    return hashlib.pbkdf2_hmac("sha256", password.encode(), salt, 200_000)

class Device:
    MAX_ATTEMPTS = 3
    def __init__(self, name, password):
        self.name = name
        self.salt = os.urandom(16)
        self.key = derive_key(password, self.salt)   # password never stored in plain text
        self.active_host = None
        self.failed = {}
        self.locked = set()

    def challenge(self, host):
        if host in self.locked:
            return None
        self.nonce = secrets.token_bytes(16)
        return self.salt, self.nonce

    def verify(self, host, response):
        expected = hmac.new(self.key, self.nonce, hashlib.sha256).digest()
        if hmac.compare_digest(expected, response):
            self.failed[host] = 0
            if self.active_host and self.active_host != host:
                print(f"   [{self.name}] switching from {self.active_host} -> {host} (old link closed)")
            self.active_host = host
            return True
        self.failed[host] = self.failed.get(host, 0) + 1
        if self.failed[host] >= self.MAX_ATTEMPTS:
            self.locked.add(host)
            print(f"   [{self.name}] {host} LOCKED after {self.MAX_ATTEMPTS} wrong attempts")
        return False

def connect(device, host, password):
    print(f"-> {host} requests connection to {device.name}")
    ch = device.challenge(host)
    if ch is None:
        print("   DENIED: host is locked out"); return
    salt, nonce = ch
    key = derive_key(password, salt)
    resp = hmac.new(key, nonce, hashlib.sha256).digest()
    ok = device.verify(host, resp)
    print("   CONNECTED" if ok else "   DENIED: wrong password")

if __name__ == "__main__":
    headset = Device("Headphones", "MyS3cret!")
    connect(headset, "Laptop", "MyS3cret!")      # authorised
    connect(headset, "Phone", "MyS3cret!")       # authorised, laptop link is closed (no conflict)
    for _ in range(3):
        connect(headset, "Stranger-Phone", "guess123")   # attacker
    connect(headset, "Stranger-Phone", "MyS3cret!")      # still locked out
    print("Active host:", headset.active_host)`;

export const DEFAULT_SCRIPT_CALLS: ScriptCall[] = [
  {
    id: 'step-1',
    host: 'Laptop',
    password: 'MyS3cret!',
    comment: 'Authorised host pairs with Headphones',
    lineRef: 48,
  },
  {
    id: 'step-2',
    host: 'Phone',
    password: 'MyS3cret!',
    comment: 'Authorised handoff: Laptop link closes cleanly',
    lineRef: 49,
  },
  {
    id: 'step-3',
    host: 'Stranger-Phone',
    password: 'guess123',
    comment: 'Attacker wrong password attempt 1 of 3',
    lineRef: 51,
  },
  {
    id: 'step-4',
    host: 'Stranger-Phone',
    password: 'guess123',
    comment: 'Attacker wrong password attempt 2 of 3',
    lineRef: 51,
  },
  {
    id: 'step-5',
    host: 'Stranger-Phone',
    password: 'guess123',
    comment: 'Attacker wrong password attempt 3 of 3 (triggers lock)',
    lineRef: 51,
  },
  {
    id: 'step-6',
    host: 'Stranger-Phone',
    password: 'MyS3cret!',
    comment: 'Locked host tries valid password — still denied before challenge',
    lineRef: 52,
  },
];

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function fromHex(hex: string): Uint8Array {
  const clean = hex.trim();
  const out = new Uint8Array(clean.length / 2);
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

export interface PersistedDeviceState {
  name: string;
  saltHex: string;
  keyHex: string;
  activeHost: string | null;
  failed: Record<string, number>;
  locked: string[];
}

function randomBytes(length: number): Uint8Array {
  const arr = new Uint8Array(length);
  crypto.getRandomValues(arr);
  return arr;
}

function constantTimeEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a[i] ^ b[i];
  }
  return diff === 0;
}

export async function deriveKey(password: string, salt: Uint8Array): Promise<Uint8Array> {
  const encoder = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    encoder.encode(password),
    'PBKDF2',
    false,
    ['deriveBits']
  );
  const saltBuffer = new Uint8Array(salt).buffer;
  const bits = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: saltBuffer,
      iterations: PBKDF2_ITERATIONS,
      hash: 'SHA-256',
    },
    keyMaterial,
    256
  );
  return new Uint8Array(bits);
}

async function computeHmacSha256(keyBytes: Uint8Array, messageBytes: Uint8Array): Promise<Uint8Array> {
  const keyBuffer = new Uint8Array(keyBytes).buffer;
  const msgBuffer = new Uint8Array(messageBytes).buffer;
  const cryptoKey = await crypto.subtle.importKey(
    'raw',
    keyBuffer,
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sig = await crypto.subtle.sign('HMAC', cryptoKey, msgBuffer);
  return new Uint8Array(sig);
}

export class VirtualDevice {
  readonly name: string;
  readonly salt: Uint8Array;
  readonly key: Uint8Array;
  readonly saltHex: string;
  readonly keyHex: string;
  activeHost: string | null = null;
  nonce: Uint8Array | null = null;
  failed: Map<string, number> = new Map();
  locked: Set<string> = new Set();

  private constructor(name: string, salt: Uint8Array, key: Uint8Array) {
    this.name = name;
    this.salt = salt;
    this.key = key;
    this.saltHex = toHex(salt);
    this.keyHex = toHex(key);
  }

  static async create(name: string, password: string): Promise<VirtualDevice> {
    const salt = randomBytes(16);
    const key = await deriveKey(password, salt);
    return new VirtualDevice(name, salt, key);
  }

  static fromPersisted(state: PersistedDeviceState): VirtualDevice {
    const dev = new VirtualDevice(state.name, fromHex(state.saltHex), fromHex(state.keyHex));
    dev.activeHost = state.activeHost;
    dev.failed = new Map(Object.entries(state.failed));
    dev.locked = new Set(state.locked);
    return dev;
  }

  serialize(): PersistedDeviceState {
    return {
      name: this.name,
      saltHex: this.saltHex,
      keyHex: this.keyHex,
      activeHost: this.activeHost,
      failed: Object.fromEntries(this.failed.entries()),
      locked: Array.from(this.locked.values()),
    };
  }

  disconnectActiveHost(): string | null {
    const prev = this.activeHost;
    this.activeHost = null;
    return prev;
  }

  unlockHost(host: string): void {
    this.locked.delete(host);
    this.failed.set(host, 0);
  }

  challenge(host: string): { salt: Uint8Array; nonce: Uint8Array } | null {
    if (this.locked.has(host)) {
      return null;
    }
    this.nonce = randomBytes(16);
    return { salt: this.salt, nonce: this.nonce };
  }

  async verify(
    host: string,
    response: Uint8Array
  ): Promise<{
    ok: boolean;
    expected: Uint8Array;
    switchedFrom: string | null;
    justLocked: boolean;
  }> {
    if (!this.nonce) {
      throw new Error('No active challenge nonce');
    }
    const expected = await computeHmacSha256(this.key, this.nonce);
    if (constantTimeEqual(expected, response)) {
      this.failed.set(host, 0);
      const switchedFrom = this.activeHost && this.activeHost !== host ? this.activeHost : null;
      this.activeHost = host;
      return { ok: true, expected, switchedFrom, justLocked: false };
    }
    const nextFailed = (this.failed.get(host) ?? 0) + 1;
    this.failed.set(host, nextFailed);
    let justLocked = false;
    if (nextFailed >= MAX_ATTEMPTS) {
      this.locked.add(host);
      justLocked = true;
    }
    return { ok: false, expected, switchedFrom: null, justLocked };
  }
}

export async function runConnect(
  device: VirtualDevice,
  host: string,
  password: string,
  sequenceNumber: number,
  note?: string
): Promise<{ record: HandshakeRecord; lines: ConsoleLine[] }> {
  const t0 = performance.now();
  const id = `hs-${sequenceNumber}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const lines: ConsoleLine[] = [
    {
      id: `${id}-req`,
      text: `-> ${host} requests connection to ${device.name}`,
      tone: 'request',
      handshakeId: id,
    },
  ];

  const ch = device.challenge(host);
  if (ch === null) {
    const durationMs = Math.max(1, Math.round(performance.now() - t0));
    lines.push({
      id: `${id}-locked`,
      text: '   DENIED: host is locked out',
      tone: 'error',
      handshakeId: id,
    });
    return {
      lines,
      record: {
        id,
        sequenceNumber,
        host,
        passwordAttempt: password,
        deviceName: device.name,
        outcome: 'denied_locked_out',
        switchedFrom: null,
        saltHex: device.saltHex,
        nonceHex: null,
        deviceKeyHex: device.keyHex,
        clientKeyHex: null,
        expectedHmacHex: null,
        clientHmacHex: null,
        constantTimeMatch: null,
        failedCountAfter: device.failed.get(host) ?? MAX_ATTEMPTS,
        lockedAfter: true,
        durationMs,
        note: note ?? 'Host is in device.locked — challenge() returns None immediately',
      },
    };
  }

  const { salt, nonce } = ch;
  const clientKey = await deriveKey(password, salt);
  const clientResp = await computeHmacSha256(clientKey, nonce);
  const verifyRes = await device.verify(host, clientResp);
  const durationMs = Math.max(1, Math.round(performance.now() - t0));

  if (verifyRes.switchedFrom) {
    lines.push({
      id: `${id}-switch`,
      text: `   [${device.name}] switching from ${verifyRes.switchedFrom} -> ${host} (old link closed)`,
      tone: 'warning',
      handshakeId: id,
    });
  }

  if (verifyRes.justLocked) {
    lines.push({
      id: `${id}-justlocked`,
      text: `   [${device.name}] ${host} LOCKED after ${MAX_ATTEMPTS} wrong attempts`,
      tone: 'error',
      handshakeId: id,
    });
  }

  lines.push({
    id: `${id}-res`,
    text: verifyRes.ok ? '   CONNECTED' : '   DENIED: wrong password',
    tone: verifyRes.ok ? 'success' : 'error',
    handshakeId: id,
  });

  return {
    lines,
    record: {
      id,
      sequenceNumber,
      host,
      passwordAttempt: password,
      deviceName: device.name,
      outcome: verifyRes.ok ? 'connected' : 'denied_wrong_password',
      switchedFrom: verifyRes.switchedFrom,
      saltHex: toHex(salt),
      nonceHex: toHex(nonce),
      deviceKeyHex: device.keyHex,
      clientKeyHex: toHex(clientKey),
      expectedHmacHex: toHex(verifyRes.expected),
      clientHmacHex: toHex(clientResp),
      constantTimeMatch: verifyRes.ok,
      failedCountAfter: device.failed.get(host) ?? 0,
      lockedAfter: device.locked.has(host),
      durationMs,
      note:
        note ??
        (verifyRes.ok
          ? verifyRes.switchedFrom
            ? `Verified HMAC; closed ${verifyRes.switchedFrom} and promoted ${host}`
            : 'HMAC digests matched via constant-time compare'
          : verifyRes.justLocked
            ? `Failed ${MAX_ATTEMPTS}/${MAX_ATTEMPTS} attempts; host added to locked set`
            : `HMAC mismatch (${device.failed.get(host)}/${MAX_ATTEMPTS} failed attempts)`),
    },
  };
}
