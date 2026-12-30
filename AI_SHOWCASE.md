# How two AI tools and one person made this game

Three of us worked on Lantern Sumo: Booth Night:

- **Chanhyuk Kim** chose the contest and the tools, set the limits (no spending, nothing published without a yes), and approved each step that others can see.
- **Claude** wrote the first version, gave JetBrains Junie its tasks, and checked everything that came back.
- **JetBrains Junie**, on its free Junie Lite model, found two bugs and wrote five features. Junie cost nothing to use.

## The loop

1. Claude wrote a short task in [docs/junie/tasks.md](docs/junie/tasks.md). The house rules are in [.junie/AGENTS.md](.junie/AGENTS.md): no dependencies, no screen code in the rules, a test for every new rule.
2. Junie ran on a Windows laptop, one new session per task. It wrote the code and the tests.
3. Claude read the diff, ran the tests, opened the page in a browser, and measured what tests cannot see.
4. Problems went back to Junie in the same session as a numbered list. Small leftovers were fixed by Claude in commits of their own.
5. Every round is written down in [the log](docs/junie/log.md), next to Junie's own session files.

## What came out of it

| Task | What Junie did | Rounds |
|---|---|---|
| 1. Review | Found two bugs: a held join button charged a dash as the match began, and "The board is empty" was shown even when nothing was saved | 1 |
| 2. Booth check | One button tests the four player buttons, sound, second screen and saving | 3 |
| 3. Daily report | One file with the day's solo games per hour, and no player names | 2 |
| 4. Touch booths | A booth with only a touch screen can finish the check, and "Done" is always in view | 3 |
| 5. Twists | WIND, SMALL RING and HEAVY HIT from round two of a group match | 2 |
| 6. Show the wind | Paper scraps and leaning tassels show which way it blows | 2 |

The test suite grew from 22 to 52.

## Passing tests were not enough

After every round, all the tests passed. Five of the six tasks still went back at least once.

- **The booth check blocked typing.** The first version caught Q, P, Z and M everywhere, so staff could not type an event name such as "QUIZ PRIZE". Typing one into the real page showed it.
- **The small ring was unfair.** 78 percent of simulated beginners' falls had nobody to blame, against 27 percent in a normal round, because everyone still started at the old spots, now right at the edge. After the second round it was 29 percent.
- **A test that did not exist.** Junie's report said it had added tests for beginners' falls. There were none. They exist now, and the first version of the twists would not pass them.
- **Wind nobody could read.** The wind was right in the rules and invisible on screen. One look at a picture was enough to send it back.

## What we would tell another team

- Ask for the test first, then run the new test on the old code. If it passes there, it tests nothing.
- Measure the game, not only the code. Thousands of simulated matches found what reading did not.
- Read the report and the diff side by side. They do not always agree.
- Let the second AI be the reviewer. Claude's own version had both bugs Junie found in task 1.

## What has not been tested

The players in the measurements are simulated. The game has not been tried with real arcade buttons, a real touch screen, a real second monitor, or at a real event.
