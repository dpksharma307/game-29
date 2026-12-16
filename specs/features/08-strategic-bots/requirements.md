# Phase 8: Strategic bots (MVP) - requirements

Status: draft, 2026-12-16. Roadmap phase 8.

## Goal

Bots that bid, defend and support a partner sensibly, so that a match is worth playing.

## Rules covered

No new rules. The bots use the existing views and legal actions.

## Must do

### Bidding and trump

1. Judge the first four cards for each possible trump suit: high trumps, length in trump, and sure winners in other suits.
2. Bid only as high as that judgement supports, one step at a time. Pass otherwise.
3. Outbid the partner only with a clearly stronger hand.
4. Choose the trump suit that scored best.

### Play

5. Remember every card played and work out from it which cards are still out, which cards are now the highest of their suit, and who is void in what.
6. When the partner is sure to win the trick, add points to it and never beat it.
7. When an opponent is sure to win, give away as little as possible.
8. Otherwise win the trick if it is worth it, with the cheapest card that does so.
9. Ask for trump when an opponent is winning a trick worth taking, and not when the partner is.
10. Lead sure winners first. Avoid leading a 9 while the J of that suit is still out.
11. Declare a pair whenever it changes the target. When it would not, keep it secret.

### In the game

12. All three bots on the screen use this strategy. The random bot stays for simulations.

## Limits

- A bot gets only its own view and legal actions. It may reason about hidden cards but never see them.
- North plays by the same strategy as East and West. The human's partner is neither helped nor held back.
- The same view always gives the same choice, so any odd move can be repeated and studied.
- Hand-written rules only: no AI service, no learning, and no simulating of hidden hands. If this proves too weak, tech-stack.md names the next step.
- Choosing takes under 5 milliseconds, so the screen never stutters.

## Out of scope

- Difficulty levels, bluffing, and signals between partners.
- Changes to the table, settings or saving (phases 9 and 10).

## Choices made

| Choice | Reason |
|---|---|
| A bot that is losing does not avoid asking for trump just to get the deal cancelled | It is legal, because a deal with no reveal does not count, but it would feel like a trick and spoil deals for the human |
| The bots do not guess the hidden trump from how others play | It is hard to do well. Counting cards and voids matters more |
