// The staff panel: F2, or hold the top middle of the touch screen for three seconds.
import { cleanSettings, saveSettings } from "./settings.js";
import { saveBoard, toCsv } from "./board.js";

export function attachStaffPanel({ flow, storage, audio, link, onClose }) {
  const f = flow.state, box = document.getElementById("staff"), form = box.querySelector("form"), note = document.getElementById("staff-note");
  const field = (n) => form.elements[n], names = ["eventName", "rounds", "rushTime", "skill", "volume", "calm", "houseName", "houseScore", "initials"];
  const byId = (id) => document.getElementById(id);
  let armed = false;
  const fill = () => names.forEach((n) => { if (field(n).type === "checkbox") field(n).checked = f.settings[n]; else field(n).value = f.settings[n]; });
  const disarm = () => { armed = false; byId("reset").textContent = "Clear the board"; };
  byId("use-last").onclick = () => {
    if (!f.lastScore) { note.textContent = "Nobody has finished a solo rush yet."; return; }
    field("houseScore").value = f.lastScore; note.textContent = `Set to ${f.lastScore}. Type whose score it is.`; field("houseName").select();
  };
  byId("full").onclick = () => { (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => { note.textContent = "This browser did not allow full screen."; }); };
  byId("second").onclick = () => { note.textContent = link.open() ? "Drag the new window to the other screen, then double-click it for full screen." : "The browser blocked the new window. Allow pop-ups for this page and try again."; };
  byId("csv").onclick = () => {
    const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([toCsv(f.board)], { type: "text/csv" })); a.download = "lantern-board.csv"; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000); note.textContent = `${f.board.length} scores saved.`;
  };
  byId("reset").onclick = () => {
    if (!armed) { armed = true; byId("reset").textContent = `Really clear ${f.board.length} scores?`; return; }
    f.board = []; const saved = saveBoard(storage, f.board); disarm(); note.textContent = saved ? "The board is empty." : "This browser is not saving. Cleared scores may return after reload.";
  };
  field("volume").oninput = () => audio.volume(+field("volume").value);
  box.addEventListener("close", () => {
    const v = {}; names.forEach((n) => { v[n] = field(n).type === "checkbox" ? field(n).checked : field(n).value; });
    f.settings = cleanSettings(v); saveSettings(storage, f.settings); audio.volume(f.settings.volume); disarm(); flow.releaseAll(); onClose(); flow.home();
  });
  return () => { if (box.open) return; flow.releaseAll(); fill(); note.textContent = saveBoard(storage, f.board) ? "" : "This browser is not saving. Scores will be lost when the page closes, so save the CSV first."; disarm(); box.showModal(); };
}
