# Phase 3: Auction and trump - validation

## Automatic

`npm run check` passes, and the rule report shows **25 of 78** rules covered. The 11 new ones are BID-1 to BID-6, TRUMP-1, TRUMP-2, TRUMP-4, MSG-5 and MSG-6.

Tests that borrow the auction from the complete deal must not name EX-13, which belongs to phase 5.

## What the tests must show

| Rule | Evidence |
|---|---|
| BID-1 | With each seat as dealer, in both directions, the next player speaks first and turns follow the direction |
| BID-2 | The lowest legal bid is the minimum (15 or 16), then one more than the current bid. Skipping numbers works. Every number up to the maximum is offered, and none above it |
| BID-3 | A player who passed is skipped when the auction comes back around, and has no legal actions |
| BID-4 | North outbids South, with the opponents still in the auction |
| BID-5 | Three opening passes make the dealer bidder at 16, or at 15 with that setting, with no turn for the dealer |
| BID-6 | The auction ends on the third pass, including when the last bidder spoke several turns earlier. It ends at once on a bid of 28, or 29 with the last-trick point. A bid of 28 does not end it when the maximum is 29 |
| TRUMP-1 | The bidder may choose any suit, including one they do not hold, and has seen only four cards |
| TRUMP-2 | After the choice, no further choice is offered or accepted |
| TRUMP-4 | The bidder then has eight cards: the first four and four more |
| DEAL-4 | Every hand has four cards at every moment before trump is chosen, and eight straight after |
| MSG-5, MSG-6 | Each refusal carries the right ID and number, leaves the state unchanged, and reads exactly as in rules.md |

### The written auction

South deals. East 16, North 17, West passes, South 19, East 20, North passes, South passes. East is the bidder at 20, chooses ♠, and every player then holds the hand written in rules.md.

### Random auctions

5,000 seeded auctions with random legal actions, across all settings and dealers. Each one must end, with a bid between the minimum and maximum. At every step:

- only the player whose turn it is has legal actions, and they have at least one;
- all 32 cards are accounted for;
- no event names the trump suit or a card.

## Deliberate failures

Each of these must make a test fail. Undo it afterwards.

| Change | Expected failure |
|---|---|
| Allow a bid equal to the current bid | BID-2 |
| Give a turn to a player who has passed | BID-3 |
| Let the dealer take a turn after three opening passes | BID-5 |
| End the auction at 28 whatever the settings | BID-6 |
| Offer only the suits the bidder holds | TRUMP-1 |
| Add the suit to the "trump chosen" event | Random auctions |

## By hand

1. Read the written auction test beside EX-13 in rules.md.
2. Step through the three opening passes test in the debugger.
3. The browser still shows the same placeholder table.
