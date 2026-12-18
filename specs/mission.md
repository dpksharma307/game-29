# Mission: 29

Status: draft, 2026-12-16. Items marked **(proposed)** are my suggestions and need your confirmation.

## Mission statement

Build a digital version of 29, the Indian partnership trick-taking card game, that plays the way people play it at home: four players, two teams of two, a hidden trump, and rules the table agrees on before the first deal.

## Why build it

- **There is no single rulebook.** Pagat notes that the descriptions it has collected disagree and that there are probably many regional variants. A game that hard-codes one version will feel wrong to many players.
- **Existing apps leave gaps.** Visible store reviews of four 29 apps complain about intrusive ads, weak bot partners, dropped connections, lost coins and suspected unfair dealing. This is a small sample, so treat it as a direction and not as market research.

## Who it is for

1. **Solo players** who want a game when three others are not available. The first release is for them.
2. **New players** who need legal moves and scoring explained as they play.
3. **Friends and family** who want to play together with their own house rules. Online tables for them are the second release.

## The game in brief

The sources agree on these points, apart from the differences listed in the next section.

- **Players:** four, in two fixed teams. Partners sit opposite each other.
- **Deck:** 32 cards, 7 to Ace in each suit.
- **Rank, high to low:** J, 9, A, 10, K, Q, 8, 7.
- **Card points:** J = 3, 9 = 2, A = 1, 10 = 1, others 0. The deck totals 28. An optional point for the last trick makes 29, which explains the name.
- **Deal and bid:** four cards each, then an auction for the number of points a team will take. The winner secretly picks trump, then four more cards are dealt to each player.
- **Play:** eight tricks. Players must follow suit if they can. Trump has no power until it is revealed, which can happen once a player cannot follow suit.
- **Pair (Royals):** K and Q of trump in one hand. Declaring it after trump is revealed moves the bidding team's target by 4: down for their own pair, up for the opponents'.
- **Score:** the bidding team gains 1 game point for making its bid and loses 1 for failing, or 2 if it takes less than half of the bid. The other team's score does not change. A team wins the match at +6 and loses it at -6, traditionally tracked with red and black sixes.

## Where the rules differ

The defaults below were confirmed on 2026-12-16. [rules.md](rules.md) states them exactly.

| Rule | What the sources say | Default |
|---|---|---|
| Minimum bid | 15 or 16 | 16, or 17 as a setting |
| Maximum bid | 28, or 29 with the last-trick point | 28 |
| First three players pass | Dealer must bid the minimum; a Bangladesh version cancels the deal | Dealer must bid 16 |
| Direction | Clockwise or counter-clockwise | Counter-clockwise |
| Last-trick point | Optional; Pagat says most players do not count it | Off |
| Revealing trump | Compulsory when a player cannot follow suit, or only if that player asks | Only if asked |
| After asking for trump | Must play a trump if able, or free choice | Must play a trump |
| When a pair can be declared | After trump is revealed and the team wins a trick, with neither card played | Same |
| Lowest target after a pair | 15 or 16 | The minimum bid: 16 or 17 |
| Trump never revealed | Deal cancelled | Same |
| Double and redouble | Hand worth 2, then 4 | A setting, off |
| Single hand | One player tries to win all eight tricks alone with no trump, usually for 3 points either way | Optional, off |
| Seventh card as trump | Bidder's seventh card sets trump and stays aside until revealed | Optional, off |
| Joker (no trump) | Available in some versions | Always available to the bidder |
| Losing a bid | Usually 1 game point | 2 if the team takes less than half of its bid |

## Principles

1. **The rules spec is the authority.** Every rule has a written spec with examples before it has code. If code and spec disagree, one of them is a bug.
2. **House rules are settings.** Players see the active rules before the game starts, and those rules stay fixed for the whole match.
3. **Hidden means hidden.** No player or bot can access another hand or the concealed trump before the rules allow it.
4. **Fair dealing.** Shuffles are random and never adjusted to help or hurt a player.
5. **Bots are real partners.** They play legally, use only what a human in that seat would know, and do not waste their partner's winning tricks.
6. **Explain, don't just block.** When a move is illegal, the game says why.

