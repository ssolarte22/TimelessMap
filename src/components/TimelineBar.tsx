import { useEffect, useMemo, useState } from 'react';
import type { ManifestSnapshot } from '../types/map';
import { formatYear } from '../lib/dataLoader';

interface TimelineBarProps {
  year: number;
  minYear: number;
  maxYear: number;
  snapshots: ManifestSnapshot[];
  activeSnapshotYear: number | null;
  isApproximate: boolean;
  onYearChange: (year: number) => void;
}

export function TimelineBar({
  year,
  minYear,
  maxYear,
  snapshots,
  activeSnapshotYear,
  isApproximate,
  onYearChange,
}: TimelineBarProps) {
  const [draft, setDraft] = useState(String(year));

  useEffect(() => {
    setDraft(String(year));
  }, [year]);

  const marks = useMemo(() => snapshots.map((s) => s.year).sort((a, b) => a - b), [snapshots]);

  function commitDraft() {
    const parsed = Number.parseInt(draft, 10);
    if (Number.isNaN(parsed)) {
      setDraft(String(year));
      return;
    }
    const clamped = Math.max(minYear, Math.min(maxYear, parsed));
    onYearChange(clamped);
  }

  return (
    <div className="pointer-events-auto rounded-2xl border border-white/10 bg-slate-950/80 px-4 py-3 shadow-2xl backdrop-blur-md">
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div>
              <div className="text-[11px] uppercase tracking-[0.22em] text-slate-400">Timeline</div>
              <div className="mt-0.5 flex items-baseline gap-2">
                <span className="font-serif text-2xl text-amber-100">{formatYear(year)}</span>
                {activeSnapshotYear !== null && (
                  <span
                    className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-medium ring-1 ${
                      isApproximate
                        ? 'bg-amber-500/10 text-amber-200 ring-amber-400/30'
                        : 'bg-emerald-500/10 text-emerald-200 ring-emerald-400/30'
                    }`}
                  >
                    {isApproximate
                      ? `Showing ${activeSnapshotYear} snapshot`
                      : `Exact snapshot: ${activeSnapshotYear}`}
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <label className="text-xs text-slate-400" htmlFor="year-input">
              Jump to year
            </label>
            <input
              id="year-input"
              type="number"
              min={minYear}
              max={maxYear}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onBlur={commitDraft}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  commitDraft();
                  (e.target as HTMLInputElement).blur();
                }
              }}
              className="w-28 rounded-lg border border-white/10 bg-slate-900/80 px-3 py-1.5 text-sm text-slate-100 outline-none ring-amber-300/40 focus:ring-2"
            />
          </div>
        </div>

        <div className="px-1">
          <input
            type="range"
            min={minYear}
            max={maxYear}
            value={year}
            onChange={(e) => onYearChange(Number(e.target.value))}
            className="timeline-range w-full"
            aria-label="Year slider"
          />
          <div className="mt-1 flex justify-between text-[10px] text-slate-500">
            <span>{formatYear(minYear)}</span>
            <span>{formatYear(maxYear)}</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="mr-1 text-[10px] uppercase tracking-[0.18em] text-slate-500">Landmarks</span>
          {marks.map((m) => {
            const active = m === activeSnapshotYear;
            return (
              <button
                key={m}
                onClick={() => onYearChange(m)}
                className={`rounded-full px-3 py-1 text-xs transition ${
                  active
                    ? 'bg-amber-300/20 text-amber-100 ring-1 ring-amber-300/50'
                    : 'bg-white/5 text-slate-300 ring-1 ring-white/10 hover:bg-white/10 hover:text-white'
                }`}
              >
                {m}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
