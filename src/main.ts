import "./postcard";
import "./style.css";
import { icon, items, sprite } from "./icons";
import { hazards } from "./hazards";
import * as audio from "./audio";
import type { Flight, Result } from "./flight";
const $ = <E extends HTMLElement = HTMLElement>(id: string) =>
  document.getElementById(id) as E;
const player = localStorage.getItem("pilotId") || crypto.randomUUID();
localStorage.setItem("pilotId", player);
const fmt = (n: number) => String(n).padStart(6, "0");
$("best").textContent = fmt(Number(localStorage.getItem("best")) || 0);
$("logo").append(
  sprite(
    [
      "    aa    ",
      " a  aa  a ",
      "  a aa a  ",
      "   aaaa   ",
      "aaaaaaaaaa",
      "aaaaaaaaaa",
      "   aaaa   ",
      "  a aa a  ",
      " a  aa  a ",
      "    aa    ",
    ],
    ["81e9bd"],
    25,
  ),
);
for (const [name, desc, color, rows, palette] of items) {
  const d = document.createElement("div");
  d.className = "item";
  d.style.setProperty("--ink", color);
  d.append(sprite(rows, palette, 43));
  const t = document.createElement("div");
  t.innerHTML = "<strong>" + name + "</strong><small>" + desc + "</small>";
  d.append(t);
  $("kit").append(d);
}
for (const [model, name] of Object.entries(hazards)) {
  const entry = document.createElement("li");
  const picture = new Image(46, 46);
  picture.src = "/assets/kit/" + model + ".webp";
  picture.alt = "";
  entry.append(picture, document.createTextNode(name));
  $("hazards").append(entry);
}
const sound = () =>
  ($("sound").innerHTML =
    icon(audio.muted ? "mute" : "sound") +
    (audio.muted ? "Sound off" : "Sound on"));
sound();
$("sound").onclick = () => {
  audio.toggle();
  sound();
};
$("settings").innerHTML = icon("settings");
let game: Flight | undefined,
  starting = false,
  ticket: { seed: number; runId: string } | null = null,
  last: Result | undefined,
  modal = "",
  activeTab: "daily" | "allTime" = "daily";
let ready: Promise<Flight> | undefined;
const api = (path: string, opts?: RequestInit) =>
  fetch(
    "/api/" + path + (path.includes("?") ? "&" : "?") + "playerId=" + player,
    { ...opts, signal: AbortSignal.timeout(5000) },
  );
