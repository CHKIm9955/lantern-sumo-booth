# Tasks for Junie

One task per session and one commit per task. After each, `docs/junie/log.md` gets the prompt, what Junie changed, what the tests said, and what was kept, changed or thrown away.

## 1. Review
Review `src/flow.js`, `src/board.js` and `src/staff.js` as a booth operator would meet them on a busy day. List real bugs only, each with the steps that cause it. For each one, write a failing test first, then fix it.

## 2. Booth check
Staff open the booth in a hurry and have to know in ten seconds that everything works. Add a "Check the booth" button to the staff panel. It shows a short list that ticks itself off: each of the four buttons pressed, sound played, second screen open, scores being saved. The rules go in a new `src/check.js` with no DOM, with tests.

## 3. End-of-day report
After the event, the team wants to know how the booth did. Add a "Save today's report" button to the staff panel that saves one small HTML file: plays per hour, busiest hour, middle score, best score, how many beat the score to beat, sharpest aim. The numbers go in a new `src/report.js` with no DOM, with tests, including an empty day and a day with one play.

## 4. Touch booths and small screens
A booth with only a touch screen must be able to finish the booth check: pressing the four corners counts as the four buttons while the check is open. And at 1280x720 the staff panel must show the Done button without scrolling (at 1024x768 too if it can be done simply). Tests for the rule part; check the layout in a real browser at 1280x720.

## 5. A twist after round one
Group matches should get a surprise that people watching can enjoy. In a showdown, round 1 is plain. Each later round draws one twist from the match seed, never the same one twice in a row: WIND (a gentle steady push whose direction turns round during the round), SMALL RING (the platform starts smaller), HEAVY HIT (bumps throw further). Show the twist's name and five words or fewer on the round banner. Solo rush never has twists, because its scores go on a shared board. Staff can switch twists off in the panel; default on. Rules live in src/sim.js or a new DOM-free module. Tests: same seed gives the same twists; rush has none; off means none; every showdown still ends within booth time; no seat wins more than its share with twists on (reuse the existing fairness test's method over enough matches); beginners still do not fall mostly from their own missed dashes.

## 6. Show the wind
In a WIND round people must see which way it blows, and that it is about to turn. Draw small paper scraps drifting across the pond in the wind's direction and speed, and lean the lanterns' tassels or flames slightly the same way. Half a second before the wind turns, show it (the scraps slow down). Expose the wind's current direction and strength from the simulation state so that the drawing only reads it. Nothing changes in the rules: the existing same-seed and fairness results must be identical to before. With the calm-screen setting on, draw fewer scraps and no lean. Test the exposed state; check the drawing in a real browser.

What "turns" means here: the wind goes round steadily, one full turn in 5 seconds, and that stays. The moment to announce is when it changes between blowing left and blowing right on the screen. The state should say when that is half a second away or less.
