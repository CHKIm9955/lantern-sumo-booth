# Junie log

What JetBrains Junie did in this repo, task by task. The tasks are in [tasks.md](tasks.md).

- Tool: Junie CLI 26.12.2 (build 4327.12) on Windows, run without its chat screen, one new session per task.
- Model: Junie Lite, the free one. Every session file reports `junie-lite/gpt-6-luna` and a cost of 0.
- Each `session-*.json` is Junie's own output. Only the folder path of the computer was replaced, with `<repo>`. A letter after the number means a later round in the same session.
- Claude started the sessions, read every diff, ran the tests again and wrote this log. Fixes made by Claude are in commits of their own.

## Task 1: review (30 December 2026)

**Prompt:** task 1 from tasks.md, word for word, then: "Follow .junie/AGENTS.md. Run node --test tests/*.test.js before and after."

**Tests:** 22 of 22 passed before, 24 of 24 after.

**What Junie found and changed**

1. When four people join quickly, someone still holding the button they joined with started charging a dash the moment the match began. `startMatch` in `src/flow.js` now forgets held buttons.
2. When the browser cannot save, "Clear the board" still said "The board is empty", and the old scores could come back after a reload. `src/staff.js` now says so.

Junie wrote the tests before the fixes. Its first version of test 1 passed on the old code, so Junie changed the test until it caught the bug.

**Check:** Claude ran both new tests against the old source. Both fail there and pass with the fix.

**Kept:** everything. **Corrected:** nothing. **Thrown away:** nothing.

**Worth knowing:** someone who is holding the button at the exact moment the match starts now has to let go and press again.

## Task 2: booth check (30 December 2026)

**Prompt:** task 2 from tasks.md, word for word, with the same last two sentences as task 1.

**Tests:** 24 before, 28 after round 1, 34 after round 2, 35 after round 3. All passed each time, including round 1, which had a serious bug. Reading the diff and using the real page found what the tests did not.

**Round 1.** Junie added the button, the list and `src/check.js`. Sent back with nine points. The main ones:

- Q, P, Z and M could no longer be typed anywhere in the staff panel, so an event name such as "QUIZ PRIZE" was impossible.
- The sound was ticked with the volume at 0, and the scores were ticked in a browser that saves nothing.
- Each check loaded the second screen again, even if it was already open.
- After all four buttons were pressed, the hint still asked for them when something else had failed.

**Round 2.** Junie fixed all of these except one style point, a missing newline at the end of four files. Trying the page in a browser then showed four more problems, which went back:

- A button nobody had pressed yet was marked as failed.
- The list was below the edge of the panel.
- The check opened the second screen by itself, and a new window takes the keyboard away from the game.
- The list did not follow along when staff fixed something.

**Round 3.** Junie fixed those four. It said openly that it could not add the missing newlines.

**Fixed by Claude, in a separate commit:** a second screen that is already open is ticked at once, the hint for unsaved scores says what to do, and the four newlines.

**Check:** Claude used the finished check in a real browser at 1280 x 720, with a stand-in for the second window. Typing works, all seven rows tick, and closing the window takes its tick away. It has not been tried with real arcade buttons or a real second monitor.

**Thrown away:** opening the second screen from the check.

**Worth knowing:** on a booth that only has a touch screen, the four button rows cannot be ticked, because the panel covers the corners players tap. Task 4 solved this.

## Task 3: end-of-day report (30 December 2026)

**Prompt:** task 3 from tasks.md, word for word, with the same last two sentences as task 1.

**Tests:** 35 before, 39 after round 1, 40 after round 2. All passed each time.

**Round 1.** Junie added the button, `src/report.js` and tests for an empty day, one game and a mixed day. It left player names out of the report on its own. The sums were right, but some of the words were not. Sent back with six points. The main ones:

- It said "plays", but the board only holds solo games that scored a point. Group matches are never saved.
- Hours with no games were left out of the table, so a gap in the day could not be seen.
- "Beat the score to beat: 2" did not say which score, and that score can change during the day.
- When two hours were equally busy, only the first was named.

**Round 2.** Junie fixed all six, tests first, including the newlines it could not add in task 2.

**Check:** Claude worked out every number a second way for 2,000 made-up days and found no difference, then saved a report from the real page and read it. A simulation of two booth hours with random visitors, run in Node on the finished code, played 118 matches without getting stuck. The one-file build was made and its script parses, but it was not played.

**Kept:** everything after round 2. **Corrected by Claude:** nothing. **Thrown away:** the "plays" wording.

**Worth knowing:** with the new buttons, the staff panel is taller than a 1280 x 720 screen, so "Done" can need a short scroll. Task 4 solved this.

## Task 4: touch booths and small screens (30 December 2026)

**Prompt:** task 4 from tasks.md, word for word, with the same last two sentences as task 1.

**Tests:** 40 before, 42 after round 1, 43 after round 2, 44 after round 3. All passed each time.

