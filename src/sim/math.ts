import type { Vec2, Vec3 } from "./types";

export const clamp = (value: number, min = 0, max = 1) => Math.max(min, Math.min(max, value));

export const sigmoid = (value: number) => 1 / (1 + Math.exp(-value));

export function distance2(a: Vec2, b: Vec2): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

export function distance3(a: Vec3, b: Vec3): number {
  return Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
}

export function moveToward(position: Vec3, target: Vec3, maxDistance: number): Vec3 {
  const dist = distance3(position, target);
  if (dist <= maxDistance || dist === 0) {
    return { ...target };
  }
  const ratio = maxDistance / dist;
  return {
    x: position.x + (target.x - position.x) * ratio,
    y: position.y + (target.y - position.y) * ratio,
    z: position.z + (target.z - position.z) * ratio
  };
}

export function keyFor(x: number, y: number) {
  return `${Math.round(x)},${Math.round(y)}`;
}
