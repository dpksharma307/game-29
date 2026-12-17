# Phase 18: Double and redouble - requirements

Status: accepted, 2026-12-17. Roadmap phase 18.

## Goal

A team that thinks the bidders will fail can raise the stakes, and the bidders can answer. It is a house rule: off unless someone turns it on, against the computer and online.

With the setting off, nothing in the game changes.

## Rules covered

These rules are new. They go into rules.md together with the code, in a section "Doubling" after "Choosing trump".

| ID | Rule |
|---|---|
| SET-7 | Doubling: off or on. The default is off |
| DOUBLE-1 | With SET-7 on, the defenders may double after trump is chosen and before the last four cards are dealt. Everyone decides with four cards in hand, and trump stays hidden |
| DOUBLE-2 | The defenders are asked one after the other, in the direction of play, starting after the bidder. Each says "double" or "no". As soon as one doubles, the other is not asked |
| DOUBLE-3 | After a double, the bidder may redouble. If the bidder says no, their partner may. There is nothing above a redouble |
| DOUBLE-4 | A deal is worth 1 game point, 2 if doubled and 4 if redoubled. The bidding team gains that if it reaches its target and loses that if it does not. The defenders' game points still never change (SCORE-4) |
| DOUBLE-5 | In a doubled or redoubled deal, SCORE-5 does not apply: taking less than half of the bid costs no more than any other failure |
| DOUBLE-6 | A score never goes above plus the match length, as SCORE-6 already says for minus |
| DOUBLE-7 | Every answer is public and cannot be taken back. It belongs to one deal. If the deal is cancelled (SCORE-2), the next one starts without a double |

Rules that change:

- **Order of a deal:** doubling becomes a step between choosing trump and the last four cards.
- **DEAL-4:** the last four cards are dealt after the last answer. With SET-7 off, that is right after trump is chosen, as now.
- **SCORE-3, SCORE-5:** both point to DOUBLE-4 and DOUBLE-5.
- **TIME-1, TIME-2:** an answer is an action with the usual 30 or 60 seconds. When the time is up, the answer is "no", because a bot must not raise the stakes for someone who did not choose to.

What does not change: a pair moves the target but not what the deal is worth. With Joker, doubling works the same, and nobody is told that it is Joker. A dealer who had to take the bid (BID-5) can be doubled too.

### Examples

All in a match to 6 unless stated. "Before" and "after" are the bidding team's score.

| ID | Bid | Doubling | Target | Card points | Before | After | Why |
|---|---|---|---|---|---|---|---|
| EX-22 | 20 | doubled | 20 | 20 | 0 | +2 | DOUBLE-4 |
| EX-23 | 20 | doubled | 20 | 15 | 0 | -2 | DOUBLE-4 |
| EX-24 | 20 | doubled | 20 | 9 | 0 | -2 | Less than half, but no extra loss (DOUBLE-5) |
| EX-25 | 20 | redoubled | 20 | 21 | 0 | +4 | DOUBLE-4 |
| EX-26 | 20 | redoubled | 20 | 9 | 0 | -4 | DOUBLE-5 |
| EX-27 | 20 | doubled | 16 | 17 | 0 | +2 | The pair lowered the target and nothing else |
| EX-28 | 20 | doubled | 20 | 22 | +5 | +6, match won | DOUBLE-6 |
| EX-29 | 20 | redoubled | 20 | 19 | 0, match to 3 | -3, match lost | SCORE-6 |
| EX-30 | 20 | redoubled | 20 | any, trump never revealed | 0 | 0 | SCORE-2, DOUBLE-7 |

Who is asked, counter-clockwise, with East as the bidder: North, then South. If North doubles, South is not asked. East may redouble, and if East says no, West may.

## Must do

