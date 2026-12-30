# Junie log

What JetBrains Junie did in this repo, task by task. The tasks are in [tasks.md](tasks.md).

- Tool: Junie CLI 26.12.2 (build 4327.12) on Windows, run without its chat screen, one new session per task.
- Model: Junie Lite, the free one. Every session file reports `junie-lite/gpt-6-luna` and a cost of 0.
- Each `session-<n>.json` is Junie's own output. Only the folder path of the computer was replaced, with `<repo>`.
- Claude started the sessions, read every diff, ran the tests again and wrote this log. Fixes made by Claude are in commits of their own.

## Task 1: review (30 December 2026)

**Prompt:** task 1 from tasks.md, word for word, then: "Follow .junie/AGENTS.md. Run node --test tests/*.test.js before and after."

**Tests:** 22 of 22 passed before, 24 of 24 after.

**What Junie found and changed**

1. When four people join quickly, someone still holding the button they joined with started charging a dash the moment the match began. `startMatch` in `src/flow.js` now forgets held buttons.
2. When the browser cannot save, "Clear the board" still said "The board is empty", and the old scores could come back after a reload. `src/staff.js` now says so.

Junie wrote a test for each one first, saw both fail, then fixed the code. Its first try at test 1 passed on the old code because only one person had joined. Junie noticed and changed the test to four people.

**Check:** Claude ran both new tests against the old source. Both fail there and pass with the fix.

**Kept:** everything. **Corrected:** nothing. **Thrown away:** nothing.

**Worth knowing:** someone who is holding the button at the exact moment the match starts now has to let go and press again.
