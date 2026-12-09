// A seamless, hand-colored procedural sky. Azimuth zero is +x (east).
import sharp from "sharp";
const w = 2048,
  h = 512,
  out = Buffer.alloc(w * h * 3),
  tau = Math.PI * 2;
const clamp = (x) => Math.min(1, Math.max(0, x));
const smooth = (a, b, x) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const mix = (a, b, t) => a + (b - a) * t;
const blend = (a, b, t) => a.map((v, i) => mix(v, b[i], clamp(t)));
const noise = new Float32Array(256 * 256);
let seed = 822;
for (let i = 0; i < noise.length; i++) {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  noise[i] = seed / 4294967296;
}
function sample(x, y) {
  const i = Math.floor(x),
    j = Math.floor(y),
    u = smooth(0, 1, x - i),
    v = smooth(0, 1, y - j);
  const cell = (a, b) => noise[(a & 255) + (b & 255) * 256];
  return mix(
    mix(cell(i, j), cell(i + 1, j), u),
    mix(cell(i, j + 1), cell(i + 1, j + 1), u),
    v,
  );
}
function cloud(x, z) {
  let sum = 0,
    weight = 0.54;
  for (let i = 0; i < 5; i++) {
    sum += weight * sample(x, z);
    const q = x * 1.81 - z * 0.73;
    x = q + 21;
    z = z * 2.08 + 6.4;
    weight *= 0.48;
  }
  return sum;
}
const azimuth = (155 * Math.PI) / 180;
for (let y = 0; y < h; y++) {
  const elevation = ((1 - (y + 0.5) / h) * Math.PI) / 2,
    up = Math.sin(elevation),
    flat = Math.cos(elevation);
  for (let x = 0; x < w; x++) {
    const a = ((x + 0.5) / w - 0.5) * tau,
      dx = Math.cos(a) * flat,
      dz = Math.sin(a) * flat;
    const west = clamp(0.5 + 0.5 * Math.cos(a - azimuth)),
      warm = west ** 3,
      glow = warm * Math.exp(-up * 4.7);
    const horizon = blend([218, 145, 174], [255, 183, 101], warm);
    const mid = blend([156, 108, 173], [245, 123, 117], warm);
    const high = blend([56, 65, 131], [106, 85, 155], west);
    let sky = blend(horizon, mid, smooth(0, 0.18, up));
    sky = blend(sky, high, smooth(0.07, 0.5, up));
    sky = blend(sky, [33, 40, 96], smooth(0.38, 0.96, up));
    const px = dx / (up + 0.085),
      pz = dz / (up + 0.085);
    // High, stretched cirrus and a separate lower bank with scalloped edges.
    const wisps = cloud(px * 1.25 + 17, pz * 4.6 - 9);
    sky = blend(
      sky,
      blend([202, 173, 208], [255, 200, 165], glow),
      smooth(0.49, 0.7, wisps) * 0.43 * smooth(0.015, 0.12, up),
    );
    const cx = px * 1.45 + 5,
      cz = pz * 2.05 - 3;
    const density = cloud(cx, cz),
      cover =
        smooth(0.49, 0.615, density) *
        smooth(0.01, 0.075, up) *
        (1 - 0.6 * smooth(0.46, 0.88, up));
    const edge = clamp(0.48 + (cloud(cx - 0.09, cz + 0.13) - density) * 8);
    const shade = blend([118, 98, 159], [160, 100, 141], glow);
    const lit = blend([216, 166, 200], [255, 207, 142], warm);
    sky = blend(sky, blend(shade, lit, edge), cover * 0.88);
    const ray =
      dx * Math.cos(azimuth) * Math.cos(0.06) +
      dz * Math.sin(azimuth) * Math.cos(0.06) +
      up * Math.sin(0.06);
    const dist = Math.sqrt(Math.max(0, 2 - 2 * ray));
    sky = blend(
      sky,
      [255, 195, 105],
      0.72 * Math.exp(-dist * 8) * (1 - 0.38 * cover),
    );
    sky = blend(
      sky,
      [255, 246, 192],
      (1 - smooth(0.019, 0.023, dist)) * (1 - 0.6 * cover),
    );
    const pixel = (y * w + x) * 3;
    for (let k = 0; k < 3; k++) out[pixel + k] = Math.round(sky[k]);
  }
}
await sharp(out, { raw: { width: w, height: h, channels: 3 } })
  .webp({ quality: 94 })
  .toFile("public/assets/geography/sunset.webp");
