// Render the same GLB meshes used in flight into small offline guide illustrations.
import { chromium } from "playwright-core";
import { createServer } from "vite";
import { mkdir, writeFile } from "node:fs/promises";
const server = await createServer({ server: { port: 0 } });
await server.listen();
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const page = await browser.newPage();
  await page.goto(server.resolvedUrls.local[0]);
  const thumbnails = await page.evaluate(async () => {
    const { World } = await import("/src/world.ts");
    const { hazards } = await import("/src/hazards.ts");
    const source = new World(document.querySelector("#world"));
    await source.load();
    const threeURL = performance
      .getEntriesByType("resource")
      .find((r) => new URL(r.name).pathname.endsWith("/deps/three.js")).name;
    const T = await import(threeURL);
    const renderer = new T.WebGLRenderer({ alpha: true, antialias: true });
    renderer.setSize(112, 112);
    const scene = new T.Scene(),
      camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.01, 100);
    scene.add(new T.HemisphereLight(0xfff5de, 0xcbb3cd, 1.9));
    const sun = new T.DirectionalLight(0xffeddb, 2.4);
    sun.position.set(-4, 7, 6);
    scene.add(sun);
    const images = {};
    for (const id of Object.keys(hazards)) {
      const model = source.clone(id);
      scene.add(model);
      const box = new T.Box3().setFromObject(model),
        center = box.getCenter(new T.Vector3());
      const radius = box.getSize(new T.Vector3()).length() * 0.49;
      camera.left = camera.bottom = -radius;
      camera.right = camera.top = radius;
      camera.updateProjectionMatrix();
      camera.position
        .copy(center)
        .add(
          new T.Vector3(0.45, 0.32, 1).normalize().multiplyScalar(radius * 4),
        );
      camera.lookAt(center);
      renderer.render(scene, camera);
      images[id] = renderer.domElement
        .toDataURL("image/webp", 0.95)
        .split(",")[1];
      scene.remove(model);
    }
    return images;
  });
  await mkdir("public/assets/kit", { recursive: true });
  for (const [id, data] of Object.entries(thumbnails))
    await writeFile(
      "public/assets/kit/" + id + ".webp",
      Buffer.from(data, "base64"),
    );
} finally {
  await browser.close();
  await server.close();
}
