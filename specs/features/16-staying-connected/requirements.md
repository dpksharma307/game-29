# Phase 16: Staying connected - requirements

Status: accepted, 2026-12-17. Roadmap phase 16.

## Goal

One player who is slow, loses the connection or walks away never stops the match for the others. And nobody loses their seat: whoever comes back plays on, in the same match.

Today the match waits for a missing player without any limit.

## Rules covered

Already decided (mission.md, 2026-12-16): 30 seconds for each turn, then a bot plays that one turn. 60 seconds for a lost connection, then a bot plays until the player returns.

These rules are new. They go into rules.md together with the code, in a section "Time online". None of them applies against the computer, where nobody else waits.

| ID | Rule |
|---|---|
| SET-6 | Time for a turn: 30 or 60 seconds. Online the host chooses, and 30 is the default. Against the computer there is no limit |
| TIME-1 | At an online table, a player has 30 seconds (or 60, SET-6) for each action: a bid, choosing trump, asking for trump or playing a card. The time starts when the player can act, so not while a trick or the reveal is still shown |
| TIME-2 | When the time is up, a bot acts for that player, knowing only what that seat may know. In the auction it passes. Otherwise it plays as the bots always do, up to and including the card |
| TIME-3 | A bot takes over a seat when its player has been gone for 60 seconds, has missed two turns in a row, or has chosen to leave. It plays at the normal pace of bots, and bids as they do |
| TIME-4 | The player gets the seat back as soon as they return, with the full time if it is their turn. What the bot did stays |
| TIME-5 | A player has no time limit while no other person is waiting. Connected players whose seat a bot has taken over do not count as waiting. When no person is playing, the match stands still |

PAIR-9 does not change. Its 5 seconds are the time for declaring a pair, and no time limit is added to them.

### Examples

- Asha, Ben and two bots play. Ben's phone loses the connection during Asha's turn. Asha now has no limit. When Ben's turn comes, a bot plays it after 30 seconds. Once Ben has been gone for 60 seconds, the bot plays without waiting. Ben comes back three tricks later and plays the next card.
- Ben is the dealer and does not answer in the auction. After 30 seconds they have passed, unless all others had passed. Then the dealer has to take the bid anyway, and after 30 seconds a bot chooses trump.
- Asha plays alone with three bots, and can take an hour for a card.
- Everyone closes the game. The match stands still, and goes on when one of them opens the link. It is deleted 24 hours after the last move, as now.

## Must do

1. **Time that everyone sees.** The seat whose turn it is shows the time left. In the last 10 seconds it stands out, and the player is told once in words, also by a screen reader. It does not rely on color or movement alone.
2. **Time up.** The player reads "Time is up. A bot played for you." The others see an ordinary move. A move that arrives too late changes nothing and is not an error.
3. **A bot at a seat.** Everyone sees "Ben (bot is playing)" at the seat. The name, the team and the score stay.
4. **Coming back.** Opening the link or reloading gives the seat back at once. A player who was there all the time sees a button "Play on". Cards and bids can be used only after that, so that nobody plays by accident.
5. **Leaving during a match.** The text becomes "Leave this table? A bot plays for you until you come back." The bot starts at once.
6. **Noticing a silent phone.** A phone that loses Wi-Fi does not say goodbye. The server counts a player as gone when it has not heard from their phone for 35 seconds, and the 60 seconds count from when it last did.
7. **Switching networks.** Changing between Wi-Fi and mobile data, or locking the phone briefly, brings the player back by itself.
8. **Waiting room.** Nobody loses a seat there, however long they are away, because sharing the link means switching to another app. If someone is still away when the host starts, their 60 seconds start then.
9. **The host.** A player whose seat a bot has taken over is not the host. The one who has been there longest of the others is.

## Limits

- **Time must not give anything away.** The limit is the same for every turn. The clock never shows whether a player has a choice, and the table never says why a bot acted.
- **Secrets stay.** A bot that takes over gets that seat's view and nothing more. It knows the trump only if the player does.
- **The free plan.** A table with a running clock cannot sleep. The estimate from phase 14, about 28 hours of play a day for all tables together, already assumes that. A table where no clock runs must still sleep. Measure it again. If it does not fit, stop and ask.
- A stopped server starts the clocks again from the full time. Nobody may lose a turn because of it.
- Against the computer nothing changes.

### Time limits and accessibility

WCAG asks that people can extend a time limit, except where others are waiting in real time, as here. Thirty seconds can still be too short for someone who uses a screen reader or switches. Decision 4 is about that.

## Out of scope

- Giving a seat to another person during a match.
- Ending a match early by agreement, or removing a player.
- Notifications such as "It is your turn" when the game is closed.

## Decisions

Confirmed by the user on 2026-12-17.

| # | Question | Decision |
|---|---|---|
| 1 | What does a bot do when the time is up in the auction? | It passes. A bid would commit the player and their partner to something nobody chose. A bot that has taken over a seat does bid, because otherwise that team could hardly play |
| 2 | What if someone is connected but never plays? | After two missed turns in a row, a bot takes over until they press "Play on". Otherwise the others would wait 30 seconds for every card |
| 3 | What if someone leaves on purpose? | A bot plays at once, without the 60 seconds. They can still come back |
| 4 | Can the host give more time? | Yes: "30 seconds" or "60 seconds" for each turn, next to the match length. 30 is the default. This is a house rule, SET-6 |
| 5 | Is there a limit when you play online with bots only? | No, because nobody is waiting |
