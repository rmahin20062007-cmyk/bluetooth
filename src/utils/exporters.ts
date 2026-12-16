import { PYTHON_SOURCE } from '../protocol/deviceAuth';

export function buildInteractivePythonCli(): string {
  return `${PYTHON_SOURCE}

def interactive_menu(device: Device) -> None:
    print("\\n--- LinkGuard Interactive Mode ---")
    print("Commands: connect <host> <password> | unlock <host> | status | quit")
    while True:
        try:
            raw = input("\\nlinkguard> ").strip()
        except (EOFError, KeyboardInterrupt):
            print("\\nExiting.")
            break
        if not raw:
            continue
        parts = raw.split(maxsplit=2)
        cmd = parts[0].lower()
        if cmd in ("quit", "exit", "q"):
            break
        elif cmd == "status":
            print(f"Device: {device.name}")
            print(f"Active host: {device.active_host}")
            print(f"Locked hosts: {sorted(device.locked) if device.locked else 'None'}")
            print(f"Failed counts: {dict(device.failed) if device.failed else '{}'}")
        elif cmd == "unlock" and len(parts) >= 2:
            host = parts[1]
            device.locked.discard(host)
            device.failed[host] = 0
            print(f"Unlocked {host}.")
        elif cmd == "connect" and len(parts) == 3:
            connect(device, parts[1], parts[2])
        else:
            print("Usage: connect <host> <password> | unlock <host> | status | quit")

# Uncomment below to keep running interactively after the demo:
# if __name__ == "__main__":
#     interactive_menu(headset)
`;
}

