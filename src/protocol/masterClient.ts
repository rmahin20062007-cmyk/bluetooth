import type { MasterStatePayload } from './deviceAuth';

export async function fetchMasterState(): Promise<MasterStatePayload | null> {
  try {
    const res = await fetch('/api/device/state', { cache: 'no-store' });
    if (!res.ok) return null;
    return (await res.json()) as MasterStatePayload;
  } catch {
    return null;
  }
}

export async function masterConnect(
  host: string,
  password: string,
  platform: 'Windows' | 'Android' | 'Web'
): Promise<MasterStatePayload | null> {
  try {
    const res = await fetch('/api/device/connect', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ host, password, platform }),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { state: MasterStatePayload };
    return data.state;
  } catch {
    return null;
  }
}

export async function masterDisconnect(): Promise<MasterStatePayload | null> {
  try {
    const res = await fetch('/api/device/disconnect', { method: 'POST' });
    if (!res.ok) return null;
    const data = (await res.json()) as { state: MasterStatePayload };
    return data.state;
  } catch {
    return null;
  }
}

export async function masterUnlock(host: string): Promise<MasterStatePayload | null> {
  try {
    const res = await fetch('/api/device/unlock', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ host }),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { state: MasterStatePayload };
    return data.state;
  } catch {
    return null;
  }
}

export async function masterInit(
  name: string,
  password: string,
  runDemo: boolean
): Promise<MasterStatePayload | null> {
  try {
    const res = await fetch('/api/device/init', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, password, runDemo }),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { state: MasterStatePayload };
    return data.state;
  } catch {
    return null;
  }
}
