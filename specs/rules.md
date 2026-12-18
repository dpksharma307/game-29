# Rules: 29

Status: draft, 2026-12-16. Follows [mission.md](mission.md).

This file is the authority on how the game plays. Each rule has a permanent ID, such as `PLAY-3`, and every rule needs at least one test that names its ID. If a rule is dropped, its ID is not reused.

Where the references are silent, unclear or split, the choice made is listed under [Confirmed decisions](#confirmed-decisions).

## Terms

- **Bidder:** the player who wins the auction. The **bidding team** is the bidder and their partner; the other two are the **defenders**.
- **Bid:** the number the bidder won the auction with. It never changes.
- **Target:** the points the bidding team needs. It starts equal to the bid, and a pair can change it.
- **Void:** holding no card of the suit that was led.
- **Trump:** the bidder's choice: one of the four suits, or **Joker**, which means that no suit is trump.
- **Hidden / revealed:** whether only the bidder knows the choice of trump, or everyone does.
- **Card points** are won in tricks. **Game points** decide the match.

## Settings

Settings are chosen before a match and fixed until it ends.

| ID | Setting | Values | Default |
|---|---|---|---|
| SET-1 | Minimum bid | 16, 17 | 16 |
| SET-2 | Direction | counter-clockwise, clockwise | counter-clockwise |
| SET-3 | Last-trick point | off, on | off |
| SET-5 | Match length | 6, 3 | Against the computer always 6. Online 3, unless the host chooses 6 |
| SET-6 | Time for a turn | 30 seconds, 60 seconds | Online 30 seconds, unless the host chooses 60. Against the computer there is no limit |
| SET-7 | Doubling | off, on | off |

**SET-4.** The maximum bid is the total number of points in a deal: 28, or 29 with the last-trick point on.

## Table and cards

- **TABLE-1.** Four players sit at South, East, North and West. South and North are one team; East and West are the other. In a match against the computer, the person sits South.
- **TABLE-2.** "Next player" means the next seat in the chosen direction. Counter-clockwise is S → E → N → W, so play passes to each player's right. Clockwise is S → W → N → E.
- **TABLE-3.** Each player sees their own seat at the bottom of the table, their partner at the top, the next seat counter-clockwise on the right, and the other on the left. Seats keep their names.
- **CARD-1.** The deck has 32 cards: 7, 8, 9, 10, J, Q, K, A in ♠ ♥ ♦ ♣.
- **CARD-2.** In every suit, the rank from high to low is J, 9, A, 10, K, Q, 8, 7.
- **CARD-3.** J is worth 3 points, 9 is worth 2, A and 10 are worth 1 each, and K, Q, 8 and 7 are worth 0. The deck totals 28.

## Order of a deal

1. Shuffle and deal four cards each.
2. Auction.
3. The bidder chooses trump secretly.
4. With doubling on, the defenders may double and the bidding team may redouble.
5. Deal four more cards each.
6. Play eight tricks. Trump may be revealed and a pair declared along the way.
7. Score the deal, or cancel it.

## Dealing

- **DEAL-1.** The first dealer of a match is chosen at random.
- **DEAL-2.** After a scored deal, the next player becomes dealer. After a cancelled deal, the same player deals again.
- **DEAL-3.** Every deal uses a fresh, uniformly random shuffle of all 32 cards, apart from the shuffles that `DEAL-6` discards. Nothing about the score, the settings or who is human affects it.
- **DEAL-4.** Each player gets four cards before the auction and four more after trump is chosen, starting with the player next to the dealer. With doubling on, the last answer comes first (`DOUBLE-1`).
- **DEAL-5.** A deal is never cancelled because of the cards a player receives.
- **DEAL-6.** The player who receives the first four cards always has at least one card worth points among them (J, 9, A or 10). A shuffle that would give them none is discarded before anyone sees a card, and the cards are shuffled again. Every deal that is allowed stays equally likely. **(decided 2026-12-17)**

## Auction

- **BID-1.** The player next to the dealer speaks first, and turns follow the direction of play.
- **BID-2.** On their turn, a player either passes or bids a whole number that is higher than the current bid, at least the minimum, and at most the maximum. Skipping numbers is allowed.
- **BID-3.** A player who passes is out of the auction for that deal.
- **BID-4.** A player may outbid their own partner.
- **BID-5.** If the first three players all pass, the dealer becomes the bidder at the minimum bid and cannot pass.
- **BID-6.** Otherwise, the auction ends when three players have passed or someone bids the maximum. The highest bid wins.

## Choosing trump

- **TRUMP-1.** The bidder picks one of the four suits, or Joker, after seeing only their first four cards. They may pick a suit they do not hold. Joker is always available.
- **TRUMP-2.** The choice cannot be changed.
- **TRUMP-3.** Until trump is revealed, only the bidder knows the choice, whether it is a suit or Joker. Other players, including the bidder's partner and every bot, know only that it has been chosen.
- **TRUMP-4.** No card is set aside. The bidder plays from a full hand of eight.
- **TRUMP-5.** With Joker, no suit is trump and no card has trump power, so the highest card of the suit led wins every trick. A J of another suit cannot win.
- **TRUMP-6.** Joker is hidden and revealed in the same way as a suit. A player who asks for trump and is shown Joker may play any card. If nobody asks, the deal is cancelled (`SCORE-2`).

## Doubling

These rules apply only with `SET-7` on.

- **DOUBLE-1.** The defenders may double after trump is chosen and before the last four cards are dealt. Everyone decides with four cards in hand, and trump stays hidden.
- **DOUBLE-2.** The defenders are asked one after the other, in the direction of play, starting after the bidder. Each says "double" or "no". As soon as one doubles, the other is not asked.
- **DOUBLE-3.** After a double, the bidder may redouble. If the bidder says no, their partner may. There is nothing above a redouble.
- **DOUBLE-4.** A deal is worth 1 game point, 2 if doubled and 4 if redoubled. The bidding team gains that if it reaches its target and loses that if it does not. A pair moves the target, but not what the deal is worth.
- **DOUBLE-5.** In a doubled or redoubled deal, `SCORE-5` does not apply: taking less than half of the bid costs no more than any other failure.
- **DOUBLE-6.** A score never goes above plus the match length, as `SCORE-6` says for minus.
- **DOUBLE-7.** Every answer is public and cannot be taken back. It belongs to one deal. If the deal is cancelled (`SCORE-2`), the next one starts without a double.

With Joker, doubling works the same, and nobody is told that it is Joker. A dealer who had to take the bid (`BID-5`) can be doubled too.

## Playing tricks

- **PLAY-1.** The player next to the dealer leads the first trick. After that, the winner of each trick leads the next.
- **PLAY-2.** The leader may play any card. The bidder may lead trump even while it is hidden.
- **PLAY-3.** Every other player must follow the suit led if they can.
- **PLAY-4.** A void player may play any card, unless `REVEAL-3` applies. They never have to play trump otherwise, or beat a trump already played.
- **PLAY-5.** Each player plays one card per trick. The trick ends after four cards.

## Revealing trump

- **REVEAL-1.** While trump is hidden, a void player may ask for it on their turn, before playing a card. Asking is optional.
- **REVEAL-2.** When a player asks, the suit or Joker is shown to everyone at once. It stays revealed for the rest of the deal, and the request cannot be taken back.
- **REVEAL-3.** The player who asked must play a trump to that trick if they hold one. If not, they may play any card.
- **REVEAL-4.** These rules also apply to the bidder. A void bidder may reveal trump and must then play one if able, or may discard without revealing it.
- **REVEAL-5.** If a void player discards a card of the hidden trump suit without asking, the game must not hint that it is a trump.

## Winning a trick

- **TRICK-1.** A card has trump power only if it belongs to the trump suit and was played after trump was revealed. In the trick where trump is revealed, cards played before the request have no trump power. `TRICK-6` covers a trick in which trump itself was led.
- **TRICK-2.** If any card in the trick has trump power, the highest-ranked of those cards wins.
- **TRICK-3.** Otherwise, the highest-ranked card of the suit led wins.
- **TRICK-4.** The winning team collects the points of all four cards.
- **TRICK-5.** With the last-trick point on, the team that wins the eighth trick gets 1 extra point.
- **TRICK-6.** If the suit led is the trump suit, the highest-ranked card of that suit wins, even if trump was revealed during the trick. It does not matter which of those cards were played before the request.

## Pair (Royals)

- **PAIR-1.** A pair is the K and Q of trump, both still in one player's hand.
- **PAIR-2.** The holder may declare it when trump has been revealed and their team has just won a trick, before the next card is led. The trick in which trump was revealed counts.
- **PAIR-3.** If the holder does not declare, they may do so after any later trick their team wins, as long as they still hold both cards. Declaring is optional.
- **PAIR-4.** If the bidding team declares, the target drops by 4, but never below the minimum bid.
- **PAIR-5.** If the defenders declare, the target rises by 4, but never above the maximum bid.
- **PAIR-6.** A declaration is public. The K and Q stay in the hand and are played normally.
- **PAIR-7.** The game offers the declaration only to the holder, and does not tell other players that it was available.
- **PAIR-8.** There are no pairs in a Joker deal, because there is no K and Q of trump.
- **PAIR-9.** When people play each other, the game waits 5 seconds after a trick if a pair could still be declared, going only by what everyone has seen: trump is revealed and not Joker, no pair was declared in this deal, neither the K nor the Q of trump has been played, and at least two tricks remain. The wait is the same whether or not someone holds the pair, and only a declaration ends it early. No answer means that the holder does not declare now.

## Scoring a deal

- **SCORE-1.** All eight tricks are played, even if the result is already certain.
- **SCORE-2.** If trump was never revealed, the deal is cancelled and no game points change.
- **SCORE-3.** Otherwise, the bidding team gains 1 game point if its card points are equal to or above the target. If they are below, it loses 1, or 2 under `SCORE-5`. A double changes this (`DOUBLE-4`).
- **SCORE-4.** The defenders' game points do not change.
- **SCORE-5.** A bidding team that misses its target and takes less than half of its **bid** loses 2 game points. The bid counts here, not a target changed by a pair. With a bid of 20, 10 points or more lose 1 and 9 or fewer lose 2. With a bid of 17, 9 points lose 1 and 8 lose 2. This does not apply to a doubled deal (`DOUBLE-5`).
- **SCORE-6.** A score never goes below minus the match length (`SET-5`). In a match to 6, a team at -5 that loses 2 is at -6 and has lost the match. In a match to 3, the same happens at -2.

## Winning the match

- **MATCH-1.** Both teams start at 0 game points.
- **MATCH-2.** A team that reaches plus the match length wins the match: +6, or +3 in a match to 3.
- **MATCH-3.** A team that reaches minus the match length loses the match: -6, or -3 in a match to 3.
- **MATCH-4.** The match ends immediately in either case. Both cannot happen at once, because only one team's score changes per deal.

### Showing the score

- **MATCH-5.** The match score is shown with sixes. Each team has a red six for plus and a black six for minus. One of the six suit symbols is uncovered for each game point: on the red six when the score is above 0, and on the black six when it is below. At 0, nothing is uncovered. A full red six has won the match, and a full black six has lost it. A match to 3 uses only three symbols of each six. The other three are crossed out.
- **MATCH-6.** South and North have 6♥ and 6♠. East and West have 6♦ and 6♣.

Points taken during a deal are shown as numbers.

## Time online

These rules apply only to online tables. Against the computer nobody else waits.

- **TIME-1.** A player has 30 seconds (or 60, `SET-6`) for each action: a bid, choosing trump, answering about a double, asking for trump or playing a card. The time starts when the player can act, so not while a trick or the reveal is still shown. Everyone sees the time left. The wait for a pair has its own 5 seconds (`PAIR-9`) and no other limit.
- **TIME-2.** When the time is up, a bot acts for that player, knowing only what that seat may know. In the auction it passes, and it neither doubles nor redoubles. Otherwise it plays as the bots always do, up to and including the card.
- **TIME-3.** A bot takes over a seat when its player has been gone for 60 seconds, has missed two turns in a row, or has chosen to leave. It plays at the normal pace of bots, and bids as they do. Everyone sees that a bot is playing. A player counts as gone when the connection is closed, or when nothing has been heard from it for 35 seconds. The 60 seconds count from when it was last heard.
- **TIME-4.** The player gets the seat back as soon as they return, unless someone has taken it meanwhile (`JOIN-3`), with the full time if it is their turn. A player who was there all the time has to say that they want to play on. What the bot did stays.
- **TIME-5.** A player has no time limit while no other person is waiting. Those whose seat a bot has taken over do not count as waiting. When no person is playing, the match stands still.

## Joining and watching online

These rules apply only to online tables, during a match. **(decided 2026-12-17)**

- **JOIN-1.** Anyone with the link may take a seat that a bot is playing: one that was empty when the match started, or whose player has left, was removed or is away. Nobody has to allow it. A person who already has a seat cannot take a second one.
- **JOIN-2.** The bot finishes the deal in progress. The newcomer plays from the next deal on, and sees no card of that seat's current hand. Between deals they take over at once.
- **JOIN-3.** The seat is then theirs. Its earlier player loses it, and on returning may watch (`WATCH-1`) or take another seat a bot plays.
- **JOIN-4.** Scores, dealer and everything already played stay as they are.
- **WATCH-1.** Up to four people who have no seat may watch a match. Each one asks, and the host answers yes or no. While the host is away, the player who stands in for them answers. Without a yes they see nothing of the match.
- **WATCH-2.** A spectator chooses one seat and sees exactly what its player sees, at the same moment, including the hand. They may change seats at any time. They can never act, bid, double, declare or play.
- **WATCH-3.** Everyone sees who is watching whom: the spectator's name stands beside the watched player's name.
- **WATCH-4.** Spectators may join the conversation like players.
- **WATCH-5.** The host may send a spectator away. Like a removed player, they cannot come back to that table with the same browser.
- **WATCH-6.** A spectator may take a seat that a bot is playing (`JOIN-1`). They then stop watching.
- **WATCH-7.** When the match is ended or over, spectators are in the waiting room like everyone else without a seat.

## Looking back

- **LOOK-1.** A player may look at the last finished trick at any time: its four cards, who played each, and who won. Earlier tricks cannot be viewed. The last trick stays available when a new deal starts, until the next trick is finished.

## Messages for illegal actions

| ID | Attempt | Message |
|---|---|---|
| MSG-1 | Playing off-suit while able to follow | "You must follow suit: you still have a ♥." (names the suit led) |
| MSG-2 | Playing a non-trump after asking, while holding trump | "You asked for trump, so you must play a ♠." (names trump) |
| MSG-3 | Asking for trump while able to follow | "You can ask for trump only when you cannot follow suit." |
| MSG-4 | Asking for trump when leading | "You cannot ask for trump when you are leading the trick." |
| MSG-5 | Bidding too low | "Your bid must be at least 19." (names the lowest legal bid) |
| MSG-6 | Bidding too high | "The highest possible bid is 28." (names the maximum) |

## Worked examples

All examples use the default settings.

### Who wins the trick

Cards are in the order played. "(ask)" means that player asked for trump just before playing the card.

| ID | Trump | State before the trick | Cards | Winner | Points | Rules |
|---|---|---|---|---|---|---|
| EX-1 | ♠ | hidden | S 10♥, E K♥, N A♥, W 8♥ | N | 2 | TRICK-3 |
| EX-2 | ♠ | hidden | S A♥, E J♠, N 7♥, W K♥ | S | 4 | TRICK-1, REVEAL-5 |
| EX-3 | ♠ | hidden | S J♥, E (ask) 7♠, N 9♥, W 8♥ | E | 5 | REVEAL-3, TRICK-2 |
| EX-4 | ♠ | hidden | S A♥, E J♠, N (ask) 7♠, W 8♥ | N | 4 | TRICK-1 |
| EX-5 | ♠ | revealed | S J♦, E 10♠, N 9♠, W 8♦ | N | 6 | TRICK-2 |
| EX-6 | ♠ | hidden | S 9♥, E (ask) K♣, N 8♥, W 10♥ | S | 3 | REVEAL-3, TRICK-3 |

In EX-4, East's J♠ has no power because it was played before North asked. In EX-6, East asked but holds no trump, so any card was allowed.

### Targets after a pair

| ID | Minimum bid | Bid | Pair declared by | Target |
|---|---|---|---|---|
| EX-7 | 16 | 21 | bidding team | 17 |
| EX-8 | 16 | 18 | bidding team | 16 |
| EX-9 | 16 | 16 | bidding team | 16 |
| EX-10 | 16 | 20 | defenders | 24 |
| EX-11 | 16 | 26 | defenders | 28 |
| EX-12 | 17 | 20 | bidding team | 17 |

### Losing 1 or 2 game points

| ID | Bid | Target | Card points | Game points | Why |
|---|---|---|---|---|---|
| EX-14 | 20 | 20 | 10 | -1 | Exactly half of the bid |
| EX-15 | 20 | 20 | 9 | -2 | Less than half of the bid |
| EX-16 | 17 | 17 | 8 | -2 | Half of 17 is 8.5 |
| EX-17 | 20 | 16 | 9 | -2 | Half of the bid, not of the target after a pair |
| EX-18 | 18 | 22 | 10 | -1 | The defenders' pair raised the target, but half of the bid is 9 |

### Doubled deals

In a match to 6 unless stated. "Before" and "after" are the bidding team's score.

| ID | Bid | Doubling | Target | Card points | Before | After | Why |
|---|---|---|---|---|---|---|---|
| EX-22 | 20 | doubled | 20 | 20 | 0 | +2 | DOUBLE-4 |
| EX-23 | 20 | doubled | 20 | 15 | 0 | -2 | DOUBLE-4 |
| EX-24 | 20 | doubled | 20 | 9 | 0 | -2 | Less than half, but no extra loss (DOUBLE-5) |
| EX-25 | 20 | redoubled | 20 | 21 | 0 | +4 | DOUBLE-4 |
| EX-26 | 20 | redoubled | 20 | 9 | 0 | -4 | DOUBLE-5 |
| EX-27 | 20 | doubled | 16 | 17 | 0 | +2 | The pair lowered the target and nothing else |
| EX-28 | 20 | doubled | 20 | 22 | +5 | +6, match won | DOUBLE-6 |
| EX-29 | 20 | redoubled | 20 | 19 | 0, match to 3 | -3, match lost | SCORE-6 |
| EX-30 | 20 | redoubled | 20 | any, trump never revealed | 0 | 0 | SCORE-2, DOUBLE-7 |

### A trick with Joker

| ID | Trump | State before the trick | Cards | Winner | Points | Rules |
|---|---|---|---|---|---|---|
| EX-19 | Joker | hidden | S 10♥, E (ask) J♠, N 7♥, W K♥ | S | 4 | TRUMP-5, TRUMP-6 |

### A trick in which hidden trump was led

| ID | Trump | State before the trick | Cards | Winner | Points | Rules |
|---|---|---|---|---|---|---|
| EX-20 | ♣ | hidden | S J♣, E (ask) K♥, N 7♠, W 8♣ | S | 3 | TRICK-6 |
| EX-21 | ♣ | hidden | S 8♣, E (ask) K♥, N 7♠, W 9♣ | W | 2 | TRICK-6 |

### A complete deal (EX-13)

South deals, so East bids and leads first. This example shows the rules, not the best play.

| Seat | First four cards | Second four cards |
|---|---|---|
| E | 9♠ K♠ 8♥ J♠ | Q♠ K♥ 10♦ A♣ |
| N | A♥ 10♥ J♦ A♠ | 8♦ 10♣ 7♥ K♦ |
| W | 8♣ A♦ Q♣ 8♠ | K♣ Q♥ J♣ 7♣ |
| S | 9♥ J♥ 7♠ 9♣ | Q♦ 7♦ 9♦ 10♠ |

**Auction:** East 16, North 17, West passes, South 19, East 20, North passes, South passes. East is the bidder at 20 and secretly chooses ♠.

| Trick | Cards in order | Winner | Points | What happened |
|---|---|---|---|---|
| 1 | E 8♥, N A♥, W Q♥, S 9♥ | S | 3 | Trump is still hidden |
| 2 | S J♥, E K♥, N 10♥, W (ask) 8♠ | W | 4 | West is void and asks; ♠ is revealed, and West must play it |
| 3 | W J♣, S 9♣, E A♣, N 10♣ | W | 7 | |
| 4 | W 7♣, S 10♠, E J♠, N 7♥ | E | 4 | North is void but does not have to play A♠ |
| 5 | E Q♠, N A♠, W 8♣, S 7♠ | N | 1 | |
| 6 | N J♦, W A♦, S 9♦, E 10♦ | N | 7 | |
| 7 | N 8♦, W Q♣, S 7♦, E 9♠ | E | 2 | |
| 8 | E K♠, N K♦, W K♣, S Q♦ | E | 0 | |

**Pair:** after trick 2, East holds K♠ and Q♠, trump is revealed, and East's partner has just won the trick. East declares, and the target drops from 20 to 16.

**Result:** East and West take 17 points; North and South take 11. Since 17 is at least 16, East and West gain 1 game point. Without the pair they would have lost 1.

## Checks that must always hold

- **INV-1.** The four hands, the undealt cards and the played cards always add up to the same 32 cards, with none repeated.
- **INV-2.** Card points total 28 at the end of every deal, or 29 with the last-trick point on.
- **INV-3.** A player whose turn it is always has at least one legal action.
- **INV-4.** The target always stays between the minimum and maximum bid.
- **INV-5.** A player's view of the game never contains another player's hand, or a hidden choice of trump that they did not make.

## Not in the first release

Single hand, seventh card, "ditto" bids, the Bangladesh marriage limits, and cancelling a deal because of weak hands or defenders with no trump. Each needs its own rules here before it is built.

## Confirmed decisions

Confirmed as matching how the game is played at home, on 2026-12-16.

| Rule | Decision | Alternative not used |
|---|---|---|
| TRICK-1 | A trump discarded before the request in the same trick has no power | It counts once trump is revealed |
| SET-1 | The minimum bid is 16 or 17 | 15 or 16, as in some sources |
| TRICK-6 | When hidden trump was led, its highest card wins, also if trump is revealed during the trick | Only trumps played after the request count |
| BID-3 | Passing puts you out of the auction | You may bid again if the auction comes back to you |
| DEAL-5 | Weak hands are never redealt | Redeal if, for example, a player has no points |
| JOIN-2 | A newcomer takes over a bot's seat from the next deal | At once, with the bot's cards in hand |
| WATCH-4 | Spectators may talk while they see a hand | They only listen during a deal |
| DEAL-6 | The first player's four cards always hold points, because such a shuffle is never dealt | A visible redeal, or a player who may ask for one |
| DEAL-2 | The same dealer redeals after a cancelled deal | The deal moves on |
| TRUMP-1 | The bidder may choose a suit they do not hold | They must hold at least one card of it |
| PLAY-2 | The bidder may lead hidden trump freely | They may lead it only when they have no other suit, as in 28 |
| SCORE-1 | All eight tricks are always played | Stop once the result is certain |
| SCORE-5 | Less than half of the original bid loses 2 | Half of the target after a pair |
| DOUBLE-1 | Doubling comes before the last four cards | With all eight cards in hand |
| DOUBLE-5 | Less than half of the bid costs nothing extra in a doubled deal | Twice as much, or one point more |
| DOUBLE-2 | Players are asked one at a time | Whoever calls first |
| SCORE-6 | A score stops at -6, or at -3 in a match to 3 | It could show -7 |
| SET-5 | A match to 3 is won at +3 and lost at -3 | Only +3 ends it |
| TRUMP-5, TRUMP-6 | Joker is hidden, revealed and cancelled like a suit | Announce it at once |
| PAIR-8 | No pairs with Joker | |
| LOOK-1 | The last trick stays available after a new deal starts | It clears |

## References

The rules sources are listed in [mission.md](mission.md#references). [Pagat](https://www.pagat.com/jass/29.html) was the main source for variants. Asking for trump being optional, with a duty to then play one, follows [Z Level Labs](https://zlevellabs.com/29-card-game-rules/) and a variant on Pagat.
