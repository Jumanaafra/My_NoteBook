import type { Stroke, StrokePoint } from '../types/notebook';

/** Width of a pen segment for a given pressure (stylus pressure thickens the line). */
const penWidth = (size: number, p: number) => size * (0.45 + p * 1.1);

/**
 * Draws one stroke. Pen strokes vary in width with pressure and are smoothed with
 * quadratic curves through segment midpoints; highlighter strokes are a single
 * translucent path so overlaps inside one stroke do not darken.
 */
export function drawStroke(ctx: CanvasRenderingContext2D, stroke: Stroke) {
  const pts = stroke.points;
  if (pts.length === 0) return;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (stroke.tool === 'eraser') {
    ctx.globalCompositeOperation = 'destination-out';
    ctx.strokeStyle = '#000';
    ctx.fillStyle = '#000';
    tracePath(ctx, pts);
    ctx.lineWidth = stroke.size;
    ctx.stroke();
    if (pts.length === 1) dot(ctx, pts[0], stroke.size / 2);
    ctx.restore();
    return;
  }

  if (stroke.tool === 'highlighter') {
    ctx.globalAlpha = 0.38;
    ctx.globalCompositeOperation = 'multiply';
    ctx.strokeStyle = stroke.color;
    ctx.fillStyle = stroke.color;
    ctx.lineCap = 'square';
    tracePath(ctx, pts);
    ctx.lineWidth = stroke.size;
    ctx.stroke();
    if (pts.length === 1) dot(ctx, pts[0], stroke.size / 2);
    ctx.restore();
    return;
  }

  // Pen
  ctx.strokeStyle = stroke.color;
  ctx.fillStyle = stroke.color;
  if (pts.length === 1) {
    dot(ctx, pts[0], penWidth(stroke.size, pts[0].p) / 2);
    ctx.restore();
    return;
  }
  let prevMid = pts[0];
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1];
    const b = pts[i];
    const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, p: (a.p + b.p) / 2 };
    ctx.beginPath();
    ctx.moveTo(prevMid.x, prevMid.y);
    ctx.quadraticCurveTo(a.x, a.y, mid.x, mid.y);
    ctx.lineWidth = penWidth(stroke.size, a.p);
    ctx.stroke();
    prevMid = mid;
  }
  const last = pts[pts.length - 1];
  ctx.beginPath();
  ctx.moveTo(prevMid.x, prevMid.y);
  ctx.lineTo(last.x, last.y);
  ctx.lineWidth = penWidth(stroke.size, last.p);
  ctx.stroke();
  ctx.restore();
}

function tracePath(ctx: CanvasRenderingContext2D, pts: StrokePoint[]) {
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  if (pts.length === 1) {
    ctx.lineTo(pts[0].x + 0.01, pts[0].y);
    return;
  }
  for (let i = 1; i < pts.length - 1; i++) {
    const mx = (pts[i].x + pts[i + 1].x) / 2;
    const my = (pts[i].y + pts[i + 1].y) / 2;
    ctx.quadraticCurveTo(pts[i].x, pts[i].y, mx, my);
  }
  const last = pts[pts.length - 1];
  ctx.lineTo(last.x, last.y);
}

function dot(ctx: CanvasRenderingContext2D, p: StrokePoint, r: number) {
  ctx.beginPath();
  ctx.arc(p.x, p.y, Math.max(0.5, r), 0, Math.PI * 2);
  ctx.fill();
}

/** Squared distance from point p to segment ab. */
function distSq(p: StrokePoint, a: StrokePoint, b: StrokePoint) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = dx * dx + dy * dy;
  let t = len ? ((p.x - a.x) * dx + (p.y - a.y) * dy) / len : 0;
  t = Math.max(0, Math.min(1, t));
  const x = a.x + t * dx - p.x;
  const y = a.y + t * dy - p.y;
  return x * x + y * y;
}

/** True if a visible (non-eraser) stroke passes within `radius` of point p. */
export function strokeHit(stroke: Stroke, p: StrokePoint, radius: number): boolean {
  if (stroke.tool === 'eraser') return false;
  const r = radius + stroke.size / 2;
  const r2 = r * r;
  const pts = stroke.points;
  if (pts.length === 1) return distSq(p, pts[0], pts[0]) <= r2;
  for (let i = 1; i < pts.length; i++) if (distSq(p, pts[i - 1], pts[i]) <= r2) return true;
  return false;
}

/** Drops points closer than `min` px to the previous one, to keep saved data small. */
export function simplify(points: StrokePoint[], min = 0.75): StrokePoint[] {
  if (points.length < 3) return points;
  const out = [points[0]];
  for (let i = 1; i < points.length - 1; i++) {
    const prev = out[out.length - 1];
    if (Math.hypot(points[i].x - prev.x, points[i].y - prev.y) >= min) out.push(points[i]);
  }
  out.push(points[points.length - 1]);
  return out.map((pt) => ({ x: Math.round(pt.x * 10) / 10, y: Math.round(pt.y * 10) / 10, p: Math.round(pt.p * 100) / 100 }));
}
