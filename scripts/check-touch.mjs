import { createTestHarness } from "wrangler";
import { chromium } from "playwright-core";
const b = await chromium.launch({
  channel: "chrome",
  headless: true,
  args: [
    "--enable-webgl",
    "--ignore-gpu-blocklist",
    "--enable-unsafe-swiftshader",
  ],
});
const server = createTestHarness({ workers: [{configPath: "./wrangler.jsonc"}] });
try {
  const { url } = await server.listen();
  const p = await b.newPage({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    deviceScaleFactor: 2,
  });
  p.on("response", (r) => {
    if (r.status() >= 400) console.log("HTTP", r.status(), r.url());
  });
  await p.goto(url.toString());
  await p.evaluate(() => document.fonts.ready);
  await p.screenshot({ path: "screenshots/mobile.png" });
  await p.tap("#start");
  await p.waitForSelector("#touch:visible");
  await p.tap('[data-bit="2"]');
  await p.tap('[data-bit="4"]');
  const fps = await p.evaluate(
    () =>
      new Promise((resolve) => {
        let n = 0,
          s = performance.now();
        function step(t) {
          n++;
          if (t - s > 3000) resolve(Math.round((n * 1000) / (t - s)));
          else requestAnimationFrame(step);
        }
        requestAnimationFrame(step);
      }),
  );
  console.log("Touch emulation FPS", fps);
  await p.route("**/api/score?*", (r) => r.abort());
  await p.waitForSelector("#post", { timeout: 150000 });
  await p.tap("#post");
  await p.waitForFunction(
    () => JSON.parse(localStorage.queue || "[]").length === 1,
  );
  await p.unroute("**/api/score?*");
  await p.evaluate(() => window.dispatchEvent(new Event("online")));
  await p.waitForFunction(
    () => JSON.parse(localStorage.queue || "[]").length === 0,
  );
  console.log("Queued score retried");
  await p.reload();
  await p.tap("#board");
  await p.waitForSelector(".mine");
  console.log("Retried score persisted");
  await p.reload();
  await p.route("**/api/run-start?*", (r) => r.abort());
  await p.tap("#start");
  await p.waitForSelector("#hud:visible");
  await p.waitForFunction(
    () => Number(document.querySelector("#score").textContent) > 5,
  );
  console.log("API-offline play verified");
} finally {
  await server.close();
  await b.close();
}
