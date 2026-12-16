# Phase 5: Pair, scoring and match - requirements

Status: draft, 2026-12-16. Roadmap phase 5. Built without a separate spec review, as for phase 4.

## Goal

The full rules, from the first deal to a match won or lost.

## Rules covered

PAIR-1 to PAIR-6, SCORE-1 to SCORE-4, DEAL-2, MATCH-1 to MATCH-4, EX-7 to EX-13, INV-2, INV-4.

## Must do

1. After a team wins a trick with trump revealed, a teammate who holds the K and Q of trump is offered the choice to declare or decline. Nobody else can act until they choose.
2. Declaring moves the target within its limits. Declining changes nothing, and the offer returns after later tricks.
3. After the eighth trick the deal finishes at once as made, failed or cancelled, and game points are updated.
4. `startDeal` also starts every later deal and works out the dealer (DEAL-2). It refuses to start in the middle of a deal or after the match is over.
5. The winner of the match can be read from the state at any time.

## Limits

- Declining produces **no event**, because other players must not learn that a pair was available (PAIR-7, tested in phase 6).

## Out of scope

- Seat views, the runner and bots (phase 6).

## Choices made

| Choice | Reason |
|---|---|
| The holder must declare or decline before the next card is led | PAIR-2 gives the time limit, and a turn of its own means a fast leader cannot take the chance away |
| After a pair is declared, it is never offered again in that deal | It can count only once |
| When a deal is cancelled, the trump suit stays secret | Nothing in rules.md reveals it |
