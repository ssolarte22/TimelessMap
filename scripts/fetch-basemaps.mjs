#!/usr/bin/env node
/**
 * Downloads historical world boundary GeoJSON snapshots from
 * https://github.com/aourednik/historical-basemaps
 * and writes normalized copies + a manifest into public/data/.
 *
 * Usage: node scripts/fetch-basemaps.mjs
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const OUT_DIR = path.join(ROOT, 'public', 'data');

const RAW_BASE =
  'https://raw.githubusercontent.com/aourednik/historical-basemaps/master/geojson/';

// Requested snapshots. `candidates` are tried in order so we can tolerate
// small filename differences across repo revisions.
const SNAPSHOTS = [
  { year: 1815, candidates: ['world_1815.geojson'] },
  { year: 1914, candidates: ['world_1914.geojson'] },
  { year: 1938, candidates: ['world_1938.geojson', 'world_1930.geojson'] },
  { year: 1945, candidates: ['world_1945.geojson'] },
  { year: 2010, candidates: ['world_2010.geojson', 'world_1994.geojson'] },
];

function slugify(name) {
  return String(name || 'unknown')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64) || 'unknown';
}

function hashColor(name) {
  // Deterministic pleasant HSL color from a name string.
  let h = 0;
  const s = String(name || 'x');
  for (let i = 0; i < s.length; i++) {
    h = (h * 31 + s.charCodeAt(i)) >>> 0;
  }
  const hue = h % 360;
  const sat = 38 + (h % 18); // 38-55
  const light = 38 + ((h >>> 8) % 14); // 38-51
  return hslToHex(hue, sat, light);
}

function hslToHex(h, s, l) {
  s /= 100;
  l /= 100;
  const k = (n) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  const toHex = (x) => Math.round(x * 255).toString(16).padStart(2, '0');
  return `#${toHex(f(0))}${toHex(f(8))}${toHex(f(4))}`;
}

function pickName(props) {
  return (
    props.NAME ||
    props.name ||
    props.SUBJECTO ||
    props.SUBJECT ||
    props.ABBREVNAME ||
    props.NAME_EN ||
    'Unknown'
  );
}

function normalizeStatus(raw) {
  const s = String(raw || '').toLowerCase();
  if (!s) return 'sovereign';
  if (s.includes('colony') || s.includes('dependency') || s.includes('possess')) return 'colony';
  if (s.includes('empire')) return 'empire';
  if (s.includes('vassal') || s.includes('protectorate') || s.includes('tribut')) return 'vassal';
  if (s.includes('disput') || s.includes('unclaimed')) return 'disputed';
  if (s.includes('sov') || s.includes('indep') || s.includes('state') || s.includes('country')) return 'sovereign';
  return 'sovereign';
}

function normalizeFeature(feature, index, year) {
  const props = feature.properties || {};
  const name = pickName(props);
  const idBase = slugify(name);
  // ensure uniqueness within a snapshot by suffixing index when needed
  const id = `${idBase}-${year}-${index}`;
  const status = normalizeStatus(props.SUBJECTO || props.TYPE || props.STATUS || props.status);
  const description =
    props.NOTE || props.note || props.REMARKS || props.description || undefined;

  return {
    type: 'Feature',
    // preserve geometry as-is
    geometry: feature.geometry ?? null,
    properties: {
      id,
      name,
      start_year: year,
      end_year: year,
      status,
      color: hashColor(name),
      description: typeof description === 'string' && description.trim() ? description.trim() : undefined,
      source_subject: props.SUBJECTO || undefined,
      source_partof: props.PARTOF || props.partof || undefined,
      abbrev: props.ABBREVNAME || props.abbrev || undefined,
    },
  };
}

async function fetchJson(url) {
  const res = await fetch(url, {
    headers: { 'User-Agent': 'TimelessMap-fetch-script' },
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} for ${url}`);
  }
  return res.json();
}

async function downloadSnapshot(spec) {
  let lastErr;
  for (const filename of spec.candidates) {
    const url = RAW_BASE + filename;
    try {
      console.log(`Fetching ${url} ...`);
      const data = await fetchJson(url);
      if (!data || data.type !== 'FeatureCollection' || !Array.isArray(data.features)) {
        throw new Error('Not a FeatureCollection');
      }
      const features = data.features
        .filter((f) => f && f.geometry && f.geometry.type)
        .map((f, i) => normalizeFeature(f, i, spec.year));
      const out = {
        type: 'FeatureCollection',
        metadata: {
          year: spec.year,
          source: 'aourednik/historical-basemaps',
          source_file: filename,
          source_url: url,
          license: 'GPL-3.0 (source repository)',
          feature_count: features.length,
          downloaded_at: new Date().toISOString(),
        },
        features,
      };
      const outName = `world_${spec.year}.geojson`;
      const outPath = path.join(OUT_DIR, outName);
      await fs.writeFile(outPath, JSON.stringify(out));
      console.log(`  -> wrote ${outName} (${features.length} features)`);
      return {
        year: spec.year,
        file: `/data/${outName}`,
        source_file: filename,
        feature_count: features.length,
      };
    } catch (err) {
      lastErr = err;
      console.warn(`  ! failed ${filename}: ${err.message}`);
    }
  }
  throw lastErr || new Error(`No candidate succeeded for ${spec.year}`);
}

async function main() {
  await fs.mkdir(OUT_DIR, { recursive: true });

  // Try to list the geojson folder via GitHub API to help debug missing files.
  try {
    const listing = await fetchJson(
      'https://api.github.com/repos/aourednik/historical-basemaps/contents/geojson'
    );
    if (Array.isArray(listing)) {
      const names = listing.map((x) => x.name).filter(Boolean).sort();
      console.log('Available geojson files in repo:', names.join(', '));
      // If a requested year is missing, try to pick the closest available file containing the year.
      for (const spec of SNAPSHOTS) {
        const hasMatch = spec.candidates.some((c) => names.includes(c));
        if (!hasMatch) {
          const byYear = names.find((n) => n.includes(String(spec.year)));
          if (byYear) spec.candidates.unshift(byYear);
          // special-case 2010: prefer world_2010, else world_2000, else world_1994
          if (spec.year === 2010) {
            for (const alt of ['world_2010.geojson', 'world_2000.geojson', 'world_1994.geojson']) {
              if (names.includes(alt) && !spec.candidates.includes(alt)) spec.candidates.push(alt);
            }
          }
          if (spec.year === 1938) {
            for (const alt of ['world_1938.geojson', 'world_1930.geojson', 'world_1920.geojson']) {
              if (names.includes(alt) && !spec.candidates.includes(alt)) spec.candidates.push(alt);
            }
          }
        }
      }
    }
  } catch (err) {
    console.warn('Could not list repo contents (continuing with defaults):', err.message);
  }

  const manifest = {
    name: 'TimelessMap basemaps',
    source: 'https://github.com/aourednik/historical-basemaps',
    attribution:
      'Historical basemap data from aourednik/historical-basemaps (GPL-3.0).',
    generated_at: new Date().toISOString(),
    snapshots: [],
  };

  const errors = [];
  for (const spec of SNAPSHOTS) {
    try {
      const entry = await downloadSnapshot(spec);
      manifest.snapshots.push(entry);
    } catch (err) {
      console.error(`FAILED to download snapshot for ${spec.year}: ${err.message}`);
      errors.push({ year: spec.year, error: err.message });
    }
  }

  manifest.snapshots.sort((a, b) => a.year - b.year);
  manifest.errors = errors;

  const manifestPath = path.join(OUT_DIR, 'manifest.json');
  await fs.writeFile(manifestPath, JSON.stringify(manifest, null, 2));
  console.log(`\nWrote manifest with ${manifest.snapshots.length} snapshots -> ${manifestPath}`);
  if (errors.length) {
    console.log('Some snapshots failed:', errors);
    process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
