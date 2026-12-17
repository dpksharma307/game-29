# Phase 15: Friends' tables - validation

`npm run check` passes, including SET-5 and the changed rules.

## Automatic

| What | How |
|---|---|
| Match length | Matches to 3 and to 6 end exactly at + or - the length, in all settings. Random and bot simulations cover both |
| Old saves | A match saved by the version published today goes on as a match to 6 |
| Four people | Four browser windows create, join, choose seats, start and finish a match to 3, from one link |
| Fewer people | The same with two people as partners and as opponents, and with one person and three bots |
| Coming back | Each player reloads in the waiting room, the auction, play and the result, and is back in the same seat |
| Lost connection | The connection is cut and returns. The screen says so, the others see it, and nothing is lost |
| Waiting room | Two people choose the same seat or name at the same moment: one gets it, the other is told |
| Secrets | No key, card or trump reaches anyone who may not know it, also in the waiting room and for someone without a seat |
| Names | Empty, long, repeated, right-to-left and emoji names, and names with HTML, never break the screen or the table |
| Messages | Only the six texts can be sent, at most one every 5 seconds |
| Protection | Requests from another website, too many tables and tables that never start |
| Errors | Full, started, deleted, no server, and daily limit. Each has its own text and a way back |
| Playing with the computer | Works with the server switched off, and its screens are compared with the published version |
| Published game | The normal build does not show "Play with friends" |
| Layout and access | Every new screen at 360 × 640 without overlaps, with axe, and with the keyboard only |

## Deliberate failures

| Change | Expected failure |
|---|---|
| End every match at 6 | Match length |
| Send the waiting room with keys | Secrets |
| Let two people take one seat | Waiting room |
| Trust the name or host in a message | Waiting room |
| Show the wait for a pair to everyone | Secrets |
| Show "Play with friends" in the normal build | Published game |

## By hand

1. You and three friends open the preview on four phones, from one shared link, and finish a match to 3.
2. Was it clear how to join, who is who, and whose turn it is?
3. Turn off Wi-Fi during play and turn it on again. Are you back at the table?
