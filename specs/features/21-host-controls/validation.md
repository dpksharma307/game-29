# Phase 21: Host controls - validation

`npm run check` passes.

## Automatic

| What | How |
|---|---|
| Ending | At every stage, for one to four people. Everyone is in the waiting room, no clock runs on, and nothing of the old match arrives anymore. Another match can be played to the end |
| After it | New people can join, seats can change, and the ended match is not found after a stop of the server |
| Keeping | The table lives for an hour after the match was ended, and then goes |
| Removing | In the waiting room and during a match. The seat is free or played by a bot, the match goes on, and the key is refused, also after a stop of the server |
| House rules | They change in the waiting room, the next match uses them, and nonsense and changes during a match are ignored |
| Only the host | The same messages from others, from guests and about oneself do nothing. Whoever stands in for an absent host may do it |
| Screens | Every new screen fits, passes axe and works with the keyboard. Nothing happens without the yes |
| Voice | A conversation goes on when a match is ended, and ends for a removed player |

## Deliberate failures

| Change | Expected failure |
|---|---|
| Let everyone end the match | Only the host |
| Let the old clock run on | Ending |
| Keep the old time for deleting the table | Keeping |
| Let the removed key in again | Removing |
| Forget the removed key when the server stops | Removing |
| Change the rules during a match | House rules |
| Skip the question | Screens |
| Keep the old match in the database | After it |

## By hand

With friends: end a match in the middle, let someone else join with the same link, and start again.
