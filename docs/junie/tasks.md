# Tasks for Junie

One task per session and one commit per task. After each, `docs/junie/log.md` gets the prompt, what Junie changed, what the tests said, and what was kept, changed or thrown away.

## 1. Review
Review `src/flow.js`, `src/board.js` and `src/staff.js` as a booth operator would meet them on a busy day. List real bugs only, each with the steps that cause it. For each one, write a failing test first, then fix it.

## 2. Booth check
Staff open the booth in a hurry and have to know in ten seconds that everything works. Add a "Check the booth" button to the staff panel. It shows a short list that ticks itself off: each of the four buttons pressed, sound played, second screen open, scores being saved. The rules go in a new `src/check.js` with no DOM, with tests.

## 3. End-of-day report
After the event, the team wants to know how the booth did. Add a "Save today's report" button to the staff panel that saves one small HTML file: plays per hour, busiest hour, middle score, best score, how many beat the score to beat, sharpest aim. The numbers go in a new `src/report.js` with no DOM, with tests, including an empty day and a day with one play.
