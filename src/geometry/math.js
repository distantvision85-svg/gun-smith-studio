// Gun-Smith Studio v5.2 — Core Parametric Math Utilities
export function clamp(val, min, max) {
  return Math.max(min, Math.min(max, val));
}

export function smoothstep(edge0, edge1, x) {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0 || 1e-6)));
  return t * t * (3 - 2 * t);
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}
