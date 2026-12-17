# Phase 22: Points and colours - validation

`npm run check` passes.

| What | How |
|---|---|
| `DEAL-6` | A deck without points in the first four is refused, one with a single point card is accepted. In thousands of deals by the runner, the first player always holds points, for both directions |
| Shuffling again | With a scripted random source, the first shuffle is discarded and the second one is dealt |
| Fair | Among dealt decks, every card is equally likely in every position from 5 to 32, and every point card equally likely among the first four |
| Replay | A stored match with an older deck without points replays |
| Colours | Every combination of suits gets the best alternation, ♠ ♥ ♣ ♦ when all are there |

## Deliberate failures

| Change | Expected failure |
|---|---|
| Deal the first shuffle always | `DEAL-6` |
| Count the wrong four cards | `DEAL-6` |
| Make the engine refuse older decks | Replay |
| Keep the old suit order | Colours |
