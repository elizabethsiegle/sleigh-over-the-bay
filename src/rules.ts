export function random(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const multiplier = (combo: number, boost: boolean) =>
  Math.min(5, 1 + Math.floor(combo / 3)) * (boost ? 2 : 1);
export const distancePoints = (distance: number, mult: number) =>
  distance * 2 * mult;
export const closePoints = (combo: number, mult: number) =>
  (40 + Math.min(combo, 12) * 5) * mult;