export function buildPortableHtmlApp(deviceName: string, defaultPasswordHint: string): string {
  const safeName = deviceName.replace(/[<>&"']/g, '');
  const safeHint = defaultPasswordHint.replace(/[<>&"']/g, '');

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>LinkGuard — Offline Audio Security App</title>
  <style>
    :root {
      --bg: #f8fafc;
      --surface: #ffffff;
      --border: #e2e8f0;
      --ink: #0f172a;
      --muted: #64748b;
      --accent: #0284c7;
      --ok: #15803d;
      --ok-bg: #f0fdf4;
      --warn: #b45309;
      --warn-bg: #fffbeb;
      --err: #b91c1c;
      --err-bg: #fef2f2;
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      background: var(--bg);
      color: var(--ink);
      line-height: 1.5;
    }
    .topbar {
      background: var(--surface);
      border-bottom: 1px solid var(--border);
      padding: 14px 20px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 16px;
      position: sticky;
      top: 0;
      z-index: 10;
    }
    .brand { font-weight: 700; font-size: 18px; letter-spacing: -0.02em; }
    .container { max-width: 980px; margin: 24px auto; padding: 0 16px 48px; display: grid; gap: 20px; }
    .card {
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 16px;
      padding: 20px;
    }
    .grid { display: grid; grid-template-columns: 1fr; gap: 20px; }
    @media (min-width: 820px) { .grid { grid-template-columns: 1.2fr 1fr; } }
    h1, h2 { margin: 0; font-weight: 700; }
    h1 { font-size: 22px; }
    h2 { font-size: 16px; }
    .sub { color: var(--muted); font-size: 13px; margin-top: 4px; }
    .row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      padding: 14px 0;
      border-bottom: 1px solid var(--border);
    }
    .row:last-child { border-bottom: none; padding-bottom: 0; }
    .btn {
      border: 1px solid var(--border);
      background: var(--surface);
      color: var(--ink);
      padding: 9px 14px;
      border-radius: 10px;
      font-size: 13px;
      font-weight: 600;
      cursor: pointer;
      white-space: nowrap;
    }
    .btn:hover { background: #f1f5f9; }
    .btn-primary { background: var(--ink); color: #fff; border-color: var(--ink); }
    .btn-primary:hover { background: #1e293b; }
    .btn-accent { background: var(--accent); color: #fff; border-color: var(--accent); }
    .btn-accent:hover { background: #0369a1; }
    .mono { font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; font-size: 12px; }
    .status-ok { color: var(--ok); font-weight: 600; }
    .status-warn { color: var(--warn); font-weight: 600; }
    .status-err { color: var(--err); font-weight: 600; }
    .banner {
      padding: 12px 16px;
      border-radius: 12px;
      border: 1px solid var(--border);
      font-size: 13px;
      font-weight: 500;
      display: none;
    }
    .banner.show { display: block; }
    .banner.ok { background: var(--ok-bg); color: var(--ok); border-color: #bbf7d0; }
    .banner.warn { background: var(--warn-bg); color: var(--warn); border-color: #fde68a; }
    .banner.err { background: var(--err-bg); color: var(--err); border-color: #fecaca; }
    label { display: block; font-size: 12px; font-weight: 600; color: #334155; margin-bottom: 6px; }
    input {
      width: 100%;
      padding: 10px 12px;
      border: 1px solid #cbd5e1;
      border-radius: 10px;
      font-size: 14px;
      margin-bottom: 12px;
    }
    .log {
      max-height: 300px;
      overflow-y: auto;
      background: #0f172a;
      color: #e2e8f0;
      padding: 14px;
      border-radius: 12px;
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-size: 12px;
      line-height: 1.6;
      white-space: pre-wrap;
    }
    .flex-wrap { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
  </style>
</head>
<body>
  <header class="topbar">
    <div class="brand">LinkGuard Offline App</div>
    <div class="flex-wrap">
      <button class="btn" id="btn-demo">Run Demo Scenario</button>
      <button class="btn btn-primary" id="btn-disconnect">Disconnect Active</button>
    </div>
  </header>

  <main class="container">
    <div id="banner" class="banner"></div>

    <section class="card">
      <div style="display:flex; flex-wrap:wrap; justify-content:space-between; gap:16px; align-items:center;">
        <div>
          <div class="sub">Protected Device · PBKDF2-HMAC-SHA256 (200,000 rounds) · Local Offline Storage</div>
          <h1 id="device-title">${safeName}</h1>
          <div class="sub" id="active-link-label">Active link: None</div>
        </div>
        <div class="mono" style="color:var(--muted);" id="salt-preview">Salt: initializing…</div>
      </div>
    </section>

    <div class="grid">
      <section class="card">
        <h2>Hosts &amp; Lockout State</h2>
        <p class="sub">3 wrong passkey attempts automatically lock a host before challenge generation.</p>
        <div id="hosts-list" style="margin-top:12px;"></div>
      </section>

      <section class="card">
        <h2>Pair / Connect Host</h2>
        <p class="sub">Verifies HMAC-SHA256(PBKDF2(passkey, salt), nonce) locally.</p>
        <form id="pair-form" style="margin-top:14px;">
          <label for="host-input">Host Name</label>
          <input id="host-input" type="text" value="Laptop" required />
          <label for="pass-input">Passkey</label>
          <input id="pass-input" type="text" value="${safeHint}" />
          <div class="flex-wrap" style="margin-bottom:14px;">
            <button type="button" class="btn" id="fill-valid">Use Valid (${safeHint})</button>
            <button type="button" class="btn" id="fill-wrong">Use Wrong (guess123)</button>
          </div>
          <button type="submit" class="btn btn-accent" style="width:100%;">Verify &amp; Connect</button>
        </form>
      </section>
    </div>

    <section class="card">
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px;">
        <h2>Security &amp; Handoff Log</h2>
        <button class="btn" id="btn-reset">Reset Device</button>
      </div>
      <div id="log" class="log">Initializing Web Crypto…</div>
    </section>
  </main>

  <script>
    const MAX_ATTEMPTS = 3;
    const STORAGE_KEY = "linkguard_offline_app_v1";
    const enc = new TextEncoder();

    const toHex = (u8) => Array.from(u8).map(b => b.toString(16).padStart(2, "0")).join("");
    const fromHex = (hex) => {
      const out = new Uint8Array(hex.length / 2);
      for (let i = 0; i < out.length; i++) out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
      return out;
    };
    const constEq = (a, b) => {
      if (a.length !== b.length) return false;
      let d = 0;
      for (let i = 0; i < a.length; i++) d |= a[i] ^ b[i];
      return d === 0;
    };

    async function deriveKey(password, salt) {
      const mat = await crypto.subtle.importKey("raw", enc.encode(password), "PBKDF2", false, ["deriveBits"]);
      const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", salt, iterations: 200000, hash: "SHA-256" }, mat, 256);
      return new Uint8Array(bits);
    }

    async function hmacSha256(key, msg) {
      const ck = await crypto.subtle.importKey("raw", key, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
      return new Uint8Array(await crypto.subtle.sign("HMAC", ck, msg));
    }

    let state = {
      name: "${safeName}",
      saltHex: "",
      keyHex: "",
      activeHost: null,
      failed: {},
      locked: [],
      hosts: ["Laptop", "Phone", "Stranger-Phone"],
      logs: []
    };

    function save() {
      try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch {}
    }

    function showBanner(text, cls) {
      const b = document.getElementById("banner");
      b.textContent = text;
      b.className = "banner show " + cls;
    }

    function render() {
      document.getElementById("device-title").textContent = state.name;
      document.getElementById("active-link-label").textContent =
        state.activeHost ? "Active link: " + state.activeHost : "Active link: None (Standby)";
      document.getElementById("salt-preview").textContent = "Salt: " + state.saltHex.slice(0, 16) + "…";
      document.getElementById("log").textContent = state.logs.join("\\n") || "No events yet.";

      const list = document.getElementById("hosts-list");
      list.innerHTML = "";
      state.hosts.forEach((h) => {
        const isActive = state.activeHost === h;
        const isLocked = state.locked.includes(h);
        const fails = state.failed[h] || 0;
        const row = document.createElement("div");
        row.className = "row";

        const info = document.createElement("div");
        const title = document.createElement("div");
        title.style.fontWeight = "600";
        title.textContent = h;
        const meta = document.createElement("div");
        meta.className = "mono " + (isActive ? "status-ok" : isLocked ? "status-err" : fails > 0 ? "status-warn" : "");
        meta.textContent = isActive
          ? "ACTIVE LINK"
          : isLocked
            ? "LOCKED (" + fails + "/" + MAX_ATTEMPTS + ")"
            : fails > 0
              ? "FAILED (" + fails + "/" + MAX_ATTEMPTS + ")"
              : "STANDBY";
        info.appendChild(title);
        info.appendChild(meta);

        const actions = document.createElement("div");
        actions.className = "flex-wrap";
        if (isLocked) {
          const ub = document.createElement("button");
          ub.className = "btn";
          ub.textContent = "Unlock";
          ub.onclick = () => {
            state.locked = state.locked.filter(x => x !== h);
            state.failed[h] = 0;
            state.logs.push("[" + state.name + "] unlocked " + h);
            save();
            render();
          };
          actions.appendChild(ub);
        }
        const sb = document.createElement("button");
        sb.className = "btn";
        sb.textContent = "Select";
        sb.onclick = () => {
          document.getElementById("host-input").value = h;
          document.getElementById("pass-input").focus();
        };
        actions.appendChild(sb);

        row.appendChild(info);
        row.appendChild(actions);
        list.appendChild(row);
      });
    }

    async function connectHost(host, password) {
      if (!state.hosts.includes(host)) state.hosts.push(host);
      state.logs.push("-> " + host + " requests connection to " + state.name);

      if (state.locked.includes(host)) {
        state.logs.push("   DENIED: host is locked out");
        showBanner(host + " is locked out.", "err");
        save(); render(); return;
      }

      const nonce = crypto.getRandomValues(new Uint8Array(16));
      const salt = fromHex(state.saltHex);
      const clientKey = await deriveKey(password, salt);
      const resp = await hmacSha256(clientKey, nonce);
      const expected = await hmacSha256(fromHex(state.keyHex), nonce);

      if (constEq(expected, resp)) {
        state.failed[host] = 0;
        if (state.activeHost && state.activeHost !== host) {
          state.logs.push("   [" + state.name + "] switching from " + state.activeHost + " -> " + host + " (old link closed)");
        }
        state.activeHost = host;
        state.logs.push("   CONNECTED");
        showBanner(host + " connected to " + state.name + ".", "ok");
      } else {
        const next = (state.failed[host] || 0) + 1;
        state.failed[host] = next;
        if (next >= MAX_ATTEMPTS) {
          state.locked.push(host);
          state.logs.push("   [" + state.name + "] " + host + " LOCKED after " + MAX_ATTEMPTS + " wrong attempts");
          showBanner(host + " locked after " + MAX_ATTEMPTS + " wrong attempts.", "err");
        } else {
          showBanner("Wrong passkey for " + host + " (" + next + "/" + MAX_ATTEMPTS + ").", "warn");
        }
        state.logs.push("   DENIED: wrong password");
      }
      save(); render();
    }

    async function initFresh(runDemo) {
      const salt = crypto.getRandomValues(new Uint8Array(16));
      const key = await deriveKey("${safeHint}", salt);
      state = {
        name: "${safeName}",
        saltHex: toHex(salt),
        keyHex: toHex(key),
        activeHost: null,
        failed: {},
        locked: [],
        hosts: ["Laptop", "Phone", "Stranger-Phone"],
        logs: []
      };
      if (runDemo) {
        await connectHost("Laptop", "${safeHint}");
        await connectHost("Phone", "${safeHint}");
        await connectHost("Stranger-Phone", "guess123");
        await connectHost("Stranger-Phone", "guess123");
        await connectHost("Stranger-Phone", "guess123");
        await connectHost("Stranger-Phone", "${safeHint}");
        state.logs.push("Active host: " + state.activeHost);
      }
      save(); render();
    }

    document.getElementById("pair-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      const h = document.getElementById("host-input").value.trim();
      const p = document.getElementById("pass-input").value;
      if (h) await connectHost(h, p);
    });
    document.getElementById("fill-valid").onclick = () => { document.getElementById("pass-input").value = "${safeHint}"; };
    document.getElementById("fill-wrong").onclick = () => { document.getElementById("pass-input").value = "guess123"; };
    document.getElementById("btn-demo").onclick = () => initFresh(true);
    document.getElementById("btn-reset").onclick = () => initFresh(false);
    document.getElementById("btn-disconnect").onclick = () => {
      if (state.activeHost) {
        state.logs.push("   [" + state.name + "] disconnected " + state.activeHost);
        state.activeHost = null;
        showBanner("Disconnected active link.", "warn");
        save(); render();
      }
    };

    (async () => {
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed && parsed.saltHex && parsed.keyHex) {
            state = parsed; render(); return;
          }
        }
      } catch {}
      await initFresh(true);
    })();
  </script>
</body>
</html>
`;
}

export function triggerBlobDownload(filename: string, blob: Blob): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function triggerFileDownload(filename: string, content: string, mimeType: string): void {
  triggerBlobDownload(filename, new Blob([content], { type: mimeType }));
}

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(bytes: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function createZipBlob(files: Array<{ name: string; content: string }>): Blob {
  const encoder = new TextEncoder();
  const localParts: Uint8Array[] = [];
  const centralParts: Uint8Array[] = [];
  let offset = 0;

  for (const file of files) {
    const nameBytes = encoder.encode(file.name);
    const dataBytes = encoder.encode(file.content);
    const crc = crc32(dataBytes);

    const localHeader = new Uint8Array(30 + nameBytes.length);
    const lv = new DataView(localHeader.buffer);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(4, 20, true);
    lv.setUint16(6, 0x0800, true);
    lv.setUint16(8, 0, true);
    lv.setUint16(10, 0, true);
    lv.setUint16(12, 0x5821, true);
    lv.setUint32(14, crc, true);
    lv.setUint32(18, dataBytes.length, true);
    lv.setUint32(22, dataBytes.length, true);
    lv.setUint16(26, nameBytes.length, true);
    lv.setUint16(28, 0, true);
    localHeader.set(nameBytes, 30);

    localParts.push(localHeader, dataBytes);

    const centralHeader = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(centralHeader.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(8, 0x0800, true);
    cv.setUint16(10, 0, true);
    cv.setUint16(12, 0, true);
    cv.setUint16(14, 0x5821, true);
    cv.setUint32(16, crc, true);
    cv.setUint32(20, dataBytes.length, true);
    cv.setUint32(24, dataBytes.length, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint16(30, 0, true);
    cv.setUint16(32, 0, true);
    cv.setUint16(34, 0, true);
    cv.setUint16(36, 0, true);
    cv.setUint32(38, 0, true);
    cv.setUint32(42, offset, true);
    centralHeader.set(nameBytes, 46);

    centralParts.push(centralHeader);
    offset += localHeader.length + dataBytes.length;
  }

  let centralSize = 0;
  for (const part of centralParts) {
    centralSize += part.length;
  }

  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(4, 0, true);
  ev.setUint16(6, 0, true);
  ev.setUint16(8, files.length, true);
  ev.setUint16(10, files.length, true);
  ev.setUint32(12, centralSize, true);
  ev.setUint32(16, offset, true);
  ev.setUint16(20, 0, true);

  const blobParts: BlobPart[] = [
    ...localParts.map((u) => new Uint8Array(u)),
    ...centralParts.map((u) => new Uint8Array(u)),
    new Uint8Array(eocd),
  ];
  return new Blob(blobParts, { type: 'application/zip' });
}

export function buildWindowsZipBundle(deviceName: string, defaultPasswordHint: string): Blob {
  const htmlApp = buildPortableHtmlApp(deviceName, defaultPasswordHint);
  const pythonScript = buildInteractivePythonCli();

  const launchAppBat = `@echo off
setlocal
set "APP_FILE=%~dp0LinkGuard.html"
set "APP_URL=file:///%APP_FILE:\\=/%"

if exist "%ProgramFiles(x86)%\\Microsoft\\Edge\\Application\\msedge.exe" (
  start "" "%ProgramFiles(x86)%\\Microsoft\\Edge\\Application\\msedge.exe" --app="%APP_URL%"
  exit /b
)
if exist "%ProgramFiles%\\Microsoft\\Edge\\Application\\msedge.exe" (
  start "" "%ProgramFiles%\\Microsoft\\Edge\\Application\\msedge.exe" --app="%APP_URL%"
  exit /b
)
if exist "%ProgramFiles%\\Google\\Chrome\\Application\\chrome.exe" (
  start "" "%ProgramFiles%\\Google\\Chrome\\Application\\chrome.exe" --app="%APP_URL%"
  exit /b
)
if exist "%LocalAppData%\\Google\\Chrome\\Application\\chrome.exe" (
  start "" "%LocalAppData%\\Google\\Chrome\\Application\\chrome.exe" --app="%APP_URL%"
  exit /b
)
start "" "%APP_FILE%"
`;

  const runPythonBat = `@echo off
setlocal
cd /d "%~dp0"
where py >nul 2>nul
if %errorlevel%==0 (
  py device_auth.py
  pause
  exit /b
)
where python >nul 2>nul
if %errorlevel%==0 (
  python device_auth.py
  pause
  exit /b
)
echo Python 3 was not found on PATH. Opening the Windows Offline App instead...
call "%~dp0Launch-LinkGuard-App.bat"
`;

  const readmeTxt = `LinkGuard for Windows (10 / 11)
===============================

Option 1 - Run as a standalone Windows Desktop App (no Python required):
  1. Extract this ZIP folder anywhere on your PC.
  2. Double-click "Launch-LinkGuard-App.bat" to open LinkGuard in a clean
     standalone desktop window via Microsoft Edge / Chrome (works offline).

Option 2 - Run the Python script directly:
  1. Double-click "Run-Python-CLI.bat" (requires Python 3).
`;

  return createZipBlob([
    { name: 'LinkGuard.html', content: htmlApp },
    { name: 'Launch-LinkGuard-App.bat', content: launchAppBat.replace(/\n/g, '\r\n') },
    { name: 'device_auth.py', content: pythonScript },
    { name: 'Run-Python-CLI.bat', content: runPythonBat.replace(/\n/g, '\r\n') },
    { name: 'README-Windows.txt', content: readmeTxt.replace(/\n/g, '\r\n') },
  ]);
}

export function buildAndroidShellRunner(): string {
  return `#!/usr/bin/env sh
# LinkGuard Android (Termux) & Linux/macOS Runner
set -e
SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
cd "$SCRIPT_DIR"

if command -v python3 >/dev/null 2>&1; then
  python3 device_auth.py
elif command -v python >/dev/null 2>&1; then
  python device_auth.py
else
  echo "Python 3 not found. On Android Termux run: pkg install python"
  exit 1
fi
`;
}

export function buildCrossPlatformZipBundle(
  deviceName: string,
  defaultPasswordHint: string
): Blob {
  const htmlApp = buildPortableHtmlApp(deviceName, defaultPasswordHint);
  const pythonScript = buildInteractivePythonCli();
  const androidSh = buildAndroidShellRunner();

  const launchWinBat = `@echo off
setlocal
set "APP_FILE=%~dp0LinkGuard.html"
set "APP_URL=file:///%APP_FILE:\\=/%"

if exist "%ProgramFiles(x86)%\\Microsoft\\Edge\\Application\\msedge.exe" (
  start "" "%ProgramFiles(x86)%\\Microsoft\\Edge\\Application\\msedge.exe" --app="%APP_URL%"
  exit /b
)
if exist "%ProgramFiles%\\Microsoft\\Edge\\Application\\msedge.exe" (
  start "" "%ProgramFiles%\\Microsoft\\Edge\\Application\\msedge.exe" --app="%APP_URL%"
  exit /b
)
if exist "%ProgramFiles%\\Google\\Chrome\\Application\\chrome.exe" (
  start "" "%ProgramFiles%\\Google\\Chrome\\Application\\chrome.exe" --app="%APP_URL%"
  exit /b
)
if exist "%LocalAppData%\\Google\\Chrome\\Application\\chrome.exe" (
  start "" "%LocalAppData%\\Google\\Chrome\\Application\\chrome.exe" --app="%APP_URL%"
  exit /b
)
start "" "%APP_FILE%"
`;

  const runWinPythonBat = `@echo off
setlocal
cd /d "%~dp0"
where py >nul 2>nul
if %errorlevel%==0 (
  py device_auth.py
  pause
  exit /b
)
where python >nul 2>nul
if %errorlevel%==0 (
  python device_auth.py
  pause
  exit /b
)
echo Python 3 not found on PATH. Launching Windows Offline App instead...
call "%~dp0Launch-Windows-App.bat"
`;

  const combinedReadme = `LinkGuard — Combined Windows & Android Bundle
==============================================

1. WINDOWS (10 / 11):
   - Extract this ZIP folder.
   - Double-click "Launch-Windows-App.bat" to run LinkGuard in a standalone
     desktop window (Microsoft Edge / Chrome, works completely offline).
   - Or double-click "Run-Python-Windows.bat" to run the Python CLI.

2. ANDROID (Phone / Tablet):
   - Open "LinkGuard.html" directly in Chrome for Android (works offline),
     OR install the live app to your Home Screen from Chrome's menu
     ("Install app" / "Add to Home screen").
   - For Android Termux users, run: sh run-android-termux.sh

3. INCLUDED FILES:
   - LinkGuard.html          (Unified Windows + Android Offline App)
   - Launch-Windows-App.bat  (Windows standalone desktop app launcher)
   - Run-Python-Windows.bat  (Windows Python 3 terminal launcher)
   - run-android-termux.sh   (Android Termux / Linux shell launcher)
   - device_auth.py          (Python 3 cryptographic protocol & CLI)
`;

  return createZipBlob([
    { name: 'LinkGuard.html', content: htmlApp },
    { name: 'Launch-Windows-App.bat', content: launchWinBat.replace(/\n/g, '\r\n') },
    { name: 'Run-Python-Windows.bat', content: runWinPythonBat.replace(/\n/g, '\r\n') },
    { name: 'run-android-termux.sh', content: androidSh },
    { name: 'device_auth.py', content: pythonScript },
    { name: 'README-Windows-Android.txt', content: combinedReadme.replace(/\n/g, '\r\n') },
  ]);
}


