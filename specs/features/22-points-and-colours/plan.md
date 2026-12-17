# Phase 22: Points and colours - plan

1. **Engine.** `isDealable(deck)` says whether the first four cards of a deck hold points. The engine itself still accepts any deck, so that stored matches replay.
2. **Match.** `dealDeck(random)` shuffles until the deck is dealable. The runner uses it for every deal, alone and online.
3. **Hand.** The hand is sorted with the suit order that alternates colours most, ♠ ♥ ♣ ♦ first.
