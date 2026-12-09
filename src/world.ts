import { routeStops, showPosition, showRoute } from "./postcard";
import { goldenGate, bayBridge } from "./bridges";
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { DRACOLoader } from "three/addons/loaders/DRACOLoader.js";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { Geography, geo } from "./geography";
import { evening } from "./sunset";
import { random } from "./rules";
const vec = (x: number, y: number, z: number) => new T.Vector3(x, y, z);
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
  ["grace", "Grace Cathedral", -122.4135, 37.792],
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
const rnd = random(477);
function mesh(g: T.BufferGeometry, m: T.Material) {
  return new T.Mesh(g, m);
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
  private scarf = new T.PlaneGeometry(0.28, 1.85, 1, 12);
  quality = true;
  fog: T.Sprite[] = [];
  private sites: { name: string; anchor: T.Vector3; bounds: T.Box3 }[] = [];
  private landmarkPin = document.createElement("span");
  private activeSite = "";
  private projected = new T.Vector3();
  route!: T.CatmullRomCurve3;
  length = 1;
  stars: T.Points;
  water!: T.ShaderMaterial;
  private map!: Geography;
  shield: T.Mesh;
  damage: T.Mesh[] = [];
  particles: T.Points;
  cameraReady = false;
  constructor(private host: HTMLElement) {
    const r = this.renderer;
    r.toneMapping = T.ACESFilmicToneMapping;
    r.shadowMap.type = T.PCFSoftShadowMap;
    this.landmarkPin.className = "landmark-pin";
    this.landmarkPin.hidden = true;
    host.append(r.domElement, this.landmarkPin);
    this.scene.fog = new T.FogExp2("#b790b6", 0.0028);
    this.scene.add(new T.HemisphereLight("#f1d4ed", "#87729f", 1.8));
    const sun = new T.DirectionalLight("#ffc18b", 2.35);
    sun.position.set(-125, 55, 58);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.camera.left = -115;
    sun.shadow.camera.right = 115;
    sun.shadow.camera.top = 115;
    sun.shadow.camera.bottom = -115;
    sun.shadow.camera.far = 350;
    sun.shadow.bias = -0.001;
    this.scene.add(sun);
    const starPos = [];
    for (let i = 0; i < 1500; i++) {
      const a = rnd() * 6.28,
        h = 0.22 + rnd() * 1.24;
      if (Math.cos(a) * -0.905 + Math.sin(a) * 0.422 > 0.25 && h < 0.75)
        continue;
      starPos.push(
        980 * Math.cos(a) * Math.cos(h),
        980 * Math.sin(h),
        980 * Math.sin(a) * Math.cos(h),
      );
    }
    this.stars = this.dots(starPos, "#ffedd7", 1.2);
    const moon = mesh(
      new T.SphereGeometry(9, 24, 12),
      new T.MeshBasicMaterial({ color: "#fff0bd", fog: false }),
    );
    moon.position.set(440, 210, -620);
    this.scene.add(moon);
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
    const sceneColor = new T.WebGLRenderTarget(1, 1, {
      type: T.UnsignedByteType,
    });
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
    if (this.cameraReady) {
      this.updateLandmark();
      this.renderFrame();
    }
  }
  async load() {
    const draco = new DRACOLoader().setDecoderPath("/assets/draco/");
    const [g, city, map, sky] = await Promise.all([
      new GLTFLoader().setDRACOLoader(draco).loadAsync("/assets/flight.glb"),
      fetch("/assets/city.json").then((r) => r.json()),
      Geography.load(),
      new T.TextureLoader().loadAsync("/assets/geography/sunset.webp"),
    ]);
    draco.dispose();
    this.map = map;
    map.addTo(this.scene);
    this.water = evening(this.scene, sky);
    this.library = g.scene;
    const scale: Record<string, number> = {
      grace: 1.85,
      ferry: 1.8,
      chase: 1.55,
      cityhall: 1.8,
      conservatory: 1.7,
      windmill: 1.85,
      ladies: 1.55,
      alcatraz: 1.55,
      coit: 1.5,
      oracle: 1.55,
      palace: 1.65,
      altaplaza: 1.25,
    };
    for (const [id, name, lon, lat] of marks) {
      const o = this.clone(id);
      o.position.copy(geo(lon, lat));
      o.position.y = ["goldengate", "baybridge"].includes(id)
        ? 0
        : this.map.ground(o.position.x, o.position.z);
      o.scale.setScalar(scale[id] ?? 1);
      if (id === "goldengate") goldenGate(o);
      if (id === "baybridge") bayBridge(o, this.scene);
      // These landscapes now come directly from mapped land cover and elevation.
      const landscape = ["ggpark", "oceanbeach", "landsend"].includes(id);
      if (!landscape) this.scene.add(o);
      o.updateMatrixWorld(true);
      const bounds = new T.Box3().setFromObject(o),
        anchor = bounds.getCenter(new T.Vector3());
      anchor.y = landscape ? o.position.y + 0.5 : bounds.max.y;
      if (landscape) bounds.makeEmpty();
      if (id === "ferry") anchor.copy(o.localToWorld(vec(0, 6.5, 0)));
      if (id === "grace") anchor.copy(o.localToWorld(vec(1.95, 3.8, -0.9)));
      if (id === "windmill") anchor.copy(o.localToWorld(vec(0, 2.45, 0.7)));
      if (id === "goldengate" || id === "baybridge")
        anchor.copy(o.localToWorld(vec(0, 16, id === "goldengate" ? 26 : 19)));
      this.sites.push({ name, anchor, bounds });
    }
    const sled = this.clone("sleigh");
    this.sled.add(sled);
    // Knit stripes travel with the fabric as the free end flutters behind Grandma.
    const wool = new Float32Array(this.scarf.attributes.position.count * 3);
    for (let i = 0; i < wool.length / 3; i++) {
      new T.Color(
        ["#cc3767", "#ffbcaf", "#ee758f"][Math.floor(i / 4) % 3],
      ).toArray(wool, i * 3);
    }
    this.scarf.setAttribute("color", new T.BufferAttribute(wool, 3));
    (this.scarf.attributes.position as T.BufferAttribute).setUsage(
      T.DynamicDrawUsage,
    );
    const scarf = new T.Mesh(
      this.scarf,
      new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide }),
    );
    scarf.position.set(0.18, 1.69, 0.97);
    scarf.frustumCulled = false;
    this.sled.add(scarf);
    const bulbs = new T.InstancedMesh(
      new T.SphereGeometry(0.075, 8, 6),
      new T.MeshBasicMaterial(),
      14,
    );
    for (let i = 0; i < 14; i++) {
      const j = i % 7;
      bulbs.setMatrixAt(
        i,
        new T.Matrix4().makeTranslation(
          i < 7 ? -0.93 : 0.93,
          1.19 - 0.17 * Math.sin((j * Math.PI) / 6),
          -1.04 + j * 0.41,
        ),
      );
      bulbs.setColorAt(
        i,
        new T.Color(["#ffc86b", "#f785a4", "#8fe9cf"][j % 3]),
      );
    }
    this.sled.add(bulbs);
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
    const tiles = new Map<string, number[][]>();
    for (const footprint of data.buildings) {
      const key =
        Math.floor(footprint[1] / 400) + "," + Math.floor(footprint[2] / 400);
      const batch = tiles.get(key);
      if (batch) batch.push(footprint);
      else tiles.set(key, [footprint]);
    }
    for (const batch of tiles.values()) this.cityBlock(batch);
    const roads = [];
    for (const s of data.streets) {
      for (let i = 0; i < s.length - 2; i += 2) {
        for (const j of [i, i + 2])
          roads.push(
            s[j] / 10,
            this.map.ground(s[j] / 10, s[j + 1] / 10) + 0.07,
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
  private cityBlock(buildings: number[][]) {
    const pos: number[] = [],
      colors: number[] = [],
      win: number[] = [];
    const palette = [
      "#8093a4",
      "#c49b89",
      "#c39981",
      "#a0aa9e",
      "#8199a1",
      "#c6afb2",
      "#a3ada6",
      "#c9ac99",
    ];
    const instances: T.Matrix4[] = [],
      blocks: T.Matrix4[] = [],
      blockColors: T.Color[] = [];
    for (const [h, ...points] of buildings) {
      const ring: T.Vector2[] = [];
      for (let i = 0; i < points.length - 2; i += 2)
        ring.push(new T.Vector2(points[i] / 10, points[i + 1] / 10));
      if (ring.length < 3) continue;
      const center = new T.Box2()
        .setFromPoints(ring)
        .getCenter(new T.Vector2());
      // Keep the detailed landmark mesh visible where the OSM dataset also has its shell.
      if (
        this.sites.some(
          ({ bounds }) =>
            center.x >= bounds.min.x - 0.22 &&
            center.x <= bounds.max.x + 0.22 &&
            center.y >= bounds.min.z - 0.22 &&
            center.y <= bounds.max.z + 0.22,
        )
      )
        continue;
      const base = this.map.ground(ring[0].x, ring[0].y),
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
        if (i % 2 === 0) {
          const width = a.distanceTo(b);
          const count = Math.min(8, Math.floor(width / 0.48));
          for (let j = 0; j < count; j++) {
            const u = (j + 0.5) / count;
            for (let y = base + 0.35; y < top - 0.08; y += 0.69)
              if (rnd() > 0.38)
                win.push(a.x + (b.x - a.x) * u, y, a.y + (b.y - a.y) * u);
          }
        }
      }
      if (h > 20) {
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
    if (instances.length) {
      const center = new T.Box3()
        .setFromObject(roofs)
        .getCenter(new T.Vector3());
      lod.position.copy(center);
      roofs.position.sub(center);
      this.scene.add(lod);
    }
    this.dots(win, "#ffcd83", 0.15);
  }
  reset(seed: number) {
    const rng = random(seed);
    this.route = new T.CatmullRomCurve3(
      routeStops.map(([x, y]) =>
        geo(x + (rng() - 0.5) * 0.0016, y, 11 + rng() * 3),
      ),
      true,
    );
    this.length = this.route.getLength();
    showRoute(this.route.getSpacedPoints(160));
    this.cameraReady = false;
  }
  pose(d: number, x: number, y: number) {
    const u = (((d / this.length) % 1) + 1) % 1,
      p = this.route.getPointAt(u),
      dir = this.route.getTangentAt(u),
      side = vec(-dir.z, 0, dir.x).normalize();
    p.addScaledVector(side, x);
    p.y += this.map.ground(p.x, p.z) + y;
    return { p, dir, side };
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
    showPosition(p);
    this.rig.position.copy(p);
    this.rig.lookAt(p.clone().sub(dir));
    const vertices = this.scarf.attributes.position;
    for (let i = 0; i < vertices.count; i++) {
      const u = Math.floor(i / 2) / 12,
        side = i % 2 ? 1 : -1;
      const wave = t * (3.8 + speed * 0.06) - u * 6.8;
      vertices.setXYZ(
        i,
        side * 0.13 + u * (0.35 + bank * 0.58 + 0.24 * Math.sin(wave)),
        u * (0.12 + 0.23 * Math.cos(wave)) + side * 0.04 * u,
        u * 1.85,
      );
    }
    vertices.needsUpdate = true;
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
      .add(vec(0, 4.75, 0));
    if (!this.cameraReady) this.camera.position.copy(cam);
    else this.camera.position.lerp(cam, 0.19);
    this.cameraReady = true;
    this.camera.lookAt(
      p
        .clone()
        .addScaledVector(dir, 6)
        .add(vec(0, -1.15, 0)),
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
    this.updateLandmark();
    this.renderFrame();
  }
  private updateLandmark() {
    this.camera.updateMatrixWorld();
    let winner: (typeof this.sites)[number] | undefined;
    let best = 72;
    for (const site of this.sites) {
      const distance = site.anchor.distanceTo(this.rig.position);
      const score = distance * (site.name === this.activeSite ? 0.84 : 1);
      if (score >= best) continue;
      const p = this.projected.copy(site.anchor).project(this.camera);
      if (
        p.z < 0 ||
        p.z >= 1 ||
        Math.abs(p.x) > 0.78 ||
        p.y < -0.82 ||
        p.y > 0.66
      )
        continue;
      winner = site;
      best = score;
    }
    this.landmarkPin.hidden = !winner;
    if (!winner) {
      this.activeSite = "";
      return;
    }
    const p = this.projected.copy(winner.anchor).project(this.camera);
    this.landmarkPin.style.left = (p.x * 0.5 + 0.5) * 100 + "%";
    this.landmarkPin.style.top = (0.5 - p.y * 0.5) * 100 + "%";
    if (this.activeSite !== winner.name)
      this.landmarkPin.textContent = winner.name;
    this.activeSite = winner.name;
  }
  private renderFrame() {
    if (this.quality) this.composer.render();
    else this.renderer.render(this.scene, this.camera);
  }
}
