// Sound effects, announcer and music. The game must work with every one of these missing.
const SFX = ["bump", "dash", "splash", "cheer", "gong", "fireworks"];
const VOICE = ["title", "round1", "round2", "round3", "final", "fight", "out1", "out2", "out3", "out4", "shrink", "draw", "save",
  "win0", "win1", "win2", "win3", "champ0", "champ1", "champ2", "champ3"];

export function createAudio(assets = globalThis.ASSETS || {}) {
  let ac = null, master, music, effects, volume = 0.9, talkingUntil = 0;
  const raw = new Map(), ready = new Map();
  const unpack = (url) => Uint8Array.from(atob(url.slice(url.indexOf(",") + 1)), (c) => c.charCodeAt(0)).buffer; // the one-file build carries its sounds inside
  const load = async (name, path) => {
    try {
      if (assets[path]) raw.set(name, unpack(assets[path]));
      else { const r = await fetch(path); if (r.ok) raw.set(name, await r.arrayBuffer()); }
    } catch { /* a silent booth is still a booth */ }
    if (ac) decode(name);
  };
  function decode(name) {
    const data = raw.get(name);
    if (!data) return;
    raw.delete(name);
    ac.decodeAudioData(data).then((b) => { ready.set(name, b); if (name === "music") startMusic(); }, () => {});
  }
  SFX.forEach((n) => load(n, `audio/sfx/${n}.mp3`));
  VOICE.forEach((n) => load("vo:" + n, `audio/vo/${n}.mp3`));
  load("music", "audio/music.mp3");
  const gain = (v, to) => { const g = ac.createGain(); g.gain.value = v; g.connect(to); return g; };
  function startMusic() { const s = ac.createBufferSource(); s.buffer = ready.get("music"); s.loop = true; s.connect(music); s.start(); }
  function play(name, to, v = 1, rate = 1) {
    const b = ready.get(name);
    if (!ac || !b) return 0;
    const s = ac.createBufferSource(); s.buffer = b; s.playbackRate.value = rate; s.connect(gain(v, to)); s.start();
    return b.duration / rate;
  }
  return {
    /** Browsers only allow sound after a press, so this runs on every one. */
    wake() {
      if (!ac) {
        ac = new (window.AudioContext || window.webkitAudioContext)();
        master = gain(volume, ac.destination); music = gain(0.4, master); effects = gain(0.9, master);
        [...raw.keys()].forEach(decode);
      }
      if (ac.state !== "running" && !document.hidden) ac.resume();
    },
    pause(on) { if (ac) { if (on) ac.suspend(); else ac.resume(); } },
    volume(v) { volume = v; if (ac) master.gain.setTargetAtTime(v, ac.currentTime, 0.05); },
    sfx(name, v = 1, rate = 1) { if (ac) play(name, effects, v, rate); },
    tone(freq, length = 0.07, v = 0.12) {
      if (!ac) return false;
      const o = ac.createOscillator(), g = gain(v, effects); o.frequency.value = freq; o.type = "triangle"; o.connect(g);
      g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + length); o.start(); o.stop(ac.currentTime + length);
      return true;
    },
    /** One line at a time. `important` lines interrupt the queue, the others are dropped while someone is speaking. */
    say(name, important = false) {
      if (!ac || (!important && ac.currentTime < talkingUntil)) return;
      const length = play("vo:" + name, master);
      if (!length) return;
      talkingUntil = ac.currentTime + length;
      music.gain.cancelScheduledValues(ac.currentTime);
      music.gain.setTargetAtTime(0.2, ac.currentTime, 0.08); music.gain.setTargetAtTime(0.4, talkingUntil, 0.4);
    },
  };
}
