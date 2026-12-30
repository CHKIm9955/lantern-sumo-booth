// Everything that is only for show: sparks, ripples, rising ghosts, floating points, the big caption, screen shake.
import { SEATS } from "./seats.js";

export function createFx() {
  const fx = { sparks: [], ripples: [], ghosts: [], floats: [], caption: null, shake: 0, calm: false };
  const r = Math.random;
  const spray = (n, x, y, rgb, speed, life, extra = {}) => {
    for (let k = 0; k < (fx.calm ? n / 2 : n); k++) { const a = r() * 6.283, v = speed * (0.3 + r()); fx.sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 0, life: life * (0.6 + r() * 0.6), rgb, ...extra }); }
  };
  fx.say = (text, { dur = 1.4, col = "#fff3d6", small = false, sub = "", detail = "" } = {}) => { fx.caption = { text, sub, detail, t: 0, dur, col, small }; };
  fx.clear = () => { fx.sparks = []; fx.ripples = []; fx.ghosts = []; fx.floats = []; fx.caption = null; fx.shake = 0; };
  fx.fireworks = (i, n = 1) => {
    for (let k = 0; k < n; k++) { const x = (r() - 0.5) * 2.6, y = -0.75 - r() * 0.45; for (let m = 0; m < 40; m++) { const a = (m / 40) * 6.283, v = 0.6 + r() * 0.5; fx.sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 0, life: 1 + r() * 0.5, rgb: SEATS[i].rgb, g: 0.35 }); } }
  };
  fx.on = (e) => {
    const type = e.type.replace("demo:", "");
    if (type === "dash") for (let k = 0; k < 7; k++) { const a = e.ang + Math.PI + (r() - 0.5) * 0.9, v = 0.3 + r() * 0.5; fx.sparks.push({ x: e.x, y: e.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 0, life: 0.4, rgb: SEATS[e.i].rgb }); }
    else if (type === "bump") { spray(8 + e.force * 14, e.x, e.y, "255,230,160", 0.5 + e.force, 0.45); fx.shake = Math.max(fx.shake, 3 + e.force * 8); }
    else if (type === "splash") {
      spray(20, e.x, e.y, "170,220,255", 0.9, 0.6); fx.ripples.push({ x: e.x, y: e.y, t: 0 }); fx.ghosts.push({ i: e.i, x: e.x, y: e.y, t: 0 }); fx.shake = Math.max(fx.shake, 7);
      if (e.by >= 0 && e.points && e.type === "splash") fx.floats.push({ x: e.x, y: e.y, t: 0, text: `+${e.points}`, sub: e.gold ? "golden lantern" : e.combo > 1 ? `x${e.combo} combo` : "", col: SEATS[e.by].col });
    }
  };
  fx.update = (dt) => {
    fx.shake *= Math.exp(-10 * dt);
    for (const s of fx.sparks) { s.t += dt; s.x += s.vx * dt; s.y += s.vy * dt; const d = Math.exp(-2 * dt); s.vx *= d; s.vy = s.vy * d + (s.g || 0) * dt; }
    fx.sparks = fx.sparks.filter((s) => s.t < s.life);
    for (const list of [fx.ripples, fx.ghosts, fx.floats]) for (const o of list) o.t += dt;
    fx.ripples = fx.ripples.filter((o) => o.t < 1.6); fx.ghosts = fx.ghosts.filter((o) => o.t < 3.5); fx.floats = fx.floats.filter((o) => o.t < 1.1);
    if (fx.caption && (fx.caption.t += dt) > fx.caption.dur + 0.35) fx.caption = null;
  };
  return fx;
}
