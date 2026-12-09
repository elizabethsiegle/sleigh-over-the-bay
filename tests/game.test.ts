import { it, expect } from "vitest";
import { SELF } from "cloudflare:test";
import { random, closePoints, multiplier, distancePoints } from "../src/rules";
it("repeats a seeded wave sequence", () => {
  const a = random(15),
    b = random(15),
    c = random(16);
  expect(Array.from({ length: 30 }, a)).toEqual(Array.from({ length: 30 }, b));
  expect(a()).not.toBe(c());
});
it("applies combo tiers, distance and boost", () => {
  expect(multiplier(2, false)).toBe(1);
  expect(multiplier(3, true)).toBe(4);
  expect(multiplier(100, true)).toBe(10);
  expect(closePoints(1, 2)).toBe(90);
  expect(distancePoints(10, 2)).toBe(40);
});
it("stores signed runs once, validates replay and ranks both boards", async () => {
  const root = "https://game.test/api/";
  const get = (path: string) => SELF.fetch(root + path + "?playerId=testpilot");
  const t = (await (await get("run-start")).json()) as any;
  const body = {
    name: "Elf",
    score: 10,
    runId: t.runId,
    proof: { seed: t.seed, frames: 30, inputs: [[1, 2]] },
  };
  const post = (b: unknown) =>
    SELF.fetch(root + "score?playerId=testpilot", {
      method: "POST",
      body: JSON.stringify(b),
    });
  for (const bad of [
    { score: 1e9 },
    { name: "?" },
    { name: "shit" },
    { runId: t.runId + "x" },
    { proof: { ...body.proof, inputs: [[2, 20]] } },
  ])
    expect((await post({ ...body, ...bad })).status).toBe(400);
  expect((await post(body)).status).toBe(200);
  expect((await post(body)).status).toBe(409);
  const board = (await (await get("leaderboard")).json()) as any;
  expect(board.best).toBe(10);
  expect(board.daily[0]).toMatchObject({ rank: 1, name: "ELF", mine: 1 });
  expect(board.allTime).toEqual(board.daily);
});

it("throttles repeated run starts by player even across IPs", async () => {
  let lastStatus = 0;
  for (let i = 0; i < 51; i++) {
    const res = await SELF.fetch(
      "https://game.test/api/run-start?playerId=rate-test",
      {
        headers: { "cf-connecting-ip": "192.0.2." + i },
      },
    );
    lastStatus = res.status;
    await res.text();
    if (i < 50) expect(lastStatus).toBe(200);
  }
  expect(lastStatus).toBe(429);
});
