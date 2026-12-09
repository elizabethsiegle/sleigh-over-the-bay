import assert from "node:assert/strict";
import { chromium } from "playwright-core";

const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  for (const quality of ["high", "low"]) {
    const page = await browser.newPage({
      viewport: { width: 1365, height: 900 },
      deviceScaleFactor: 2,
    });
    await page.addInitScript(
      (q) => localStorage.setItem("quality", q),
      quality,
    );
    await page.goto("http://127.0.0.1:5173/");
    await page.route("**/api/run-start?*", (route) =>
      route.fulfill({ json: { seed: 3752583942, runId: "test" } }),
    );
    await page.click("#start");
    await page.waitForFunction(
      () => Number(document.querySelector("#score").textContent) > 0,
    );
    const report = await page.evaluate(async () => {
      const entry = performance
        .getEntriesByType("resource")
        .find((r) => new URL(r.name).pathname === "/src/flight.ts");
      const { Flight } = await import(entry.name);
      const tick = Flight.prototype.tick;
      const samples = document.createElement("canvas");
      samples.width = 96;
      samples.height = 36;
      const ctx = samples.getContext("2d", { willReadFrequently: true });
      return new Promise((resolve) => {
        let frames = 0;
        // Accelerate the fixed-step simulation while keeping the real camera and
        // render loop. Keep the pilot alive through the full landmark circuit.
        Flight.prototype.tick = function () {
          if (!frames && !Object.hasOwn(this.world, "draw")) {
            const draw = this.world.draw.bind(this.world);
            this.world.draw = (...args) => {
              draw(...args);
              ctx.drawImage(
                this.world.renderer.domElement,
                0,
                0,
                samples.width,
                samples.height,
              );
              const pixels = ctx.getImageData(
                0,
                0,
                samples.width,
                samples.height,
              ).data;
              let black = 0;
              for (let i = 0; i < pixels.length; i += 4) {
                if (pixels[i] + pixels[i + 1] + pixels[i + 2] < 15) black++;
              }
              frames++;
              const blankRegion =
                black > samples.width * samples.height * 0.035;
              if (blankRegion || this.d >= this.world.length) {
                delete this.world.draw;
                Flight.prototype.tick = tick;
                resolve({ frames, blankRegion, black, distance: this.d });
              }
            };
          }
          for (let i = 0; i < 8; i++) {
            this.hp = 3;
            tick.call(this);
          }
        };
      });
    });
    console.log(quality, report);

    assert.equal(report.blankRegion, false);
    await page.close();
  }
} finally {
  await browser.close();
}
