let ctx: AudioContext | undefined;
let beat = -1;
export let muted = localStorage.getItem("mute") === "1";
export function activate() {
  ctx ??= new AudioContext();
  void ctx.resume();
}
export function toggle() {
  muted = !muted;
  localStorage.setItem("mute", muted ? "1" : "0");
  activate();
}
export function tone(
  hz: number,
  duration = 0.15,
  type: OscillatorType = "sine",
  volume = 0.045,
) {
  if (!ctx || muted) return;
  const o = ctx.createOscillator(),
    g = ctx.createGain(),
    t = ctx.currentTime;
  o.type = type;
  o.frequency.value = hz;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(volume, t + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, t + duration);
  o.connect(g).connect(ctx.destination);
  o.start();
  o.stop(t + duration + 0.02);
}
export function music(t: number) {
  const b = Math.floor(t / 0.36);
  if (b === beat) return;
  beat = b;
  const seq = [76, 0, 71, 74, 0, 67, 71, 0, 74, 78, 0, 71, 69, 0, 66, 0];
  const n = seq[b % 16];
  if (n) tone(440 * 2 ** ((n - 69) / 12), 0.38, "sine", 0.023);
  if (b % 4 === 0)
    tone([196, 165, 220, 147][Math.floor(b / 4) % 4], 0.48, "triangle", 0.028);
}
