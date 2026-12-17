# Phase 16: Staying connected - validation

`npm run check` passes, including TIME-1 to TIME-5 and SET-6.

## Automatic

| What | How |
|---|---|
| Time for a turn | A bid, trump, asking for trump and a card each end at the limit, not before. The time starts only after a trick or the reveal |
| Time up in the auction | The player passes. A dealer who has to take the bid gets trump chosen |
| Two missed turns | A bot takes over. One missed turn and then a move does not count towards it |
| Gone for 60 seconds | At 59 seconds the seat is held, at 60 a bot plays. Also for two people at once |
| Coming back | In every stage, including a bot's pause and a pair offer. The player gets the seat and full time, and the bot does nothing more |
| Same moment | A move just before, at and just after the limit: one move is played, and the match can be played again from its record |
| Nobody waiting | Alone with bots there is no limit. With nobody playing, nothing moves |
| Silent phone | A connection that stays open but says nothing counts as gone |
| Server stops or sleeps | Seats, stand-ins and the match are the same afterwards, and nobody loses a turn |
| Secrets | What the others receive, and when, is the same whether or not a missing player holds the pair or chose trump |
| Random matches | Thousands of matches where people come, go and are slow at random moments all end with a legal result |
| In the browser | Two friends, one closes the page, a bot plays, they come back to the same seat and finish the match. On a phone and a desktop size |
| Layout and access | The clock and the new texts at 360 × 640 without overlaps, with axe, with the keyboard, and with less motion |
| Against the computer | Its screens are compared with the published version |
| Free plan | Rows written and time awake for a whole match, compared with phase 14 |

## Deliberate failures

| Change | Expected failure |
|---|---|
| Start the time while a trick is shown | Time for a turn |
| Bid when the time is up | Time up in the auction |
| Never count missed turns back to zero | Two missed turns |
| Let the bot finish its pause after the player returns | Coming back |
| Give the bot the full state instead of the seat's view | Secrets |
| Limit a player who is alone with bots | Nobody waiting |
| Forget stand-ins after sleep | Server stops or sleeps |
| Send the clock only to players who have a choice | Secrets |

## By hand

1. Two phones at one table. Lock one for two minutes during play, and watch the other. Then unlock it: are you back in your seat?
2. Switch a phone from Wi-Fi to mobile data during your turn.
3. Do 30 seconds feel right, for people who know the game and for those who do not?
