import { VectorTile } from "@mapbox/vector-tile";
import Pbf from "pbf";
import { writeFile } from "node:fs/promises";
import { execFileSync } from "node:child_process";
const get = (url) =>
  execFileSync("curl", ["-fsSL", "--retry", "3", url], { maxBuffer: 8e6 });
const index = JSON.parse(get("https://tiles.openfreemap.org/planet"));
const z = 14,
  n = 2 ** z;
const tx = (lon) => Math.floor(((lon + 180) / 360) * n),
  ty = (lat) =>
    Math.floor(
      ((1 - Math.asinh(Math.tan((lat * Math.PI) / 180)) / Math.PI) / 2) * n,
    );
const buildings = [],
  streets = [];
for (let x = tx(-122.516); x <= tx(-122.386); x++)
  for (let y = ty(37.815); y <= ty(37.745); y++) {
    const tile = new VectorTile(
      new Pbf(
        get(
          index.tiles[0].replace("{z}", z).replace("{x}", x).replace("{y}", y),
        ),
      ),
    );
    for (const kind of ["building", "transportation"]) {
      const layer = tile.layers[kind];
      if (!layer) continue;
      for (let i = 0; i < layer.length; i++) {
        const f = layer.feature(i),
          h = Number(f.properties.render_height) || 8;
        if (kind === "building" && h < 24 && i % 3 !== 0) continue;
        if (
          kind === "transportation" &&
          !["primary", "secondary", "tertiary", "motorway"].includes(
            String(f.properties.class),
          )
        )
          continue;
        const ring = f.loadGeometry()[0];
        if (!ring || ring.length < 2) continue;
        const coords = ring.flatMap((p) => {
          const lon = ((x + p.x / layer.extent) / n) * 360 - 180,
            lat =
              (Math.atan(
                Math.sinh(Math.PI * (1 - (2 * (y + p.y / layer.extent)) / n)),
              ) *
                180) /
              Math.PI;
          return [
            Math.round((lon + 122.45) * 31400),
            Math.round((37.79 - lat) * 40000),
          ];
        });
        if (kind === "building") buildings.push([Math.round(h), ...coords]);
        else streets.push(coords);
      }
    }
  }
await writeFile(
  "public/assets/city.json",
  JSON.stringify({ buildings, streets }),
);
console.log(buildings.length, "footprints,", streets.length, "road segments");
