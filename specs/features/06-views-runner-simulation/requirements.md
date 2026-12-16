# Phase 6: Views, runner and simulation - requirements

Status: draft, 2026-12-16. Roadmap phase 6. Built without a separate spec review, as for phase 4.

## Goal

Thousands of complete matches with no human, where every player sees only what they should.

## Rules covered

TRUMP-3, REVEAL-5, PAIR-7, INV-3, INV-5. After this phase, every rule has a test.

## Must do

1. `viewFor(state, seat)` returns that seat's hand, how many cards the others hold, and everything public: the auction, contract, tricks, points and score. It names trump only if it is revealed or the seat chose it.
2. The view is built field by field, so new state is hidden unless someone adds it on purpose.
3. A view never shows that **another** player has been offered a pair. It shows whose lead it is, as if there were no offer.
4. A bot is a function from a view and its legal actions to one of those actions. It never gets the state.
5. The match runner holds the state, shuffles, deals, asks the bots and takes a human's actions. It contains no rules and throws if a bot returns an action that is not legal.
6. A bot that picks random legal actions.
7. `npm run simulate` plays 10,000 matches. `npm test` plays 50, to stay quick.
8. `npm run check` now fails if any rule has no passing test.

## Out of scope

- Pacing and the screen (phase 7), good bots (phase 8), saving (phase 9).

## Choices made

| Choice | Reason |
|---|---|
| The random bot mostly passes or bids low, and only sometimes bids high | With evenly random bids almost every bid is near 28 and fails, so matches would be short and all alike. Every legal action is still possible |
| The runner can report its full state to an observer | Simulations check the invariants on it, and saving will need it. The interface must not use it |
