# Working on Lantern Sumo: Booth Night

- Plain JavaScript modules. No dependencies, no build step, no network calls. Keep it that way. The one exception is `src/caster.js`, which is optional: the booth must play the same when it fails.
- `src/sim.js`, `src/flow.js`, `src/board.js` and `src/settings.js` must not touch the DOM. Put new rules in modules like these and test them with Node.
- Run `npm test` before and after a change. Every new rule needs a test in `tests/`.
- Everything on screen must be readable by someone who walked up ten seconds ago: short words, no jargon.
- Nothing a player can do may leave the booth stuck. Every screen has to move on by itself.
- Player names and scores stay in the browser. Never send them anywhere.
- Match the style of the file you are in. Do not reformat lines you did not change.
