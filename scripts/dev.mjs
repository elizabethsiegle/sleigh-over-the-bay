import { spawn } from "node:child_process";
import { mkdirSync } from "node:fs";
mkdirSync("dist", { recursive: true });
const run = (name, args) =>
  spawn("node_modules/.bin/" + name, args, { stdio: "inherit" });
const jobs = [
  run("wrangler", ["dev", "--port", "8787", "--ip", "127.0.0.1", "--local"]),
  run("vite", process.argv.slice(2)),
];
function stop() {
  for (const j of jobs) j.kill();
}
for (const j of jobs) j.once("exit", stop);
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
