# Phase 14: Table server - requirements

Status: accepted, 2026-12-17. Roadmap phase 14.

## Goal

A server runs a table for one to four people, with bots in the other seats. It deals, checks every move, and sends each player only what that player may know.

Nobody sees this in the game yet. Test programs play on it. The start screen, shared links and names come in phase 15.

## Rules covered

No rule of play changes. These existing rules now also have to hold over the network: DEAL-3 (fair shuffle), TRUMP-3 (secret trump), PAIR-7 (secret pair), LOOK-1 (only the last trick) and INV-5 (no hidden cards).

One rule is new. It goes into rules.md together with the code.

| ID | Rule |
|---|---|
| PAIR-9 (new) | Online, the game waits 5 seconds after a trick if a pair could still be declared, going only by what everyone has seen. The wait is the same whether or not someone holds the pair |

### Why PAIR-9 is needed

When a trick ends, the holder of the K and Q of trump may declare them. If the game waited only then, the pause itself would tell everyone that there is a pair.

A pair could still be declared when all of these are true: trump has been revealed, it is not Joker, no pair was declared in this deal, neither the K nor the Q of trump has been played, and at least two tricks remain.

- During the wait nobody can lead. Only the holder sees the two buttons.
- If the holder declares, everyone is told at once and play goes on.
- If the holder chooses "Not now", the wait still runs to its end. No answer means "Not now", and they may declare after a later trick (PAIR-3).

Measured over 300 matches between bots: this wait comes up 0.9 times per deal, and in about 1 of 10 cases there is a real pair. The trick already stays on the table for 1.5 seconds, so the wait adds about 1.5 minutes to a match of 28 deals.

Matches against the computer do not change, because only the person is ever kept waiting.

## Must do

1. **Create a table.** A request with the house rules and the seats for people returns a table ID and one secret key for each of those seats. Both are too long to guess.
2. **Take a seat.** A player connects with the table ID and a seat key. The key alone decides the seat. Without a valid key, nothing about the table is sent.
3. **Play.** Players send actions, and the server checks them with the engine. An illegal action gets the same message as in the solo game and changes nothing.
4. **Send.** After every change, each player is sent what their screen needs: their view, hand, legal actions and the latest events. This is the same data as in the solo game, so the interface can be reused.
5. **Pace.** Bots, finished tricks and the trump reveal take as long as they do now. While the table waits, nobody can act.
6. **Next deal.** It starts when every connected person is ready, or 15 seconds after the result.
7. **Survive.** Every move is stored before it is sent. If the server restarts, the match goes on from the last move.
8. **Come back.** A player who connects again with the same key gets the current state. While a seat is empty, the table waits for it. Time limits and bots that take over come in phase 16.
9. **Clean up.** A table is deleted 24 hours after its last move.

## Limits

- **Secrets:** no message to a player holds another hand, an undealt card, a secret trump, a key, or any sign that someone else is offered a pair. The other players must be sent exactly the same messages, at the same times, with or without an offer.
- **Bad input:** the server ignores or refuses messages that are too large, malformed, too frequent or out of turn. None of them may stop a table.
- **Cost:** everything stays within Cloudflare's free plan. No payment details are added.
- **Personal data:** the server stores cards and moves. It stores no names, and our code writes no addresses or keys to its logs.
- The published game does not change, and matches against the computer still need no server.

## What the free plan allows

Limits are from Cloudflare's documentation, read on 2026-12-17. The use per match is an estimate, to be replaced by measurements.

| Limit per day | Estimated use | Room for |
|---|---|---|
| 100,000 stored rows written | About 1,120 moves per match, one row each | About 85 matches |
| 13,000 GB-seconds awake | 0.128 for each second a table is awake | About 28 hours of play, so 18 matches of 90 minutes |
| 100,000 requests | 20 messages count as one | Far more than that |

**Time awake is the tightest limit.** A table can sleep only when no timer is running and nothing has arrived for 10 seconds, so it hardly sleeps during play. A table where nobody is playing must sleep, or a few forgotten ones would use up the day.

If a limit is reached, tables stop working until midnight UTC. Matches against the computer are not affected.

**Settled by the measurement on 2026-12-17:** everything fits, and the 10 ms do not apply. See "What a match uses" in tech-stack.md. The question was:

**Not clear from the documentation:** whether the free plan's limit of 10 ms of computing per request also applies to tables. Playing a long match again took about 4 ms on this computer. The measurement settles it.

## Out of scope

- Screens, links, names, choosing a seat, match length and ready-made messages (phase 15).
- Time limits, and bots that take over (phase 16).
- Publishing the online game to players (phase 17).

## Decisions

Confirmed by the user on 2026-12-17.

| # | Question | Decision |
|---|---|---|
| 1 | How do we hide that someone is deciding about a pair? | PAIR-9: everyone waits the same 5 seconds. The alternatives are worse: without a wait, the holder's partner may lead before they can decide, and a wait only for the holder gives the pair away |
| 2 | Who starts the next deal? | It starts when everyone is ready, or after 15 seconds |
| 3 | How long is an unfinished table kept? | 24 hours after the last move |
| 4 | When does the server go onto the internet? | At the end of this phase, only to measure it, and with creating tables protected by a password until phase 15. Everything before that runs on this computer |
