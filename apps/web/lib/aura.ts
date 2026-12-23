export interface AuraEvent {
  id: string;
  delta: number;
  reason: string;
  timestamp: string;
}

const AURA_KEY = 'tz_aura_points';
const AURA_LOG_KEY = 'tz_aura_history';
const AURA_EVENT = 'tz-aura-updated';
const DEFAULT_AURA = 50;

export function getAuraPoints(): number {
  if (typeof window === 'undefined') return DEFAULT_AURA;
  try {
    const raw = localStorage.getItem(AURA_KEY);
    if (raw === null) return DEFAULT_AURA;
    const parsed = Number(raw);
    return Number.isFinite(parsed) ? Math.max(0, Math.round(parsed)) : DEFAULT_AURA;
  } catch {
    return DEFAULT_AURA;
  }
}

export function getAuraHistory(): AuraEvent[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(AURA_LOG_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.slice(0, 20) : [];
  } catch {
    return [];
  }
}

export function addAuraPoints(delta: number, reason: string): number {
  if (typeof window === 'undefined') return DEFAULT_AURA;
  const current = getAuraPoints();
  const next = Math.max(0, Math.round(current + delta));
  try {
    localStorage.setItem(AURA_KEY, String(next));
    const entry: AuraEvent = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      delta,
      reason,
      timestamp: new Date().toISOString(),
    };
    const history = [entry, ...getAuraHistory()].slice(0, 20);
    localStorage.setItem(AURA_LOG_KEY, JSON.stringify(history));
    window.dispatchEvent(new CustomEvent(AURA_EVENT, { detail: { points: next, last: entry } }));
  } catch {}
  return next;
}

export function subscribeAuraUpdates(cb: (points: number, last?: AuraEvent) => void): () => void {
  if (typeof window === 'undefined') return () => {};
  const handler = (ev: Event) => {
    const detail = (ev as CustomEvent).detail;
    cb(typeof detail?.points === 'number' ? detail.points : getAuraPoints(), detail?.last);
  };
  window.addEventListener(AURA_EVENT, handler);
  return () => window.removeEventListener(AURA_EVENT, handler);
}
