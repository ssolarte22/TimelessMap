import { useEffect, useMemo, useRef, useState } from 'react';
import * as d3 from 'd3-geo';
import type { GeoPermissibleObjects, GeoProjection } from 'd3-geo';
import type { PolityCollection, PolityFeature, ProjectionMode } from '../types/map';

interface GlobeMapProps {
  collection: PolityCollection | null;
  projectionMode: ProjectionMode;
  selectedId: string | null;
  onSelect: (feature: PolityFeature | null) => void;
  focusFeature: PolityFeature | null;
}

interface RenderState {
  rotation: [number, number, number];
  scale: number;
}

const GLOBE_SCALE_FACTOR = 0.42;
const FLAT_SCALE_FACTOR = 0.16;
const MIN_SCALE = 0.5;
const MAX_SCALE = 8;

function featureId(f: PolityFeature): string {
  return f.properties.id;
}

function clamp(n: number, min: number, max: number) {
  return Math.max(min, Math.min(max, n));
}


export function GlobeMap({
  collection,
  projectionMode,
  selectedId,
  onSelect,
  focusFeature,
}: GlobeMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [size, setSize] = useState({ width: 800, height: 600 });
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [tooltip, setTooltip] = useState<{ x: number; y: number; name: string } | null>(null);

  const renderState = useRef<RenderState>({
    rotation: [0, -20, 0],
    scale: 1,
  });
  const dragState = useRef<{
    active: boolean;
    startX: number;
    startY: number;
    startRotation: [number, number, number];
    moved: boolean;
  } | null>(null);
  const animRef = useRef<number | null>(null);

  // Refs to avoid stale closures inside animation/draw callbacks.
  const sizeRef = useRef(size);
  sizeRef.current = size;
  const modeRef = useRef(projectionMode);
  modeRef.current = projectionMode;
  const featuresRef = useRef<PolityFeature[]>([]);
  const selectedIdRef = useRef<string | null>(selectedId);
  selectedIdRef.current = selectedId;
  const hoveredIdRef = useRef<string | null>(hoveredId);
  hoveredIdRef.current = hoveredId;

  // Observe size
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const ro = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const { width, height } = entry.contentRect;
      setSize({ width: Math.max(200, width), height: Math.max(200, height) });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const features = useMemo(() => collection?.features ?? [], [collection]);
  featuresRef.current = features;

  const projection = useMemo(() => {
    const { width, height } = size;
    const base = Math.min(width, height);
    if (projectionMode === 'globe') {
      return d3
        .geoOrthographic()
        .scale(base * GLOBE_SCALE_FACTOR * renderState.current.scale)
        .translate([width / 2, height / 2])
        .rotate(renderState.current.rotation)
        .clipAngle(90)
        .precision(0.5);
    }
    return d3
      .geoNaturalEarth1()
      .scale(base * FLAT_SCALE_FACTOR * renderState.current.scale)
      .translate([width / 2, height / 2])
      .precision(0.5);
  }, [projectionMode, size]);

  // Keep projection in sync with mutable render state for drawing.
  function applyRenderState(proj: GeoProjection, mode: ProjectionMode, sz: { width: number; height: number }) {
    const { width, height } = sz;
    const base = Math.min(width, height);
    if (mode === 'globe') {
      proj
        .scale(base * GLOBE_SCALE_FACTOR * renderState.current.scale)
        .translate([width / 2, height / 2])
        .rotate(renderState.current.rotation)
        .clipAngle(90);
    } else {
      const p = proj as d3.GeoProjection;
      p.scale(base * FLAT_SCALE_FACTOR * renderState.current.scale).translate([width / 2, height / 2]);
      if ('rotate' in p && typeof (p as unknown as { rotate?: unknown }).rotate === 'function') {
        (p as unknown as { rotate: (r: [number, number, number]) => void }).rotate([0, 0, 0]);
      }
    }
  }

  function makeProjection(mode: ProjectionMode, sz: { width: number; height: number }) {
    const { width, height } = sz;
    const base = Math.min(width, height);
    if (mode === 'globe') {
      return d3
        .geoOrthographic()
        .scale(base * GLOBE_SCALE_FACTOR * renderState.current.scale)
        .translate([width / 2, height / 2])
        .rotate(renderState.current.rotation)
        .clipAngle(90)
        .precision(0.5);
    }
    return d3
      .geoNaturalEarth1()
      .scale(base * FLAT_SCALE_FACTOR * renderState.current.scale)
      .translate([width / 2, height / 2])
      .precision(0.5);
  }

  function draw() {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const sz = sizeRef.current;
    const mode = modeRef.current;
    const feats = featuresRef.current;
    const selId = selectedIdRef.current;
    const hovId = hoveredIdRef.current;
    const { width, height } = sz;
    const dpr = window.devicePixelRatio || 1;
    const pixelW = Math.floor(width * dpr);
    const pixelH = Math.floor(height * dpr);
    if (canvas.width !== pixelW || canvas.height !== pixelH) {
      canvas.width = pixelW;
      canvas.height = pixelH;
    }
    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);

    // Background
    const bg = ctx.createLinearGradient(0, 0, 0, height);
    bg.addColorStop(0, '#0a1220');
    bg.addColorStop(1, '#0b1626');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, width, height);

    const proj = makeProjection(mode, sz);
    applyRenderState(proj, mode, sz);
    const path = d3.geoPath(proj, ctx);
    const graticule = d3.geoGraticule().step([20, 20])();

    // Ocean / sphere
    ctx.beginPath();
    path({ type: 'Sphere' } as unknown as GeoPermissibleObjects);
    ctx.fillStyle = mode === 'globe' ? '#10243a' : '#0f2033';
    ctx.fill();
    ctx.strokeStyle = '#2a4a6a';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // Graticule
    ctx.beginPath();
    path(graticule as unknown as GeoPermissibleObjects);
    ctx.strokeStyle = 'rgba(120, 160, 200, 0.12)';
    ctx.lineWidth = 0.7;
    ctx.stroke();

    // Features
    for (const feature of feats) {
      if (!feature.geometry) continue;
      try {
        ctx.beginPath();
        path(feature as unknown as GeoPermissibleObjects);
        const isSelected = selId === featureId(feature);
        const isHovered = hovId === featureId(feature);
        const baseColor = feature.properties.color || '#5a6b7c';
        ctx.fillStyle = isSelected
          ? lighten(baseColor, 0.18)
          : isHovered
            ? lighten(baseColor, 0.1)
            : baseColor;
        ctx.globalAlpha = isSelected ? 0.95 : isHovered ? 0.9 : 0.78;
        ctx.fill();
        ctx.globalAlpha = 1;
        ctx.strokeStyle = isSelected ? '#f6e7b2' : isHovered ? '#d7e7f7' : 'rgba(10,18,28,0.9)';
        ctx.lineWidth = isSelected ? 1.4 : isHovered ? 1 : 0.4;
        ctx.stroke();
      } catch {
        // Skip malformed geometries without crashing the whole render.
      }
    }

    // Outer glow for globe
    if (mode === 'globe') {
      const cx = width / 2;
      const cy = height / 2;
      const r = proj.scale();
      const grad = ctx.createRadialGradient(cx - r * 0.3, cy - r * 0.3, r * 0.2, cx, cy, r);
      grad.addColorStop(0, 'rgba(255,255,255,0.06)');
      grad.addColorStop(0.7, 'rgba(255,255,255,0.0)');
      grad.addColorStop(1, 'rgba(0,0,0,0.25)');
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fillStyle = grad;
      ctx.fill();
    }

    ctx.restore();
  }

  // Redraw on changes.
  useEffect(() => {
    // cancel any pending frame and draw synchronously for crispness
    if (animRef.current) cancelAnimationFrame(animRef.current);
    animRef.current = requestAnimationFrame(() => {
      draw();
      animRef.current = null;
    });
    return () => {
      if (animRef.current) cancelAnimationFrame(animRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [features, projection, projectionMode, selectedId, hoveredId, size]);

  // Focus on a feature (smooth rotate/zoom).
  useEffect(() => {
    if (!focusFeature) return;
    const mode = modeRef.current;
    const sz = sizeRef.current;
    const proj = makeProjection(mode, sz);
    applyRenderState(proj, mode, sz);
    let centroid: [number, number] | null = null;
    try {
      centroid = d3.geoCentroid(focusFeature as unknown as GeoPermissibleObjects) as [number, number];
      if (!centroid || !Number.isFinite(centroid[0]) || !Number.isFinite(centroid[1])) centroid = null;
    } catch {
      centroid = null;
    }
    if (!centroid) return;

    if (mode === 'globe') {
      const start = [...renderState.current.rotation] as [number, number, number];
      const end: [number, number, number] = [-centroid[0], -centroid[1], 0];
      let deltaLon = end[0] - start[0];
      if (deltaLon > 180) deltaLon -= 360;
      if (deltaLon < -180) deltaLon += 360;
      const target: [number, number, number] = [start[0] + deltaLon, end[1], 0];
      const startScale = renderState.current.scale;
      const targetScale = Math.max(startScale, 1.25);
      animate(750, (t) => {
        const e = easeInOutCubic(t);
        renderState.current.rotation = [
          start[0] + (target[0] - start[0]) * e,
          start[1] + (target[1] - start[1]) * e,
          0,
        ];
        renderState.current.scale = startScale + (targetScale - startScale) * e;
        draw();
      });
    } else {
      // Flat mode: center by translating via zoom/pan isn't implemented; do a gentle zoom.
      const startScale = renderState.current.scale;
      const targetScale = Math.max(startScale, 1.6);
      animate(500, (t) => {
        const e = easeInOutCubic(t);
        renderState.current.scale = startScale + (targetScale - startScale) * e;
        draw();
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusFeature, projectionMode]);

  // When switching projection modes, reset scale/rotation gently.
  useEffect(() => {
    const startScale = renderState.current.scale;
    const targetScale = 1;
    const startRot = [...renderState.current.rotation] as [number, number, number];
    const targetRot: [number, number, number] = projectionMode === 'globe' ? [0, -20, 0] : [0, 0, 0];
    animate(600, (t) => {
      const e = easeInOutCubic(t);
      renderState.current.scale = startScale + (targetScale - startScale) * e;
      renderState.current.rotation = [
        startRot[0] + (targetRot[0] - startRot[0]) * e,
        startRot[1] + (targetRot[1] - startRot[1]) * e,
        0,
      ];
      draw();
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectionMode]);

  function animate(duration: number, step: (t: number) => void) {
    const start = performance.now();
    const tick = (now: number) => {
      const t = clamp((now - start) / duration, 0, 1);
      step(t);
      if (t < 1) {
        animRef.current = requestAnimationFrame(tick);
      }
    };
    if (animRef.current) cancelAnimationFrame(animRef.current);
    animRef.current = requestAnimationFrame(tick);
  }

  function pickFeatureAt(clientX: number, clientY: number): PolityFeature | null {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const x = clientX - rect.left;
    const y = clientY - rect.top;
    const mode = modeRef.current;
    const sz = sizeRef.current;
    const feats = featuresRef.current;
    const proj = makeProjection(mode, sz);
    applyRenderState(proj, mode, sz);

    const p = proj.invert ? proj.invert([x, y]) : null;
    // For globe, ignore points on the back side / outside sphere.
    if (mode === 'globe') {
      if (!p) return null;
      const dist = d3.geoDistance(p, [-renderState.current.rotation[0], -renderState.current.rotation[1]]);
      if (dist > Math.PI / 2) return null;
    }

    // More reliable: use geoContains (lon/lat) first, then canvas path fallback.
    const ctx = document.createElement('canvas').getContext('2d');
    if (!ctx) return null;
    const path = d3.geoPath(proj, ctx);
    for (let i = feats.length - 1; i >= 0; i--) {
      const f = feats[i];
      if (!f.geometry) continue;
      try {
        if (p && d3.geoContains(f as unknown as GeoPermissibleObjects, p)) {
          return f;
        }
        ctx.beginPath();
        path(f as unknown as GeoPermissibleObjects);
        if (!p && ctx.isPointInPath(x, y)) return f;
      } catch {
        // skip malformed geometries
      }
    }
    return null;
  }

  function handlePointerDown(e: React.PointerEvent<HTMLCanvasElement>) {
    if (projectionMode !== 'globe') return;
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
    dragState.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      startRotation: [...renderState.current.rotation] as [number, number, number],
      moved: false,
    };
  }

  function handlePointerMove(e: React.PointerEvent<HTMLCanvasElement>) {
    const drag = dragState.current;
    if (drag && drag.active && projectionMode === 'globe') {
      const dx = e.clientX - drag.startX;
      const dy = e.clientY - drag.startY;
      if (Math.abs(dx) > 2 || Math.abs(dy) > 2) drag.moved = true;
      const scale = projection.scale();
      const sensitivity = 75 / scale; // degrees per pixel scaled to zoom
      const lambda = drag.startRotation[0] + dx * sensitivity * 2.2;
      const phi = clamp(drag.startRotation[1] - dy * sensitivity * 2.2, -89, 89);
      renderState.current.rotation = [lambda, phi, 0];
      // hide tooltip while dragging
      setTooltip(null);
      draw();
      return;
    }

    // Hover (throttled by rAF via state changes being cheap enough; small guard)
    const f = pickFeatureAt(e.clientX, e.clientY);
    const nextId = f ? featureId(f) : null;
    if (nextId !== hoveredId) setHoveredId(nextId);
    if (f) {
      const rect = (e.target as HTMLElement).getBoundingClientRect();
      setTooltip({ x: e.clientX - rect.left + 12, y: e.clientY - rect.top + 12, name: f.properties.name });
    } else {
      setTooltip(null);
    }
  }

  function handlePointerUp(e: React.PointerEvent<HTMLCanvasElement>) {
    const drag = dragState.current;
    if (drag && drag.active) {
      dragState.current = null;
      if (!drag.moved) {
        const f = pickFeatureAt(e.clientX, e.clientY);
        onSelect(f);
      }
    } else {
      // flat mode click
      const f = pickFeatureAt(e.clientX, e.clientY);
      onSelect(f);
    }
  }

  function handleWheel(e: React.WheelEvent<HTMLCanvasElement>) {
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.12 : 0.9;
    const next = clamp(renderState.current.scale * factor, MIN_SCALE, MAX_SCALE);
    if (next === renderState.current.scale) return;
    renderState.current.scale = next;
    draw();
  }

  function handlePointerLeave() {
    setHoveredId(null);
    setTooltip(null);
  }

  return (
    <div ref={containerRef} className="absolute inset-0">
      <canvas
        ref={canvasRef}
        className="h-full w-full cursor-grab active:cursor-grabbing"
        style={{ width: '100%', height: '100%', touchAction: 'none' }}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerLeave={handlePointerLeave}
        onWheel={handleWheel}
      />
      {tooltip && (
        <div
          className="pointer-events-none absolute z-10 rounded-md border border-slate-600/60 bg-slate-900/95 px-2.5 py-1.5 text-xs text-slate-100 shadow-lg backdrop-blur"
          style={{ left: tooltip.x, top: tooltip.y }}
        >
          {tooltip.name}
        </div>
      )}
      <div className="pointer-events-none absolute bottom-4 left-4 rounded-md bg-slate-950/50 px-3 py-1.5 text-[11px] text-slate-300 ring-1 ring-white/10 backdrop-blur">
        {projectionMode === 'globe' ? 'Drag to rotate · Scroll to zoom · Click a territory' : 'Scroll to zoom · Click a territory'}
      </div>
    </div>
  );
}

function easeInOutCubic(t: number) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function lighten(hex: string, amount: number): string {
  const m = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
  if (!m) return hex;
  const r = Math.min(255, Math.round(parseInt(m[1], 16) + (255 - parseInt(m[1], 16)) * amount));
  const g = Math.min(255, Math.round(parseInt(m[2], 16) + (255 - parseInt(m[2], 16)) * amount));
  const b = Math.min(255, Math.round(parseInt(m[3], 16) + (255 - parseInt(m[3], 16)) * amount));
  return `#${[r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}
