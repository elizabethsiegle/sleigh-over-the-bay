import * as T from "three";
import { World } from "./world";
import { random, multiplier, distancePoints, closePoints } from "./rules";
import { tone, music } from "./audio";
import { hazards } from "./hazards";
const perils = Object.keys(hazards).filter((id) => id !== "inflatable");
const snackLines: Record<string, string> = {
  cookie: "For emergencies. This counts.",
  cocoa: "My airbag has marshmallows.",
  mint: "Oh! These are the fast mints.",
  yarn: "There. Better than the warranty.",
};
const collisionLines: Partial<Record<string, string>> = {
  cake: "I mailed that fruitcake in 1986.",
  snowman: "Well, he lost his carrot too.",
  ginger: "The cookies are unionizing.",
  grid: "Your grandpa wired that one.",
  present: "Keep the receipt, dear.",
};
const pickups = ["cookie", "cocoa", "mint", "yarn"];
type Entity = {
  id: string;
  o: T.Object3D;
  d: number;
  x: number;
  y: number;
  baseX: number;
  baseY: number;
  phase: number;
  r: number;
  warning: T.Mesh;
  groundWarning?: T.Mesh;
};
export type Result = {
  score: number;
  frames: number;
  inputs: number[][];
  seed: number;
  distance: number;
  combo: number;
};
export class Flight {
  running = false;
  frame = 0;
  mask = 0;
  seed = 0;
  state = "idle";
  fps = 0;
  private rng = random(1);
  private x = 0;
  private y = 0;
  private vx = 0;
  private vy = 0;
  private d = 0;
  private points = 0;
  private combo = 0;
  private maxCombo = 0;
  private hp = 3;
  private shield = 0;
  private boost = 0;
  private immune = 0;
  private storm = 0;
  private next = 0;
  private boss = 3600;
  private wave = 0;
  private prev = -1;
  private inputs: number[][] = [];
  private entities: Entity[] = [];
  private bursts: { o: T.Points; start: number }[] = [];
  private accumulator = 0;
  private last = 0;
  private speed = 12;
  private warningGeo = new T.RingGeometry(0.94, 1, 32);
  private warningMat = new T.MeshBasicMaterial({
    color: "#ffab7a",
    side: T.DoubleSide,
    transparent: true,
    opacity: 0.45,
  });
  private pickupMarker = new T.RingGeometry(0.9, 1, 4);
  private pickupMaterial = new T.MeshBasicMaterial({
    color: "#73f5ab",
    side: T.DoubleSide,
    transparent: true,
    opacity: 0.9,
    depthWrite: false,
  });
  private sparkGeo = new T.BufferGeometry();
  private sparkMat = new T.PointsMaterial({ color: "#ffd577", size: 0.16 });
  constructor(
    public world: World,
    private hud: (s: number, hp: number, m: number) => void,
    private notify: (s: string, quip?: boolean) => void,
    private end: (r: Result) => void,
  ) {
    const rng = random(83);
    this.sparkGeo.setAttribute(
      "position",
      new T.Float32BufferAttribute(
        Array.from({ length: 105 }, () => rng() * 2 - 1),
        3,
      ),
    );
    requestAnimationFrame(this.loop);
  }
  start(seed: number) {
    this.clear();
    this.seed = seed;
    this.rng = random(seed);
    this.frame =
      this.mask =
      this.d =
      this.points =
      this.combo =
      this.maxCombo =
      this.x =
      this.y =
      this.vx =
      this.vy =
      this.shield =
      this.boost =
      this.immune =
      this.storm =
      this.wave =
      this.next =
      this.accumulator =
        0;
    this.prev = -1;
    this.inputs = [];
    this.hp = 3;
    this.boss = 3600;
    this.world.reset(seed);
    this.state = "play";
    this.running = true;
    this.hud(0, 3, 1);
  }
  clear() {
    for (const e of this.entities) this.remove(e);
    this.entities = [];
    for (const b of this.bursts) this.world.scene.remove(b.o);
    this.bursts = [];
  }
  private remove(e: Entity) {
    this.world.scene.remove(e.o, e.warning);
    if (e.groundWarning) this.world.scene.remove(e.groundWarning);
  }
  pause(p: boolean) {
    this.running = !p;
    this.state = p ? "paused" : "play";
    this.mask = 0;
    this.accumulator = 0;
  }
  spawn(id: string, d: number, x: number, y: number, r = 1.22) {
    const o = this.world.clone(id),
      warning = pickups.includes(id)
        ? new T.Mesh(this.pickupMarker, this.pickupMaterial)
        : new T.Mesh(this.warningGeo, this.warningMat);
    const scale = id === "inflatable" ? 2 : 1;
    o.scale.setScalar(scale);
    const groundWarning = id === "cake" ? warning.clone() : undefined;
    if (groundWarning) {
      groundWarning.rotation.x = -Math.PI / 2;
      groundWarning.scale.setScalar(2);
      this.world.scene.add(groundWarning);
    }
    this.world.scene.add(o, warning);
    this.entities.push({
      id,
      o,
      warning,
      groundWarning,
      d,
      x,
      y,
      baseX: x,
      baseY: y,
      phase: this.rng() * Math.PI * 2,
      r,
    });
  }
  pattern() {
    const f = this.frame;
    this.wave++;
    const d = this.d + this.speed * 3.2;
    const id =
      perils[(this.wave - 1 + (this.seed % perils.length)) % perils.length];
    const x = this.wave % 3 === 1 ? this.x : (this.rng() - 0.5) * 10,
      y = this.wave % 3 === 1 ? this.y : (this.rng() - 0.5) * 5;
    this.spawn(id, d, x, y);
    if (id === "snowman" || f > 1800)
      this.spawn(id, d + 1.6, x + (x > 0 ? -2.8 : 2.8), y + 0.3);
    if (this.wave % 2 === 0)
      this.spawn(
        pickups[Math.floor(this.rng() * 4)],
        d + 5,
        (this.rng() - 0.5) * 8,
        (this.rng() - 0.5) * 4,
        0.95,
      );
    this.next = f + Math.max(65, 238 - Math.floor(f / 90));
  }
  tick() {
    this.frame++;
    const f = this.frame,
      t = f / 60;
    let mask = this.mask;
    const pad = navigator.getGamepads?.()[0];
    if (pad) {
      const [x, y] = pad.axes;
      if (x < -0.25) mask |= 1;
      if (x > 0.25) mask |= 2;
      if (y < -0.25) mask |= 4;
      if (y > 0.25) mask |= 8;
    }
    if (mask !== this.prev) {
      this.inputs.push([f, mask]);
      this.prev = mask;
    }
    this.vx +=
      (((mask & 2 ? 1 : 0) - (mask & 1 ? 1 : 0)) * 8 - this.vx) * 0.095;
    this.vy +=
      (((mask & 4 ? 1 : 0) - (mask & 8 ? 1 : 0)) * 6 - this.vy) * 0.095;
    this.x = T.MathUtils.clamp(this.x + this.vx / 60, -6.5, 6.5);
    this.y = T.MathUtils.clamp(this.y + this.vy / 60, -4, 5);
    this.speed = (12 + Math.min(16, t * 0.075)) * (this.boost > f ? 1.45 : 1);
    this.d += this.speed / 60;
    let m = multiplier(this.combo, this.boost > f);
    this.points += distancePoints(this.speed / 60, m);
    if (f >= this.next) this.pattern();
    if (f >= this.boss) {
      const gap = this.rng() > 0.5 ? -3 : 3;
      for (let x = -8; x <= 8; x += 3.2)
        if (Math.abs(x - gap) > 2.4)
          this.spawn("inflatable", this.d + 48, x, 0, 2.65);
      this.boss += 3600;
      this.notify("INFLATABLE CROSSING · FIND THE GAP");
    }
    this.entities = this.entities.filter((e) => {
      const dz = e.d - this.d;
      if (e.id === "cane") e.x = e.baseX + 0.65 * Math.sin(t * 2 + e.phase);
      if (e.id === "ice" || e.id === "snowman")
        e.y = e.baseY + 0.6 * Math.sin(t * 1.8 + e.phase);
      if (e.id === "dart" && dz > 3) {
        e.x += T.MathUtils.clamp(this.x - e.x, -1, 1) * 0.022;
        e.y += T.MathUtils.clamp(this.y - e.y, -1, 1) * 0.022;
      }
      const p = this.world.pose(e.d, e.x, e.y);
      e.o.position.copy(p.p);
      e.o.lookAt(p.p.clone().add(p.dir));
      e.o.rotateZ(
        e.id === "present"
          ? t
          : e.id === "cane"
            ? Math.sin(t * 2 + e.phase) * 0.35
            : 0,
      );
      if (["cookie", "mint"].includes(e.id)) e.o.rotateX(1.1);
      if (e.id === "cake") e.o.rotateX(t);
      e.warning.position.copy(p.p);
      e.warning.quaternion.copy(this.world.camera.quaternion);
      e.warning.scale.setScalar(e.r * 1.55);
      e.warning.visible = dz > 0;
      if (e.groundWarning) {
        e.groundWarning.position.set(p.p.x, 0.85, p.p.z);
        if (f % 8 === 0) this.burst(e.o.position, 0.35);
      }
      if (
        e.id === "ice" &&
        dz > 0 &&
        dz < 5 &&
        Math.hypot(e.x - this.x, e.y - this.y) < 3.5
      )
        this.storm = f + 70;
      if (dz > 0) return true;
      const dist = Math.hypot(e.x - this.x, e.y - this.y);
      if (dist < e.r + 0.48) {
        if (pickups.includes(e.id)) {
          this.points += e.id === "cookie" ? 100 * m : 15 * m;
          if (e.id === "cocoa") this.shield = f + 300;
          if (e.id === "mint") this.boost = f + 300;
          if (e.id === "yarn") this.hp = Math.min(3, this.hp + 1);
          this.notify(
            {
              cookie: "+" + 100 * m + " COOKIE",
              cocoa: "COCOA SHIELD",
              mint: "PEPPERMINT BOOST",
              yarn: "SLEIGH REPAIRED",
            }[e.id as "cookie"],
          );
          this.notify(snackLines[e.id], true);
          tone(850, 0.32);
          this.burst(e.o.position, 1);
        } else if (f > this.shield && f > this.immune) {
          this.hp--;
          this.combo = 0;
          this.immune = f + 115;
          this.notify(
            collisionLines[e.id] ??
              [
                "I liked the bus.",
                "My helmet has a helmet!",
                "That was my good mitten!",
              ][this.hp],
            true,
          );
          tone(105, 0.4, "sawtooth");
          this.burst(e.o.position, 1.5);
          if (e.id === "ice") this.storm = f + 140;
        }
      } else if (dist < e.r + 1.8 && !pickups.includes(e.id)) {
        this.combo++;
        this.maxCombo = Math.max(this.maxCombo, this.combo);
        this.points += closePoints(this.combo, m);
        this.notify("CLOSE SHAVE ×" + this.combo);
        this.notify(
          [
            "Threaded it. Where’s my yarn?",
            "Didn’t even spill my cocoa.",
            "Parallel parking paid off.",
          ][(this.combo - 1) % 3],
          true,
        );
        tone(610, 0.14);
      }
      if (e.id === "ornament") this.burst(e.o.position, 1.8);
      this.remove(e);
      return false;
    });
    this.bursts = this.bursts.filter((b) => {
      const age = f - b.start;
      b.o.scale.multiplyScalar(1.036);
      if (age > 32) {
        this.world.scene.remove(b.o);
        return false;
      }
      return true;
    });
    m = multiplier(this.combo, this.boost > f);
    this.hud(Math.floor(this.points), this.hp, m);
    music(t);
    if (this.hp <= 0 || f >= 432000) {
      this.state = "over";
      this.running = false;
      this.end({
        score: Math.floor(this.points),
        frames: f,
        inputs: this.inputs,
        seed: this.seed,
        distance: Math.floor(this.d),
        combo: this.maxCombo,
      });
    }
  }
  burst(p: T.Vector3, size: number) {
    const o = new T.Points(this.sparkGeo, this.sparkMat);
    o.position.copy(p);
    o.scale.setScalar(size);
    this.world.scene.add(o);
    this.bursts.push({ o, start: this.frame });
  }
  loop = (ms: number) => {
    const dt = (ms - this.last) / 1000;
    this.last = ms;
    requestAnimationFrame(this.loop);
    if (!this.running) return;
    this.fps = this.fps
      ? this.fps * 0.93 + 0.07 / Math.max(0.001, dt)
      : 1 / Math.max(0.001, dt);
    this.accumulator += Math.min(0.2, dt);
    while (this.accumulator >= 1 / 60 && this.running) {
      this.tick();
      this.accumulator -= 1 / 60;
    }
    this.world.draw(
      this.d,
      this.x,
      this.y,
      this.vx / 8,
      this.shield > this.frame || this.immune > this.frame,
      this.hp,
      this.frame / 60,
      this.speed,
      this.storm > this.frame,
    );
  };
}
