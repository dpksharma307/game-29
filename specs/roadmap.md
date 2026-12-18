# Roadmap: 29

Status: draft, 2026-12-16. Follows [mission.md](mission.md), [rules.md](rules.md) and [tech-stack.md](tech-stack.md). How each phase is carried out is in [development-plan.md](development-plan.md).

This is a living document. Phases run in order, one at a time, each on its own branch with its own feature spec. Revisit the list after every merge.

## Overview

| Phase | Result | Done |
|---|---|---|
| 0. Workspace | The project is ready for an agent to work in | [x] |
| 1. Skeleton | An empty table in the browser, with all checks running | [x] |
| 2. Cards and dealing | A fair deck and two-part deal | [x] |
| 3. Auction and trump | A bidder, a bid and a hidden trump | [x] |
| 4. Tricks and reveal | Eight legal tricks with correct winners | [x] |
| 5. Pair, scoring and match | The full rules, from first deal to +6 or -6 | [x] |
| 6. Views, runner and simulation | Thousands of complete matches with no human | [x] |
| 7. First playable | You can play a match against random bots | [x] |
| 8. Strategic bots | **MVP:** a match worth playing | [x] |
| 8b. House rules | Joker, losing 2 points, score shown with sixes, last trick | [x] |
| 9. Settings, help and saving | House rules, clear explanations, resume after reload | [x] |
| 10. Polish | Good on phones, by keyboard and with a screen reader | [x] |
| 11. Release | The finished game at a web address or on your own machine | [x] |
| 12. Trump reveal | A coin flip that reveals trump | [x] |
| 13. Any seat | Play from any seat, not only South | [x] |
| 14. Table server | A server that runs a table and hides every hand | [x] |
| 15. Friends' tables | **Online play:** share a link and play together | [x] |
| 16. Staying connected | Rejoining, time limits and bots that take over | [x] |
| 17. Online release | Tested with friends and family, and published | [x] |
| 18. Double and redouble | A house rule that raises the stakes of a deal | [x] |
| 19. Voice trial | Friends can talk at an online table, on the preview only | [x] |
| 20. Voice | Talking at online tables in the published game | [x] |
| 21. Host controls | The host can end a match, remove a player and change the rules | [x] |
| 22. Points and colours | The first player always holds points, and hands alternate black and red | [x] |
| 23. Joining and watching | Newcomers take over bots during a match, and others watch one player | [x] |

## Phases

### 0. Workspace

- Install Node 24 and pin it for the project.
- Add `.gitignore`. The IDE's `.idea` files stay out of Git (decided 2026-12-16).
- Add `AGENTS.md` with the working rules from development-plan.md, and a `CLAUDE.md` that points to it.
- Confirm the proposed rule defaults in mission.md.

**Accept when:** a fresh agent session can say what the project is, which phase is next and which rules it must follow, using only the repository.

### 1. Skeleton

- Set up Vite, React and strict TypeScript, with the folders in tech-stack.md.
- Show a placeholder table with four named seats.
- Set up ESLint with the folder import limits, Vitest and Playwright.
- Add one command that runs every check.
- Add the rule coverage script. It only reports for now.

**Accept when:** the table opens in a browser, the single check command passes, and a deliberate forbidden import makes it fail.

### 2. Cards and dealing

**Rules:** SET-1 to SET-4, TABLE-1, TABLE-2, CARD-1 to CARD-3, DEAL-1, DEAL-3 to DEAL-5, INV-1.

**Accept when:** decks always hold 32 different cards worth 28 points, each player gets four cards and then four more, and a seeded shuffle repeats exactly.

### 3. Auction and trump

**Rules:** BID-1 to BID-6, TRUMP-1, TRUMP-2, TRUMP-4, MSG-5, MSG-6.

**Confirmed 2026-12-16:** TRUMP-1. The bidder may choose a suit they do not hold.

**Accept when:** the EX-13 auction ends with East at 20, and three opening passes force the dealer to take the minimum bid.

### 4. Tricks and reveal

**Rules:** PLAY-1 to PLAY-5, REVEAL-1 to REVEAL-4, TRICK-1 to TRICK-5, MSG-1 to MSG-4, EX-1 to EX-6.

**Confirmed 2026-12-16:** PLAY-2. The bidder may lead trump while it is hidden.

**Accept when:** all six trick examples pass, and every illegal play returns its message ID without changing the state.

### 5. Pair, scoring and match

**Rules:** PAIR-1 to PAIR-6, SCORE-1 to SCORE-4, DEAL-2, MATCH-1 to MATCH-4, EX-7 to EX-13, INV-2, INV-4.

**Confirmed 2026-12-16:** SCORE-1, all eight tricks are always played, and DEAL-2, the same dealer deals again after a cancelled deal.

**Accept when:** EX-13 replays from deal to score with every value in rules.md, and a match ends at exactly +6 or -6.

### 6. Views, runner and simulation

**Rules:** TRUMP-3, REVEAL-5, PAIR-7, INV-3, INV-5.

- Build each seat's limited view, the match runner and bots that pick random legal moves.
- Check every invariant after every action.
- From here on, the rule coverage script fails if any rule has no test. `TRICK-5` and other settings are simulated both on and off.

**Accept when:** 10,000 random matches finish with no illegal move or stuck game, changing hidden cards never changes a seat's view, and every rule ID has a test.

### 7. First playable

- Show South's hand, the current trick, whose turn it is, the bid, target, points taken, trump status and match score.
- Let the human bid, choose trump, ask for trump, play cards and declare a pair.
- Pace the bots so their moves can be followed.

**Accept when:** Playwright finishes a match through the screen, and you have played one yourself and noted what felt wrong.

### 8. Strategic bots (MVP)