const grannyPortrait = sprite(
  [
    "       dd       ",
    "     ddddd      ",
    "    aaaaaaaa    ",
    "   aaaaaaaaaa   ",
    "  aaddddddddaa  ",
    "  ddbbbbbbbbdd  ",
    "  dbcccbcccb bd ",
    "  dbcdcbcdcb bd ",
    "  dbcccbbcccbbd ",
    "   dbbbbbbbbbd  ",
    "    bbcbbcbbb   ",
    "     bbccbbb    ",
    "    aabbbbaa    ",
    "   dddaaddddd   ",
    "  dddddaaddddd  ",
    "  ddddddaadddd  ",
  ],
  ["428570", "f4b591", "443547", "fff0d4"],
  38,
);
$("quip").style.setProperty(
  "--granny",
  "url(" + grannyPortrait.toDataURL() + ")",
);
const timers: Record<string, number> = {};
function notify(s: string, quip = false) {
  const key = quip ? "quip" : "toast";
  $(key).textContent = s;
  clearTimeout(timers[key]);
  timers[key] = window.setTimeout(() => ($(key).textContent = ""), 2300);
}
function panel(id: string, title: string, content: string, closable = true) {
  modal = id;
  $("overlay").hidden = false;
  $("panel").innerHTML =
    (closable
      ? '<button id="close" class="close" aria-label="Close">×</button>'
      : "") +
    '<h2 id="panel-title">' +
    title +
    "</h2>" +
    content;
  if (closable) $("close").onclick = dismiss;
  $("panel").querySelector<HTMLElement>("button,input")?.focus();
}
function hide() {
  modal = "";
  $("overlay").hidden = true;
}
function dismiss() {
  if (game?.state === "paused") paused();
  else if (game?.state === "over" && last) over(last);
  else hide();
}
function menu() {
  hide();
  if (game) {
    game.running = false;
    game.state = "idle";
    game.clear();
  }
  $("world").hidden = true;
  $("cover").hidden = $("splash").hidden = false;
  $("hud").hidden = $("touch").hidden = true;
  $("location").hidden = false;
  $("quip").textContent = $("toast").textContent = "";
}
function pauseIfNeeded() {
  if (game?.running) game.pause(true);
}
function paused() {
  panel(
    "pause",
    "FLIGHT PAUSED",
    '<p>Grandma’s catching her breath.</p><div class="actions"><button id="resume" class="primary">▶ RESUME</button><button id="home" class="secondary">Flight deck</button></div>',
    false,
  );
  $("resume").onclick = resume;
  $("home").onclick = menu;
}
function resume() {
  hide();
  game?.pause(false);
}
function pause() {
  if (game?.running) {
    game.pause(true);
    paused();
  } else if (modal === "pause") resume();
}
$("pause").onclick = pause;
function settings() {
  pauseIfNeeded();
  panel(
    "settings",
    "SETTINGS",
    '<label>Arcade name<input id="pilot" maxlength="12" minlength="3" pattern="[A-Za-z0-9_-]{3,12}" autocomplete="off"></label><label>Graphics quality<select id="quality"><option value="high">High · glow and shadows</option><option value="low">Low · faster rendering</option></select></label><button class="primary" id="save">SAVE</button>',
  );
  const input = $<HTMLInputElement>("pilot");
  input.value = localStorage.getItem("name") || "PILOT";
  const q = $<HTMLSelectElement>("quality");
  q.value =
    localStorage.getItem("quality") ||
    (matchMedia("(pointer:coarse)").matches ? "low" : "high");
  $("save").onclick = () => {
    if (!validName(input)) return;
    localStorage.setItem("name", input.value.toUpperCase());
    localStorage.setItem("quality", q.value);
    if (game) {
      game.world.quality = q.value === "high";
      game.world.resize();
    }
    dismiss();
  };
}
function validName(i: HTMLInputElement) {
  i.setCustomValidity(
    /^[A-Za-z0-9_-]{3,12}$/.test(i.value) &&
      !/fuck|shit|cunt|nigg|bitch/i.test(i.value)
      ? ""
      : "Use 3–12 family-friendly letters, digits, dashes or underscores.",
  );
  return i.reportValidity();
}
$("settings").onclick = settings;
$("help").onclick = () => {
  pauseIfNeeded();
  panel(
    "help",
    "FLIGHT GUIDE",
    `<p>The sleigh flies forward on its own. Survive longer to score more.</p>
     <ul class="guide-list">
       <li><span aria-hidden="true">↔</span><div><b>Steer around trouble</b><br>${matchMedia("(pointer:coarse)").matches ? "Hold the left or right screen arrow. Hold ▲ to climb or ▼ to dive." : "Hold ← or → to steer. Hold ↑ to climb or ↓ to dive. WASD also works."}</div></li>
       <li><i class="marker peril" aria-hidden="true"></i><div><b>Dodge orange circles</b><br>Each hit costs a heart. Skim past a hazard for bonus points.</div></li>
       <li><i class="marker treat" aria-hidden="true"></i><div><b>Fly into green diamonds</b><br>Grab cookies for points, cocoa for a shield, mint for speed or yarn for a heart.</div></li>
     </ul>
     <button class="primary" id="guide-done">${game?.state === "paused" ? "RESUME FLIGHT" : "GOT IT"}</button>`,
  );
  $("guide-done").onclick = game?.state === "paused" ? resume : dismiss;
};
async function load() {
  if (!ready)
    ready = (async () => {
      const [{ World }, { Flight: Engine }] = await Promise.all([
        import("./world"),
        import("./flight"),
      ]);
      const w = new World($("world"));
      w.quality =
        (localStorage.getItem("quality") ||
          (matchMedia("(pointer:coarse)").matches ? "low" : "high")) === "high";
      await w.load();
      w.resize();
      game = new Engine(
        w,
        (s, h, m) => {
          $("score").textContent = fmt(s);
          $("health").textContent = "♥".repeat(h) + "♡".repeat(3 - h);
          $("mult").textContent = "×" + m;
        },
        notify,
        over,
      );
      return game;
    })().catch((e) => {
      ready = undefined;
      $("world").replaceChildren();
      throw e;
    });
  return ready;
}
async function start() {
  if (starting) return;
  starting = true;
  hide();
  $("world").hidden = false;
  $("start").textContent = "LOADING…";
  try {
    const [g, token] = await Promise.all([
      load(),
      api("run-start")
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => null),
    ]);
    ticket = token;
    last = undefined;
    $("cover").hidden = $("splash").hidden = $("location").hidden = true;
    $("hud").hidden = false;
    $("touch").hidden = !matchMedia("(pointer:coarse)").matches;
    g.world.resize();
    g.start(token?.seed ?? crypto.getRandomValues(new Uint32Array(1))[0]);
    notify("Seatbelt? I crocheted one.", true);
  } catch (e) {
    console.error(e);
    menu();
    panel(
      "error",
      "FLIGHT DELAY",
      "<p>The 3D scene could not load. Check WebGL2 is enabled, then try again.</p>",
    );
  } finally {
    starting = false;
    $("start").textContent = "▶ START RUN";
  }
}
$("start").onclick = () => {
  audio.activate();
  void start();
};
type Pending = {
  runId: string;
  name: string;
  score: number;
  proof: { seed: number; frames: number; inputs: number[][] };
};
const queue = (): Pending[] =>
  JSON.parse(localStorage.getItem("queue") || "[]");