**Round 1.** Junie kept the row with "Done" at the bottom edge of the panel, so it is always in view. It also let corner touches count during the check, but only within 48 pixels of the very corner. In a browser, pressing the red Q sign beside the panel did nothing. Nothing told the staff about touching corners either. Both went back.

**Round 2.** Every touch beside the panel now counted for its quarter of the screen, with one function shared by the game and the check. Two new problems went back:

- The hint now told everyone to touch the screen, also staff with real buttons.
- The check only took touches, while the game takes mouse input too. Some touch screens report themselves as a mouse.

**Round 3.** Junie fixed both.

**Check:** Claude used the page at 1280 x 720 and 1024 x 768. "Done" is in view without scrolling at both sizes. At 1280 x 720 all four signs tick with made-up touch events, Q and M tick with real mouse clicks, and touches on the panel are left alone. It has not been tried on a real touch screen.

**Kept:** everything after round 3. **Corrected by Claude:** nothing. **Thrown away:** the 48 pixel corners and the touch-only hint.

## Task 5: a twist after round one (30 December 2026)

**Prompt:** task 5 from tasks.md, word for word, with the same last two sentences as task 1.

**Tests:** 44 before, 48 after round 1, 51 after round 2. All passed each time. Measuring the game found what the round 1 tests did not.

**Round 1.** Junie added the three twists with a random stream of their own, so plain matches stay the same, plus the staff switch and the banner. Sent back with eight points. The main ones:

- In SMALL RING rounds, 78% of beginners' falls had nobody to blame, against 27% in plain rounds. The ring was smaller, but everyone still started at the old spots, right at the edge.
- WIND pushed lanterns over the rope that nobody had hit.
- The report said beginner-fall tests had been added. There were none.
- The old fairness test had been replaced instead of kept.
- The "shrink" call came four seconds before a small ring began to shrink.
- The twist's name was small on the banner and its description was hard to read quickly.

Claude tried several strengths on copies of the code first, and gave Junie the ones that worked: start spots that shrink with the ring, and a wind of 0.2 that turns once in 5 seconds and does not push an unhit lantern outward near the rope.

**Round 2.** Junie fixed all eight. Three of the tests fail on the round 1 code, as they should.

**Measured by Claude on the finished code,** three rounds per match:

| | Twists off | Twists on |
|---|---|---|
| Wins by seat, 6,000 bot matches | 25.7, 24.0, 24.6, 25.7% | 24.6, 25.7, 24.6, 25.1% |
| Bot match length, middle and longest | 43 s, 71 s | 39 s, 66 s |
| Match length with four simulated beginners, middle and longest | 21 s, 34 s | 20 s, 33 s |

Falls with nobody to blame, in rounds of each kind:

| | Plain | HEAVY HIT | SMALL RING | WIND |
|---|---|---|---|---|
| Four simulated beginners, 700 matches | 27% | 28% | 29% | 25% |
| One player who dashes at everything, 5,000 matches | 12% | 12% | 14% | 17% |

The new tests allow at most 40% for the beginners and 20% for the player who dashes at everything. Claude chose both limits. The older 15% limit is for solo rush and has not changed.

**Check:** Claude looked at the banner and the staff panel in a browser at 1280 x 720. A simulation of two booth hours with random visitors, 120 matches, did not get stuck. The beginners are simulated. No real people have played with the twists yet.

**Kept:** everything after round 2. **Corrected by Claude, in a separate commit:** unused sizes in the banner code. **Thrown away:** the round 1 wind and the first banner layout.

**Worth knowing:** WIND still causes a few more unforced falls than the other rounds for a player who dashes at everything. Nothing on screen shows which way the wind blows. Task 6 solved this.

## Task 6: show the wind (30 December 2026)

**Prompt:** task 6 from tasks.md, word for word, with the same last two sentences as task 1. The second paragraph of the task is Claude's: the wind goes round steadily, so "turns" had to be given a meaning. It is the moment the wind changes between blowing left and blowing right.

**Tests:** 51 before, 52 after rounds 1 and 2. All passed each time.

**Round 1.** Junie put the wind's direction, strength and time to the next change into the simulation state, and drew scraps and tassels. The state was right. The drawing was not: the scraps were two to four pixels long, mostly hidden behind the platform, and bunched up on one side. From a picture nobody could tell which way the wind blew. Sent back with six points.

**Round 2.** The scraps are bigger, spread over the whole screen, drift over the platform and have a tail on the side the wind comes from. The tails shrink before the wind changes. The tassels are longer and lean.

**Fixed by Claude, in a separate commit:** the scraps flew at about 700 pixels a second, which looked like a storm. Now it is about 210.

**Check:** Claude played 2,000 matches on the code before and after, solo and group, with twists on and off. Every event and every sampled position was the same. In a browser at 1280 x 720, left, right and the slowing down can each be read from a single picture, and the calm setting shows fewer scraps and no lean.

**Not true in Junie's report:** in round 2 it said it had stopped its web server. It was still running, as after round 1. Claude stopped both.

**Kept:** everything after round 2, except the speed. **Thrown away:** the first drawing.
