# Lantern Sumo: Booth Night

A one-button party game for event booths. Hold your button to charge, let go to dash, and bump the other paper lanterns into the pond.

- **One button per person.** Works with a keyboard, arcade buttons, gamepads or a touch screen.
- **Under a minute.** Alone you get a 45-second rush. With 2 to 4 people you get three quick rounds, and bots fill the empty seats.
- **A score to beat.** Staff can put a guest's or a pro's score on screen, and everyone tries to pass it. Good scores go on today's board, with initials entered on the same single button.
- **Runs itself.** Every screen moves on without help, a held-down button cannot freeze it, and it goes back to the demo when people walk away.

## Run it

```
npm start            # then open http://localhost:8080
npm test             # rules, scoring, fairness and the booth loop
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

**Staff panel:** press F2, or hold the top middle of a touch screen for three seconds. Set the event name, rounds, time, bot skill, volume, a calm screen without shaking, and the score to beat. Save the board as CSV or clear it.

## Scoring

| | Solo rush | Group match |
|---|---|---|
| Bump someone in | 100, times your combo (up to x5) | 100 |
| Golden lantern | 300, times your combo | |
| Last one standing | | 200 |
| Falling in yourself | minus 50, combo lost | |

If you hit a lantern and it knocks another one in, the points are yours. Ties go to rounds won, then knock-outs, then time spent on the platform.

## How it is built

| File | Job |
|---|---|
| `src/sim.js` | Physics, bots, rounds and points. No screen, no clock: the same seed always plays the same match. |
| `src/flow.js` | The booth loop, from demo to lobby, match, results, initials and board. |
| `src/board.js`, `src/settings.js` | Today's board and staff settings, kept in the browser. |
| `src/render.js`, `src/fx.js`, `src/audio.js`, `src/input.js`, `src/staff.js` | What you see, hear and press. |

The tests play hundreds of whole matches. One of them checks that no seat wins more than its share. It exists because an early version let the bottom two seats win almost twice as often.

Scores and initials stay in the browser on the booth computer. The game sends nothing anywhere.

## Credits and licence

Code: MIT, see [LICENSE](LICENSE). This started as a copy of my earlier party game, [Lantern Sumo](https://github.com/CHKIm9955/chroma-games), made in December 2026.

Made with AI help: the code was written with Claude. The announcer and sound effects were made with ElevenLabs, and the music with Suno. The files in `audio/` come with the game, but are not covered by the MIT licence.
