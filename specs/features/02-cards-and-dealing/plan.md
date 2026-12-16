# Phase 2: Cards and dealing - plan

1. **Cards** (CARD-1 to CARD-3)
   1. Suits, ranks, cards and the full deck in `src/engine/cards`.
   2. Rank order and card points.
2. **Table and settings** (TABLE-1, TABLE-2, SET-1 to SET-4)
   1. Teams, partners and the next seat, added to the existing seats file.
   2. Settings, defaults and the maximum bid.
3. **Dealing** (DEAL-4, DEAL-5, INV-1)
   1. Match state and `newMatch`.
   2. `startDeal`, including the deck check.
   3. The second part of the deal.
   4. The reusable INV-1 check in `tests/`.
4. **Shuffling** (DEAL-1, DEAL-3)
   1. Random source and unbiased whole numbers in `src/match`.
   2. Shuffle and first dealer.
   3. Seeded source in `tests/`.
5. **Finish**
   1. Run `npm run check`, and compare the rule report with validation.md.
   2. Update `CHANGELOG.md`.
