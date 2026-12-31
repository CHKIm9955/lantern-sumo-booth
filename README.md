# Lantern Sumo: Booth Night

A one-button party game for event booths. Hold your button to charge, let go to dash, and bump the other paper lanterns into the pond.

**[Play it in the browser](https://chkim9955.github.io/lantern-sumo-booth/)** · [Watch the video (2:16)](https://youtu.be/tC-h_5Jxhzg) · [How it was made](AI_SHOWCASE.md)

- **One button per person.** Works with a keyboard, arcade buttons, gamepads or a touch screen.
- **Under a minute.** Alone you get a 45-second rush. With 2 to 4 people you get three quick rounds, and bots fill the empty seats. If nobody presses anything, a group match can run a few seconds over the minute. From round two, each round of a group match has a twist.
- **A twist after round one.** WIND pushes everyone around, SMALL RING leaves less room to stand, and in HEAVY HIT bumps throw you further. The banner names the twist, the match seed picks it, and it is never the same twice in a row. In WIND, paper scraps and the lanterns' tassels show which way it blows, and the scraps slow down just before it changes between left and right. Solo rush never has twists, because its scores share one board. Staff can switch them off.
- **A score to beat.** Staff can put a guest's or a pro's score on screen, and everyone tries to pass it. Every solo player gets a lantern name such as BRAVE KOI, so scores reach today's board with no typing.
- **Shows how you aimed.** Pressing at the moment the spinning arrow meets a target is a timing skill. The result screen gives the share of dashes that were on target. It measures timing in this game, not aim in a shooter.
- **A board for a second monitor.** Press F2, choose "Open the board on a second screen", and drag the window over. It shows today's top ten, the sharpest aim and the score of whoever is playing. It needs no network.
- **A check before the doors open.** "Check the booth" in the staff panel ticks off the four buttons, the sound, the second screen and score saving. A booth with only a touch screen can finish it too.
- **A report at the end of the day.** One file with the solo games that scored, per hour, the busiest hour, the best and middle score, how many beat the score to beat, and the sharpest aim. It has no player names, and group matches are not in it.
- **Commentary by Grok, if you switch it on.** After each round and each solo rush, Grok writes one line about what just happened. It needs a small server of your own, see [server/](server/README.md). Without it, or without a network, the game plays the same and shows no line.
- **Runs itself.** Every screen moves on without help, a held-down button cannot freeze it, and it goes back to the demo when people walk away.

## Run it

```
npm start            # then open http://localhost:8080
npm test             # 60 tests: rules, scoring, fairness, twists, staff tools, commentary and the booth loop
npm run build        # one HTML file for a computer with no network, in dist/
```

There is nothing to install: the game has no dependencies. You need Python 3 for `start` and `build`, and Node 20 or newer for `test`.

## Controls

| Seat | Keyboard | Gamepad | Touch |
|---|---|---|---|
| Red, circle | Q | pad 1, any button | top left |
| Blue, triangle | P | pad 2 | top right |
| Gold, square | Z | pad 3 | bottom left |
| Green, diamond | M | pad 4 | bottom right |

Seats differ by shape, corner and key as well as colour.

**Staff panel:** press F2, or hold the top middle of a touch screen for three seconds. Set the event name, rounds, time, bot skill, volume, a calm screen without shaking, twists in group matches, and the score to beat. You can also let players type three initials, open the second screen, save the board as CSV, or clear it. Save today's report as HTML before clearing the board. Use “Check the booth” to test the buttons, sound, second screen and score saving; on a touch screen, touch the four corners beside the panel instead of pressing buttons. Closing the panel ends the current game and starts the demo.

## Scoring

| | Solo rush | Group match |
|---|---|---|
| Bump someone in | 100, times your combo (up to x5) | 100 |
| Golden lantern | 300 at any combo | |
| Last one standing | | 200 |
| Falling in yourself | minus 50, combo lost | |

A shot that misses rarely costs you a fall: a lantern nobody has hit brakes near the rope. Being bumped is what sends you in.

If you hit a lantern and it knocks another one in, the points are yours. Ties go to rounds won, then knock-outs, then time spent on the platform.

## How it is built

| File | Job |
|---|---|
| `src/sim.js` | Physics, bots, rounds, twists, wind and points. No screen, no clock: the same seed always plays the same match. |
| `src/flow.js` | The booth loop, from demo to lobby, match, results and board. |
| `src/board.js`, `src/names.js`, `src/settings.js` | Today's board, lantern names and staff settings, kept in the browser. |
| `src/scoreboard.js` | The second screen. |
| `src/caster.js`, `server/` | Grok commentary: the facts of a round, the line that comes back, and the server that holds the API key. |
| `src/check.js` | Rules for the staff booth check and its storage test. |
| `src/report.js` | Builds the report of saved solo games; save it before clearing the board. |
| `src/render.js`, `src/fx.js`, `src/audio.js`, `src/input.js`, `src/staff.js` | What you see, hear and press. |

The tests play thousands of whole matches. Two of them check that no seat wins more than its share, with and without twists. The first exists because an early version let the bottom two seats win almost twice as often.

Another came from playing it like a beginner. With simulated beginners, 86 to 99 percent of their falls were their own missed dashes, with nobody near them. After the brake at the rope it was about 5 percent, and a test now keeps it low in solo rush. Twist rounds have limits of their own, and the measured numbers are in [the Junie log](docs/junie/log.md).

### A long day, sped up

`tools/soak.mjs` opens the real page and lets random visitors play, lean on buttons and walk away. On 27 December 2026 it ran 8 hours of booth time at high speed in Chrome:

| | |
|---|---|
| Matches | 436 (296 solo, 140 group) |
| Errors, or screens that got stuck | 0 |
| Matches that began with anything left over from the last one | 0 |
| Memory after hour 1 and hour 8 | 5.7 MB and 6.3 MB |

That run used the version before the booth check, the report, the touch check, the twists and the wind. It has not been repeated since. This is a simulation. The game has not been left running for 8 real hours yet, or been tried at a real event.

Scores and names stay in the browser on the booth computer. The game sends nothing anywhere, with one exception: when Grok commentary is set up, it sends the colours and what happened in the round (who bumped whom, the twist, rounds won) to your server, which passes them to the Grok API. Names, scores and the event name are never sent, and staff can switch it off.

## Credits and licence

Code: MIT, see [LICENSE](LICENSE). This started as a copy of my earlier party game, [Lantern Sumo](https://github.com/CHKIm9955/chroma-games), made in December 2026.

Made with AI help: the code was written with Claude, except these parts: the booth check, the end-of-day report, the touch check, the twists and the wind drawing were written by JetBrains Junie (Junie Lite), while Claude directed and reviewed the work and made small fixes. [How it was made](AI_SHOWCASE.md) tells the story, and [the log](docs/junie/log.md) says who did what. The announcer and sound effects were made with ElevenLabs, and the music with Suno. The files in `audio/` come with the game, but are not covered by the MIT licence.
