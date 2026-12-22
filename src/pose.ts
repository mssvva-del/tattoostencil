// Drag / pinch / rotate math for the tracing layer. Pure, checked by tests/logic.test.mjs.
export interface Pose { x: number; y: number; k: number; r: number } // shift px, scale, rotation rad
export interface Touch { x: number; y: number }
export const START: Pose = { x: 0, y: 0, k: 1, r: 0 };

const mid = (t: Touch[]) => ({ x: t.reduce((a, p) => a + p.x, 0) / t.length, y: t.reduce((a, p) => a + p.y, 0) / t.length });

/** Pose after the fingers moved from `a` to `b` (same number of touches, 1 or 2). */
export function gesture(p: Pose, a: Touch[], b: Touch[]): Pose {
  const m0 = mid(a), m1 = mid(b);
  const out = { ...p, x: p.x + m1.x - m0.x, y: p.y + m1.y - m0.y };
  if (a.length < 2 || b.length < 2) return out;
  const v0 = { x: a[1].x - a[0].x, y: a[1].y - a[0].y }, v1 = { x: b[1].x - b[0].x, y: b[1].y - b[0].y };
  const d0 = Math.hypot(v0.x, v0.y);
  if (d0 < 1) return out;
  out.k = Math.min(8, Math.max(0.2, p.k * Math.hypot(v1.x, v1.y) / d0));
  out.r = p.r + Math.atan2(v1.y, v1.x) - Math.atan2(v0.y, v0.x);
  return out;
}
