interface LegendModalProps {
  open: boolean;
  onClose: () => void;
  sourceUrl: string;
  snapshotCount: number;
}

export function LegendModal({ open, onClose, sourceUrl, snapshotCount }: LegendModalProps) {
  if (!open) return null;
  return (
    <div className="absolute inset-0 z-40 flex items-center justify-center p-4">
      <button className="absolute inset-0 bg-slate-950/60 backdrop-blur-sm" aria-label="Close modal" onClick={onClose} />
      <div className="relative z-10 w-full max-w-2xl rounded-2xl border border-white/10 bg-slate-950/95 p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-4">
          <div>
            <div className="text-[11px] uppercase tracking-[0.22em] text-amber-200/80">About this map</div>
            <h2 className="mt-1 font-serif text-2xl text-amber-50">Methodology & legend</h2>
          </div>
          <button onClick={onClose} className="rounded-lg p-2 text-slate-400 hover:bg-white/5 hover:text-white" aria-label="Close">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
              <path d="M6 6l12 12M18 6 6 18" />
            </svg>
          </button>
        </div>

        <div className="mt-5 space-y-4 text-sm leading-relaxed text-slate-300">
          <p>
            <span className="text-slate-100">TimelessMap</span> displays historical political boundaries using real GeoJSON snapshots
            from the <a className="text-amber-200 underline decoration-amber-200/40 underline-offset-2 hover:text-amber-100" href={sourceUrl} target="_blank" rel="noreferrer">aourednik/historical-basemaps</a> project
            (GPL-3.0). The app currently has <span className="text-slate-100">{snapshotCount}</span> loaded snapshots.
          </p>
          <div>
            <h3 className="text-[11px] uppercase tracking-[0.18em] text-slate-400">How to read the map</h3>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-slate-300">
              <li>Each color represents a named polity in the source snapshot. Colors are deterministically derived from names for consistency.</li>
              <li>When you pick a year between snapshots, the <span className="text-amber-200">closest available snapshot</span> is shown and clearly labeled.</li>
              <li>Borders, names, and sovereignty are simplified historical approximations; many boundaries were contested or fluid.</li>
              <li>Small enclaves, disputed regions, and short-lived changes may be missing or generalized in the source data.</li>
            </ul>
          </div>
          <div>
            <h3 className="text-[11px] uppercase tracking-[0.18em] text-slate-400">Status labels</h3>
            <div className="mt-2 flex flex-wrap gap-2">
              {[
                ['Sovereign', 'bg-emerald-500/15 text-emerald-300 ring-emerald-400/30'],
                ['Empire', 'bg-amber-500/15 text-amber-300 ring-amber-400/30'],
                ['Colony', 'bg-rose-500/15 text-rose-300 ring-rose-400/30'],
                ['Vassal', 'bg-sky-500/15 text-sky-300 ring-sky-400/30'],
                ['Disputed', 'bg-fuchsia-500/15 text-fuchsia-300 ring-fuchsia-400/30'],
              ].map(([label, cls]) => (
                <span key={label} className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] ring-1 ${cls}`}>{label}</span>
              ))}
            </div>
            <p className="mt-2 text-xs text-slate-400">Status is inferred conservatively from source metadata when available; many features default to "Sovereign" when the source does not encode a status.</p>
          </div>
          <p className="text-xs text-slate-500">
            Attribution: Historical basemap data © contributors of aourednik/historical-basemaps, used under GPL-3.0. This is an educational visualization, not a legal or diplomatic authority.
          </p>
        </div>
      </div>
    </div>
  );
}
