import { DurableObject } from "cloudflare:workers";
const json = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
const playerOK = (s: unknown) =>
  typeof s === "string" && /^[a-zA-Z0-9_-]{3,64}$/.test(s);
const life = 24 * 3600_000;
type Ticket = { seed: number; startedAt: number; runId: string };
export class Leaderboard extends DurableObject<Env> {
  get sql() {
    return this.ctx.storage.sql;
  }
  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    this.sql.exec(`
 CREATE TABLE IF NOT EXISTS scores(run TEXT PRIMARY KEY,player TEXT,name TEXT,score INTEGER,createdAt TEXT,day TEXT);
 CREATE INDEX IF NOT EXISTS by_score ON scores(score DESC);
 CREATE INDEX IF NOT EXISTS by_day ON scores(day,score DESC);
 CREATE TABLE IF NOT EXISTS limits(k TEXT PRIMARY KEY,n INTEGER,bucket INTEGER);
 CREATE TABLE IF NOT EXISTS used(id TEXT PRIMARY KEY,t INTEGER);
 `);
  }
  async sign(id: string) {
    let key = this.ctx.storage.kv.get<Uint8Array>("key");
    if (!key) {
      key = crypto.getRandomValues(new Uint8Array(32));
      this.ctx.storage.kv.put("key", key);
    }
    const k = await crypto.subtle.importKey(
      "raw",
      key,
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["sign"],
    );
    return Array.from(
      new Uint8Array(
        await crypto.subtle.sign("HMAC", k, new TextEncoder().encode(id)),
      ),
      (b) => b.toString(16).padStart(2, "0"),
    ).join("");
  }
  allowed(ip: string, p: string) {
    const bucket = Math.floor(Date.now() / 60000);
    this.sql.exec("DELETE FROM limits WHERE bucket<?", bucket);
    return ["i" + ip, "p" + p]
      .map(
        (k) =>
          this.sql
            .exec<{
              n: number;
            }>(
              "INSERT INTO limits VALUES(?,1,?) ON CONFLICT(k) DO UPDATE SET n=n+1 RETURNING n",
              k,
              bucket,
            )
            .one().n,
      )
      .every((n) => n <= 50);
  }
  async fetch(req: Request) {
    const url = new URL(req.url),
      path = url.pathname,
      player = url.searchParams.get("playerId") || "guest",
      now = Date.now(),
      ip = req.headers.get("cf-connecting-ip") || "local";
    if (path === "/api/leaderboard" && req.method === "GET") {
      const limit = Math.max(
          1,
          Math.min(100, Number(url.searchParams.get("limit")) || 20),
        ),
        day = new Date(now).toISOString().slice(0, 10);
      const board = (today: boolean) => {
        const rows = this.sql
          .exec(
            "SELECT name,score,createdAt,player=? AS mine FROM scores " +
              (today ? "WHERE day=? " : "") +
              "ORDER BY score DESC,createdAt,run LIMIT ?",
            player,
            ...(today ? [day] : []),
            Math.floor(limit),
          )
          .toArray();
        return rows.map((r, i) => ({ ...r, rank: i + 1 }));
      };
      return json({
        daily: board(true),
        allTime: board(false),
        best: this.sql
          .exec("SELECT MAX(score) AS best FROM scores WHERE player=?", player)
          .one().best,
      });
    }
    if (!playerOK(player)) return json({ error: "Invalid player" }, 400);
    if (!this.allowed(ip, player))
      return json({ error: "Try again shortly" }, 429);
    if (path === "/api/run-start" && req.method === "GET") {
      const seed = crypto.getRandomValues(new Uint32Array(1))[0],
        base = [now, seed, crypto.randomUUID(), player].join(".");
      return json({
        runId: base + "." + (await this.sign(base)),
        startedAt: now,
        seed,
      } satisfies Ticket);
    }
    if (path === "/api/score" && req.method === "POST") {
      if (Number(req.headers.get("content-length")) > 100000)
        return json({ error: "Replay too large" }, 413);
      const reader = req.body?.getReader();
      if (!reader) return json({ error: "Missing score" }, 400);
      let raw = "",
        size = 0;
      const decoder = new TextDecoder();
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        size += value.length;
        if (size > 100000) {
          await reader.cancel();
          return json({ error: "Replay too large" }, 413);
        }
        raw += decoder.decode(value, { stream: true });
      }
      let body;
      try {
        body = JSON.parse(raw + decoder.decode());
      } catch {
        return json({ error: "Invalid JSON" }, 400);
      }
      const { name, score, runId, proof } = body || {};
      if (
        typeof name !== "string" ||
        !/^[A-Za-z0-9_-]{3,12}$/.test(name) ||
        /fuck|shit|cunt|nigg|bitch/i.test(name) ||
        typeof runId !== "string" ||
        runId.length > 220
      )
        return json({ error: "Choose a 3–12 character arcade name" }, 400);
      const [start, seed, uuid, owner, sig, ...extra] = runId.split("."),
        elapsed = now - Number(start);
      if (
        extra.length ||
        owner !== player ||
        elapsed < 0 ||
        elapsed > life ||
        sig !== (await this.sign([start, seed, uuid, owner].join(".")))
      )
        return json({ error: "Invalid or expired run" }, 400);
      if (
        !Number.isSafeInteger(score) ||
        score < 0 ||
        !proof ||
        proof.seed !== Number(seed) ||
        !Number.isSafeInteger(proof.frames) ||
        proof.frames < 1 ||
        proof.frames > 60 * 7200 ||
        proof.frames / 60 > elapsed / 1000 + 2 ||
        score > (proof.frames / 60) * 1800 + 25 ||
        !Array.isArray(proof.inputs) ||
        proof.inputs.length > 10000
      )
        return json({ error: "Invalid run proof" }, 400);
      let prev = -1;
      for (const item of proof.inputs) {
        if (
          !Array.isArray(item) ||
          item.length !== 2 ||
          !Number.isInteger(item[0]) ||
          item[0] <= prev ||
          item[0] > proof.frames ||
          !Number.isInteger(item[1]) ||
          item[1] < 0 ||
          item[1] > 15
        )
          return json({ error: "Invalid inputs" }, 400);
        prev = item[0];
      }
      return this.ctx.storage.transactionSync(() => {
        this.sql.exec("DELETE FROM used WHERE t<?", now - life);
        if (
          this.sql.exec("SELECT 1 FROM used WHERE id=?", runId).toArray().length
        )
          return json({ error: "Run already submitted" }, 409);
        const date = new Date(now).toISOString();
        this.sql.exec("INSERT INTO used VALUES(?,?)", runId, Number(start));
        this.sql.exec(
          "INSERT INTO scores VALUES(?,?,?,?,?,?)",
          runId,
          player,
          name.toUpperCase(),
          score,
          date,
          date.slice(0, 10),
        );
        const rank =
          1 +
          Number(
            this.sql
              .exec(
                "SELECT COUNT(*) AS n FROM scores WHERE score>? OR (score=? AND (createdAt<? OR (createdAt=? AND run<?)))",
                score,
                score,
                date,
                date,
                runId,
              )
              .one().n,
          );
        this.sql.exec(
          `DELETE FROM scores WHERE run IN (
             SELECT run FROM scores ORDER BY score DESC,createdAt,run LIMIT -1 OFFSET 10000
           ) AND run NOT IN (
             SELECT run FROM scores WHERE day=? ORDER BY score DESC,createdAt,run LIMIT 100
           )`,
          date.slice(0, 10),
        );
        return json({ rank });
      });
    }
    return json({ error: "Unknown route" }, 404);
  }
}
export default {
  fetch(req: Request, env: Env) {
    return env.BOARD.get(env.BOARD.idFromName("global")).fetch(req);
  },
};
