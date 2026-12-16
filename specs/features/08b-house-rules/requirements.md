# Phase 8b: House rules - requirements

Status: rules decided by the user on 2026-12-16. Roadmap phase 8b.

## Goal

The game plays by the house rules: Joker, a heavier loss, sixes for the score, and a look at the last trick.

## Rules covered

TRUMP-5, TRUMP-6, PAIR-8, SCORE-5, SCORE-6, MATCH-5, MATCH-6, LOOK-1, EX-14 to EX-19. Changed: TRUMP-1, TRUMP-3, REVEAL-2, SCORE-3.

## Must do

1. The engine accepts Joker wherever a trump suit was accepted, and keeps it as secret.
2. A finished deal says how many game points it was worth, so the screen can explain it without working it out.
3. The result panel explains why a team lost 2.
4. The scoreboard shows two sixes for each team. The score is also available as text to screen readers.
5. A "Last trick" button opens the last finished trick. It appears once there is one, and works while bots play, during the auction and between deals.
6. The bots can choose Joker, play well when it is chosen, and allow for it when trump is hidden.
7. Everything still fits a 360 × 640 screen without scrolling.

## Choices made

| Choice | Reason |
|---|---|
| A new match starts without a last trick | It belongs to the match before |
| Looking at the last trick does not pause the bots | The table keeps moving at its own pace. Say if you would prefer a pause |
| Views still hold all tricks of the deal, but the screen shows only the last | Bots count cards from them, as a careful player would from memory |
