import * as T from "three";
export const geo = (lon: number, lat: number, h = 0) =>
  new T.Vector3((lon + 122.45) * 3140, h, (37.79 - lat) * 4000);
type Grid = {
  west: number;
  east: number;
  north: number;
  south: number;
  width: number;
  height: number;
};

export class Geography {
  readonly nw: T.Vector3;
  readonly se: T.Vector3;
  private constructor(
    private grid: Grid,
    private heights: Int16Array,
    private cover: T.Texture,
  ) {
    this.nw = geo(grid.west, grid.north);
    this.se = geo(grid.east, grid.south);
  }
  static async load() {
    const root = "/assets/geography/";
    const [grid, buffer, cover] = await Promise.all([
      fetch(root + "grid.json").then((r) => r.json() as Promise<Grid>),
      fetch(root + "elevation.bin").then((r) => r.arrayBuffer()),
      new T.TextureLoader().loadAsync(root + "cover.png"),
    ]);
    if (buffer.byteLength !== grid.width * grid.height * 2)
      throw Error("Incomplete Bay Area elevation grid");
    cover.colorSpace = T.SRGBColorSpace;
    return new Geography(grid, new Int16Array(buffer), cover);
  }
  ground(x: number, z: number) {
    const w = this.grid.width,
      h = this.grid.height;
    const u =
      T.MathUtils.clamp((x - this.nw.x) / (this.se.x - this.nw.x), 0, 1) *
      (w - 1);
    const v =
      T.MathUtils.clamp((z - this.nw.z) / (this.se.z - this.nw.z), 0, 1) *
      (h - 1);
    const i = Math.min(w - 2, Math.floor(u)),
      j = Math.min(h - 2, Math.floor(v)),
      a = u - i,
      b = v - j;
    const data = this.heights;
    const metres = T.MathUtils.lerp(
      T.MathUtils.lerp(data[j * w + i], data[j * w + i + 1], a),
      T.MathUtils.lerp(data[(j + 1) * w + i], data[(j + 1) * w + i + 1], a),
      b,
    );
    return 0.16 + Math.max(0, metres) * 0.036;
  }
  addTo(scene: T.Scene) {
    const mat = new T.MeshLambertMaterial({ map: this.cover, alphaTest: 0.48 });
    // Tile the terrain for frustum culling. Texture UVs use one geographic extent on both sides of every seam.
    const chunks = 8,
      steps = 48;
    for (let row = 0; row < chunks; row++)
      for (let col = 0; col < chunks; col++) {
        const geometry = new T.PlaneGeometry(1, 1, steps, steps);
        const pos = geometry.attributes.position,
          uv = geometry.attributes.uv;
        for (let i = 0; i < pos.count; i++) {
          const u = (col + uv.getX(i)) / chunks,
            v = (row + 1 - uv.getY(i)) / chunks;
          const x = T.MathUtils.lerp(this.nw.x, this.se.x, u),
            z = T.MathUtils.lerp(this.nw.z, this.se.z, v);
          pos.setXYZ(i, x, this.ground(x, z), z);
          uv.setXY(i, u, 1 - v);
        }
        geometry.computeVertexNormals();
        const mesh = new T.Mesh(geometry, mat);
        mesh.receiveShadow = true;
        scene.add(mesh);
      }
    const canvas = document.createElement("canvas");
    canvas.width = this.cover.image.width;
    canvas.height = this.cover.image.height;
    const ctx = canvas.getContext("2d")!;
    ctx.drawImage(this.cover.image, 0, 0);
    const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    const positions: T.Matrix4[] = [];
    let seed = 103;
    const random = () => {
      seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    // Give the flight corridor a denser canopy while keeping distant hills inexpensive.
    for (let i = 0; i < 89000; i++) {
      const near = i >= 48000;
      const u = near
          ? (-122.515 + random() * 0.135 - this.grid.west) /
            (this.grid.east - this.grid.west)
          : random(),
        v = near
          ? (this.grid.north - (37.748 + random() * 0.064)) /
            (this.grid.north - this.grid.south)
          : random(),
        ix =
          (Math.floor(v * canvas.height) * canvas.width +
            Math.floor(u * canvas.width)) *
          4;
      const [r, g, b] = [pixels[ix], pixels[ix + 1], pixels[ix + 2]];
      if (pixels[ix + 3] < 200 || g < r * 1.18 || g < b * 1.05) continue;
      if (r > 110 && random() > 0.34) continue;
      const x = T.MathUtils.lerp(this.nw.x, this.se.x, u),
        z = T.MathUtils.lerp(this.nw.z, this.se.z, v);
      const height = 0.5 + random() * 1.25;
      positions.push(
        new T.Matrix4()
          .makeScale(height * 0.44, height * 0.62, height * 0.51)
          .setPosition(x, this.ground(x, z) + height * 0.45, z),
      );
    }
    const grove = new T.InstancedMesh(
      new T.IcosahedronGeometry(1, 0),
      new T.MeshLambertMaterial({ color: "#ffffff", flatShading: true }),
      positions.length,
    );
    const greens = ["#38685f", "#54816b", "#668e72", "#467766"].map(
      (c) => new T.Color(c),
    );
    positions.forEach((m, i) => {
      grove.setMatrixAt(i, m);
      grove.setColorAt(i, greens[i % greens.length]);
    });
    scene.add(grove);
  }
}
