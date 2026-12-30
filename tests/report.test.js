import test from "node:test";
import assert from "node:assert/strict";
import { addEntry, dayKey } from "../src/board.js";
import { reportHtml, summarizeDay } from "../src/report.js";

const NOW = new Date(2027, 0, 12, 16, 30).getTime();

test("an empty day has no score, busy hour, or aim", () => {
  const report = summarizeDay([], NOW, 500);
  assert.deepEqual(report, {
    date: dayKey(NOW), soloGames: 0, soloGamesPerHour: [], busiestHours: [], scoreToBeat: 500,
    middleScore: null, bestScore: null, beatCount: 0, sharpestAim: null,
  });
  assert.match(reportHtml(report), /No games today\./);
  assert.match(reportHtml(report), /Group matches and solo games with no points are not counted\./);
});

test("a one-solo-game day fills each report number", () => {
  const entries = addEntry([], { name: "PLAYER", score: 640, aim: 82, time: new Date(2027, 0, 12, 14, 5).getTime() });
  assert.equal(dayKey(entries[0].time), dayKey(NOW));
  const report = summarizeDay(entries, NOW, 600);
  assert.equal(report.soloGames, 1);
  assert.deepEqual(report.soloGamesPerHour, [{ hour: 14, soloGames: 1 }]);
  assert.deepEqual(report.busiestHours, [14]);
  assert.equal(report.middleScore, 640);
  assert.equal(report.bestScore, 640);
  assert.equal(report.beatCount, 1);
  assert.equal(report.sharpestAim, 82);
  assert.match(reportHtml(report), /14:00/);
  assert.match(reportHtml(report), /Solo games: 1/);
  assert.match(reportHtml(report), /Beat 600, the score to beat right now: 1/);
  assert.doesNotMatch(reportHtml(report), /PLAYER/);
});

test("the report finds the busiest hour and the middle of an even score list", () => {
  const plays = [
    { name: "A", score: 10, aim: 10, time: new Date(2027, 0, 12, 9, 1).getTime() },
    { name: "B", score: 50, aim: 60, time: new Date(2027, 0, 12, 9, 2).getTime() },
    { name: "C", score: 70, aim: 95, time: new Date(2027, 0, 12, 9, 3).getTime() },
    { name: "D", score: 90, aim: 95, time: new Date(2027, 0, 12, 10, 1).getTime() },
    { name: "OLD", score: 999, aim: 100, time: new Date(2027, 0, 11, 23).getTime() },
  ];
  const report = summarizeDay(plays, NOW, 50);
  assert.deepEqual(report.soloGamesPerHour, [{ hour: 9, soloGames: 3 }, { hour: 10, soloGames: 1 }]);
  assert.deepEqual(report.busiestHours, [9]);
  assert.equal(report.middleScore, 60);
  assert.equal(report.bestScore, 90);
  assert.equal(report.beatCount, 2);
  assert.equal(report.sharpestAim, 95);
});

test("quiet hours are shown and every equally busiest hour is named", () => {
  const games = [
    { score: 100, time: new Date(2027, 0, 12, 10).getTime() },
    { score: 200, time: new Date(2027, 0, 12, 10, 30).getTime() },
    { score: 300, time: new Date(2027, 0, 12, 13).getTime() },
    { score: 400, time: new Date(2027, 0, 12, 13, 30).getTime() },
  ];
  const report = summarizeDay(games, NOW, 500);
  assert.deepEqual(report.soloGamesPerHour, [
    { hour: 10, soloGames: 2 }, { hour: 11, soloGames: 0 },
    { hour: 12, soloGames: 0 }, { hour: 13, soloGames: 2 },
  ]);
  assert.deepEqual(report.busiestHours, [10, 13]);
  assert.match(reportHtml(report), /10:00, 13:00/);
  assert.match(reportHtml(report), /<td>11:00<\/td><td>0<\/td>/);
  assert.match(reportHtml(report), /<td>12:00<\/td><td>0<\/td>/);
});
