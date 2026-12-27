// Runs the real page for a long event day at high speed, with random people pressing, leaning on and walking away from the buttons.
//   npm start, then in another terminal: npm install --no-save playwright && node tools/soak.mjs [hours] [url]
import { chromium } from "playwright";

const hours = +(process.argv[2] || 8), url = process.argv[3] || "http://localhost:8080";
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ["--js-flags=--expose-gc", "--enable-precise-memory-info"] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on("pageerror", (e) => errors.push(String(e)));
await page.goto(`${url}/index.html?stepped=1&seed=1`);
await page.waitForFunction(() => window.__booth);
await page.evaluate(() => {
  let seed = 7; const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
  const { flow, state: f } = __booth, DT = 1 / 30, seen = { solo: 0, group: 0, demos: 0, dirty: 0, longest: 0 };
  let last = "attract", since = 0, wait = 5, people = [];
  // what a visitor does with a button: plays, leans on it, or leaves
  const visitor = (seat) => ({ seat, mood: rnd() < 0.8 ? "plays" : rnd() < 0.5 ? "leans" : "leaves", next: 0, on: false });
  window.__soak = (minutes) => {
    const draws = []; __booth.log.length = 0;
    for (let k = 0; k < minutes * 60 / DT; k++) {
      if (f.screen === "attract" && (wait -= DT) <= 0) { people = [0, 1, 2, 3].filter(() => rnd() < 0.4).map(visitor); if (!people.length) people = [visitor(Math.floor(rnd() * 4))]; wait = 2 + rnd() * 20; }
      for (const p of people) if ((p.next -= DT) <= 0) {
        if (p.on) { flow.release(p.seat); p.on = false; p.next = 0.2 + rnd() * 1.2; if (p.mood === "leaves") p.next = 1e9; } else { flow.press(p.seat); p.on = true; p.next = p.mood === "leans" ? 30 : 0.1 + rnd() * 0.8; }
      }
      since += DT;
      if (f.screen !== last) {
        seen.longest = Math.max(seen.longest, last === "attract" ? 0 : since); since = 0; last = f.screen;
        if (last === "match") { const s = f.sim.state; s.mode === "rush" ? seen.solo++ : seen.group++; if (s.t > 0.1 || s.combo || s.players.some((p) => p.points || p.shots || p.kos)) seen.dirty++; }
        if (last === "results") people = people.filter(() => rnd() < 0.3);
        if (last === "attract") { seen.demos++; people.forEach((p) => p.on && flow.release(p.seat)); people = []; }
      }
      if (k % 60) { flow.update(DT); __booth.fx.update(DT); } else { const t = performance.now(); __booth.step(DT); draws.push(performance.now() - t); }
    }
    draws.sort((a, b) => a - b); gc();
    return { ...seen, board: f.board.length, stepMs: +draws[Math.floor(draws.length * 0.95)].toFixed(2), heapMB: +(performance.memory.usedJSHeapSize / 1e6).toFixed(1) };
  };
});
for (let h = 1; h <= hours; h++) console.log(`hour ${h}`, JSON.stringify(await page.evaluate(() => __soak(60))));
console.log(errors.length ? `ERRORS ${errors.join("\n")}` : "no errors");
await browser.close();
process.exit(errors.length ? 1 : 0);
