import type { Manifest, PolityCollection } from '../types/map';

const snapshotCache = new Map<number, Promise<PolityCollection>>();

export async function loadManifest(): Promise<Manifest> {
  const res = await fetch('/data/manifest.json');
  if (!res.ok) throw new Error(`Failed to load manifest: ${res.status}`);
  return res.json() as Promise<Manifest>;
}

export function loadSnapshot(year: number, file: string): Promise<PolityCollection> {
  const cached = snapshotCache.get(year);
  if (cached) return cached;

  const promise = (async () => {
    const res = await fetch(file);
    if (!res.ok) throw new Error(`Failed to load snapshot ${year}: ${res.status}`);
    const data = (await res.json()) as PolityCollection;
    // Basic sanity: filter features without geometry.
    data.features = (data.features || []).filter(
      (f) => f && f.geometry && (f.geometry as GeoJSON.Geometry).type
    );
    return data;
  })();

  snapshotCache.set(year, promise);
  return promise;
}

export function findClosestSnapshotYear(targetYear: number, availableYears: number[]): number | null {
  if (availableYears.length === 0) return null;
  let best = availableYears[0];
  let bestDist = Math.abs(targetYear - best);
  for (const y of availableYears) {
    const d = Math.abs(targetYear - y);
    if (d < bestDist || (d === bestDist && y < best)) {
      best = y;
      bestDist = d;
    }
  }
  return best;
}

export function formatYear(year: number): string {
  if (year < 0) return `${Math.abs(year)} BCE`;
  return `${year} CE`;
}

export function statusLabel(status: string): string {
  const map: Record<string, string> = {
    sovereign: 'Sovereign',
    empire: 'Empire',
    colony: 'Colony',
    vassal: 'Vassal / Protectorate',
    disputed: 'Disputed',
    unknown: 'Unknown',
  };
  return map[status] || status.charAt(0).toUpperCase() + status.slice(1);
}

export function statusTone(status: string): string {
  const map: Record<string, string> = {
    sovereign: 'bg-emerald-500/15 text-emerald-300 ring-emerald-400/30',
    empire: 'bg-amber-500/15 text-amber-300 ring-amber-400/30',
    colony: 'bg-rose-500/15 text-rose-300 ring-rose-400/30',
    vassal: 'bg-sky-500/15 text-sky-300 ring-sky-400/30',
    disputed: 'bg-fuchsia-500/15 text-fuchsia-300 ring-fuchsia-400/30',
    unknown: 'bg-slate-500/15 text-slate-300 ring-slate-400/30',
  };
  return map[status] || map.unknown;
}
