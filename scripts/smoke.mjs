import assert from "node:assert/strict";
import { createTestHarness } from "wrangler";
import { chromium } from "playwright-core";
const browser = await chromium.launch({
  channel: "chrome",
  headless: true,
  args: [
    "--enable-webgl",
    "--ignore-gpu-blocklist",
    "--enable-unsafe-swiftshader",
    "--autoplay-policy=no-user-gesture-required",
  ],
});
const server = createTestHarness({ workers: [{configPath: "./wrangler.jsonc"}] });
try {
  const { url } = await server.listen();
  const page = await browser.newPage({
    viewport: { width: 1365, height: 900 },
  });
  page.on("pageerror", (e) => console.log("PAGE ERROR", e.message));
  page.on("console", (m) => {
    if (m.type() === "error") console.log("CONSOLE", m.text().slice(0, 600));
  });
  await page.goto(url.toString());
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: "screenshots/flight-deck.png" });
  let boardRequests = 0;
  page.on("request", request => {
    if (new URL(request.url()).pathname === "/api/leaderboard") boardRequests++;
  });
  await page.click("#board");
  await page.getByText("No flights recorded yet.", {exact:false}).waitFor();
  const rows = await page.locator("#rows").elementHandle();
  for (const tab of ["#allTime", "#daily", "#allTime"]) {
    await page.click(tab);
    assert.ok(await rows.evaluate(node => node === document.getElementById("rows")));
    assert.match(await page.locator("#rows").innerText(), /No flights recorded yet/);
  }
  assert.equal(boardRequests, 1);
  await page.screenshot({path:"screenshots/leaderboard.png"});
  await page.click("#close");
  await page.click("#start");
  await page.waitForFunction(
    () => !document.getElementById("hud").hidden,
    {},
    { timeout: 45000 },
  );
  await page.keyboard.down("ArrowLeft");
  await page.waitForTimeout(450);
  await page.keyboard.up("ArrowLeft");
  await page.keyboard.down("ArrowUp");
  await page.waitForTimeout(300);
  await page.keyboard.up("ArrowUp");
  await page.waitForTimeout(3000);
  await page.keyboard.press("p");
  await page.waitForSelector("#resume");
  await page.click("#resume");
  await page.waitForTimeout(700);
  await page.screenshot({ path: "screenshots/flight.png" });
  const fps = await page.evaluate(
    () =>
      new Promise((resolve) => {
        let count = 0,
          start = performance.now();
        function step(t) {
          count++;
          if (t - start > 2500)
            resolve(Math.round((count * 1000) / (t - start)));
          else requestAnimationFrame(step);
        }
        requestAnimationFrame(step);
      }),
  );
  console.log("Observed FPS", fps);
  await page.waitForSelector("#entry", { timeout: 150000 });
  await page.fill("#entry", "BAYELF");
  await page.click("#post");
  await page.waitForFunction(() =>
    document.getElementById("receipt")?.textContent.includes("rank"),
  );
  console.log("Recorded", await page.locator("#receipt").textContent());
  await page.screenshot({ path: "screenshots/finish.png" });
  await page.reload();
  await page.click("#board");
  await page.waitForSelector(".mine");
  console.log(
    "After reload",
    await page.locator(".mine").first().textContent(),
  );
  await page.click("#allTime");
  await page.waitForSelector(".mine");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.reload();
  await page.screenshot({ path: "screenshots/mobile.png" });
} finally {
  await server.close();
  await browser.close();
}
