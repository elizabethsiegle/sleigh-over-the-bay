// Reproject vector cover and Terrarium elevation onto the game's local lon/lat grid.
import { VectorTile } from "@mapbox/vector-tile";
import Pbf from "pbf";
import sharp from "sharp";
import { execFileSync } from "node:child_process";
import { writeFile, mkdir, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
const out = "public/assets/geography",
  cache = join(tmpdir(), "sleigh-map-tiles");
await Promise.all([
  mkdir(out, { recursive: true }),
  mkdir(cache, { recursive: true }),
]);
const download = (url) =>
  execFileSync("curl", ["-fsSL", "--retry", "3", "--max-time", "40", url], {
    maxBuffer: 12e6,
  });
const index = JSON.parse(download("https://tiles.openfreemap.org/planet"));
async function tileFile(url) {
  const path = join(cache, encodeURIComponent(url));
  try {
    return await readFile(path);
  } catch {
    const data = download(url);
    await writeFile(path, data);
    return data;
  }
}
const west = -122.68,
  east = -122.13,
  north = 37.965,
  south = 37.605;
const width = 2304,
  height = 1920,
  z = 12,
  n = 2 ** z,
  tileSize = 512;
const mx = (lon) => ((lon + 180) / 360) * n,
  my = (lat) =>
    ((1 - Math.asinh(Math.tan((lat * Math.PI) / 180)) / Math.PI) / 2) * n;
const tiles = new Map();
for (let x = Math.floor(mx(west)); x <= Math.floor(mx(east)); x++)
  for (let y = Math.floor(my(north)); y <= Math.floor(my(south)); y++) {
    const suffix = z + "/" + x + "/" + y;
    const vector = new VectorTile(
      new Pbf(
        await tileFile(
          index.tiles[0].replace("{z}", z).replace("{x}", x).replace("{y}", y),
        ),
      ),
    );
    const dem = await sharp(
      await tileFile(
        "https://s3.amazonaws.com/elevation-tiles-prod/terrarium/" +
          suffix +
          ".png",
      ),
    )
      .removeAlpha()
      .raw()
      .toBuffer();
    // Every tile is clipped to its own viewport, including holes in coastal polygons.
    const shapes = ['<rect width="4096" height="4096" fill="#a29988"/>'];
    for (const layerName of [
      "landuse",
      "park",
      "landcover",
      "transportation",
      "water",
    ]) {
      const layer = vector.layers[layerName];
      if (!layer) continue;
      for (let j = 0; j < layer.length; j++) {
        const f = layer.feature(j),
          k = f.properties.class;
        let color;
        if (layerName === "water")
          color = k === "ocean" ? "#010101" : "#498e9b";
        else if (layerName === "park") color = "#739973";
        else if (layerName === "transportation")
          color = ["primary", "secondary", "motorway", "trunk"].includes(k)
            ? "#cdc1a6"
            : null;
        else
          color = {
            wood: "#447e72",
            forest: "#447e72",
            grass: "#86a575",
            grassland: "#93a876",
            meadow: "#99ae73",
            park: "#749a71",
            recreation_ground: "#8fac7e",
            sand: "#e4cc9c",
            beach: "#e4cc9c",
            industrial: "#9a959e",
            residential: "#b8a497",
            commercial: "#a7a2a8",
            cemetery: "#739684",
            farmland: "#aaad80",
            wetland: "#778f79",
          }[k];
        if (!color) continue;
        const line = layerName === "transportation";
        if (line ? f.type !== 2 : f.type !== 3) continue;
        const d = f
          .loadGeometry()
          .map(
            (r) =>
              r.map((p, i) => (i ? "L" : "M") + p.x + " " + p.y).join("") +
              (line ? "" : "Z"),
          )
          .join("");
        shapes.push(
          '<path transform="scale(' +
            4096 / layer.extent +
            ')" fill-rule="evenodd" d="' +
            d +
            '" ' +
            (line
              ? 'fill="none" stroke="' + color + '" stroke-width="4"'
              : 'fill="' + color + '"') +
            "/>",
        );
      }
    }
    const svg =
      '<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 4096 4096">' +
      shapes.join("") +
      "</svg>";
    const cover = await sharp(Buffer.from(svg)).removeAlpha().raw().toBuffer();
    tiles.set(x + "," + y, { dem, cover });
  }
const color = Buffer.alloc(width * height * 4),
  elevW = 641,
  elevH = 513,
  heights = Buffer.alloc(elevW * elevH * 2);
function source(u, v, size) {
  const xx = mx(west + u * (east - west)),
    yy = my(north - v * (north - south));
  return [
    tiles.get(Math.floor(xx) + "," + Math.floor(yy)),
    3 * (Math.floor((yy % 1) * size) * size + Math.floor((xx % 1) * size)),
  ];
}
for (let y = 0; y < height; y++)
  for (let x = 0; x < width; x++) {
    const [{ cover }, i] = source(
        (x + 0.5) / width,
        (y + 0.5) / height,
        tileSize,
      ),
      o = 4 * (y * width + x);
    color[o] = cover[i];
    color[o + 1] = cover[i + 1];
    color[o + 2] = cover[i + 2];
    color[o + 3] =
      Math.max(cover[i], cover[i + 1], cover[i + 2]) < 52 ? 0 : 255;
  }
for (let y = 0; y < elevH; y++)
  for (let x = 0; x < elevW; x++) {
    const [{ dem }, i] = source(x / (elevW - 1), y / (elevH - 1), 256);
    const metres = dem[i] * 256 + dem[i + 1] + dem[i + 2] / 256 - 32768;
    heights.writeInt16LE(Math.round(metres), 2 * (y * elevW + x));
  }
await sharp(color, { raw: { width, height, channels: 4 } })
  .png({ palette: true, colours: 128 })
  .toFile(out + "/cover.png");
await writeFile(out + "/elevation.bin", heights);
await writeFile(
  out + "/grid.json",
  JSON.stringify({
    west,
    east,
    north,
    south,
    width: elevW,
    height: elevH,
    tiles: index.tiles[0],
  }),
);
console.log(tiles.size + " Bay Area map and elevation tile pairs baked.");
