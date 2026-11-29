import { useCallback, useEffect, useRef } from 'react';
import type { DrawTool, EraserMode, Stroke, StrokePoint } from '../types/notebook';
import { drawStroke, simplify, strokeHit } from '../utils/strokes';
import { uid } from '../utils/id';

interface Props {
  strokes: Stroke[];
  /** When false the canvas ignores the pointer, so clicks reach the typing layer. */
  active: boolean;
  tool: DrawTool;
  color: string;
  size: number;
  eraserMode: EraserMode;
  onChange?: (strokes: Stroke[]) => void;
  pixelRatio?: number;
}

export default function DrawingCanvas({ strokes, active, tool, color, size, eraserMode, onChange, pixelRatio }: Props) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const cursorRef = useRef<HTMLDivElement>(null);
  const cacheRef = useRef<HTMLCanvasElement | null>(null);
  const live = useRef<Stroke | null>(null);
  const removed = useRef<Set<string>>(new Set());
  const raf = useRef(0);
  const lastPen = useRef(0);
  const dims = useRef({ w: 0, h: 0, dpr: 1 });
  const strokesRef = useRef(strokes);
  strokesRef.current = strokes;

  const paint = useCallback(() => {
    raf.current = 0;
    const canvas = canvasRef.current;
    const cache = cacheRef.current;
    if (!canvas || !cache) return;
    const ctx = canvas.getContext('2d')!;
    const { dpr } = dims.current;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(cache, 0, 0);
    if (live.current && live.current.id !== 'stroke-eraser') {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      drawStroke(ctx, live.current);
    }
  }, []);

  const requestPaint = useCallback(() => {
    if (!raf.current) raf.current = requestAnimationFrame(paint);
  }, [paint]);

  /** Re-renders all committed strokes into the offscreen cache. */
  const rebuild = useCallback(() => {
    const { w, h, dpr } = dims.current;
    if (!cacheRef.current) cacheRef.current = document.createElement('canvas');
    const cache = cacheRef.current;
    cache.width = Math.max(1, Math.round(w * dpr));
    cache.height = Math.max(1, Math.round(h * dpr));
    const ctx = cache.getContext('2d')!;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    for (const s of strokesRef.current) if (!removed.current.has(s.id)) drawStroke(ctx, s);
    requestPaint();
  }, [requestPaint]);

  // Keep the canvas the size of the page (the page grows when text overflows).
  useEffect(() => {
    const wrap = wrapRef.current;
    const canvas = canvasRef.current;
    if (!wrap || !canvas) return;
    const resize = () => {
      const dpr = pixelRatio ?? (window.devicePixelRatio || 1);
      const w = wrap.clientWidth;
      const h = wrap.clientHeight;
      if (w === dims.current.w && h === dims.current.h && dpr === dims.current.dpr) return;
      dims.current = { w, h, dpr };
      canvas.width = Math.max(1, Math.round(w * dpr));
      canvas.height = Math.max(1, Math.round(h * dpr));
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      rebuild();
    };
    const ro = new ResizeObserver(resize);
    ro.observe(wrap);
    resize();
    return () => ro.disconnect();
  }, [rebuild, pixelRatio]);

  useEffect(() => {
    rebuild();
  }, [strokes, rebuild]);

  useEffect(() => () => cancelAnimationFrame(raf.current), []);

  const pointFrom = (e: PointerEvent | React.PointerEvent, rect: DOMRect): StrokePoint => ({
    x: e.clientX - rect.left,
    y: e.clientY - rect.top,
    p: e.pointerType === 'pen' ? Math.max(0.05, e.pressure || 0.5) : 0.5,
  });

  const eraseAt = (p: StrokePoint) => {
    let changed = false;
    for (const s of strokesRef.current) {
      if (!removed.current.has(s.id) && strokeHit(s, p, size / 2)) {
        removed.current.add(s.id);
        changed = true;
      }
    }
    if (changed) rebuild();
  };

  const moveCursor = (e: React.PointerEvent) => {
    const c = cursorRef.current;
    const wrap = wrapRef.current;
    if (!c || !wrap) return;
    const rect = wrap.getBoundingClientRect();
    c.style.transform = `translate(${e.clientX - rect.left - size / 2}px, ${e.clientY - rect.top - size / 2}px)`;
    c.style.opacity = '1';
  };

  const onPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!active || !onChange) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (e.pointerType === 'pen') lastPen.current = Date.now();
    // Basic palm rejection: ignore touches while a stylus is in use.
    if (e.pointerType === 'touch' && Date.now() - lastPen.current < 1500) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    const rect = e.currentTarget.getBoundingClientRect();
    const p = pointFrom(e, rect);
    if (tool === 'eraser' && eraserMode === 'stroke') {
      removed.current = new Set();
      live.current = { id: 'stroke-eraser', tool: 'eraser', color: '', size: 0, points: [p] };
      eraseAt(p);
      return;
    }
    live.current = { id: uid(), tool, color, size, points: [p] };
    requestPaint();
  };

  const onPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (tool === 'eraser') moveCursor(e);
    const stroke = live.current;
    if (!stroke) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const events = e.nativeEvent.getCoalescedEvents?.() ?? [];
    const pts = (events.length ? events : [e.nativeEvent]).map((ev) => pointFrom(ev, rect));
    if (stroke.id === 'stroke-eraser') {
      pts.forEach(eraseAt);
      return;
    }
    stroke.points.push(...pts);
    requestPaint();
  };

  const finish = () => {
    const stroke = live.current;
    live.current = null;
    if (!stroke || !onChange) return;
    if (stroke.id === 'stroke-eraser') {
      if (removed.current.size) onChange(strokesRef.current.filter((s) => !removed.current.has(s.id)));
      removed.current = new Set();
      return;
    }
    // Paint the finished stroke into the cache straight away (avoids a flicker before React re-renders).
    const cache = cacheRef.current;
    const committed = { ...stroke, points: simplify(stroke.points) };
    if (cache) {
      const ctx = cache.getContext('2d')!;
      const { dpr } = dims.current;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      drawStroke(ctx, committed);
    }
    requestPaint();
    onChange([...strokesRef.current, committed]);
  };

  const cursor = !active ? 'default' : tool === 'eraser' ? 'none' : 'crosshair';

  return (
    <div ref={wrapRef} className="absolute inset-0 overflow-hidden" style={{ pointerEvents: active ? 'auto' : 'none' }}>
      <canvas
        ref={canvasRef}
        className="absolute left-0 top-0 block"
        style={{ touchAction: active ? 'none' : 'auto', cursor }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={finish}
        onPointerCancel={finish}
        onPointerLeave={() => cursorRef.current && (cursorRef.current.style.opacity = '0')}
      />
      {active && tool === 'eraser' && (
        <div
          ref={cursorRef}
          className="pointer-events-none absolute left-0 top-0 rounded-full border border-neutral-500/80 bg-white/40"
          style={{ width: size, height: size, opacity: 0, boxShadow: '0 0 0 1px rgba(255,255,255,0.7)' }}
        />
      )}
    </div>
  );
}
