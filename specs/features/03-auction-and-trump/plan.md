# Phase 3: Auction and trump - plan

1. **Actions** (foundation for phases 3 to 5)
   1. Types for actions, events and refusals.
   2. Stages of a deal: auction, choosing trump, playing.
   3. `legalActions` and `applyAction`, with errors for actions that do not fit the stage or turn.
2. **Auction** (BID-1 to BID-6, MSG-5, MSG-6)
   1. Opening the auction in `startDeal`, and the order of turns, skipping players who have passed.
   2. Bids, passes and refusals.
   3. The three ways an auction ends: three passes after a bid, three opening passes, and the maximum bid.
3. **Trump** (TRUMP-1, TRUMP-2, TRUMP-4, DEAL-4)
   1. Choosing trump, which then deals the second four cards.
   2. Make the second deal private to the engine. Change the phase 2 tests that call it directly so that they go through an auction.
4. **Messages** (MSG-5, MSG-6)
   1. Wording in `src/ui`.
5. **Finish**
   1. Simulate random auctions.
   2. Run `npm run check`, and compare the rule report with validation.md.
   3. Update `CHANGELOG.md`, and remove the phase 2 note from roadmap phase 3.
