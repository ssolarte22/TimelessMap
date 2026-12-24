import type { PolityFeature } from '../types/map';
import { formatYear, statusLabel, statusTone } from '../lib/dataLoader';

interface EntityDrawerProps {
  feature: PolityFeature | null;
  snapshotYear: number | null;
  onClose: () => void;
}

export function EntityDrawer({ feature, snapshotYear, onClose }: EntityDrawerProps) {
  const open = !!feature;
  const p = feature?.properties;

  return (
    <aside
      className={`pointer-events-auto absolute right-0 top-0 z-20 flex h-full w-full max-w-md flex-col border-l border-white/10 bg-slate-950/88 shadow-2xl backdrop-blur-md transition-transform duration-300 ${
        open ? 'translate-x-0' : 'translate-x-full'
      }`}
      aria-hidden={!open}
    >
      <div className="flex items-start justify-between gap-4 border-b border-white/10 px-5 py-4">
        <div className="min-w-0">
          <div className="text-[11px] uppercase tracking-[0.22em] text-slate-400">Territory</div>
          <h2 className="mt-1 font-serif text-2xl leading-tight text-amber-50">
            {p?.name || 'No selection'}
          </h2>
          {p && (
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-medium ring-1 ${statusTone(p.status)}`}>
                {statusLabel(p.status)}
              </span>
              {snapshotYear !== null && (
                <span className="inline-flex items-center rounded-full bg-white/5 px-2.5 py-0.5 text-[11px] text-slate-300 ring-1 ring-white/10">
                  Snapshot {formatYear(snapshotYear)}
                </span>
              )}
            </div>
          )}
        </div>
        <button
          onClick={onClose}
          className="rounded-lg p-2 text-slate-400 hover:bg-white/5 hover:text-white"
          aria-label="Close panel"
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
            <path d="M6 6l12 12M18 6 6 18" />
          </svg>
        </button>
      </div>

      <div className="flex-1 overflow-y-auto px-5 py-5">
        {p ? (
          <div className="space-y-5">
            <div className="flex items-center gap-3">
              <span
                className="inline-block h-4 w-4 rounded-sm ring-1 ring-white/20"
                style={{ backgroundColor: p.color }}
              />
              <span className="text-xs text-slate-400">Map color (consistent across snapshots by name)</span>
            </div>

            <dl className="grid grid-cols-2 gap-3 text-sm">
              <div className="rounded-lg bg-white/[0.03] p-3 ring-1 ring-white/5">
                <dt className="text-[11px] uppercase tracking-[0.14em] text-slate-500">Snapshot year</dt>
                <dd className="mt-1 text-slate-100">{snapshotYear !== null ? formatYear(snapshotYear) : '—'}</dd>
              </div>
              <div className="rounded-lg bg-white/[0.03] p-3 ring-1 ring-white/5">
                <dt className="text-[11px] uppercase tracking-[0.14em] text-slate-500">Status</dt>
                <dd className="mt-1 text-slate-100">{statusLabel(p.status)}</dd>
              </div>
              {p.abbrev && (
                <div className="rounded-lg bg-white/[0.03] p-3 ring-1 ring-white/5">
                  <dt className="text-[11px] uppercase tracking-[0.14em] text-slate-500">Abbreviation</dt>
                  <dd className="mt-1 text-slate-100">{p.abbrev}</dd>
                </div>
              )}
              {p.source_partof && (
                <div className="rounded-lg bg-white/[0.03] p-3 ring-1 ring-white/5">
                  <dt className="text-[11px] uppercase tracking-[0.14em] text-slate-500">Part of</dt>
                  <dd className="mt-1 text-slate-100">{p.source_partof}</dd>
                </div>
              )}
            </dl>

            {p.description ? (
              <div>
                <h3 className="text-[11px] uppercase tracking-[0.18em] text-slate-400">Historical note</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-300">{p.description}</p>
              </div>
            ) : (
              <div className="rounded-lg border border-dashed border-white/10 p-4 text-sm text-slate-400">
                <p className="font-medium text-slate-300">No narrative note for this feature.</p>
                <p className="mt-1 leading-relaxed">
                  This entry comes from the historical-basemaps snapshot for {snapshotYear ?? 'the selected year'}.
                  Boundaries and sovereignty are approximate and may be contested.
                </p>
              </div>
            )}

            <div className="border-t border-white/10 pt-4 text-[11px] leading-relaxed text-slate-500">
              <p>
                Source: <span className="text-slate-400">aourednik/historical-basemaps</span> (GeoJSON snapshot). 
                Names and borders reflect the source dataset's conventions for the selected year.
              </p>
            </div>
          </div>
        ) : (
          <div className="flex h-full items-center justify-center text-center text-sm text-slate-400">
            <p>Click a territory on the map to inspect it.</p>
          </div>
        )}
      </div>
    </aside>
  );
}
