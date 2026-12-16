# Phase 7: First playable - validation

## Automatic

`npm run check` passes. It now includes:

- 20 full matches through the session, with a person who plays at random.
- Full matches through the screen with Playwright, at phone and desktop sizes, with no page errors and no sideways scrolling at any step.
- An illegal card shows its message and is not played.

## Deliberate failures

| Change | Expected failure |
|---|---|
| Clear the status line when a bot declines a pair | Session test |
| Let the screen play any card without asking the engine | Browser test |

## By hand

**This phase is not accepted until you have played a match yourself** and noted what felt wrong. Look at:

1. Pace: can you follow what each bot did? Is waiting annoying?
2. Is it always clear whose turn it is, what the target is, and whether trump is known?
3. Does the deal result explain the score?

Notes go in `specs/backlog/`, or into phases 8 to 10. The bots play at random, so judge the table and not their skill.