## Scope

### First release

- One human player with three bots: a partner and two opponents. No online play in this release. **(decided 2026-12-16)**
- A web app that runs in the browser on phones and computers. **(decided 2026-12-16)**
- One complete match, from deal to +6 or -6, using the default rules. **(proposed)**
- Table settings for minimum bid, direction and last-trick point. **(proposed)**
- Clear display of the bid, adjusted target, points taken, trump status and match score. **(proposed)**

### Second release: online with friends

Decided 2026-12-16, built in phases 13 to 17. Players choose between playing with the computer, as now, and playing online.

- Private tables for friends, joined with a shared link. Bots fill the empty seats.
- No accounts. Players only enter a name.
- A player who loses the connection keeps their seat. After 60 seconds a bot plays for them until they return.
- Each turn has a limit of 30 seconds, or 60 if the host chooses so. Then a bot plays that one turn. Nobody has a limit while no other person is waiting.
- The host chooses the match length: first to 3 or to 6.
- Newcomers can take over a bot during a match, and up to four others can watch one player's game with the host's yes. **(decided 2026-12-17)**
- The host can end a match, remove a player and change the house rules between matches. **(decided 2026-12-17)**
- Players can send a few ready-made messages. There is no typed chat.
- Players can talk to each other if they choose to. Nothing is recorded. **(decided 2026-12-17, built in phases 19 and 20)**

### Later

- Online play with strangers, and whatever it needs, such as accounts or rankings.
- Single hand and seventh card.
- Other regional rule sets, such as Lucknow, West Bengal and Bangladesh.
- Guided tutorial and Hindi or other Indian language support.

### Out of scope

- Real-money play, betting, or buying chips or coins.
- Related games such as 28, 40 and 56.

## How we will know it works

- Every rule in the rules spec has at least one passing test that refers to it.
- 10,000 simulated bot matches finish with no illegal move or stuck game. **(proposed)**
- Card points total 28 in every completed standard deal, or 29 with the last-trick point.
- Someone who knows 29 can finish a match without asking how the app works.

## Open questions

None. The game is a public release on GitHub Pages. **(decided 2026-12-16)**

## Next specs

1. `rules.md`: exact rules, settings, edge cases and worked examples.
2. `tech-stack.md`: platform and architecture.
3. `roadmap.md`: small phases, each with its own spec and acceptance tests.

## References

Consulted on 2026-12-16.

**Rules**
- [Pagat: Twenty-Nine](https://www.pagat.com/jass/29.html), the most detailed source on regional variants
- [Z Level Labs: 29 card game rules](https://zlevellabs.com/29-card-game-rules/) and [seventh card rule](https://zlevellabs.com/blog/29-card-game-7th-card-rule/), from the maker of a 29 app
- [World of Card Games: How to play Twenty-Nine](https://worldofcardgames.com/how-to-play-twenty-nine)
- [Game Rules: Twenty-Nine](https://gamerules.com/rules/twenty-nine-card-game/)
- [Official Game Rules: Twenty-Nine](https://officialgamerules.org/game-rules/twenty-nine/); it gives both 15 and 16 as the minimum bid
- [Wikipedia: Twenty-eight](https://en.wikipedia.org/wiki/Twenty-eight_(card_game)), background only; it mainly covers 28

**Existing apps**
- [Card Game 29](https://apps.apple.com/in/app/card-game-29/id1114516766)
- [29 card game LIVE Voice](https://apps.apple.com/us/app/play-29/id1550659960)
- [29 Card Game Online](https://apps.apple.com/app/id1660013431)
- [29 Card Game - Fast 28 Online](https://apps.apple.com/us/app/id1450789980)
