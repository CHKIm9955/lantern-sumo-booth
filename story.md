## Inspiration

A booth game gets about ten seconds to explain itself, and then there is a queue. So this one has a single button per person. You hold it to charge, let go to dash, and try to bump the other paper lanterns into the pond.

## What it does

- **Alone**, you get a 45-second rush against a score to beat. Staff can put a guest's or a pro's score there.
- **With two to four people**, you get three quick rounds, and bots fill the empty seats. From round two, every round has a twist: WIND pushes everyone around, SMALL RING leaves less room, and in HEAVY HIT bumps throw you further.
- **Aim is timing.** An arrow spins around your lantern, and you press when it points at someone. The result screen shows how many of your dashes were on target.
- **The screen runs itself.** The demo teaches the button, every screen moves on without help, and a stuck button cannot freeze it. Players get names like BRAVE KOI, so nobody types.
- **Staff get tools.** "Check the booth" tests the four buttons, the sound, the second screen and score saving before the doors open. A second monitor can show today's board. At closing time, one button saves a report with games per hour and the busiest hour, without player names.

**One match takes about a minute:** start, play, score screen. Then it resets for the next person. In a sped-up run of 8 booth hours, with random visitors who lean on buttons and walk away, 436 matches ran with no errors and no stuck screens. That run used the version before Junie's features. A two-hour run with the round twists, 120 matches, did not get stuck either.

It plays with a keyboard, gamepads, a touch screen, or arcade buttons that act as a keyboard. It has no dependencies, needs no network, and can be built into one HTML file.

## How we built it (methodology and JetBrains tools)

It is plain JavaScript on a canvas. The rules live in modules that know nothing about the screen, so Node can play thousands of matches in a test.

**JetBrains Junie** (Junie CLI with the free Junie Lite model) reviewed the code and wrote the features that make this a booth game and not only a party game: the booth check, the daily report, the touch-only check, the round twists and the wind. Claude wrote the first version, gave Junie six short tasks, read every change, played it and measured it. Problems went back to Junie in the same session. Junie's guidelines are in `.junie/`, and the tasks, a log of every round and Junie's own session files are in `docs/junie/`.

## Challenges

**Passing tests were not enough.** After every round, all the tests passed. Five of the six tasks still went back at least once.

- The first booth check blocked the letters Q, P, Z and M, so staff could not type an event name such as "QUIZ PRIZE". We only saw it by typing one.
- In the first SMALL RING, 78 percent of simulated beginners' falls had nobody to blame, against 27 percent in a normal round. Everyone was starting at the edge of the smaller ring. After the second round it was 29 percent, and a test now guards it.
- Junie's report said it had added tests for beginners' falls. There were none, so we asked again.

## What we are proud of

- The four seats are fair. Over 6,000 bot matches with twists on, each seat won between 24.6 and 25.7 percent.
- Junie found two real bugs in Claude's code, and wrote the failing test for each before the fix.
- The test suite grew from 22 to 52.

## What we learned

Run a new test against the old code. If it passes there, it tests nothing. Measure the game as well as the code. And read an AI's report next to its diff, because they do not always agree.

## What's next

A real booth. So far the players in our measurements are simulated, and the matches in the video were played by a script. The game has not been tried with real arcade buttons, a real touch screen or a real second monitor.

## What is new and what is not

This started as a copy of my earlier party game, Lantern Sumo, made in December 2026. New for this hackathon: the one-button lobby and demo, the solo rush, the board and names, the second screen, the staff panel, the fix that makes the four seats fair, and everything Junie wrote. The announcer and sound effects were made with ElevenLabs, and the music with Suno.
