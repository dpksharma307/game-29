# Phase 18: Double and redouble - validation

`npm run check` passes, and every rule ID has a test that names it.

## Automatic

| What | How |
|---|---|
| Who is asked | Every bidder, in both directions of play, with every possible order of answers (DOUBLE-1 to DOUBLE-3). Nobody else can act, and each player holds four cards |
| What a deal is worth | EX-22 to EX-30, and every result from 0 to 29 points for all three levels, compared with a table written by hand (DOUBLE-4 to DOUBLE-6) |
| Off means off | With the same shuffles and bots, whole matches with SET-7 off have exactly the same steps as before this phase |
| Nothing leaks | Two games that differ only in trump, or only in the cards still to come, look the same to everyone who is asked and to the server's other players, including the timing |
| One deal only | After a cancelled deal and after a scored one, the next deal starts without a double (DOUBLE-7) |
| Whole matches | At least 10,000 simulated matches with doubling on, to 3 and to 6, end without an illegal move. INV-1 to INV-5 hold in every step |
| Bots have a reason | In deals that bots double, the bidding team loses more on average than it would have without the double. In deals they redouble, it succeeds in more than half. The report gives the numbers, and how often bots do either |
| Older matches | A save and an online table from the published version go on, with doubling off |
| Time | Not answering is a "no" for a defender, for the bidder and for the partner. Bots that take over a seat do answer by themselves (TIME-3) |
| In the browser | A person doubles, a bot or a friend redoubles, and the scoreboard, the log and the result show it. Every new screen fits 360 × 640, passes axe and works with the keyboard |
| The game as it was | With doubling off, every screen against the computer shows the same text as the published version, except for the new setting |

## What bots do

| ID | Situation | Choice |
|---|---|---|
| BOT-19 | A defender holds two Js | Double. With one J, not at an ordinary bid |
| BOT-20 | The bid is 22 and the defender holds one J, or it is 23 or more | Double |
| BOT-21 | The deal is doubled | Redouble as the bidder with four trumps, J and 9 among them, or as the partner with two Js. Otherwise not |

## Deliberate failures

Each change must make a test fail.

| Change | Expected failure |
|---|---|
| Ask the defender before the bidder first | Who is asked |
| Ask the second defender after the first has doubled | Who is asked |
| Deal all eight cards before asking | Who is asked |
| Apply the half rule to doubled deals | What a deal is worth |
| Give the defenders points | What a deal is worth |
| Let a score go to +7 | What a deal is worth |
| Keep the double for the next deal | One deal only |
| Put the trump into the view of the new stage | Nothing leaks |
| Let a bot answer faster when the answer is clear | Nothing leaks |
| Let the bot decide when the time is up | Time |
| Read an old save with doubling on | Older matches |
| Leave the level out of the scoreboard | In the browser |

## By hand

1. Play a match to 6 against the computer with doubling on. Do the bots double when you would expect it, and not too often?
2. Is it clear, without reading the rules, what "Double?" asks and what it costs?
3. Play a match with friends with doubling on.
