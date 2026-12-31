// The staff panel: F2, or hold the top middle of the touch screen for three seconds.
import { cleanSettings, saveSettings } from "./settings.js";
import { saveBoard, toCsv } from "./board.js";
import { reportHtml, summarizeDay } from "./report.js";
import { checkStorage, createCheck } from "./check.js";
import { SEATS } from "./seats.js";
import { CASTER_URL } from "./caster.js";

export function attachStaffPanel({ flow, storage, audio, link, onClose }) {
  const f = flow.state, box = document.getElementById("staff"), form = box.querySelector("form"), note = document.getElementById("staff-note");
  const field = (n) => form.elements[n], names = ["eventName", "rounds", "rushTime", "skill", "volume", "calm", "twists", "houseName", "houseScore", "initials", "caster"];
  const byId = (id) => document.getElementById(id);
  const checkPanel = byId("check-result"), checkHint = byId("check-hint");
  const checkRows = SEATS.map((_, i) => byId(`check-button-${i}`));
  let check = null;
  let soundTested = false;
  let secondWatch = null;
  let armed = false;
  const fill = () => names.forEach((n) => { if (field(n).type === "checkbox") field(n).checked = f.settings[n]; else field(n).value = f.settings[n]; });
  const disarm = () => { armed = false; byId("reset").textContent = "Clear the board"; };
  const stopSecondWatch = () => { if (secondWatch !== null) clearInterval(secondWatch); secondWatch = null; };
  const playCheckSound = () => {
    try { audio.wake(); return audio.tone(880, 0.18, 0.35) === true; } catch { return false; }
  };
  byId("use-last").onclick = () => {
    if (!f.lastScore) { note.textContent = "Nobody has finished a solo rush yet."; return; }
    field("houseScore").value = f.lastScore; note.textContent = `Set to ${f.lastScore}. Type whose score it is.`; field("houseName").select();
  };
  const renderCheck = () => {
    if (!check) return;
    const s = check.status(), mark = (v) => v === true ? "✓" : v === false ? "✕" : "○";
    s.buttons.forEach((pressed, i) => { checkRows[i].textContent = `${pressed ? "✓" : "○"} ${SEATS[i].name} button (${SEATS[i].key}): ${pressed ? "pressed" : "press it"}`; });
    byId("check-sound").textContent = `${mark(s.sound)} Sound: ${s.sound === true ? "played" : s.sound === false ? "turn volume up" : "not checked"}`;
    byId("check-second").textContent = `${mark(s.second)} Second screen: ${s.second === true ? "open" : s.second === false ? "not open" : "not checked"}`;
    byId("check-scores").textContent = `${mark(s.scores)} Scores: ${s.scores === true ? "saved" : s.scores === false ? "not saved" : "not checked"}`;
    checkHint.textContent = check.hint();
  };
  byId("check-booth").onclick = () => {
    stopSecondWatch();
    check = createCheck(); checkPanel.hidden = false;
    soundTested = +field("volume").value > 0;
    check.markSound(soundTested ? playCheckSound() : false);
    check.markSecond(link.isOpen() || null); check.markScores(checkStorage(storage));
    renderCheck();
    checkPanel.scrollIntoView({ block: "start" });
    secondWatch = setInterval(() => {
      if (!check || check.status().second !== true || typeof link.isOpen !== "function") return;
      try { if (!link.isOpen()) { check.markSecond(null); renderCheck(); } } catch {}
    }, 250);
  };
  byId("full").onclick = () => { (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => { note.textContent = "This browser did not allow full screen."; }); };
  byId("second").onclick = () => {
    let opened = false;
    try { opened = link.open() === true; } catch {}
    note.textContent = opened ? "Drag the new window to the other screen, then double-click it for full screen." : "The browser blocked the new window. Allow pop-ups for this page and try again.";
    if (check && box.open) { check.markSecond(opened); renderCheck(); }
  };
  byId("csv").onclick = () => {
    const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([toCsv(f.board)], { type: "text/csv" })); a.download = "lantern-board.csv"; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000); note.textContent = `${f.board.length} scores saved.`;
  };
  byId("report").onclick = () => {
    const report = summarizeDay(f.board, Date.now(), f.settings.houseScore);
    const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([reportHtml(report)], { type: "text/html" })); a.download = `lantern-report-${report.date}.html`; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000); note.textContent = `Saved today's report (${report.soloGames} solo game${report.soloGames === 1 ? "" : "s"}).`;
  };
  byId("reset").onclick = () => {
    if (!armed) { armed = true; byId("reset").textContent = `Really clear ${f.board.length} scores?`; return; }
    f.board = []; const saved = saveBoard(storage, f.board); disarm(); note.textContent = saved ? "The board is empty." : "This browser is not saving. Cleared scores may return after reload.";
  };
  field("volume").oninput = () => {
    const volume = +field("volume").value;
    audio.volume(volume);
    if (!check) return;
    if (volume <= 0) { soundTested = false; check.markSound(false); }
    else if (!soundTested) { soundTested = true; check.markSound(playCheckSound()); }
    renderCheck();
  };
  box.addEventListener("close", () => {
    stopSecondWatch();
    const v = {}; names.forEach((n) => { v[n] = field(n).type === "checkbox" ? field(n).checked : field(n).value; });
    f.settings = cleanSettings(v); saveSettings(storage, f.settings); audio.volume(f.settings.volume); disarm(); flow.releaseAll(); onClose(); flow.home();
  });
  byId("caster-row").hidden = !CASTER_URL;
  const open = () => {
    if (box.open) return;
    check = null; checkPanel.hidden = true; checkHint.textContent = "";
    flow.releaseAll(); fill(); note.textContent = saveBoard(storage, f.board) ? "" : "This browser is not saving. Scores will be lost when the page closes, so save the CSV first."; disarm(); box.showModal();
  };
  open.checkPress = (i) => {
    if (!box.open || !check) return false;
    check.pressButton(i); renderCheck(); return true;
  };
  return open;
}
