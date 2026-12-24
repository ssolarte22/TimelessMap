import { useEffect, useMemo, useState } from 'react';
import './index.css';
import { GlobeMap } from './components/GlobeMap';
import { TimelineBar } from './components/TimelineBar';
import { EntityDrawer } from './components/EntityDrawer';
import { SearchBar } from './components/SearchBar';
import { LegendModal } from './components/LegendModal';
import { findClosestSnapshotYear, loadManifest, loadSnapshot } from './lib/dataLoader';
import type { Manifest, PolityCollection, PolityFeature, ProjectionMode } from './types/map';

const MIN_YEAR = 1815;
const MAX_YEAR = 2010;
const DEFAULT_YEAR = 1914;

export default function App() {
  const [manifest, setManifest] = useState<Manifest | null>(null);
  const [manifestError, setManifestError] = useState<string | null>(null);
  const [collection, setCollection] = useState<PolityCollection | null>(null);
  const [loadingMap, setLoadingMap] = useState(false);
  const [mapError, setMapError] = useState<string | null>(null);

  const [year, setYear] = useState(DEFAULT_YEAR);
  const [projectionMode, setProjectionMode] = useState<ProjectionMode>('globe');
  const [selected, setSelected] = useState<PolityFeature | null>(null);
  const [focusFeature, setFocusFeature] = useState<PolityFeature | null>(null);
  const [legendOpen, setLegendOpen] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const m = await loadManifest();
        if (cancelled) return;
        setManifest(m);
        // If default year isn't present, snap to closest.
        const years = m.snapshots.map((s) => s.year);
        const closest = findClosestSnapshotYear(DEFAULT_YEAR, years);
        if (closest !== null) setYear(closest);
      } catch (err) {
        if (cancelled) return;
        setManifestError(err instanceof Error ? err.message : 'Failed to load manifest');
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const availableYears = useMemo(() => manifest?.snapshots.map((s) => s.year).sort((a, b) => a - b) ?? [], [manifest]);

  const activeSnapshot = useMemo(() => {
    if (!manifest || availableYears.length === 0) return null;
    const closestYear = findClosestSnapshotYear(year, availableYears);
    if (closestYear === null) return null;
    return manifest.snapshots.find((s) => s.year === closestYear) ?? null;
  }, [manifest, availableYears, year]);

  const isApproximate = activeSnapshot ? activeSnapshot.year !== year : false;

  useEffect(() => {
    if (!activeSnapshot) return;
    let cancelled = false;
    setLoadingMap(true);
    setMapError(null);
    (async () => {
      try {
        const data = await loadSnapshot(activeSnapshot.year, activeSnapshot.file);
        if (cancelled) return;
        setCollection(data);
        // Clear selection if it no longer exists in the new snapshot.
        setSelected((prev) => {
          if (!prev) return null;
          const stillThere = data.features.find((f) => f.properties.id === prev.properties.id);
          return stillThere ?? null;
        });
      } catch (err) {
        if (cancelled) return;
        setMapError(err instanceof Error ? err.message : 'Failed to load map snapshot');
        setCollection(null);
      } finally {
        if (!cancelled) setLoadingMap(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [activeSnapshot?.year, activeSnapshot?.file]);

  function handleSelect(feature: PolityFeature | null) {
    setSelected(feature);
    if (feature) setFocusFeature(feature);
  }

  function handleSearchSelect(feature: PolityFeature) {
    setSelected(feature);
    setFocusFeature(feature);
  }

  const featureCount = collection?.features.length ?? 0;

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#0a1220] text-slate-100">
      {/* Map */}
      <div className="absolute inset-0">
        <GlobeMap
          collection={collection}
          projectionMode={projectionMode}
          selectedId={selected?.properties.id ?? null}
          onSelect={handleSelect}
          focusFeature={focusFeature}
        />
      </div>

      {/* Top bar */}
      <header className="pointer-events-none absolute left-0 right-0 top-0 z-20 flex items-start justify-between gap-4 p-4 sm:p-5">
        <div className="pointer-events-auto max-w-xl rounded-2xl border border-white/10 bg-slate-950/65 p-4 shadow-xl backdrop-blur-md">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-300/15 ring-1 ring-amber-200/30">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" className="text-amber-200">
                <circle cx="12" cy="12" r="8" stroke="currentColor" strokeWidth="1.5" />
                <path d="M3.5 12h17M12 4c2.5 2.2 4 4.9 4 8s-1.5 5.8-4 8c-2.5-2.2-4-4.9-4-8s1.5-5.8 4-8Z" stroke="currentColor" strokeWidth="1.2" />
              </svg>
            </div>
            <div>
              <p className="text-[10px] uppercase tracking-[0.28em] text-amber-200/80">Historical atlas</p>
              <h1 className="font-serif text-2xl tracking-tight text-amber-50 sm:text-3xl">
                Timeless<span className="text-amber-200">Map</span>
              </h1>
            </div>
          </div>
          <p className="mt-2 max-w-lg text-xs leading-relaxed text-slate-300/90">
            Explore how the world's political borders shifted across modern history. Rotate the globe, pick a year, and click any territory.
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-2 text-[11px] text-slate-400">
            <span className="rounded-full bg-white/5 px-2 py-0.5 ring-1 ring-white/10">
              {featureCount ? `${featureCount} polities in view` : 'Loading snapshots…'}
            </span>
            {activeSnapshot && (
              <span className="rounded-full bg-white/5 px-2 py-0.5 ring-1 ring-white/10">
                Source: {activeSnapshot.source_file}
              </span>
            )}
          </div>
        </div>

        <div className="pointer-events-auto flex w-full max-w-md flex-col items-end gap-3">
          <div className="flex items-center gap-2">
            <div className="flex rounded-xl border border-white/10 bg-slate-950/70 p-1 backdrop-blur">
              <button
                onClick={() => setProjectionMode('globe')}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                  projectionMode === 'globe'
                    ? 'bg-amber-300/20 text-amber-100'
                    : 'text-slate-300 hover:bg-white/5 hover:text-white'
                }`}
                aria-pressed={projectionMode === 'globe'}
              >
                Globe
              </button>
              <button
                onClick={() => setProjectionMode('flat')}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                  projectionMode === 'flat'
                    ? 'bg-amber-300/20 text-amber-100'
                    : 'text-slate-300 hover:bg-white/5 hover:text-white'
                }`}
                aria-pressed={projectionMode === 'flat'}
              >
                Flat map
              </button>
            </div>
            <button
              onClick={() => setLegendOpen(true)}
              className="rounded-xl border border-white/10 bg-slate-950/70 px-3 py-2 text-xs text-slate-200 backdrop-blur hover:bg-white/5"
            >
              Methodology
            </button>
          </div>
          <SearchBar features={collection?.features ?? []} onSelect={handleSearchSelect} />
        </div>
      </header>

      {/* Drawer */}
      <EntityDrawer
        feature={selected}
        snapshotYear={activeSnapshot?.year ?? null}
        onClose={() => setSelected(null)}
      />

      {/* Bottom timeline */}
      <div className="pointer-events-none absolute bottom-0 left-0 right-0 z-20 p-4 sm:p-5">
        <div className="mx-auto max-w-5xl">
          <TimelineBar
            year={year}
            minYear={MIN_YEAR}
            maxYear={MAX_YEAR}
            snapshots={manifest?.snapshots ?? []}
            activeSnapshotYear={activeSnapshot?.year ?? null}
            isApproximate={isApproximate}
            onYearChange={setYear}
          />
        </div>
      </div>

      {/* Status overlays */}
      {(manifestError || mapError) && (
        <div className="absolute left-1/2 top-1/2 z-30 w-[min(90vw,28rem)] -translate-x-1/2 -translate-y-1/2 rounded-xl border border-rose-400/30 bg-rose-950/80 p-4 text-sm text-rose-100 shadow-2xl backdrop-blur">
          <p className="font-medium">Could not load map data</p>
          <p className="mt-1 text-rose-200/90">{manifestError || mapError}</p>
          <p className="mt-2 text-xs text-rose-200/70">
            If you haven't run the data script yet, run <code className="rounded bg-black/20 px-1">node scripts/fetch-basemaps.mjs</code> and reload.
          </p>
        </div>
      )}

      {loadingMap && !mapError && (
        <div className="pointer-events-none absolute bottom-28 left-1/2 z-20 -translate-x-1/2 rounded-full bg-slate-950/70 px-3 py-1.5 text-xs text-slate-300 ring-1 ring-white/10 backdrop-blur">
          Loading snapshot…
        </div>
      )}

      <LegendModal
        open={legendOpen}
        onClose={() => setLegendOpen(false)}
        sourceUrl={manifest?.source || 'https://github.com/aourednik/historical-basemaps'}
        snapshotCount={manifest?.snapshots.length ?? 0}
      />

      {/* Decorative vignette */}
      <div className="pointer-events-none absolute inset-0 z-10 bg-[radial-gradient(ellipse_at_center,transparent_40%,rgba(2,6,14,0.45)_100%)]" />
    </div>
  );
}