- Bid from hand strength, and choose a sensible trump.
- Support a partner's winning trick, win valuable tricks cheaply, and decide when to ask for trump.
- Remember played cards, using only the bot's own view.

**Accept when:** a team of strategic bots wins at least 90% of 1,000 matches against random bots **(proposed)**, a set of written situations shows they do not waste a partner's winning trick, and you would happily play a second match.

This is the MVP. Compare it with every spec before going on.

### 8b. House rules

Added 2026-12-16, after the MVP was built.

**Rules:** TRUMP-5, TRUMP-6, PAIR-8, SCORE-5, SCORE-6, MATCH-5, MATCH-6, LOOK-1, EX-14 to EX-19, and changes to TRUMP-1, TRUMP-3, REVEAL-2 and SCORE-3.

**Accept when:** the bidder can choose Joker, the score is shown with sixes, the last trick can be viewed at any time, the bots bid and play sensibly with the new rules, and phase 8's targets still hold.

### 9. Settings, help and saving

- Choose the minimum bid, direction and last-trick point before a match, and show the active rules.
- Explain illegal moves, the target after a pair, and how each deal was scored.
- Save after every action, resume on reload, and recover cleanly from a damaged save.

**Accept when:** a match resumes exactly after a reload in the middle of a trick, and someone new to the app can tell why a move was refused.

### 10. Polish

- Design the table, cards and animation.
- Meet the browser and accessibility list in tech-stack.md, from 360 px wide.

**Accept when:** a full match can be finished by touch, by keyboard alone and with a screen reader, and nothing overlaps at 360 px.

### 11. Release

**Decided 2026-12-16:** a public release on GitHub Pages.

- Run the 10,000-match simulation with strategic bots.
- Ask someone who knows 29 to finish a match without help.
- Build and publish, then play a match on a real phone.

**Accept when:** every item under "How we will know it works" in mission.md passes.

### 12. Trump reveal

Added 2026-12-16, after the release.

- Flip a coin over the table when a player asks for trump, and land it on the suit or Joker.

**Accept when:** everyone sees the reveal before play goes on, and nothing on the screen gives it away first.

### 13. Any seat

The first step towards online tables. See `specs/features/13-any-seat/`.

**Accept when:** a match can be played from each of the four seats, and a match against the computer is the same as before.

### 14. Table server

**Decided 2026-12-17:** when a pair could still be declared, everyone waits the same 5 seconds, so that the pause gives nothing away (PAIR-9). See `specs/features/14-table-server/`.

- Run a table on Cloudflare: shuffling, bots, and one view for each player.
- Measure a whole match against the limits of the free plan.

**Accept when:** four test players finish a match through the server, and none of them is ever sent a card or a trump they may not know.

### 15. Friends' tables

**Decided 2026-12-17:** in a match to 3, the first team at +3 wins and a team at -3 loses. Friends try it on a separate preview page. See `specs/features/15-friends-tables/`.

- Choose between the computer and friends on the start screen.
- Create a table, share its link, enter a name, choose a seat and start. Bots fill the empty seats.
- Let the host choose the house rules and the match length. Add ready-made messages.

**Accept when:** four people on four devices finish a match, starting from one shared link.

### 16. Staying connected

- Hold a lost seat for 60 seconds, then let a bot play until the player returns.
- Limit each turn to 30 seconds.

See `specs/features/16-staying-connected/`.

**Accept when:** a player can close the page, switch between Wi-Fi and mobile data, and come back to the same seat in the same match.

### 17. Online release

- Say in the game what the server stores, and for how long.
- Play with friends and family, and fix what they run into.

See `specs/features/17-online-release/`.

**Accept when:** a group who know 29 finish a match online without asking for help.

### 18. Double and redouble

- The defenders can double before the last four cards, and the bidding team can redouble. The deal is then worth 2 or 4 game points.
- A house rule, off unless someone turns it on, against the computer and online.

See `specs/features/18-double-redouble/`.

**Accept when:** a match with doubling on plays to the end, against bots that double for a good reason and with friends.

### 19. Voice trial

- Talk and mute at an online table, on the preview only.
- Afterwards, decide whether to keep, extend or drop it.

The devices connect directly, because no free relay fits (**decided 2026-12-17**).

See `specs/features/19-voice-trial/`.

**Accept when:** friends have played a match while talking, on an iPhone and an Android phone, and we know whether it is worth keeping.

### 20. Voice

- Talking in the published game, with mute in one press.
- See who is speaking, and silence one person for yourself.
- Say clearly when a phone has stopped the microphone.

See `specs/features/20-voice/`.

**Accept when:** friends have talked through a whole match, on an iPhone and an Android phone, and it is published.

### 21. Host controls

- End a match for everyone, and go back to the waiting room with the same link.
- Remove a player.
- Change the house rules in the waiting room.

See `specs/features/21-host-controls/`.

**Accept when:** friends have ended a match, changed who plays, and started again with the same link.

### 22. Points and colours

- The player who gets the first four cards always has a card worth points (`DEAL-6`).
- A hand alternates black and red suits where it can.

See `specs/features/22-points-and-colours/`.

**Accept when:** the user has played a few deals and finds the hand easier to read.

### 23. Joining and watching

- Take a seat that a bot plays, from the next deal (`JOIN-1` to `JOIN-4`).
- Watch one player's game, with the host's yes, and talk (`WATCH-1` to `WATCH-7`).

See `specs/features/23-joining-and-watching/`.

**Accept when:** during a match with friends, someone has taken over a bot and someone else has watched and talked.

## Later

In no fixed order. Each needs its own rules or decision before it gets a phase.

- Single hand, seventh card
- Lucknow, West Bengal and Bangladesh rule sets
- Guided tutorial, and Hindi or other Indian languages
- Offline install, and app store packaging
- Online play with strangers, accounts and rankings
