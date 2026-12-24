import { useEffect, useMemo, useRef, useState } from 'react';
import type { PolityFeature } from '../types/map';

interface SearchBarProps {
  features: PolityFeature[];
  onSelect: (feature: PolityFeature) => void;
}

export function SearchBar({ features, onSelect }: SearchBarProps) {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const rootRef = useRef<HTMLDivElement | null>(null);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    const scored = features
      .map((f) => {
        const name = f.properties.name || '';
        const lower = name.toLowerCase();
        let score = -1;
        if (lower === q) score = 100;
        else if (lower.startsWith(q)) score = 80;
        else if (lower.includes(q)) score = 50;
        // small bonus for shorter names (more specific)
        if (score >= 0) score += Math.max(0, 20 - Math.min(20, name.length / 4));
        return { f, score, name };
      })
      .filter((x) => x.score >= 0)
      .sort((a, b) => b.score - a.score || a.name.localeCompare(b.name));
    // Deduplicate by name (snapshots can contain same-named fragments)
    const seen = new Set<string>();
    const out: PolityFeature[] = [];
    for (const item of scored) {
      const key = item.name.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(item.f);
      if (out.length >= 8) break;
    }
    return out;
  }, [features, query]);

  useEffect(() => {
    setActiveIndex(0);
  }, [results.length, query]);

  useEffect(() => {
    function onDocDown(e: MouseEvent) {
      if (!rootRef.current) return;
      if (!rootRef.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener('mousedown', onDocDown);
    return () => document.removeEventListener('mousedown', onDocDown);
  }, []);

  function pick(f: PolityFeature) {
    onSelect(f);
    setQuery(f.properties.name);
    setOpen(false);
  }

  return (
    <div ref={rootRef} className="relative w-full max-w-sm">
      <div className="relative">
        <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
            <circle cx="11" cy="11" r="7" />
            <path d="M20 20l-3.5-3.5" />
          </svg>
        </span>
        <input
          type="text"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown') {
              e.preventDefault();
              setActiveIndex((i) => Math.min(i + 1, Math.max(0, results.length - 1)));
            } else if (e.key === 'ArrowUp') {
              e.preventDefault();
              setActiveIndex((i) => Math.max(i - 1, 0));
            } else if (e.key === 'Enter') {
              if (results[activeIndex]) {
                e.preventDefault();
                pick(results[activeIndex]);
              }
            } else if (e.key === 'Escape') {
              setOpen(false);
            }
          }}
          placeholder="Search a polity in this year..."
          className="w-full rounded-xl border border-white/10 bg-slate-950/70 py-2.5 pl-9 pr-3 text-sm text-slate-100 placeholder:text-slate-500 outline-none ring-amber-300/40 backdrop-blur focus:ring-2"
          aria-label="Search polities"
        />
      </div>

      {open && query.trim() && (
        <div className="absolute z-30 mt-2 w-full overflow-hidden rounded-xl border border-white/10 bg-slate-950/95 shadow-2xl backdrop-blur">
          {results.length === 0 ? (
            <div className="px-3 py-2.5 text-sm text-slate-400">No matching polity in this snapshot.</div>
          ) : (
            <ul className="max-h-72 overflow-auto py-1">
              {results.map((f, i) => (
                <li key={f.properties.id}>
                  <button
                    className={`flex w-full items-center gap-2 px-3 py-2 text-left text-sm ${
                      i === activeIndex ? 'bg-amber-300/10 text-amber-50' : 'text-slate-200 hover:bg-white/5'
                    }`}
                    onMouseEnter={() => setActiveIndex(i)}
                    onMouseDown={(e) => {
                      e.preventDefault();
                      pick(f);
                    }}
                  >
                    <span
                      className="inline-block h-2.5 w-2.5 rounded-sm ring-1 ring-white/20"
                      style={{ backgroundColor: f.properties.color }}
                    />
                    <span className="truncate">{f.properties.name}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
