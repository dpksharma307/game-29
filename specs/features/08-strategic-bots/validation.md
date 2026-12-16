# Phase 8: Strategic bots - validation

`npm run check` passes.

## Measured results

| Measure | Must reach |
|---|---|
| Strategic team against random team, 1,000 matches, sitting each way half the time | Wins at least 90% **(proposed)** |
| Bids made when four strategic bots play each other | At least 50% **(proposed)** |
| Illegal moves or stuck games, with all settings and every invariant checked | None |
| Time for one choice | Under 5 ms |

All use fixed seeds, so a result can be repeated. The tuning uses different seeds from the final measurement, so that the bots are not fitted to the test.

## Written situations

Trump is ♠. "You" is the bot. Each becomes a test. These IDs are not rules, so the rule report must ignore them.

| ID | Situation | Your cards | Expected |
|---|---|---|---|
| BOT-1 | You play last. Your partner is winning with J♥ | A♥ 7♥ | A♥: add a point |
| BOT-2 | You play last. An opponent is winning with J♥ | 10♥ 8♥ | 8♥: give nothing |
| BOT-3 | You play last. An opponent is winning with K♥ | J♥ A♥ | A♥: win cheaply and keep the J |
| BOT-4 | You are void and trump is hidden. Your partner is winning for certain | 10♦ 7♦ J♣ | 10♦, without asking. Keep the J |
| BOT-5 | You are void and trump is hidden. You play last, and an opponent is winning a trick worth 3 or more | any | Ask for trump |
| BOT-6 | You are the bidder in the situation of BOT-5 and have asked | 8♠ J♠ | 8♠: the cheapest trump that wins |
| BOT-7 | Trump is revealed. Your partner has trumped and is winning for certain. You are void | 9♠ 7♦ | 7♦: do not beat your partner |
| BOT-8 | An opponent has trumped with 9♠. You are void | 10♠ 7♦ A♦ | 7♦: do not waste a trump or a point |
| BOT-9 | You lead and no heart has been played | J♥ 7♦ 8♣ | J♥: nothing in its suit can beat it |
| BOT-10 | You lead and the J♥ is still out | 9♥ 7♦ 8♣ | Not 9♥ |
| BOT-11 | You lead and the J♥ has been played, with trump revealed and all other trumps gone | 9♥ 7♦ | 9♥: now the highest heart |
| BOT-12 | You hold K♠ Q♠, your side bid 20 and you are offered the pair | | Declare |
| BOT-13 | The same, but the target is already at the minimum | | Decline |
| BOT-14 | Auction: no bid yet | 7♥ 8♦ Q♣ K♥ | Pass |
| BOT-15 | Auction: no bid yet | J♠ 9♠ A♠ J♥ | Bid |
| BOT-16 | Auction: your partner has bid 17 and your hand is ordinary | J♥ 10♦ 8♣ 7♠ | Pass |

## Deliberate failures

| Change | Expected failure |
|---|---|
| Ignore whether the partner is winning | BOT-1, BOT-4 and BOT-7 |
| Always win with the highest card | BOT-3 and BOT-6 |
| Forget the cards already played | BOT-11 |

## By hand

Play a match. Phase 8, and the MVP, are accepted when you would happily play a second one. Watch your partner above all: note any move that wastes a trick or a point, with the trick it happened in.
