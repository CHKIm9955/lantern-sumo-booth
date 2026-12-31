// Draws whatever the flow says is happening. Reads state, never changes it.
import { SEATS } from "./seats.js";
import { LANTERN_R, ranking, targetOf } from "./sim.js";
import { LOBBY_TIME, INITIALS_TIME } from "./flow.js";
import { playsToday, sharpestOfDay, topOfDay } from "./board.js";

const CREAM = "#fff1d2", SAND = "#e9d9bb", DIM = "#b9b0a0", AMBER = "#ffcf7a", TAU = 6.2832;
const FONT = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';
const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";

export function createRenderer(canvas, { fixed = null } = {}) {
  const ctx = canvas.getContext("2d");
  const touch = matchMedia("(pointer: coarse)").matches;
  let W = 0, H = 0, S = 1, CX = 0, CY = 0, U = 1, pond = null, clock = 0, lights = [];
  const scraps = Array.from({ length: 22 }, (_, i) => {
    const row = Math.floor(i / 6), col = i % 6;
    return { x: (col + (row % 2 ? 0.25 : 0.75)) / 6, y: (row + 0.5) / 4, size: 12 + i % 5, speed: 0.75 + i % 4 * 0.12 };
  });
  const calmScraps = [0, 5, 8, 13, 16, 21];
  let scrapClock = null, scrapWind = null, scrapFadeIn = 0, scrapFadeOut = null;
  const X = (x) => CX + x * S, Y = (y) => CY + y * S;

  function resize() {
    const dpr = fixed ? 1 : Math.min(2, devicePixelRatio || 1);
    [W, H] = fixed || [innerWidth, innerHeight];
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    if (fixed) { canvas.style.width = W + "px"; canvas.style.height = H + "px"; }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    U = Math.max(0.5, Math.min(W / 1280, H / 720, 2)) * (W < H ? 1.35 : 1); // one unit = one pixel on a 1280x720 screen
    S = Math.min(W * 0.95, H * 1.02) * 0.36; CX = W / 2; CY = H * 0.55;
    paintPond(dpr); lights = SEATS.map((s) => glow(s.rgb));
  }
  function glow(rgb) {
    const c = document.createElement("canvas"); c.width = c.height = 64;
    const g = c.getContext("2d"), r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    r.addColorStop(0, `rgba(${rgb},0.6)`); r.addColorStop(1, `rgba(${rgb},0)`); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return c;
  }
  // The pond never moves, so it is painted once per screen size.
  function paintPond(dpr) {
    pond = document.createElement("canvas"); pond.width = canvas.width; pond.height = canvas.height;
    const b = pond.getContext("2d"); b.setTransform(dpr, 0, 0, dpr, 0, 0);
    const g = b.createRadialGradient(CX, CY, S * 0.5, CX, CY, Math.max(W, H) * 0.8);
    g.addColorStop(0, "#0f2a3a"); g.addColorStop(0.55, "#0a1a2c"); g.addColorStop(1, "#050a16"); b.fillStyle = g; b.fillRect(0, 0, W, H);
    const m = b.createRadialGradient(W * 0.82, H * 0.2, 0, W * 0.82, H * 0.2, H * 0.32);
    m.addColorStop(0, "rgba(220,235,255,0.14)"); m.addColorStop(1, "rgba(220,235,255,0)"); b.fillStyle = m; b.fillRect(0, 0, W, H);
    let seed = 12345; const r = () => (seed = (seed * 1103515245 + 12345) >>> 0) / 4294967296;
    for (let i = 0; i < 18; i++) {
      const x = r() * W, y = r() * H, size = (0.018 + r() * 0.03) * Math.min(W, H) * 2.2, a = r() * TAU;
      if (Math.hypot(x - CX, y - CY) < S * 1.25 + size) continue;
      b.fillStyle = "rgba(40,110,70,0.32)"; b.beginPath(); b.moveTo(x, y); b.arc(x, y, size, a + 0.35, a + 6); b.closePath(); b.fill();
      b.strokeStyle = "rgba(120,200,130,0.22)"; b.stroke();
    }
  }
  function text(t, x, y, size, col = CREAM, { align = "center", alpha = 1, weight = 800, max = 0 } = {}) {
    ctx.font = `${weight} ${size}px ${FONT}`;
    if (max) { const w = ctx.measureText(t).width; if (w > max) ctx.font = `${weight} ${size * max / w}px ${FONT}`; }
    ctx.globalAlpha = alpha; ctx.fillStyle = col; ctx.textAlign = align; ctx.textBaseline = "middle"; ctx.fillText(t, x, y); ctx.globalAlpha = 1;
  }
  function box(x, y, w, h, r, fill, stroke, line = 2) {
    ctx.beginPath(); ctx.roundRect(x, y, w, h, r);
    if (fill) { ctx.fillStyle = fill; ctx.fill(); } if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = line; ctx.stroke(); }
  }
  function mark(shape, x, y, r, col) {
    ctx.fillStyle = col; ctx.beginPath();
    if (shape === "circle") ctx.arc(x, y, r, 0, TAU);
    else if (shape === "square") ctx.rect(x - r * 0.9, y - r * 0.9, r * 1.8, r * 1.8);
    else if (shape === "triangle") { ctx.moveTo(x, y - r * 1.1); ctx.lineTo(x + r * 1.1, y + r * 0.85); ctx.lineTo(x - r * 1.1, y + r * 0.85); }
    else { ctx.moveTo(x, y - r * 1.25); ctx.lineTo(x + r * 1.1, y); ctx.lineTo(x, y + r * 1.25); ctx.lineTo(x - r * 1.1, y); }
    ctx.closePath(); ctx.fill();
  }
  function windScraps(wind, now, calm) {
    if (wind) {
      if (!scrapWind || scrapFadeOut !== null) { scrapFadeIn = now; scrapFadeOut = null; }
      scrapWind = wind;
    } else if (scrapWind && scrapFadeOut === null) scrapFadeOut = now;
    const drawingWind = wind || scrapWind;
    const fade = Math.min(1, Math.max(0, (now - scrapFadeIn) / 0.3)) * (scrapFadeOut === null ? 1 : Math.max(0, 1 - (now - scrapFadeOut) / 0.3));
    if (!drawingWind || (!wind && fade <= 0)) {
      scrapWind = null; scrapFadeOut = null; scrapClock = now; return;
    }
    const dt = scrapClock === null ? 0 : Math.min(0.05, Math.max(0, now - scrapClock));
    const indexes = calm ? calmScraps : scraps.map((_, i) => i), slow = drawingWind.turningSoon ? 0.18 + 0.82 * Math.min(1, drawingWind.turnsIn / 0.5) : 1;
    scrapClock = now;
    for (const i of indexes) {
      const p = scraps[i], speed = p.speed * drawingWind.strength / 0.2 * slow, dx = drawingWind.direction.x * 0.9 * speed * S * dt, dy = drawingWind.direction.y * 0.9 * speed * S * dt;
      p.x = ((p.x + dx / W) % 1 + 1) % 1; p.y = ((p.y + dy / H) % 1 + 1) % 1;
      const x = p.x * W, y = p.y * H, size = p.size * U, tail = 40 * U * speed;
      ctx.save(); ctx.translate(x, y); ctx.rotate(Math.atan2(drawingWind.direction.y, drawingWind.direction.x)); ctx.globalAlpha = 0.6 * fade;
      if (tail > 0) {
        const gradient = ctx.createLinearGradient(-tail, 0, -size * 0.35, 0);
        gradient.addColorStop(0, "rgba(255,241,210,0)"); gradient.addColorStop(1, "rgba(255,241,210,0.65)");
        ctx.strokeStyle = gradient; ctx.lineWidth = 1.5 * U; ctx.beginPath(); ctx.moveTo(-tail, 0); ctx.lineTo(-size * 0.35, 0); ctx.stroke();
      }
      ctx.fillStyle = i % 2 ? "#fff1d2" : "#dcd0b6";
      ctx.beginPath(); ctx.moveTo(-size * 0.5, -size * 0.32); ctx.lineTo(size * 0.36, -size * 0.5); ctx.lineTo(size * 0.5, size * 0.22); ctx.lineTo(-size * 0.25, size * 0.38); ctx.closePath(); ctx.fill(); ctx.restore();
    }
  }

  function stringLights() {
    for (let s = 0; s < 2; s++) {
      const y0 = (16 + s * 26) * U, sag = (20 + s * 10) * U, n = 9 + s * 2, at = (u) => y0 + Math.sin(u * Math.PI) * sag;
      ctx.strokeStyle = "rgba(20,20,30,0.9)"; ctx.lineWidth = 1.5; ctx.beginPath();
      for (let k = 0; k <= 30; k++) ctx.lineTo((k / 30) * W, at(k / 30)); ctx.stroke();
      for (let k = 0; k < n; k++) {
        const u = (k + 0.5 + s * 0.3) / (n + 0.3), x = u * W, y = at(u) + 8 * U + Math.sin(clock * 1.7 + k) * 1.5, i = (k + s) % 4;
        ctx.drawImage(lights[i], x - 22 * U, y - 22 * U, 44 * U, 44 * U);
        ctx.fillStyle = SEATS[i].col; ctx.beginPath(); ctx.ellipse(x, y, 6 * U, 8 * U, 0, 0, TAU); ctx.fill();
      }
    }
  }
  function platform(R) {
    const r = R * S;
    const g = ctx.createRadialGradient(CX - r * 0.2, CY - r * 0.25, r * 0.1, CX, CY, r);
    g.addColorStop(0, "#a8794a"); g.addColorStop(0.7, "#7a5332"); g.addColorStop(1, "#4b3020");
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(CX, CY, r, 0, TAU); ctx.fill();
    ctx.save(); ctx.clip(); ctx.strokeStyle = "rgba(40,22,10,0.35)"; ctx.lineWidth = 1.2; ctx.beginPath();
    for (let k = -8; k <= 8; k++) { const x = CX + k * S * 0.13; ctx.moveTo(x, CY - r); ctx.lineTo(x, CY + r); } ctx.stroke();
    ctx.strokeStyle = "rgba(245,230,200,0.45)"; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(CX, CY, S * 0.3, 0, TAU); ctx.stroke(); ctx.restore();
    const rope = Math.max(5, S * 0.035);
    ctx.lineWidth = rope; ctx.strokeStyle = "#c9a35e"; ctx.beginPath(); ctx.arc(CX, CY, Math.max(1, r - rope / 2), 0, TAU); ctx.stroke();
    ctx.lineWidth = rope * 0.7; ctx.strokeStyle = "rgba(110,80,30,0.6)"; ctx.setLineDash([2, 7]); ctx.beginPath(); ctx.arc(CX, CY, Math.max(1, r - rope / 2), 0, TAU); ctx.stroke(); ctx.setLineDash([]);
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * TAU + 0.2, x = CX + Math.cos(a) * (r + S * 0.045), y = CY + Math.sin(a) * (r + S * 0.045), f = 0.85 + 0.15 * Math.sin(clock * 9 + k * 2.1);
      ctx.drawImage(lights[2], x - 16 * f, y - 16 * f, 32 * f, 32 * f);
      ctx.fillStyle = "#f2ead8"; ctx.fillRect(x - 2.5, y - 1, 5, 7); ctx.fillStyle = "#ffd27a"; ctx.beginPath(); ctx.ellipse(x, y - 3, 2, 3.5 * f, 0, 0, TAU); ctx.fill();
    }
  }
  /** One paper lantern with a face. `look` is where it is aiming. */
  function lantern(i, x, y, r, { look = 0, charge = 0, charging = false, alpha = 1, flat = 1, gold = false, wind = null } = {}) {
    const P = SEATS[i], R = r * (2.3 + charge * 0.9);
    ctx.globalAlpha = alpha; ctx.drawImage(lights[gold ? 2 : i], x - R, y - R, R * 2, R * 2);
    ctx.fillStyle = "rgba(0,0,0,0.28)"; ctx.beginPath(); ctx.ellipse(x + r * 0.18, y + r * 0.3, r, r * 0.9, 0, 0, TAU); ctx.fill();
    const g = ctx.createRadialGradient(x - r * 0.25, y - r * 0.3, r * 0.1, x, y, r * 1.05);
    g.addColorStop(0, "#fff6dc"); g.addColorStop(0.45, gold ? "#ffe27a" : P.col); g.addColorStop(1, gold ? "#c98a00" : P.dark);
    ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(x, y, r * 1.05, r * flat, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = "rgba(60,20,10,0.35)"; ctx.lineWidth = Math.max(1, r * 0.035);
    for (let k = 0; k <= 2; k++) { ctx.beginPath(); ctx.ellipse(x, y, k * r * 0.36 + 0.5, r * flat, 0, 0, TAU); ctx.stroke(); }
    ctx.fillStyle = "#2a1c14"; ctx.fillRect(x - r * 0.45, y - r * flat - r * 0.12, r * 0.9, r * 0.22); ctx.fillRect(x - r * 0.45, y + r * flat - r * 0.1, r * 0.9, r * 0.22);
    if (wind) {
      const leanX = wind.direction.x * r * 0.76, leanY = wind.direction.y * r * 0.32;
      ctx.save(); ctx.strokeStyle = P.dark; ctx.lineWidth = Math.max(3 * U, r * 0.1); ctx.lineCap = "round"; ctx.beginPath();
      ctx.moveTo(x, y + r * flat + r * 0.04); ctx.quadraticCurveTo(x + leanX * 0.45, y + r * flat + r * 0.56, x + leanX, y + r * flat + r * 1.04 + leanY); ctx.stroke();
      ctx.fillStyle = P.col; ctx.beginPath(); ctx.ellipse(x + leanX, y + r * flat + r * 1.04 + leanY, r * 0.09, r * 0.24, 0, 0, TAU); ctx.fill(); ctx.restore();
    }
    const ex = x + Math.cos(look) * r * 0.25, ey = y + Math.sin(look) * r * 0.2, blink = (clock + i * 0.8) % 3.2 < 0.12;
    ctx.fillStyle = ctx.strokeStyle = "#2a160e"; ctx.lineWidth = Math.max(1.6, r * 0.06);
    for (const sd of [-1, 1]) {
      const fx = ex + sd * r * 0.28, fy = ey - r * 0.08; ctx.beginPath();
      if (charging) { ctx.moveTo(fx + sd * r * 0.12, fy - r * 0.1); ctx.lineTo(fx - sd * r * 0.1, fy + r * 0.02); ctx.stroke(); }
      else if (blink) { ctx.moveTo(fx - r * 0.08, fy); ctx.lineTo(fx + r * 0.08, fy); ctx.stroke(); }
      else { ctx.arc(fx, fy, r * 0.085, 0, TAU); ctx.fill(); }
    }
    ctx.beginPath(); ctx.arc(ex, ey + r * 0.2, r * (charging ? 0.06 : 0.11), 0.1, Math.PI - 0.1); ctx.stroke(); ctx.globalAlpha = 1;
  }
  /** `lined` means a dash would touch someone right now: the arrow grows and turns white, which is all the tutorial aiming needs. */
  function arrow(p, x, y, r, lined = false) {
    const P = SEATS[p.i], ax = Math.cos(p.ang), ay = Math.sin(p.ang), tip = r * (lined ? 2.15 : 1.8) + (p.charging ? p.charge * 6 : 0), wide = lined ? 0.52 : 0.36;
    if (p.charging) {
      const len = (0.25 + p.charge * 0.95) * S;
      ctx.strokeStyle = `rgba(${P.rgb},0.85)`; ctx.setLineDash([6, 7]); ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x + ax * r * 1.2, y + ay * r * 1.2); ctx.lineTo(x + ax * (r + len), y + ay * (r + len)); ctx.stroke(); ctx.setLineDash([]);
      ctx.strokeStyle = CREAM; ctx.lineWidth = Math.max(3, r * 0.1); ctx.beginPath(); ctx.arc(x, y, r * 1.32, -Math.PI / 2, -Math.PI / 2 + p.charge * TAU); ctx.stroke();
    }
    ctx.fillStyle = lined ? "#fff" : P.col; ctx.strokeStyle = lined ? P.dark : "rgba(20,12,8,0.6)"; ctx.lineWidth = lined ? 3 : 1.5; ctx.beginPath();
    ctx.moveTo(x + ax * tip, y + ay * tip); ctx.lineTo(x + ax * r * 1.22 - ay * r * wide, y + ay * r * 1.22 + ax * r * wide); ctx.lineTo(x + ax * r * 1.22 + ay * r * wide, y + ay * r * 1.22 - ax * r * wide); ctx.closePath(); ctx.fill(); ctx.stroke();
  }
  function players(sim, calm = false) {
    const r = LANTERN_R * S;
    const wind = calm ? null : sim.wind;
    for (const p of sim.players) {
      if (!p.alive) { if (p.fallT >= 0 && p.fallT < 0.7) { const k = p.fallT / 0.7; lantern(p.i, X(p.x), Y(p.y) + k * 8, r * (1 - k * 0.6), { look: p.ang, alpha: 1 - k, flat: 1 - k * 0.5, gold: p.gold }); } continue; }
      const x = X(p.x) + (p.charging ? Math.sin(clock * 90) * p.charge * 1.6 : 0), y = Y(p.y);
      if (p.safe > 0) { ctx.strokeStyle = "rgba(255,255,255,0.7)"; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x, y, r * 1.45, 0, TAU); ctx.stroke(); }
      arrow(p, x, y, r, p.human && targetOf(sim.players, p) >= 0); lantern(p.i, x, y, r, { look: p.ang, charge: p.charge, charging: p.charging, gold: p.gold, wind });
      const w = (p.human ? 44 : 26) * U, ty = y - r * 1.62;
      box(x - w / 2, ty - 12 * U, w, 24 * U, 7 * U, p.human ? "rgba(255,248,230,0.95)" : "rgba(10,10,20,0.55)");
      mark(SEATS[p.i].shape, x - (p.human ? 10 * U : 0), ty, 6 * U, p.human ? SEATS[p.i].dark : SEATS[p.i].col);
      if (p.human) text(touch ? "YOU" : SEATS[p.i].key, x + 9 * U, ty + U, (touch ? 11 : 16) * U, "#1a1010", { weight: 900 });
      // someone who has not dashed yet gets the rule next to their own lantern, and only then
      if (p.human && sim.phase === "fight" && !p.shots && (p.charging || sim.phaseT > 1)) outlined(p.charging ? "LET GO!" : `HOLD ${touch ? "" : SEATS[p.i].key}`.trim(), x, y + r * 2.5, 28 * U, CREAM);
    }
  }
  function effects(fx) {
    for (const r of fx.ripples) { const k = r.t / 1.6; ctx.strokeStyle = `rgba(190,225,255,${0.6 * (1 - k)})`; ctx.lineWidth = 2; for (const m of [1, 0.6]) { ctx.beginPath(); ctx.arc(X(r.x), Y(r.y), (0.05 + k * 0.6) * S * m, 0, TAU); ctx.stroke(); } }
    for (const g of fx.ghosts) { if (g.t < 0.6) continue; const x = X(g.x) + Math.sin(g.t * 1.3 + g.i) * 10, y = Y(g.y) - (g.t * g.t * 40 + g.t * 30) * U; ctx.globalAlpha = Math.min(1, (g.t - 0.6) * 2) * (1 - g.t / 3.5); ctx.drawImage(lights[g.i], x - 28 * U, y - 28 * U, 56 * U, 56 * U); ctx.fillStyle = "#fff0cc"; ctx.fillRect(x - 6 * U, y - 9 * U, 12 * U, 18 * U); ctx.globalAlpha = 1; }
    for (const s of fx.sparks) { const a = 1 - s.t / s.life; ctx.fillStyle = `rgba(${s.rgb},${a * (fx.calm ? 0.6 : 1)})`; ctx.beginPath(); ctx.arc(X(s.x), Y(s.y), 2.6 * U * (0.5 + a * 0.7), 0, TAU); ctx.fill(); }
    for (const p of fx.floats) { const y = Y(p.y) - p.t * 60 * U, a = Math.min(1, (1.1 - p.t) * 3); outlined(p.text, X(p.x), y, 34 * U, p.col, a); if (p.sub) outlined(p.sub, X(p.x), y + 28 * U, 20 * U, CREAM, a); }
  }
  function outlined(t, x, y, size, col, alpha = 1, max = 0) {
    ctx.font = `900 ${size}px ${FONT}`; const w = max ? ctx.measureText(t).width : 0; if (w > max && max) size *= max / w;
    ctx.font = `900 ${size}px ${FONT}`; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.lineJoin = "round"; ctx.globalAlpha = alpha; ctx.lineWidth = size * 0.16; ctx.strokeStyle = "rgba(20,8,6,0.85)"; ctx.strokeText(t, x, y); ctx.fillStyle = col; ctx.fillText(t, x, y); ctx.globalAlpha = 1;
  }
  function caption(fx) {
    const c = fx.caption; if (!c) return;
    const a = Math.min(1, c.t / 0.1, (c.dur + 0.35 - c.t) / 0.35), pop = 1 + Math.max(0, 0.2 - c.t) * 1.4;
    outlined(c.text, W / 2, H * (c.small ? 0.3 : c.sub ? 0.32 : 0.5), (c.small ? 46 : c.sub ? 56 : 84) * U * pop, c.col, Math.max(0, a), W * 0.92);
    if (c.sub) outlined(c.sub, W / 2, H * 0.45, 52 * U, SAND, Math.max(0, a), W * 0.92);
    if (c.detail) outlined(c.detail, W / 2, H * 0.57, 25 * U, SAND, Math.max(0, a), W * 0.92);
  }

  /** What Grok said about the last round. It wraps to the width it is given. */
  function commentary(cast, cy, width) {
    if (!cast?.line) return;
    const size = 21 * U, tag = 74 * U, pad = 16 * U, lh = size * 1.25, rows = [""];
    ctx.font = `700 ${size}px ${FONT}`;
    const room = Math.min(width, 860 * U) - tag - pad * 2;
    for (const word of cast.line.split(" ")) {
      const next = `${rows[rows.length - 1]} ${word}`.trim();
      if (rows[rows.length - 1] && ctx.measureText(next).width > room) rows.push(word); else rows[rows.length - 1] = next;
    }
    const tw = Math.max(...rows.map((r) => ctx.measureText(r).width)), w = tw + tag + pad * 2, h = rows.length * lh + 18 * U, x = W / 2 - w / 2, a = Math.min(1, cast.t / 0.25);
    ctx.globalAlpha = a; box(x, cy - h / 2, w, h, 14 * U, "rgba(8,12,24,0.92)", "rgba(255,207,122,0.7)");
    text("GROK", x + pad, cy + U, 17 * U, AMBER, { align: "left", weight: 900, alpha: a });
    rows.forEach((r, k) => text(r, x + pad + tag, cy + (k - (rows.length - 1) / 2) * lh + U, size, CREAM, { align: "left", weight: 700, alpha: a, max: room }));
  }
  function hudShowdown(sim) {
    sim.players.forEach((p, k) => {
      const P = SEATS[k], w = 208 * U, h = 74 * U, x = k % 2 ? W - w - 16 * U : 16 * U, y = k > 1 ? H - h - 16 * U : 78 * U, out = !p.alive && sim.phase !== "intro";
      box(x, y, w, h, 14 * U, "rgba(8,12,24,0.72)", out ? "rgba(255,255,255,0.12)" : P.col);
      mark(P.shape, x + 26 * U, y + 25 * U, 9 * U, P.col);
      text(p.human ? P.name : `${P.name} bot`, x + 44 * U, y + 26 * U, 20 * U, out ? DIM : P.col, { align: "left" });
      text(String(p.points), x + w - 14 * U, y + 26 * U, 28 * U, CREAM, { align: "right", weight: 900 });
      for (let r = 0; r < sim.rounds; r++) { ctx.fillStyle = r < p.wins ? P.col : "rgba(255,255,255,0.16)"; ctx.beginPath(); ctx.arc(x + (26 + r * 20) * U, y + 54 * U, 6 * U, 0, TAU); ctx.fill(); }
      if (out && sim.phase === "fight") text("splash!", x + w - 14 * U, y + 54 * U, 15 * U, DIM, { align: "right" });
    });
    text(`Round ${sim.round} of ${sim.rounds}`, W / 2, H - 22 * U, 20 * U, SAND);
  }
  function hudRush(f) {
    const s = f.sim.state, me = s.players[s.hero], P = SEATS[s.hero], goal = f.settings.houseScore, last = s.timeLeft < 10, tall = W < H;
    const y = 78 * U, w = (tall ? 0.44 * W : 230 * U), h = 118 * U;
    box(16 * U, y, w, h, 16 * U, "rgba(8,12,24,0.72)", P.col);
    text("SCORE", 34 * U, y + 24 * U, 17 * U, P.col, { align: "left" }); text(String(me.points), 34 * U, y + 72 * U, 58 * U, CREAM, { align: "left", weight: 900, max: w - 36 * U });
    box(W - w - 16 * U, y, w, h, 16 * U, "rgba(8,12,24,0.72)", last ? "#ff6a5e" : "rgba(255,255,255,0.3)");
    text("TIME", W - 34 * U, y + 24 * U, 17 * U, last ? "#ff9b92" : SAND, { align: "right" }); text(String(Math.ceil(s.timeLeft)), W - 34 * U, y + 72 * U, 58 * U, last ? "#ff9b92" : CREAM, { align: "right", weight: 900 });
    if (s.combo > 1) { const cx = 16 * U + w / 2, cy = y + h + 34 * U; box(cx - 80 * U, cy - 20 * U, 160 * U, 40 * U, 20 * U, "rgba(8,12,24,0.72)"); box(cx - 80 * U, cy - 20 * U, Math.max(40 * U, 160 * U * Math.max(0, s.comboT / 4)), 40 * U, 20 * U, `rgba(${P.rgb},0.45)`); text(`COMBO x${s.combo}`, cx, cy + U, 21 * U, CREAM, { weight: 900 }); }
    if (goal > 0) {
      const bw = Math.min(W * 0.92, 560 * U), bh = 34 * U, bx = W / 2 - bw / 2, by = H - bh - 12 * U, k = Math.min(1, me.points / goal), done = me.points > goal;
      box(bx, by, bw, bh, bh / 2, "rgba(8,12,24,0.88)"); if (k > 0.07) box(bx, by, bw * k, bh, bh / 2, done ? "#8a5a10" : P.dark); box(bx, by, bw, bh, bh / 2, null, done ? AMBER : P.col);
      text(done ? `You are ahead of ${f.settings.houseName}!` : `Beat ${f.settings.houseName}: ${goal}`, W / 2, by + bh / 2 + U, 19 * U, CREAM, { max: bw - 30 * U });
    }
  }
  const shade = (a) => { ctx.fillStyle = `rgba(5,8,20,${a})`; ctx.fillRect(0, 0, W, H); };
  function title(y, size) { outlined("LANTERN SUMO", W / 2, y, size, CREAM, 1, W * 0.92); }

  function boardTable(f, cx, top, w, rows) {
    const list = topOfDay(f.board, Date.now()), rh = 40 * U; let shown = 0;
    text("TODAY'S BRIGHTEST LANTERNS", cx, top, 24 * U, AMBER, { max: w });
    for (let k = 0; k < rows; k++) {
      const e = list[k], y = top + 44 * U + k * rh, mine = e && e === f.newEntry; if (e) shown++;
      box(cx - w / 2, y - rh * 0.44, w, rh * 0.88, 9 * U, mine ? "rgba(255,207,122,0.92)" : k % 2 ? "rgba(255,255,255,0.05)" : "rgba(255,255,255,0.1)");
      const col = mine ? "#2a1a10" : e ? CREAM : "rgba(255,255,255,0.28)";
      text(String(k + 1), cx - w / 2 + 26 * U, y + U, 20 * U, mine ? col : DIM); text(e ? e.name : "- - -", cx - w / 2 + 60 * U, y + U, 24 * U, col, { align: "left", weight: 900 }); text(e ? String(e.score) : "", cx + w / 2 - 18 * U, y + U, 24 * U, col, { align: "right", weight: 900 });
    }
    return shown;
  }
  function attract(f, fx) {
    const showBoard = Math.floor(f.t / 9) % 2 === 1 && topOfDay(f.board, Date.now()).length > 0;
    platform(f.sim.state.R); windScraps(f.sim.state.wind, clock, fx.calm); players(f.sim.state, fx.calm); effects(fx); shade(showBoard ? 0.62 : 0.42); stringLights();
    title(H * 0.2, 108 * U);
    // on a wide screen the event name takes the tagline's place while the board is up, so it never sits on the board's heading
    text(f.settings.eventName, W / 2, H * 0.2 + (W < H ? -76 : showBoard ? 74 : 118) * U, 24 * U, AMBER, { max: W * 0.6 });
    if (showBoard) boardTable(f, W / 2, Math.max(H * 0.34, H * 0.2 + (W < H ? 0 : 112) * U), Math.min(W * 0.86, 460 * U), 6);
    else { outlined("Bump the others into the pond", W / 2, H * 0.2 + 74 * U, 30 * U, CREAM, 1, W * 0.92); howTo(W / 2, H * 0.575, Math.min(1.15 * U, W / 620)); }
    const pulse = 0.5 + 0.5 * Math.sin(clock * 3.5), y = H * 0.86, w = Math.min(W * 0.92, 620 * U), h = 72 * U;
    box(W / 2 - w / 2, y - h / 2, w, h, h / 2, `rgb(255,${200 + pulse * 25 | 0},${100 + pulse * 50 | 0})`);
    text(touch ? "TOUCH ANY CORNER TO PLAY" : "PRESS ANY PLAYER BUTTON", W / 2, y + U, 32 * U, "#2a1a10", { weight: 900, max: w - 40 * U });
    if (!touch) SEATS.forEach((P, i) => { const x = i % 2 ? W - 62 * U : 62 * U, ky = i > 1 ? H - 62 * U : H * 0.32; keycap(P, x, ky, 34 * U); });
  }
  /** One dash in three beats, over and over: wait for the arrow, hold, let go. It stands in for a tutorial. */
  function howTo(cx, cy, u) {
    const t = clock % 4.2, wait = t < 1.3, hold = t >= 1.3 && t < 2.3, fly = Math.max(0, t - 2.3), r = 34 * u, y = cy - 14 * u;
    const charge = hold ? (t - 1.3) / 1 : 0, go = Math.min(1, fly / 0.22), after = Math.min(1, Math.max(0, fly - 0.2) / 0.5);
    box(cx - 300 * u, cy - 104 * u, 600 * u, 208 * u, 26 * u, "rgba(8,12,24,0.8)", "rgba(255,207,122,0.55)");
    const sx = cx - 70 * u, tx = cx + 78 * u, x = sx + (tx - sx - r * 2) * (1 - (1 - go) ** 2), p = { i: 0, ang: wait ? -(1.3 - t) * 2.5 : 0, charging: hold, charge };
    ctx.strokeStyle = "#c9a35e"; ctx.lineWidth = 6 * u; ctx.beginPath(); ctx.moveTo(cx - 130 * u, y + r * 1.35); ctx.lineTo(cx + 135 * u, y + r * 1.35); ctx.stroke();
    if (after < 1) lantern(1, tx + after * 150 * u, y + after * after * 70 * u, r * (1 - after * 0.4), { look: Math.PI, alpha: 1 - after * after });
    else outlined("+100", tx + 120 * u, y + 20 * u - Math.min(1, fly - 0.7) * 26 * u, 34 * u, SEATS[0].col);
    if (!fly) arrow(p, x, y, r, Math.abs(p.ang) < 0.45);
    lantern(0, x, y, r, { look: p.ang, charge, charging: hold });
    const bx = cx - 218 * u, down = hold ? 12 * u : 0, by = y + 26 * u;
    box(bx - 50 * u, by - 6 * u, 100 * u, 34 * u, 12 * u, "#2a3344"); box(bx - 38 * u, by - 26 * u + down, 76 * u, 34 * u, 14 * u, hold ? "#ffe0a0" : "#ff6a5e", "rgba(20,12,8,0.6)", 3);
    outlined(wait ? "WAIT FOR THE ARROW" : hold ? "HOLD" : "LET GO!", cx, cy + 76 * u, 30 * u, wait ? CREAM : AMBER);
  }
  function keycap(P, x, y, r) { box(x - r, y - r, r * 2, r * 2, r * 0.35, P.col, "rgba(20,12,8,0.6)", 3); text(P.key, x - r * 0.18, y + r * 0.06, r * 1.15, "#1a1010", { weight: 900 }); mark(P.shape, x + r * 0.6, y - r * 0.55, r * 0.2, "#1a1010"); }
  function lobby(f) {
    shade(0.35); stringLights();
    const n = f.joined.filter(Boolean).length, tall = W < H, left = Math.max(0, f.countdown);
    SEATS.forEach((P, i) => {
      const gx = tall ? 14 * U : 24 * U, w = tall ? W / 2 - gx * 1.5 : 330 * U, h = tall ? H * 0.27 : 262 * U, x = i % 2 ? W - w - gx : gx, y = i > 1 ? H - h - 20 * U : (tall ? 96 : 84) * U;
      const on = f.joined[i], cx = x + w / 2, held = f.held[i], charge = held ? Math.min(1, f.heldFor[i] / 0.85) : 0;
      box(x, y, w, h, 22 * U, on ? `rgba(${P.rgb},0.2)` : "rgba(8,12,24,0.6)", on ? P.col : "rgba(255,255,255,0.18)", on ? 4 : 2);
      // a practice dash: out along the arrow and back, as far as the button was held
      const q = f.practice[i], out = q.t < 0.5 ? Math.sin(q.t / 0.5 * Math.PI) * (0.4 + q.power) * 62 * U : 0, r = 42 * U;
      const p = { i, ang: q.ang, charging: held, charge }, lx = cx + Math.cos(q.ang) * out, ly = y + h * 0.42 + Math.sin(q.ang) * out * 0.6;
      if (on) { ctx.save(); ctx.beginPath(); ctx.roundRect(x, y, w, h, 22 * U); ctx.clip(); arrow(p, lx, ly, r); ctx.restore(); }
      lantern(i, lx, ly, r, { look: p.ang, charge, charging: held, alpha: on ? 1 : 0.45 });
      if (!touch) keycap(P, x + 36 * U, y + 36 * U, 22 * U); else mark(P.shape, x + 30 * U, y + 30 * U, 11 * U, P.col);
      text(on ? (held ? "let go to dash!" : q.t < 1.4 ? "that is a dash!" : "you are in: hold to practise") : touch ? "touch to join" : `press ${P.key} to join`, cx, y + h - 32 * U, 25 * U, on ? P.col : SAND, { max: w - 20 * U });
    });
    const cy = tall ? H * 0.47 : H * 0.38;
    text("STARTING IN", W / 2, cy - 144 * U, 22 * U, SAND); outlined(String(Math.ceil(left)), W / 2, cy, 150 * U, left < 3 ? AMBER : CREAM);
    ctx.strokeStyle = "rgba(255,255,255,0.14)"; ctx.lineWidth = 8 * U; ctx.beginPath(); ctx.arc(W / 2, cy, 118 * U, 0, TAU); ctx.stroke();
    ctx.strokeStyle = AMBER; ctx.beginPath(); ctx.arc(W / 2, cy, 118 * U, -Math.PI / 2, -Math.PI / 2 + TAU * left / LOBBY_TIME); ctx.stroke();
    const y = tall ? H * 0.585 : H * 0.64, m = tall ? W * 0.9 : W - 740 * U;
    if (n === 1) { text("SOLO: LANTERN RUSH", W / 2, y, 28 * U, AMBER, { max: m }); text(`${f.settings.rushTime} seconds. Beat ${f.settings.houseName}: ${f.settings.houseScore}`, W / 2, y + 36 * U, 20 * U, SAND, { max: m }); text("or grab a friend for a showdown", W / 2, y + 66 * U, 18 * U, DIM, { max: m, weight: 600 }); }
    else { text(`${n} PLAYERS: SHOWDOWN`, W / 2, y, 28 * U, AMBER, { max: m }); text(`${f.settings.rounds} quick rounds. Bots fill the empty seats.`, W / 2, y + 36 * U, 20 * U, SAND, { max: m }); }
    if (!tall) { text("Try your button now:", W / 2, H * 0.84, 20 * U, CREAM, { max: m }); text("hold to charge, let go to dash.", W / 2, H * 0.84 + 28 * U, 20 * U, CREAM, { max: m }); }
  }
  function results(f, fx) {
    const s = f.sim.state, w = s.winner, P = SEATS[w];
    platform(1); shade(0.62); stringLights(); effects(fx);
    if (s.mode === "rush") {
      text(f.beatHouse ? `YOU BEAT ${f.settings.houseName}!` : f.place ? "YOU MADE THE BOARD!" : "TIME!", W / 2, H * 0.17, 54 * U, f.beatHouse || f.place ? AMBER : CREAM, { weight: 900, max: W * 0.92 });
      lantern(w, W / 2, H * 0.37 + Math.sin(clock * 3) * 6 * U, 70 * U, { look: Math.PI / 2 + Math.sin(clock * 2) * 0.4, charge: 0.6 });
      const shown = Math.round(f.lastScore * Math.min(1, f.t / 1.1)); outlined(String(shown), W / 2, H * 0.6, 128 * U, P.col);
      const facts = [f.name && `You are ${f.name}`, f.place && `number ${f.place} today`].filter(Boolean).join("  ·  ");
      text(facts || "Hold, let go, bump them in!", W / 2, H * 0.725, 30 * U, CREAM, { max: W * 0.92 });
      text([`${s.players[w].kos} bumped in`, f.lastAim !== null && `aim ${f.lastAim}%`, s.bestCombo > 1 && `best combo x${s.bestCombo}`].filter(Boolean).join("  ·  "), W / 2, H * 0.785, 24 * U, SAND, { max: W * 0.92 });
      const short = f.settings.houseScore - f.lastScore;
      if (short >= 0 && f.settings.houseScore) text(`${short + 1} more to beat ${f.settings.houseName}`, W / 2, H * 0.835, 21 * U, DIM, { max: W * 0.92 });
      if (f.t > 2.5) text(f.place && !f.name ? "press your button to add your initials" : "press your button to go again", W / 2, H * 0.9, 24 * U, CREAM, { alpha: 0.7 + 0.3 * Math.sin(clock * 4), max: W * 0.92 });
      return;
    }
    text(f.settings.eventName.toUpperCase(), W / 2, H * 0.19 + 44 * U, 24 * U, AMBER, { max: W * 0.8 }); text("CHAMPION OF THE NIGHT", W / 2, H * 0.19, 50 * U, CREAM, { weight: 900, max: W * 0.92 });
    const list = ranking(s.players), heights = [150, 104, 70, 44], order = [1, 0, 2, 3], pw = Math.min(W / 4.4, 190 * U), x0 = W / 2 - pw * 1.5, base = H * 0.86;
    order.forEach((place, col) => {
      const p = list[place], Q = SEATS[p.i], x = x0 + col * pw, up = heights[place] * U * Math.min(1, Math.max(0, f.t - (3 - place) * 0.3) / 0.35), r = (place ? 34 : 54) * U;
      box(x - pw * 0.46, base - up, pw * 0.92, up, [10 * U, 10 * U, 0, 0], `rgba(${Q.rgb},${place ? 0.35 : 0.75})`);
      lantern(p.i, x, base - up - r * 1.25 - (place ? 0 : Math.abs(Math.sin(clock * 4)) * 14 * U), r, { look: Math.PI / 2, charge: place ? 0 : 0.6 });
      if (up > 40 * U) text(String(place + 1), x, base - up + 24 * U, 30 * U, place ? CREAM : "#2a1a10", { weight: 900 });
      text(`${Q.name}${p.human ? "" : " bot"}`, x, base + 22 * U, 20 * U, Q.col, { max: pw * 0.95 }); text(`${p.points} pts`, x, base + 48 * U, 20 * U, CREAM, { max: pw * 0.95 });
    });
    if (f.t > 2.5) text("press your button for a rematch", W / 2, H * 0.965, 20 * U, CREAM, { alpha: 0.7 + 0.3 * Math.sin(clock * 4) });
  }
  function initials(f) {
    const v = f.initials, P = SEATS[f.seat]; if (!v) return;
    shade(0.55); stringLights(); text(`NUMBER ${f.place} TODAY  ·  ${f.lastScore}`, W / 2, H * 0.2, 40 * U, AMBER, { weight: 900, max: W * 0.92 });
    text("Leave your initials", W / 2, H * 0.28, 28 * U, CREAM);
    v.letters.forEach((k, n) => {
      const w = Math.min(150 * U, W * 0.27), x = W / 2 + (n - 1) * w * 1.15, y = H * 0.5, on = n === v.at;
      box(x - w / 2, y - w * 0.62, w, w * 1.24, 20 * U, on ? `rgba(${P.rgb},0.25)` : "rgba(8,12,24,0.7)", on ? P.col : "rgba(255,255,255,0.2)", on ? 5 : 2);
      text(n > v.at ? "_" : LETTERS[k], x, y + 4 * U, w * 0.8, n > v.at ? DIM : CREAM, { weight: 900 });
      if (on && v.touched && !f.held[f.seat]) { box(x - w / 2 + 10 * U, y + w * 0.62 - 16 * U, (w - 20 * U) * Math.min(1, v.idle / 0.9), 8 * U, 4 * U, P.col); }
    });
    text(`${touch ? "Touch" : "Hold " + P.key} to spin, tap for one step, then wait to lock it in`, W / 2, H * 0.74, 24 * U, SAND, { max: W * 0.92 });
    text(`saves by itself in ${Math.max(0, Math.ceil(INITIALS_TIME - f.t))}`, W / 2, H * 0.81, 19 * U, DIM);
  }
  function board(f) {
    platform(1); shade(0.72); stringLights(); title(H * 0.17, 64 * U); boardTable(f, W / 2, H * 0.29, Math.min(W * 0.88, 520 * U), 8);
    text(`${f.settings.houseName} is waiting at ${f.settings.houseScore}`, W / 2, H * 0.92, 24 * U, SAND, { max: W * 0.92 });
  }

  function scoreboard(f) {
    const now = Date.now(), tall = W < H, best = sharpestOfDay(f.board, now), n = playsToday(f.board, now), list = topOfDay(f.board, now, tall ? 8 : 10);
    shade(0.35); stringLights(); outlined("LANTERN SUMO", W / 2, H * 0.12, 54 * U, CREAM, 1, W * 0.92); text(f.settings.eventName, W / 2, H * 0.185, 24 * U, AMBER, { max: W * 0.8 });
    const w = tall ? W * 0.9 : W * 0.58, x = tall ? W * 0.05 : W * 0.04, top = H * 0.235, rows = tall ? 8 : 10, rh = (tall ? H * 0.5 : H * 0.72) / rows;
    for (let k = 0; k < rows; k++) {
      const e = list[k], y = top + k * rh, fresh = e && now - e.time < 20000, col = fresh ? "#2a1a10" : e ? CREAM : "rgba(255,255,255,0.28)", mid = y + rh * 0.46;
      box(x, y, w, rh * 0.88, 10 * U, fresh ? AMBER : k === 0 && e ? "rgba(255,207,122,0.22)" : k % 2 ? "rgba(8,12,24,0.6)" : "rgba(20,30,48,0.7)");
      text(String(k + 1), x + 34 * U, mid, rh * 0.5, fresh ? col : k ? DIM : AMBER, { weight: 900 });
      text(e ? e.name : "waiting for you", x + 70 * U, mid, rh * 0.48, col, { align: "left", weight: 900, max: w * (tall ? 0.52 : 0.62) }); text(e ? String(e.score) : "", x + w - 20 * U, mid, rh * 0.54, col, { align: "right", weight: 900 });
    }
    const cards = [
      f.playing ? ["PLAYING NOW", String(f.playing.points), `${Math.ceil(f.playing.timeLeft)} seconds left`, SEATS[f.playing.seat].col] : ["SCORE TO BEAT", String(f.settings.houseScore), f.settings.houseName, AMBER],
      ["SHARPEST AIM", best ? `${best.aim}%` : "- -", best ? best.name : "dashes that found a target", SEATS[1].col], ["SOLO GAMES TODAY", String(n), n ? "press a button to add yours" : "be the first", SEATS[3].col]];
    cards.forEach(([head, big, small, col], k) => {
      const cw = tall ? W * 0.29 : W * 0.31, cx = tall ? W * 0.05 + k * W * 0.305 : W * 0.65, ch = tall ? H * 0.17 : H * 0.225, cy = tall ? H * 0.78 : top + k * H * 0.2435;
      box(cx, cy, cw, ch, 18 * U, "rgba(8,12,24,0.75)", col, 3); text(head, cx + cw / 2, cy + ch * 0.17, 20 * U, col, { max: cw - 24 * U });
      text(big, cx + cw / 2, cy + ch * 0.52, 66 * U, CREAM, { weight: 900, max: cw - 30 * U }); text(small, cx + cw / 2, cy + ch * 0.85, 19 * U, SAND, { max: cw - 24 * U });
    });
  }

  addEventListener("resize", () => { if (!fixed) resize(); }); resize();
  return {
    draw(f, fx, now, cast = null) {
      clock = now; ctx.save();
      if (fx.shake > 0.3 && !fx.calm) ctx.translate(Math.sin(now * 91) * fx.shake * 0.5, Math.cos(now * 77) * fx.shake * 0.5);
      ctx.drawImage(pond, 0, 0, W, H);
      if (f.screen === "attract") attract(f, fx);
      else if (f.screen === "lobby") lobby(f);
      else if (f.screen === "match") { platform(f.sim.state.R); windScraps(f.sim.state.wind, now, fx.calm); players(f.sim.state, fx.calm); stringLights(); if (f.sim.state.mode === "rush") hudRush(f); else hudShowdown(f.sim.state); effects(fx); caption(fx); if (W < H) commentary(cast, H - 140 * U, W * 0.94); else commentary(cast, H - 66 * U, W - 480 * U); }
      else if (f.screen === "results") { results(f, fx); commentary(cast, f.sim.state.mode === "rush" ? H - 30 * U : H * 0.19 + (W < H ? 116 : 98) * U, W * 0.94); }
      else if (f.screen === "initials") initials(f);
      else if (f.screen === "scoreboard") scoreboard(f);
      else board(f);
      ctx.restore();
    },
  };
}
