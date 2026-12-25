export type OrbitBounds = {
  width: number;
  height: number;
  safeLeft: number;
  safeRight: number;
  safeTop: number;
  safeBottom: number;
};

export const ORBIT_SIZE = {
  source: { width: 100, height: 120 },
  note: { width: 112, height: 80 },
};

export function orbitTilt(id: string) {
  let hash = 2166136261;
  for (const char of id) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619);
  return (hash & 1 ? 1 : -1) * (2 + ((hash >>> 8) % 81) / 10);
}

// Bounds cover both formats at 1.08 focus scale, 10° tilt, lift, drift and parallax.
// Reserving them up front keeps the entire arrangement stable during interaction.
export const ORBIT_EXTENT = { halfW: 78, halfH: 83 };
const { halfW, halfH } = ORBIT_EXTENT;
const gap = 8;
const goldenAngle = Math.PI * (3 - Math.sqrt(5));

export function layoutOrbit(bounds: OrbitBounds) {
  const { width, height, safeLeft, safeRight, safeTop, safeBottom } = bounds;
  const placed: Array<{ x: number; y: number; depth: number; dx: number; dy: number }> = [];
  if (width < 850 || height < 380) return placed;

  const rx = width / 2 - halfW - gap;
  const ry = height / 2 - halfH - gap;
  const maxCards = Math.min(48, Math.floor(width * height / 50000));
  const near = Math.min(0.82, Math.max(0.48, (safeRight - safeLeft) / (2 * rx) + 0.25));
  // Sample several elliptical radii in a stable order. Missing cards never repeat.
  const radii = [1.05, 0.80, 0.63, 0.94, 1.12, 0.45, 0.91, 0.72, 1.04, 1.23, 0.56, 0.87, 1.16];
  // Give small libraries a card above and below the search area before filling the sides.
  const seeds = [[-1.76, 0.87], [1.66, 0.82], [3.27, 0.97], [0.18, 0.78]];
  for (let i = -seeds.length; i < 320 && placed.length < maxCards; i++) {
    const [angle, radius] = i < 0 ? seeds[i + seeds.length] : [i * goldenAngle - 5.16, radii[i % radii.length]];
    const dx = rx * radius * Math.cos(angle);
    const dy = ry * radius * Math.sin(angle);
    const x = width / 2 + dx;
    const y = height / 2 + dy;
    if (Math.abs(dx) > rx || Math.abs(dy) > ry) continue;
    if (
      x + halfW + gap > safeLeft && x - halfW - gap < safeRight &&
      y + halfH + gap > safeTop && y - halfH - gap < safeBottom
    ) continue;
    if (placed.some((p) =>
      Math.abs(x - p.x) < 2 * halfW + gap && Math.abs(y - p.y) < 2 * halfH + gap
    )) continue;

    const depth = Math.max(0, Math.min(1, (radius - near) / (1 - near)));
    const length = Math.hypot(dx, dy);
    placed.push({ x, y, depth, dx: 3 * dx / length, dy: 3 * dy / length });
  }
  return placed;
}
