# Phase 15: Friends' tables - requirements

Status: accepted, 2026-12-17. Roadmap phase 15.

## Goal

A player creates a table, shares one link, and plays a whole match with one to three friends. Bots fill the empty seats.

Playing with the computer stays the first choice on the start screen, and works as before, also without internet.

## Rules covered

These changes go into rules.md together with the code.

| ID | Change |
|---|---|
| SET-5 (new) | Match length: 3 or 6. Online the host chooses, and 3 is the default. Against the computer it is always 6 |
| MATCH-2 | A team that reaches + the match length wins the match |
| MATCH-3 | A team that reaches - the match length loses the match |
| SCORE-6 | A score never goes below - the match length. In a match to 3, a team at -2 that loses 2 is at -3 and has lost |
| MATCH-5 | In a match to 3, only three symbols of each six can be uncovered, and the other three are crossed out |

Measured over 1,000 matches between bots: a match to 3 takes 9 deals on average, and a match to 6 takes 28.

A match saved before this phase goes on as a match to 6.

## How it goes

1. **Start screen:** "Play with computer" or "Play with friends".
2. **Create:** the host enters a name and chooses the house rules and the match length.
3. **Waiting room:** it shows the four seats, the house rules and a "Share link" button. On a phone this opens the phone's own share menu, for example for WhatsApp. Elsewhere it copies the link.
4. **Join:** a friend opens the link, enters a name and chooses a free seat. Until the start, everyone can change seats or leave.
5. **Start:** the host starts when they like. Empty seats get bots.
6. **Play:** the same table as now, seen from each player's own seat.
7. **End:** the result is shown. The host can start another match with the same people, seats and link.

## Must do

1. **Names.** 1 to 12 characters, different from the others at the table, and remembered on the device. A seat shows the name and the compass seat, such as "Asha, East". Messages and teams use the name: "Asha bids 18", "You and Asha". Bots are called by their seat, with "Bot".
2. **Link.** One link for everyone. It is too long to guess, and whoever has it can join until the start. After that it only lets players return to their own seat.
3. **Coming back.** The device remembers the player's secret key for the table. Reloading the page, or opening the link again, returns to the same seat.
4. **Lost connection.** The screen says so and connects again by itself. The others see who is away. The match waits for them, until phase 16 adds time limits and bots that take over.
5. **Next deal.** "Next deal" becomes "Ready", and shows who is ready. It starts as decided in phase 14: everyone is ready, or 15 seconds have passed.
6. **Waiting for a pair.** The holder can declare or say "Not now" while the trick is still shown. The others see nothing unusual (PAIR-9).
7. **Ready-made messages.** A player can send one of six, shown for a few seconds at their seat. Each player can send one every 5 seconds, and can hide those of others.
8. **The host.** If the host leaves the waiting room or is away from it, the person who has been there longest can start instead.
9. **Clear errors.** The screen explains when a table is full, has already started, no longer exists, or when the server cannot be reached or has reached its limit for the day. Playing with the computer is always offered instead.
10. **Accessible.** The new screens work with the keyboard and a screen reader, meet WCAG AA and fit 360 × 640.

## Protecting the server

Until now, creating a table needed a password. From this phase anyone who opens the game can create one, so:

- One address can create at most 5 tables and connect 60 times per minute. Cloudflare counts this only roughly.
- The server accepts requests only from pages of our game. This stops other websites, but not someone who writes their own program.
- A table that is not started is deleted after 1 hour.
- Someone determined could still use up the free day. Then online play stops until midnight UTC. It can never cost money, because no payment method is added.

## Limits

- **Secrets:** as in phase 14. The waiting room shows names and seats, and never keys. Nobody is sent cards before they have a seat.
- **Names are from strangers as far as the program knows.** They are shown only as plain text, only at their own table, and are deleted with it.
- **No tracking.** The server stores names, cards and moves. It does not store addresses. Counting requests by address is left to Cloudflare, for one minute.
- Only React and React DOM are shipped to players.

## Out of scope

- Time limits, and bots that take over from a missing player (phase 16).
- Joining a match that has started, watching, and playing with strangers.
- Showing the new button in the published game (phase 17).

## Decisions

Confirmed by the user on 2026-12-17.

| # | Question | Decision |
|---|---|---|
| 1 | How does a match to 3 work? | The first team at +3 wins, and a team at -3 loses. The score stops there |
| 2 | How are players shown? | Name and seat, such as "Asha, East" |
| 3 | Which ready-made messages? | "Good luck!", "Well played!", "Thank you!", "Sorry!", "One moment, please" and "Good game!". None is about cards or trump, so that partners cannot easily help each other |
| 4 | Can someone join after the start? | No. Only players who were there can return |
| 5 | How do you and your friends try it before the release? | On a separate preview page, such as `/game-29/preview/`. The normal game does not link to it. Publishing it needs your approval at the end of this phase |

## Settled while building

- The first deal no longer waits until everyone is connected, because the host now starts it. If someone is away, the match waits when it is their turn.
- On a phone, long names are cut off in the scoreboard and at the side seats. The whole name is in the messages and for screen readers.
- A player who leaves during a match keeps the seat and can return. Only before the start and after the end does leaving free it.
- In a preview, the Rules panel of a match against the computer also leads to friends' tables. That match is saved and waits.
- Besides addresses, at most 12 people can look at one table at the same time.
