import assert from "node:assert/strict";
import { chromium } from "playwright-core";
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const page = await browser.newPage({
    viewport: { width: 800, height: 780 },
    deviceScaleFactor: 2,
  });
  await page.goto("http://127.0.0.1:5173");
  await page.click("#start");
  await page.waitForFunction(
    () => Number(document.querySelector("#score").textContent) > 0,
  );
  await page.keyboard.press("p");
  await page.waitForSelector("#resume");
  const score = await page.locator("#score").innerText();
  for (const width of [1480, 640, 1120]) {
    await page.setViewportSize({ width, height: 780 });
    await page.waitForFunction(() => {
      const world = document.querySelector("#world"),
        canvas = world.querySelector("canvas");
      return canvas.width === Math.floor(world.clientWidth * 1.5);
    });
    // Sample the composited result on both sides of the modal. A blank canvas
    // produces a single flat overlay color throughout either strip.
    const shot = await page.locator("#screen").screenshot({ scale: "css" });
    const ranges = await page.evaluate(async (base64) => {
      const img = new Image();
      img.src = "data:image/png;base64," + base64;
      await img.decode();
      const c = document.createElement("canvas");
      c.width = img.width;
      c.height = img.height;
      const ctx = c.getContext("2d");
      ctx.drawImage(img, 0, 0);
      return [0.08, 0.92].map((x) => {
        const pixels = ctx.getImageData(
          Math.floor(x * c.width),
          Math.floor(c.height * 0.18),
          1,
          Math.floor(c.height * 0.63),
        ).data;
        let min = 765,
          max = 0;
        for (let i = 0; i < pixels.length; i += 4) {
          const sum = pixels[i] + pixels[i + 1] + pixels[i + 2];
          min = Math.min(min, sum);
          max = Math.max(max, sum);
        }
        return max - min;
      });
    }, shot.toString("base64"));
    assert.ok(
      ranges.every((n) => n > 12),
      "Blank paused frame at width " + width + " with color ranges " + ranges,
    );
    assert.equal(await page.locator("#score").innerText(), score);
  }
  await page.click("#resume");
  await page.waitForFunction(
    (old) => Number(document.querySelector("#score").textContent) > Number(old),
    score,
  );
  console.log(
    "Paused frames cover both edges at all three widths; flight resumes.",
  );
} finally {
  await browser.close();
}
