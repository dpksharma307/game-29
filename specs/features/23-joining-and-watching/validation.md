# Phase 23: Joining and watching - validation

`npm run check` passes, and every rule from `JOIN-1` to `WATCH-7` has a test with its ID.

## Automatic

| What | How |
|---|---|
| Taking a seat | At every stage of a deal, for a seat empty from the start, left, removed and away. The newcomer gets no state of that seat before the next deal, then plays to the end of the match. Not for a seat a person plays, and not as a second seat |
| Losing a seat | The earlier player, coming back, has no seat, reads why, and can watch or take another |
| Asking to watch | Nothing of the match arrives before the yes, and nothing after a no. The stand-in host answers while the host is away. A fifth spectator is refused |
| Watching | The spectator receives exactly the watched seat's messages, at the same time, with no actions. Anything it sends to act is ignored. Changing seats works |
| Hidden means hidden | Over whole matches, a spectator never receives a card that its watched seat may not see |
| Names | Everyone's room shows who watches whom |
| Sending away | The connection closes, and the key is refused, also after a stop of the server |
| Sleeping | A table that sleeps and wakes keeps its spectators and whom they watch |
| Voice | A spectator and a player hear each other, and a spectator sent away leaves the conversation |
| Screens | Every new screen fits, passes axe and works with the keyboard, on both sizes |

## Deliberate failures

| Change | Expected failure |
|---|---|
| Send the newcomer the current hand | Taking a seat |
| Let a newcomer take a seat a person plays | Taking a seat |
| Send match state before the yes | Asking to watch |
| Send a spectator another seat's state | Watching, Hidden means hidden |
| Let a spectator act | Watching |
| Forget spectators when the table sleeps | Sleeping |
| Let a fifth spectator in | Asking to watch |
| Skip the question before sending away | Screens |

## By hand

With friends: one joins late and takes a bot's seat, one watches and talks, and the host sends a spectator away.
