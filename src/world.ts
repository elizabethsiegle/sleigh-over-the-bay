import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { DRACOLoader } from "three/addons/loaders/DRACOLoader.js";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { random } from "./rules";
const vec = (x: number, y: number, z: number) => new T.Vector3(x, y, z);
const geo = (lon: number, lat: number, h = 0) =>
  vec((lon + 122.45) * 3140, h, (37.79 - lat) * 4000);
const marks: [string, string, number, number][] = [
  ["goldengate", "Golden Gate Bridge", -122.4783, 37.8199],
  ["baybridge", "Bay Bridge", -122.374, 37.8017],
  ["salesforce", "Salesforce Tower", -122.3969, 37.7898],
  ["pyramid", "Transamerica Pyramid", -122.403, 37.7952],
  ["coit", "Coit Tower", -122.4058, 37.8024],
  ["ferry", "Ferry Building", -122.3933, 37.7955],
  ["sutro", "Sutro Tower", -122.4528, 37.7552],
  ["alcatraz", "Alcatraz", -122.423, 37.8267],
  ["palace", "Palace of Fine Arts", -122.448, 37.8029],
  ["oracle", "Oracle Park", -122.3893, 37.7786],
  ["grace", "Grace Cathedral", -122.4135, 37.7920],
  ["ggpark", "Golden Gate Park", -122.4826, 37.7694],
  ["oceanbeach", "Ocean Beach", -122.5114, 37.7655],
  ["landsend", "Lands End", -122.5054, 37.7881],
  ["altaplaza", "Alta Plaza Park", -122.4377, 37.7912],
  ["chase", "Chase Center", -122.3877, 37.7681],
  ["conservatory", "Conservatory of Flowers", -122.4602, 37.7726],
  ["windmill", "Dutch Windmill", -122.5094, 37.7705],
  ["cityhall", "City Hall", -122.4193, 37.7793],
  ["ladies", "Painted Ladies", -122.4326, 37.7763],
];
const hills = [
  [-122.447, 37.754, 9, 33],
  [-122.415, 37.793, 3.6, 22],
  [-122.4058, 37.802, 3.3, 11],
  [-122.468, 37.799, 4.2, 34],
];
function ground(x: number, z: number) {
  return (
    0.65 +
    hills.reduce((h, [lon, lat, height, r]) => {
      const p = geo(lon, lat);
      return (
        h + height * Math.exp(-((p.x - x) ** 2 + (p.z - z) ** 2) / (r * r))
      );
    }, 0)
  );
}
const coast = [
  [-122.512, 37.705],
  [-122.514, 37.777],
  [-122.506, 37.783],
  [-122.491, 37.788],
  [-122.478, 37.811],
  [-122.462, 37.805],
  [-122.445, 37.806],
  [-122.431, 37.805],
  [-122.416, 37.809],
  [-122.407, 37.809],
  [-122.395, 37.801],
  [-122.389, 37.79],
  [-122.387, 37.777],
  [-122.382, 37.766],
  [-122.376, 37.71],
];
const rnd = random(477);
function mesh(g: T.BufferGeometry, m: T.Material) {
  return new T.Mesh(g, m);
}
function patch(
  points: number[][],
  mat: T.Material,
  h: (x: number, z: number) => number,
) {
  const ring = points.map(([x, z]) => new T.Vector2(x, z)),
    verts = ring.flatMap((p) => [p.x, h(p.x, p.y), p.y]);
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(verts, 3));
  g.setIndex(T.ShapeUtils.triangulateShape(ring, []).flat().reverse());
  g.computeVertexNormals();
  return mesh(g, mat);
}
export class World {
  scene = new T.Scene();
  camera = new T.PerspectiveCamera(62, 1, 0.15, 1800);
  renderer = new T.WebGLRenderer({
    antialias: true,
    powerPreference: "high-performance",
  });
  composer: EffectComposer;
  bloom: UnrealBloomPass;
  library = new T.Group();
  rig = new T.Group();
  sled = new T.Group();
  legs: T.Object3D[] = [];
  quality = true;
  fog: T.Sprite[] = [];
  landmark = "Ocean Beach";
  route!: T.CatmullRomCurve3;
  length = 1;
  stars: T.Points;
  water: T.ShaderMaterial;
  shield: T.Mesh;
  damage: T.Mesh[] = [];
  particles: T.Points;
  cameraReady = false;
  constructor(private host: HTMLElement) {
    const r = this.renderer;
    r.toneMapping = T.ACESFilmicToneMapping;
    r.shadowMap.type = T.PCFSoftShadowMap;
    host.append(r.domElement);
    this.scene.fog = new T.FogExp2("#b790b6", 0.0028);
    this.scene.add(new T.HemisphereLight("#ffdfeb", "#957295", 2.35));
    const sun = new T.DirectionalLight("#ffd3a1", 2.5);
    sun.position.set(-65, 110, 40);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.camera.left = -115;
    sun.shadow.camera.right = 115;
    sun.shadow.camera.top = 115;
    sun.shadow.camera.bottom = -115;
    sun.shadow.camera.far = 350;
    sun.shadow.bias = -0.001;
    this.scene.add(sun);
    const sky = mesh(
      new T.SphereGeometry(1300, 36, 18),
      new T.ShaderMaterial({
        side: T.BackSide,
        depthWrite: false,
        uniforms: {},
        vertexShader:
          "varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
        fragmentShader:
          "varying vec3 v;void main(){float h=normalize(v).y;vec3 c=mix(vec3(.98,.30,.25),vec3(.23,.084,.34),smoothstep(-.08,.16,h));c=mix(c,vec3(.026,.015,.105),smoothstep(.06,.55,h));gl_FragColor=vec4(c,1.);}",
      }),
    );
    this.scene.add(sky);
    const starPos = [];
    for (let i = 0; i < 1500; i++) {
      const a = rnd() * 6.28,
        h = 0.05 + rnd() * 1.48;
      starPos.push(
        980 * Math.cos(a) * Math.cos(h),
        980 * Math.sin(h),
        980 * Math.sin(a) * Math.cos(h),
      );
    }
    this.stars = this.dots(starPos, "#ffedd7", 1.2);
    const moon = mesh(
      new T.SphereGeometry(23, 24, 12),
      new T.MeshBasicMaterial({ color: "#fff0bd", fog: false }),
    );
    moon.position.set(440, 210, -620);
    this.scene.add(moon);
    this.water = new T.ShaderMaterial({
      uniforms: { t: { value: 0 } },
      vertexShader:
        "varying vec3 v;void main(){v=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(v,1.);}",
      fragmentShader:
        `varying vec3 v;
        uniform float t;
        void main() {
          float d = length(v-cameraPosition);
          float phase = v.z * 1.8 + sin(v.x * .24 + t * .3) + t * .75;
          float footprint = fwidth(phase);
          float reflection = smoothstep(.55, .98, sin(phase))
            * (1. - smoothstep(.45, 2.6, footprint));
          float lane = pow(.5 + .5 * sin(v.x * .085 + v.z * .025), 3.);
          vec3 water = mix(vec3(.025,.032,.12), vec3(.50,.21,.31),
            reflection * lane * .55 * (1. - smoothstep(60.,220.,d)));
          gl_FragColor = vec4(mix(water,vec3(.42,.16,.29),smoothstep(100.,850.,d)*.85),1.);
        }`,
    });
    const water = mesh(new T.PlaneGeometry(3200, 3200), this.water);
    water.rotation.x = -Math.PI / 2;
    this.scene.add(water);
    const soil = new T.MeshStandardMaterial({
      color: "#656077",
      side: T.DoubleSide,
      flatShading: true,
    });
    const land = patch(
      coast.map(([lon, lat]) => {
        const p = geo(lon, lat);
        return [p.x, p.z];
      }),
      soil,
      () => 0.64,
    );
    land.receiveShadow = true;
    this.scene.add(land);
    for (const [lon, lat, h, radius] of hills) {
      const p = geo(lon, lat),
        hill = mesh(new T.SphereGeometry(1, 24, 12), soil);
      hill.position.set(p.x, -0.8, p.z);
      hill.scale.set(radius, h + 1.4, radius * 0.88);
      this.scene.add(hill);
    }
    // A radial mesh follows each island's shoreline. The same height function
    // places the coastal woodland on its ridges.
    const trees: T.Matrix4[] = [];
    for (const [lon, lat, sx, sz, height] of [
      [-122.495, 37.856, 83, 123, 27],
      [-122.441, 37.866, 40, 52, 15],
      [-122.423, 37.8267, 8, 4, 2],
      [-122.37, 37.812, 10, 18, 4],
      [-122.26, 37.832, 115, 210, 24],
      [-122.515, 37.886, 86, 79, 38],
    ]) {
      const center = geo(lon, lat);
      const sample = (r: number, a: number) => {
        const shore = 1 + 0.07 * Math.sin(3 * a) + 0.06 * Math.cos(7 * a);
        const x = Math.cos(a) * r,
          z = Math.sin(a) * r;
        const ridge =
          0.78 +
          0.2 * Math.cos(x * 7 - z * 5) +
          0.12 * Math.sin(z * 13 + x * 3);
        return vec(
          center.x + x * shore * sx,
          height * (1 - Math.pow(r, 1.65)) * ridge - 0.48,
          center.z + z * shore * sz,
        );
      };
      const verts: number[] = [],
        idx: number[] = [];
      for (let ring = 0; ring <= 10; ring++)
        for (let j = 0; j < 48; j++) {
          const p = sample(ring / 10, (j * Math.PI) / 24);
          verts.push(p.x, p.y, p.z);
          if (ring) {
            const a = (ring - 1) * 48 + j,
              b = (ring - 1) * 48 + ((j + 1) % 48);
            idx.push(a, b, a + 48, b, b + 48, a + 48);
          }
        }
      const g = new T.BufferGeometry();
      g.setAttribute("position", new T.Float32BufferAttribute(verts, 3));
      g.setIndex(idx);
      g.computeVertexNormals();
      const shore = mesh(
        g,
        new T.MeshStandardMaterial({
          color: height > 10 ? "#435665" : "#6d6775",
          side: T.DoubleSide,
          flatShading: true,
        }),
      );
      shore.receiveShadow = true;
      this.scene.add(shore);
      if (height > 10)
        for (let i = 0; i < 450; i++) {
          const p = sample(Math.sqrt(rnd()) * 0.96, rnd() * Math.PI * 2);
          const h = 1 + rnd() * 1.6;
          trees.push(
            new T.Matrix4()
              .makeScale(h * 0.28, h, h * 0.28)
              .setPosition(p.x, p.y + h * 0.48, p.z),
          );
        }
    }
    const grove = new T.InstancedMesh(
      new T.ConeGeometry(1, 1, 5),
      new T.MeshLambertMaterial({ color: "#344e57" }),
      trees.length,
    );
    trees.forEach((m, i) => grove.setMatrixAt(i, m));
    this.scene.add(grove);
    const mist = document.createElement("canvas");
    mist.width = mist.height = 64;
    const c = mist.getContext("2d")!,
      g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, "#fff");
    g.addColorStop(1, "#fff0");
    c.fillStyle = g;
    c.fillRect(0, 0, 64, 64);
    const tex = new T.CanvasTexture(mist);
    for (let i = 0; i < 36; i++) {
      const s = new T.Sprite(
        new T.SpriteMaterial({
          map: tex,
          color: "#e9c4d1",
          transparent: true,
          opacity: 0.22,
          depthWrite: false,
        }),
      );
      s.position.copy(
        geo(-122.487 + rnd() * 0.024, 37.818 + rnd() * 0.009, 2 + rnd() * 4),
      );
      s.scale.set(20 + rnd() * 15, 4 + rnd() * 4, 1);
      this.scene.add(s);
      this.fog.push(s);
    }
    this.scene.add(this.rig);
    this.rig.add(this.sled);
    this.shield = mesh(
      new T.SphereGeometry(2.2, 18, 12),
      new T.MeshBasicMaterial({
        color: "#66f2da",
        transparent: true,
        opacity: 0.19,
        wireframe: true,
      }),
    );
    this.sled.add(this.shield);
    this.particles = this.dots(
      Array.from({ length: 450 }, () => rnd() * 40 - 20),
      "#ffe5b3",
      0.065,
    );
    this.rig.add(this.particles);
    // Store bounded color values before bloom. Invalid HDR samples would
    // otherwise spread across the frame through its successive blur passes.
    const sceneColor = new T.WebGLRenderTarget(1, 1, { type: T.UnsignedByteType });
    this.composer = new EffectComposer(r, sceneColor);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloom = new UnrealBloomPass(new T.Vector2(1, 1), 0.24, 0.45, 0.82);
    this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());
    new ResizeObserver(() => this.resize()).observe(host);
    r.domElement.addEventListener("webglcontextrestored", () => this.resize());
    this.resize();
  }
  dots(pos: number[], color: string, size: number) {
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
    const o = new T.Points(
      g,
      new T.PointsMaterial({ color, size, fog: false }),
    );
    this.scene.add(o);
    return o;
  }
  resize() {
    const w = this.host.clientWidth,
      h = this.host.clientHeight;
    if (!w || !h) return;
    const ratio = Math.min(devicePixelRatio, this.quality ? 1.5 : 1);
    this.renderer.setDrawingBufferSize(w, h, ratio);
    this.composer.setPixelRatio(ratio);
    this.composer.setSize(w, h);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.shadowMap.enabled = this.quality;
    // Resizing clears the drawing buffer even when the flight clock is paused.
    if (this.cameraReady) this.renderFrame();
  }
  async load() {
    const draco = new DRACOLoader().setDecoderPath("/assets/draco/");
    const [g, city] = await Promise.all([
      new GLTFLoader().setDRACOLoader(draco).loadAsync("/assets/flight.glb"),
      fetch("/assets/city.json").then((r) => r.json()),
    ]);
    draco.dispose();
    this.library = g.scene;
    for (const [id, , lon, lat] of marks) {
      const o = this.clone(id);
      o.position.copy(geo(lon, lat));
      o.position.y = ["goldengate", "baybridge"].includes(id)
        ? 0
        : id === "alcatraz"
          ? 1
          : ground(o.position.x, o.position.z);
      if (id === "goldengate") o.rotation.y = -0.13;
      if (id === "baybridge") o.rotation.y = -0.95;
      this.scene.add(o);
    }
    const sled = this.clone("sleigh");
    this.sled.add(sled);
    for (let i = 0; i < 2; i++) {
      const crack = mesh(
        new T.BoxGeometry(0.075, 0.52, 0.035),
        new T.MeshBasicMaterial({ color: "#47152e" }),
      );
      crack.position.set(0.35 - i * 0.68, 0.78, 1.57);
      crack.rotation.z = i ? 0.44 : -0.31;
      this.sled.add(crack);
      this.damage.push(crack);
    }
    for (const x of [-0.7, 0.7]) {
      const deer = this.clone("deer");
      deer.position.set(x, 0.1, -3.5);
      this.sled.add(deer);
      const nose = new T.Mesh(
        new T.SphereGeometry(0.1, 8, 6),
        new T.MeshBasicMaterial({ color: new T.Color(3, 0.04, 0.03) }),
      );
      nose.position.set(0, 1.65, -1.16);
      deer.add(nose);
      for (const dx of [-0.2, 0.2])
        for (const z of [-0.37, 0.38]) {
          const leg = this.clone("hoof");
          leg.position.set(dx, 0.78, z);
          deer.add(leg);
          this.legs.push(leg);
        }
      const line = new T.Line(
        new T.BufferGeometry().setFromPoints([
          vec(x, 0.95, -1.2),
          vec(x, 0.85, -2.2),
          vec(x, 1.3, -3.9),
        ]),
        new T.LineBasicMaterial({ color: "#e5b56e" }),
      );
      this.sled.add(line);
    }
    this.city(city);
  }
  clone(id: string) {
    const o = this.library.getObjectByName(id);
    if (!o) throw Error("Missing model " + id);
    const copy = o.clone();
    copy.traverse((part) => {
      if (part instanceof T.Mesh) {
        part.castShadow = true;
        part.receiveShadow = true;
      }
    });
    return copy;
  }
  city(data: { buildings: number[][]; streets: number[][] }) {
    const pos: number[] = [],
      colors: number[] = [],
      win: number[] = [];
    const palette = ["#807b99", "#8f85a1", "#777b93", "#ac94a4", "#9b8b9a"];
    const instances: T.Matrix4[] = [],
      blocks: T.Matrix4[] = [],
      blockColors: T.Color[] = [];
    for (const [h, ...points] of data.buildings) {
      const ring: T.Vector2[] = [];
      for (let i = 0; i < points.length - 2; i += 2)
        ring.push(new T.Vector2(points[i] / 10, points[i + 1] / 10));
      if (ring.length < 3) continue;
      const base = ground(ring[0].x, ring[0].y),
        top = base + Math.max(0.55, h * 0.043),
        color = new T.Color(palette[Math.floor(rnd() * palette.length)]);
      // A parallelogram footprint can share a unit box without losing its orientation.
      const rectangular =
        ring.length === 4 &&
        ring[0].clone().add(ring[2]).distanceTo(ring[1].clone().add(ring[3])) <
          0.075;
      if (rectangular) {
        const a = ring[1].clone().sub(ring[0]),
          b = ring[3].clone().sub(ring[0]),
          mid = ring[0].clone().add(ring[2]).multiplyScalar(0.5);
        if (a.cross(b) < 0) {
          const temp = a.clone();
          a.copy(b);
          b.copy(temp);
        }
        blocks.push(
          new T.Matrix4().set(
            a.x,
            0,
            b.x,
            mid.x,
            0,
            top - 0.6,
            0,
            (top + 0.6) / 2,
            a.y,
            0,
            b.y,
            mid.y,
            0,
            0,
            0,
            1,
          ),
        );
        blockColors.push(color);
      }
      const vertex = (p: T.Vector2, y: number) => {
        pos.push(p.x, y, p.y);
        colors.push(color.r, color.g, color.b);
      };
      if (!rectangular)
        for (const face of T.ShapeUtils.triangulateShape(ring, []))
          for (const i of face) vertex(ring[i], top);
      for (let i = 0; i < ring.length; i++) {
        const a = ring[i],
          b = ring[(i + 1) % ring.length];
        if (!rectangular)
          for (const [v, y] of [
            [a, 0.6],
            [a, top],
            [b, top],
            [a, 0.6],
            [b, top],
            [b, 0.6],
          ] as const)
            vertex(v, y);
        if (i % 2 === 0 && h > 15) {
          for (let y = base + 0.5; y < top; y += 0.75)
            win.push((a.x + b.x) / 2, y, (a.y + b.y) / 2);
        }
      }
      if (h > 20) {
        const center = new T.Box2()
          .setFromPoints(ring)
          .getCenter(new T.Vector2());
        instances.push(
          new T.Matrix4()
            .makeScale(0.42, 0.34, 0.6)
            .setPosition(center.x, top + 0.16, center.y),
        );
      }
    }
    const geom = new T.BufferGeometry();
    geom.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
    geom.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
    geom.computeVertexNormals();
    const city = mesh(
      geom,
      new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide }),
    );
    city.receiveShadow = true;
    this.scene.add(city);
    const houses = new T.InstancedMesh(
      new T.BoxGeometry(),
      new T.MeshStandardMaterial(),
      blocks.length,
    );
    blocks.forEach((m, i) => {
      houses.setMatrixAt(i, m);
      houses.setColorAt(i, blockColors[i]);
    });
    houses.receiveShadow = true;
    this.scene.add(houses);
    const roofs = new T.InstancedMesh(
      new T.BoxGeometry(),
      new T.MeshStandardMaterial({ color: "#827688" }),
      instances.length,
    );
    instances.forEach((m, i) => roofs.setMatrixAt(i, m));
    const lod = new T.LOD();
    lod.addLevel(roofs, 0);
    lod.addLevel(new T.Group(), 350);
    this.scene.add(lod);
    this.dots(win, "#ffcd83", 0.15);
    const roads = [];
    for (const s of data.streets) {
      for (let i = 0; i < s.length - 2; i += 2) {
        for (const j of [i, i + 2])
          roads.push(
            s[j] / 10,
            ground(s[j] / 10, s[j + 1] / 10) + 0.07,
            s[j + 1] / 10,
          );
      }
    }
    const lines = new T.BufferGeometry();
    lines.setAttribute("position", new T.Float32BufferAttribute(roads, 3));
    this.scene.add(
      new T.LineSegments(
        lines,
        new T.LineBasicMaterial({
          color: "#c09f96",
          transparent: true,
          opacity: 0.6,
        }),
      ),
    );
  }
  reset(seed: number) {
    const rng = random(seed);
    const nodes = [
      [-122.5126, 37.7655],
      [-122.5118, 37.7714],
      [-122.5065, 37.7889],
      [-122.479, 37.818],
      [-122.457, 37.812],
      [-122.426, 37.826],
      [-122.407, 37.804],
      [-122.395, 37.792],
      [-122.374, 37.802],
      [-122.389, 37.778],
      [-122.3871, 37.7672],
      [-122.406, 37.779],
      [-122.4125, 37.7927],
      [-122.4367, 37.7922],
      [-122.4199, 37.7801],
      [-122.428, 37.774],
      [-122.454, 37.759],
      [-122.4605, 37.7715],
      [-122.4831, 37.7706],
      [-122.5031, 37.7634],
    ];
    this.route = new T.CatmullRomCurve3(
      nodes.map(([x, y]) => geo(x + (rng() - 0.5) * 0.0016, y, 11 + rng() * 3)),
      true,
    );
    this.length = this.route.getLength();
    this.cameraReady = false;
  }
  pose(d: number, x: number, y: number) {
    const u = (((d / this.length) % 1) + 1) % 1,
      p = this.route.getPointAt(u),
      dir = this.route.getTangentAt(u),
      side = vec(-dir.z, 0, dir.x).normalize();
    return { p: p.addScaledVector(side, x).add(vec(0, y, 0)), dir, side };
  }
  draw(
    d: number,
    x: number,
    y: number,
    bank: number,
    shield: boolean,
    hp: number,
    t: number,
    speed: number,
    storm: boolean,
  ) {
    const { p, dir, side } = this.pose(d, x, y);
    this.rig.position.copy(p);
    this.rig.lookAt(p.clone().sub(dir));
    this.sled.rotation.z = -bank * 0.3 + (hp === 1 ? 0.1 : 0);
    this.sled.rotation.x = 0.035 * Math.sin(t * 3);
    this.sled.position.y = 0.11 * Math.sin(t * 4);
    this.sled.rotation.y = hp < 3 ? 0.045 * Math.sin(t * 8) : 0;
    this.shield.visible = shield;
    this.damage.forEach((o, i) => (o.visible = hp < 3 - i));
    this.legs.forEach(
      (l, i) => (l.rotation.x = 0.48 * Math.sin(t * 9 + i * 2)),
    );
    this.water.uniforms.t.value = t;
    this.particles.rotation.z = t * 0.03;
    this.particles.position.z = Math.sin(t * 0.4) * 2;
    const cam = p
      .clone()
      .addScaledVector(dir, -9)
      .addScaledVector(side, 2.4 - x * 0.17)
      .add(vec(0, 3.8, 0));
    if (!this.cameraReady) this.camera.position.copy(cam);
    else this.camera.position.lerp(cam, 0.19);
    this.cameraReady = true;
    this.camera.lookAt(
      p
        .clone()
        .addScaledVector(dir, 6)
        .add(vec(0, 0.1, 0)),
    );
    this.camera.fov = T.MathUtils.lerp(
      this.camera.fov,
      60 + Math.min(speed / 4, 12),
      0.08,
    );
    this.camera.updateProjectionMatrix();
    (this.scene.fog as T.FogExp2).density = storm ? 0.028 : 0.0028;
    for (const [i, s] of this.fog.entries())
      s.position.y = 3.4 + 1.5 * Math.sin(i + t * 0.18);
    let nearest = 18;
    for (const [, label, lon, lat] of marks) {
      const q = geo(lon, lat);
      const distance = Math.hypot(q.x - p.x, q.z - p.z);
      if (distance < nearest) {
        nearest = distance;
        this.landmark = label;
      }
    }
    this.renderFrame();
  }
  private renderFrame() {
    if (this.quality) this.composer.render();
    else this.renderer.render(this.scene, this.camera);
  }
}
