import * as T from "three";
import { geo } from "./geography";

function span(
  model: T.Object3D,
  start: T.Vector3,
  end: T.Vector3,
  length: number,
  height: number,
) {
  model.position.copy(start).lerp(end, 0.5);
  model.rotation.y = Math.atan2(end.x - start.x, end.z - start.z);
  model.scale.set(0.68, height, start.distanceTo(end) / length);
}

export function goldenGate(model: T.Object3D) {
  span(model, geo(-122.48069, 37.83222), geo(-122.47652, 37.80809), 116, 0.68);
}

export function bayBridge(model: T.Object3D, scene: T.Scene) {
  const sf = geo(-122.38982, 37.787),
    anchorage = geo(-122.37855, 37.79753),
    island = geo(-122.36727, 37.80805);
  const second = model.clone();
  span(model, sf, anchorage, 76, 0.54);
  span(second, anchorage, island, 76, 0.54);
  scene.add(second);
  const silver = new T.MeshLambertMaterial({ color: 0xc8ced4 });
  const concrete = new T.MeshLambertMaterial({ color: 0xa0989c });
  const pieces: T.Matrix4[] = [];
  const temp = new T.Object3D();
  const up = new T.Vector3(0, 1, 0);
  function beam(a: T.Vector3, b: T.Vector3, width: number, depth: number) {
    temp.position.copy(a).lerp(b, 0.5);
    temp.quaternion.setFromUnitVectors(up, b.clone().sub(a).normalize());
    temp.scale.set(width, a.distanceTo(b), depth);
    temp.updateMatrix();
    pieces.push(temp.matrix.clone());
  }
  // The eastern cable span leaves the tunnel on Yerba Buena and sweeps onto the Oakland skyway.
  const deck = [
    [-122.36353, 37.81099],
    [-122.36143, 37.81329],
    [-122.35439, 37.8176],
    [-122.35139, 37.81865],
    [-122.34512, 37.8197],
    [-122.32776, 37.822],
    [-122.31023, 37.8251],
    [-122.30504, 37.82436],
  ].map(([lon, lat], i) => geo(lon, lat, i < 5 ? 2.7 : 2.7 - (i - 4) * 0.7));
  const box = new T.BoxGeometry(1, 1, 1);
  const deckSurface = new T.MeshLambertMaterial({ color: 0x9b99aa });
  const axis = new T.Vector3(0, 0, 1);
  for (let i = 1; i < deck.length; i++) {
    const a = deck[i - 1],
      b = deck[i],
      length = a.distanceTo(b);
    const segment = new T.Mesh(box, deckSurface);
    segment.position.copy(a).lerp(b, 0.5);
    segment.quaternion.setFromUnitVectors(axis, b.clone().sub(a).normalize());
    segment.scale.set(1.7, 0.22, length + 0.08);
    scene.add(segment);
    const n = Math.ceil(length / 6);
    for (let j = 0; j < n; j++) {
      const p = a.clone().lerp(b, j / n);
      beam(new T.Vector3(p.x, -0.15, p.z), p, 0.93, 0.31);
    }
  }
  const tower = deck[1].clone().lerp(deck[2], 0.32),
    top = tower.clone();
  top.y = 7.3;
  beam(tower, top, 0.47, 0.48);
  for (const end of [deck[0], deck[2]]) {
    for (let j = 1; j <= 12; j++) {
      const foot = tower.clone().lerp(end, j / 12);
      for (const side of [-1, 1]) {
        const attachment = foot.clone();
        attachment.x += side * 0.44;
        attachment.z += side * 0.62;
        beam(top, attachment, 0.045, 0.045);
      }
    }
  }
  const steel = new T.InstancedMesh(box, silver, pieces.length);
  pieces.forEach((m, i) => steel.setMatrixAt(i, m));
  scene.add(steel);
  const block = new T.Mesh(box, concrete);
  block.position.copy(anchorage);
  block.position.y = 1.5;
  block.scale.set(2.65, 3.1, 2.65);
  scene.add(block);
}
