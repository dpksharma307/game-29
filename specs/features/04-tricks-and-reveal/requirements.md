# Phase 4: Tricks and reveal - requirements

Status: draft, 2026-12-16. Roadmap phase 4. Written and built without a separate spec review, because phases 4 to 7 were requested together.

## Goal

Eight legal tricks, each with the right winner and points, and a trump that has no power until someone asks for it.

## Rules covered

PLAY-1 to PLAY-5, REVEAL-1 to REVEAL-4, TRICK-1 to TRICK-5, MSG-1 to MSG-4, EX-1 to EX-6.

## Must do

1. After trump is chosen, the player next to the dealer leads. Each winner leads the next trick.
2. `legalActions` lists the cards a player may play and, when allowed, asking for trump.
3. Asking for trump and playing the card are separate actions, so the player sees the suit before choosing a card.
4. Each played card records whether it had trump power **at the moment it was played**. Later reveals never change it.
5. Refusals MSG-1 to MSG-4 carry the suit their wording needs, and leave the state unchanged.
6. Events report each card played, trump being revealed and by whom, and who won each trick with how many points.
7. The points each team has taken can be worked out at any time, including the last-trick point.

## Out of scope

- Pairs, targets, scoring and the next deal (phase 5). After eight tricks the deal simply stops.
- Seat views and `REVEAL-5` (phase 6).

## Choices made

| Choice | Reason |
|---|---|
| Asking again after trump is revealed is a program error, unless MSG-3 or MSG-4 already applies | rules.md has no message for it, and it is never offered |
| Playing a card the player does not hold is a program error | Same reason |
| The last-trick point is included in the points of the eighth trick | It belongs to whoever wins that trick (TRICK-5) |