1. **The setting.** "Doubling: off or on", with the other house rules, against the computer and when creating an online table. Its help says what a deal is then worth, and that in a match to 3 one redoubled deal can decide the match. The waiting room and the rules panel show it.
2. **Being asked.** The player reads who bid what, and what their answer would mean, for example "West bid 20. Double? This deal then counts 2 points." There are two buttons, "Double" and "No". For a redouble they are "Redouble" and "No".
3. **Everyone sees it.** "North doubles", "East redoubles" and "South does not double" appear like the bids do, also for a screen reader. While a deal is doubled or redoubled, the scoreboard shows "Counts 2" or "Counts 4" next to the bid.
4. **The result** names it: "East and West made 20, doubled: +2."
5. **Bots double and redouble.** They go by their own four cards and the bids, as they do in the auction. They must do it for a good reason: see validation.md.
6. **Older matches go on.** A saved match or an online table from before this phase has doubling off.

## Limits

- **Hidden means hidden.** A player who is asked sees nothing new: not the trump, not whether it is Joker, and not the cards that are still to come. The interface gives the bidder no hint either.
- **Timing gives nothing away.** Bots take the same pause for every answer. The clock is the same for every answer.
- Every screen still fits 360 × 640, with the new setting too. The start screen is nearly full today, so house rules may have to share a line.
- WCAG AA, and everything works with the keyboard.
- **Servers and browsers.** The server is updated first. A page that was opened before the release does not know doubling, and has to be reloaded to join a table that uses it. Such a page must say so instead of standing still, if that is possible from the server's side.

## Out of scope

- A third level ("set", worth 6 points), which Pagat mentions.
- Automatic doubling of high bids, such as 21 and above.
- Single hand and the seventh card.

## Decisions

Confirmed by the user on 2026-12-17:

| # | Question | Decision | Alternative not used |
|---|---|---|---|
| 1 | When can the defenders double? | Before the last four cards | With all eight cards in hand |
| 2 | Does the half rule add to a doubled loss? | No. Doubled loses 2 and redoubled loses 4 | Twice as much (4 and 8), or one more (3 and 5) |
| 3 | A match to 3 | Both double and redouble are allowed | Only double, or not offered |

Proposed, and accepted with the spec:

| # | Question | Proposal |
|---|---|---|
| 4 | Who is asked first? | One at a time: the next defender after the bidder, then the other. For a redouble the bidder first, then the partner. At a real table anyone may call out, but then the fastest decides, and online the connection would matter |
| 5 | What happens when the time is up? | The answer is "no" |
| 6 | What is the default? | Off, as mission.md says |
| 7 | Is "no" shown to everyone? | Yes, because everyone has to know whose turn it is |

**A consequence of decision 2:** a team that fails by less than half loses 2 points without a double, and 2 with one. A double therefore makes a difference only if the team succeeds, or fails with at least half of its bid.

## Settled while building

- **What the bots go by.** In 600,000 simulated deals our bots made 62% of their bids, but only 35% against a defender with two Js. So they double with two Js, or against a bid that hardly any hand can make (22 with one J, 23 without). That is about 1 deal in 38. Asking for less would lose points on average. The limits are BOT-19 to BOT-21 in validation.md.
- **What a double gains.** On 600,000 other deals, a doubled bidding team lost 0.58 points a deal instead of 0.34. Of the redoubled bids, 55% were made.
- **A page from before this release** goes blank when the doubling question comes. Loading the page again fixes it, and the player keeps the seat. The server cannot explain it, because such a page knows no message that would be true. This concerns only pages that were opened before the release, or within 10 minutes of it.
- **Creating a table:** "Match: First to 3 or 6" became "First to: 3 or 6", so that doubling fits beside it.

## Sources

Read on 2026-12-17: [Pagat](https://www.pagat.com/jass/29.html), [Z Level Labs](https://zlevellabs.com/29-card-game-rules/), [World of Card Games](https://worldofcardgames.com/how-to-play-twenty-nine) and [Game Rules](https://gamerules.com/rules/twenty-nine-card-game/). All four give 2 and 4 game points, for winning and for losing. Three say that the double comes before the last four cards; Z Level Labs only says after trump is set. On the half rule, Pagat doubles the loss and Z Level Labs adds one point, and neither says what happens in a doubled deal.