let syncing = false;
async function flush() {
  if (syncing) return;
  syncing = true;
  try {
    for (const row of queue()) {
      let r;
      try {
        r = await api("score", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(row),
        });
      } catch {
        break;
      }
      if (r.status === 429 || r.status >= 500) break;
      if (r.ok || r.status === 409 || r.status === 400) {
        localStorage.setItem(
          "queue",
          JSON.stringify(queue().filter((x) => x.runId !== row.runId)),
        );
        if (row.runId === ticket?.runId) {
          const j = await r.json();
          submitStatus = r.ok
            ? "Global rank #" + j.rank
            : r.status === 409
              ? "Score recorded"
              : j.error;
        }
      }
    }
  } finally {
    syncing = false;
  }
}
window.addEventListener("online", () => void flush());
setInterval(() => void flush(), 30000);
void flush();
let submitted = "",
  submitStatus = "";
function over(r: Result) {
  last = r;
  $("touch").hidden = true;
  const best = Math.max(r.score, Number(localStorage.getItem("best")) || 0);
  localStorage.setItem("best", String(best));
  $("best").textContent = fmt(best);
  panel(
    "over",
    "FLIGHT COMPLETE",
    '<p>“Next year, we’re taking the ferry.” — Grandma</p><div class="row"><b>FINAL SCORE</b><b>' +
      fmt(r.score) +
      '</b></div><div class="row"><span>Best combo</span><span>' +
      r.combo +
      '</span></div><label>Arcade name<input id="entry" maxlength="12"></label><p id="receipt"></p><div class="actions"><button class="primary" id="replay">▶ REPLAY</button><button class="secondary" id="post">Post score</button></div><div class="actions"><button class="secondary" id="rank">Leaderboard</button><button class="secondary" id="return">Flight deck</button></div>',
    false,
  );
  const i = $<HTMLInputElement>("entry");
  i.value = localStorage.getItem("name") || "PILOT";
  $("post").hidden = !ticket || submitted === ticket.runId;
  $("receipt").textContent = !ticket
    ? "Offline flight · personal best saved"
    : submitted === ticket.runId
      ? submitStatus
      : "";
  $("replay").onclick = () => void start();
  $("return").onclick = menu;
  $("rank").onclick = () => void board();
  $("post").onclick = async () => {
    if (!ticket || !validName(i)) return;
    const name = i.value.toUpperCase();
    localStorage.setItem("name", name);
    submitted = ticket.runId;
    localStorage.setItem(
      "queue",
      JSON.stringify([
        ...queue(),
        {
          name,
          runId: ticket.runId,
          score: r.score,
          proof: { seed: r.seed, frames: r.frames, inputs: r.inputs },
        },
      ]),
    );
    submitStatus = "Saved · submission queued";
    $("post").hidden = true;
    await flush();
    if (modal === "over") $("receipt").textContent = submitStatus;
  };
}
async function board() {
  pauseIfNeeded();
  panel(
    "board",
    "LEADERBOARD",
    '<div class="tabs"><button id="daily">Daily</button><button id="allTime">All time</button></div><div id="rows">Loading scores…</div>',
  );
  type Row = { rank: number; name: string; mine: number; score: number };
  let boards: Record<typeof activeTab, Row[]> | undefined;
  const rows = $("rows");
  function render() {
    for (const id of ["daily", "allTime"] as const) {
      $(id).classList.toggle("on", id === activeTab);
      $(id).setAttribute("aria-pressed", String(id === activeTab));
    }
    if (!boards) return;
    const entries = boards[activeTab];
    if (!entries.length) {
      rows.textContent = "No flights recorded yet. Take the first run!";
      return;
    }
    const list = document.createDocumentFragment();
    for (const row of entries) {
      const div = document.createElement("div");
      div.className = "row" + (row.mine ? " mine" : "");
      for (const value of [
        "#" + row.rank,
        row.name + (row.mine ? " · YOU" : ""),
        fmt(row.score),
      ]) {
        const el = document.createElement("span");
        el.textContent = value;
        div.append(el);
      }
      list.append(div);
    }
    rows.replaceChildren(list);
  }
  for (const id of ["daily", "allTime"] as const) {
    $(id).onclick = () => {
      if (activeTab === id) return;
      activeTab = id;
      render();
    };
  }
  render();
  try {
    await flush();
    const res = await api("leaderboard?limit=20");
    if (!res.ok) throw Error();
    boards = await res.json();
    if (modal === "board" && rows.isConnected) render();
  } catch {
    rows.textContent = "Leaderboard offline. Your flight deck is ready.";
  }
}
$("board").onclick = () => void board();
const keyBits: Record<string, number> = {
  arrowleft: 1,
  a: 1,
  arrowright: 2,
  d: 2,
  arrowup: 4,
  w: 4,
  arrowdown: 8,
  s: 8,
};
window.addEventListener("keydown", (e) => {
  if ((e.target as HTMLElement).matches("input,select")) return;
  const k = e.key.toLowerCase();
  if (k === "escape" && modal) {
    if (modal === "pause") resume();
    else if (modal !== "over") dismiss();
    return;
  }
  if ((k === "p" || k === " ") && (game?.running || modal === "pause")) {
    e.preventDefault();
    if (!e.repeat) pause();
  }
  if (
    k === "r" &&
    !e.repeat &&
    game &&
    ["play", "over", "paused"].includes(game.state)
  )
    void start();
  if (keyBits[k] && game?.running) {
    e.preventDefault();
    game.mask |= keyBits[k];
  }
});
window.addEventListener("keyup", (e) => {
  if (game) game.mask &= ~(keyBits[e.key.toLowerCase()] || 0);
});
for (const b of document.querySelectorAll<HTMLElement>("[data-bit]")) {
  const bit = Number(b.dataset.bit);
  b.onpointerdown = (e) => {
    e.preventDefault();
    b.setPointerCapture(e.pointerId);
    if (game) game.mask |= bit;
  };
  b.onlostpointercapture = () => {
    if (game) game.mask &= ~bit;
  };
}
document.addEventListener("visibilitychange", () => {
  if (document.hidden && game?.running) pause();
});
