import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { createServer as createViteServer } from 'vite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;
const MAX_ATTEMPTS = 3;
const PBKDF2_ITERATIONS = 200_000;
const STATE_FILE = path.resolve(__dirname, '.linkguard-master-state.json');
const STARTED_AT = new Date().toISOString();

interface ConsoleLine {
  id: string;
  text: string;
  tone: 'request' | 'success' | 'warning' | 'error' | 'summary';
  handshakeId?: string;
}

interface HandshakeRecord {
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

interface MasterDeviceState {
  name: string;
  saltHex: string;
  keyHex: string;
  activeHost: string | null;
  failed: Record<string, number>;
  locked: string[];
  records: HandshakeRecord[];
  consoleLines: ConsoleLine[];
  passwordHint: string;
}

function deriveKey(password: string, salt: Buffer): Buffer {
  return crypto.pbkdf2Sync(password, salt, PBKDF2_ITERATIONS, 32, 'sha256');
}

function computeHmac(key: Buffer, nonce: Buffer): Buffer {
  return crypto.createHmac('sha256', key).update(nonce).digest();
}

function saveState(state: MasterDeviceState): void {
  try {
    const trimmed: MasterDeviceState = {
      ...state,
      records: state.records.slice(-50),
      consoleLines: state.consoleLines.slice(-150),
    };
    fs.writeFileSync(STATE_FILE, JSON.stringify(trimmed, null, 2), 'utf-8');
  } catch {
    // Non-fatal if filesystem is read-only
  }
}

function executeConnectOnState(
  state: MasterDeviceState,
  host: string,
  password: string,
  note?: string,
  clientPlatform: 'Windows' | 'Android' | 'Web' = 'Web'
): { record: HandshakeRecord; lines: ConsoleLine[] } {
  const t0 = performance.now();
  const seq = state.records.length + 1;
  const id = `hs-${seq}-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`;
  const lines: ConsoleLine[] = [
    {
      id: `${id}-req`,
      text: `-> ${host} requests connection to ${state.name} (${clientPlatform})`,
      tone: 'request',
      handshakeId: id,
    },
  ];

  if (state.locked.includes(host)) {
    const durationMs = Math.max(1, Math.round(performance.now() - t0));
    lines.push({
      id: `${id}-locked`,
      text: '   DENIED: host is locked out',
      tone: 'error',
      handshakeId: id,
    });
    const record: HandshakeRecord = {
      id,
      sequenceNumber: seq,
      host,
      passwordAttempt: password,
      deviceName: state.name,
      outcome: 'denied_locked_out',
      switchedFrom: null,
      saltHex: state.saltHex,
      nonceHex: null,
      deviceKeyHex: state.keyHex,
      clientKeyHex: null,
      expectedHmacHex: null,
      clientHmacHex: null,
      constantTimeMatch: null,
      failedCountAfter: state.failed[host] ?? MAX_ATTEMPTS,
      lockedAfter: true,
      durationMs,
      note: note ?? `Host is in device.locked — Master blocked before challenge (${clientPlatform})`,
      clientPlatform,
    };
    state.records.push(record);
    state.consoleLines.push(...lines);
    return { record, lines };
  }

  const salt = Buffer.from(state.saltHex, 'hex');
  const deviceKey = Buffer.from(state.keyHex, 'hex');
  const nonce = crypto.randomBytes(16);
  const clientKey = deriveKey(password, salt);
  const clientResp = computeHmac(clientKey, nonce);
  const expected = computeHmac(deviceKey, nonce);
  const ok = crypto.timingSafeEqual(expected, clientResp);

  let switchedFrom: string | null = null;
  let justLocked = false;

  if (ok) {
    state.failed[host] = 0;
    if (state.activeHost && state.activeHost !== host) {
      switchedFrom = state.activeHost;
      lines.push({
        id: `${id}-switch`,
        text: `   [${state.name}] switching from ${switchedFrom} -> ${host} (old link closed)`,
        tone: 'warning',
        handshakeId: id,
      });
    }
    state.activeHost = host;
  } else {
    const nextFails = (state.failed[host] ?? 0) + 1;
    state.failed[host] = nextFails;
    if (nextFails >= MAX_ATTEMPTS && !state.locked.includes(host)) {
      state.locked.push(host);
      justLocked = true;
      lines.push({
        id: `${id}-justlocked`,
        text: `   [${state.name}] ${host} LOCKED after ${MAX_ATTEMPTS} wrong attempts`,
        tone: 'error',
        handshakeId: id,
      });
    }
  }

  lines.push({
    id: `${id}-res`,
    text: ok ? '   CONNECTED' : '   DENIED: wrong password',
    tone: ok ? 'success' : 'error',
    handshakeId: id,
  });

  const durationMs = Math.max(1, Math.round(performance.now() - t0));
  const record: HandshakeRecord = {
    id,
    sequenceNumber: seq,
    host,
    passwordAttempt: password,
    deviceName: state.name,
    outcome: ok ? 'connected' : 'denied_wrong_password',
    switchedFrom,
    saltHex: state.saltHex,
    nonceHex: nonce.toString('hex'),
    deviceKeyHex: state.keyHex,
    clientKeyHex: clientKey.toString('hex'),
    expectedHmacHex: expected.toString('hex'),
    clientHmacHex: clientResp.toString('hex'),
    constantTimeMatch: ok,
    failedCountAfter: state.failed[host] ?? 0,
    lockedAfter: state.locked.includes(host),
    durationMs,
    note:
      note ??
      (ok
        ? switchedFrom
          ? `Master verified HMAC; closed ${switchedFrom} and promoted ${host} (${clientPlatform})`
          : `Master verified HMAC via timingSafeEqual (${clientPlatform})`
        : justLocked
          ? `Failed ${MAX_ATTEMPTS}/${MAX_ATTEMPTS} attempts; host added to locked set (${clientPlatform})`
          : `HMAC mismatch (${state.failed[host]}/${MAX_ATTEMPTS} failed attempts, ${clientPlatform})`),
    clientPlatform,
  };

  state.records.push(record);
  state.consoleLines.push(...lines);
  return { record, lines };
}

function createSeededState(name = 'Headphones', secret = 'MyS3cret!', runDemo = true): MasterDeviceState {
  const salt = crypto.randomBytes(16);
  const key = deriveKey(secret, salt);
  const state: MasterDeviceState = {
    name,
    saltHex: salt.toString('hex'),
    keyHex: key.toString('hex'),
    activeHost: null,
    failed: {},
    locked: [],
    records: [],
    consoleLines: [],
    passwordHint: secret,
  };

  if (runDemo) {
    executeConnectOnState(state, 'Windows-Laptop', secret, 'Authorised Windows desktop pairs with device', 'Windows');
    executeConnectOnState(state, 'Android-Phone', secret, 'Authorised Android handoff: Windows-Laptop link closes cleanly', 'Android');
    executeConnectOnState(state, 'Stranger-Phone', 'guess123', 'Attacker wrong password attempt 1 of 3', 'Android');
    executeConnectOnState(state, 'Stranger-Phone', 'guess123', 'Attacker wrong password attempt 2 of 3', 'Android');
    executeConnectOnState(state, 'Stranger-Phone', 'guess123', 'Attacker wrong password attempt 3 of 3 (triggers lock)', 'Android');
    executeConnectOnState(state, 'Stranger-Phone', secret, 'Locked host tries valid password — blocked before challenge', 'Android');
  }

  saveState(state);
  return state;
}

function loadOrSeedState(): MasterDeviceState {
  try {
    if (fs.existsSync(STATE_FILE)) {
      const raw = fs.readFileSync(STATE_FILE, 'utf-8');
      const parsed = JSON.parse(raw) as MasterDeviceState;
      if (parsed && parsed.saltHex && parsed.keyHex && parsed.name) {
        return parsed;
      }
    }
  } catch {
    // Re-seed if unreadable
  }
  return createSeededState();
}

let masterState = loadOrSeedState();

function buildStatePayload() {
  return {
    device: {
      name: masterState.name,
      saltHex: masterState.saltHex,
      keyHex: masterState.keyHex,
      activeHost: masterState.activeHost,
      failed: masterState.failed,
      locked: masterState.locked,
    },
    records: masterState.records,
    consoleLines: masterState.consoleLines,
    passwordHint: masterState.passwordHint,
    masterMeta: {
      pid: process.pid,
      uptimeSeconds: Math.round(process.uptime()),
      nodeVersion: process.version,
      startedAt: STARTED_AT,
    },
  };
}

async function startServer() {
  const app = express();
  app.use(express.json());

  app.get('/api/device/state', (_req, res) => {
    res.json(buildStatePayload());
  });

  app.post('/api/device/connect', (req, res) => {
    const body = req.body as { host?: string; password?: string; platform?: 'Windows' | 'Android' | 'Web' };
    const host = typeof body?.host === 'string' ? body.host.trim() : '';
    const password = typeof body?.password === 'string' ? body.password : '';
    const platform = body?.platform === 'Windows' || body?.platform === 'Android' ? body.platform : 'Web';

    if (!host) {
      res.status(400).json({ error: 'Host name is required.' });
      return;
    }

    const result = executeConnectOnState(masterState, host, password, undefined, platform);
    saveState(masterState);
    res.json({
      ...result,
      state: buildStatePayload(),
    });
  });

  app.post('/api/device/disconnect', (_req, res) => {
    const prev = masterState.activeHost;
    if (prev) {
      masterState.activeHost = null;
      masterState.consoleLines.push({
        id: `disc-${Date.now()}`,
        text: `   [${masterState.name}] disconnected active link from ${prev}`,
        tone: 'warning',
      });
      saveState(masterState);
    }
    res.json({ disconnected: prev, state: buildStatePayload() });
  });

  app.post('/api/device/unlock', (req, res) => {
    const body = req.body as { host?: string };
    const host = typeof body?.host === 'string' ? body.host.trim() : '';
    if (!host) {
      res.status(400).json({ error: 'Host name is required.' });
      return;
    }
    masterState.locked = masterState.locked.filter((h) => h !== host);
    masterState.failed[host] = 0;
    masterState.consoleLines.push({
      id: `unlock-${Date.now()}`,
      text: `   [${masterState.name}] Master cleared lockout for ${host}`,
      tone: 'summary',
    });
    saveState(masterState);
    res.json({ unlocked: host, state: buildStatePayload() });
  });

  app.post('/api/device/init', (req, res) => {
    const body = req.body as { name?: string; password?: string; runDemo?: boolean };
    const name = typeof body?.name === 'string' && body.name.trim() ? body.name.trim() : 'Headphones';
    const password = typeof body?.password === 'string' && body.password ? body.password : 'MyS3cret!';
    const runDemo = body?.runDemo !== false;
    masterState = createSeededState(name, password, runDemo);
    res.json({ state: buildStatePayload() });
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`LinkGuard Master Server listening on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
