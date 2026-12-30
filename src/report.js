// Daily report rules and HTML, kept free of the DOM.
import { dayKey } from "./board.js";

export function summarizeDay(entries, now, scoreToBeat) {
  const today = dayKey(now), hours = new Map();
  const soloGames = entries.filter((e) => e && Number.isFinite(e.time) && Number.isFinite(e.score) && dayKey(e.time) === today);
  soloGames.forEach((e) => {
    const hour = new Date(e.time).getHours();
    hours.set(hour, (hours.get(hour) || 0) + 1);
  });
  const sortedHours = [...hours.keys()].sort((a, b) => a - b);
  const soloGamesPerHour = sortedHours.length ? Array.from(
    { length: sortedHours[sortedHours.length - 1] - sortedHours[0] + 1 },
    (_, i) => ({ hour: sortedHours[0] + i, soloGames: hours.get(sortedHours[0] + i) || 0 }),
  ) : [];
  const busiestCount = soloGamesPerHour.length ? Math.max(...soloGamesPerHour.map((v) => v.soloGames)) : 0;
  const busiestHours = soloGamesPerHour.filter((v) => v.soloGames === busiestCount).map((v) => v.hour);
  const scores = soloGames.map((e) => e.score).sort((a, b) => a - b);
  const middleScore = scores.length ? (scores.length % 2 ? scores[(scores.length - 1) / 2] : (scores[scores.length / 2 - 1] + scores[scores.length / 2]) / 2) : null;
  const aims = soloGames.map((e) => e.aim).filter(Number.isFinite);
  return {
    date: today,
    soloGames: soloGames.length,
    soloGamesPerHour,
    busiestHours,
    scoreToBeat,
    middleScore,
    bestScore: scores.length ? scores[scores.length - 1] : null,
    beatCount: soloGames.filter((e) => e.score > scoreToBeat).length,
    sharpestAim: aims.length ? Math.max(...aims) : null,
  };
}

const hourLabel = (hour) => `${String(hour).padStart(2, "0")}:00`;
const scoreLabel = (score) => score === null ? "—" : String(score);

export function reportHtml(report) {
  const rows = report.soloGamesPerHour.map((v) => `<tr><td>${hourLabel(v.hour)}</td><td>${v.soloGames}</td></tr>`).join("") || '<tr><td colspan="2">No games today.</td></tr>';
  const busiest = report.busiestHours.length ? `${report.busiestHours.map(hourLabel).join(", ")} (${busiestGames(report)})` : "—";
  return `<!doctype html>
<html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Today's booth report</title>
<style>body{font:16px system-ui,sans-serif;max-width:36rem;margin:2rem auto;padding:0 1rem;color:#222}table{border-collapse:collapse;width:100%}th,td{text-align:left;padding:.4rem;border-bottom:1px solid #ccc}</style>
<h1>Today's report</h1><p>${report.date}</p>
<h2>Solo games per hour</h2><table><thead><tr><th>Hour</th><th>Solo games</th></tr></thead><tbody>${rows}</tbody></table>
<p>Solo games: ${report.soloGames}</p><p>Busiest hour${report.busiestHours.length === 1 ? "" : "s"}: ${busiest}</p>
<ul><li>Middle score: ${scoreLabel(report.middleScore)}</li><li>Best score: ${scoreLabel(report.bestScore)}</li><li>Beat ${scoreLabel(report.scoreToBeat)}, the score to beat right now: ${report.beatCount}</li><li>Sharpest aim: ${report.sharpestAim === null ? "—" : `${report.sharpestAim}%`}</li></ul>
<p>Group matches and solo games with no points are not counted.</p>
</html>`;
}

function busiestGames(report) {
  const count = report.soloGamesPerHour.find((v) => report.busiestHours.includes(v.hour))?.soloGames || 0;
  return `${count} solo game${count === 1 ? "" : "s"}${report.busiestHours.length > 1 ? " each" : ""}`;
}
