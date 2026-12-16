# MVP check

2026-12-16. Stage C of development-plan.md: the game after phase 8, compared with every spec. Nothing here contradicts a rule in rules.md.

## Not built yet, and already planned

| Spec says | Now | Phase |
|---|---|---|
| mission.md: choose the minimum bid, direction and last-trick point | Works in the engine and simulations, but the screen always uses the defaults | 9 |
| mission.md: players see the active rules before the game starts | Not shown | 9 |
| tech-stack.md: save after every action, resume on reload | Reloading starts a new match | 9 |
| tech-stack.md: each match records its decks and actions, so a bug can be replayed | Not recorded | 9 |
| tech-stack.md: Edge, Safari and Firefox; keyboard and screen reader | Tested in Chromium only. Controls are named buttons and news is announced, but a full match has not been tried that way | 10 |
| mission.md: someone who knows 29 can finish a match without asking how | Not tried | 11 |

## Differences to decide

| # | Found | Suggestion |
|---|---|---|
| 1 | MSG-3 to MSG-6 can never appear on the screen. The button to ask for trump, and the bids, are shown only when legal. "Explain, don't just block" suggests that a new player may wonder why they cannot ask | Explain in phase 9, for example in the help |
| 2 | After a pair is declared, only the news line says so, and the next event replaces it. The changed target stays visible, but not the reason | Mark the player's seat, in phase 9 |
| 3 | Only the last event is shown. There is no way to look back at the previous trick | Decided: a button for the last trick, in phase 8b |
| 4 | Between equal teams a match takes about 27 deals on average, and once took 80 in 20 matches. This follows from +6 or -6 and bids that succeed a little over half the time | Play first. If it is too long, a shorter match could be a setting, which needs a change to MATCH-2 and MATCH-3 |

## Specs corrected in this phase

None of the rules changed. tech-stack.md now lists `tests/bots`.
