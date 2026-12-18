# Changelog

Newest first. One section per roadmap phase.

## Phase 23: Joining and watching

- During a match, anyone with the link can take a seat that a bot plays. The bot finishes the deal, and the newcomer plays from the next one.
- Up to four people can watch one player's game, after the host says yes. Everyone sees who watches whom, and spectators can talk.
- The host can send a spectator away for good.

## Phase 22: Points and colours

- The player who gets the first four cards always has at least one card worth points (rule `DEAL-6`). A shuffle without one is never dealt.
- The cards in a hand alternate black and red suits where they can: ♠ ♥ ♣ ♦.

## Phase 21: Host controls

- The host of an online table can end a match for everyone. All players are then back in the waiting room with the same link.
- The host can remove a player, who cannot come back to that table with the same browser.
- Between matches the host can change the house rules.

## Phase 20: Voice

- Friends at an online table can talk to each other. One press mutes, a sign shows who is speaking, and one person can be silenced on the own device.
- When a phone stops the microphone, the table says so, and one press brings it back.
- Joining and leaving the conversation is shown at the seat for a moment.

## Phase 19: Voice trial

- On the preview only: friends at an online table can talk with each other. "Talk" shows who has joined and who is muted.
- The sound goes directly between the devices, encrypted, and is never recorded. The devices of those who talk see each other's internet address.
- The published game does not contain it.

## Phase 18: Double and redouble

- A new house rule, off by default, against the computer and online: the bidder's opponents can double a deal to 2 game points before the last four cards, and the bidding team can redouble it to 4.
- In a doubled deal, taking less than half of the bid costs nothing extra.
- The bots double and redouble when their cards give them a reason.

## Phase 17: Online release

- The published game offers "Play with friends".
- "What is stored?" explains what the server keeps about a table and for how long.
- A release stops if the table server does not answer.
- Links to the old preview lead to the same table in the published game.

## Phase 16: Staying connected

- At an online table each turn has 30 seconds, or 60 if the host chooses so (SET-6). Everyone sees the time left. When it is up, a bot plays that turn, and in the auction it passes.
- A bot takes over from a player who has been gone for 60 seconds, has missed two turns in a row, or has left. Everyone sees it. The player gets the seat back when they return.
- Nobody has a limit while no other person is waiting, and the match stands still when nobody is playing.
- The server notices phones that lose their connection without a word.

## Phase 15: Friends' tables

- Friends can play together: one creates a table and shares its link, the others enter a name and choose a seat, and bots fill the empty seats. Until the release in phase 17, only a preview offers this.
- A match can be to 3 or to 6 (SET-5). Online it is to 3 unless the host chooses 6. Against the computer it stays 6.
- At an online table, seats and messages show names. Six ready-made messages can be sent, and those of others can be hidden.
- A player who reloads the page or loses the connection comes back to the same seat. The match waits for them.
- Creating a table needs no password anymore. The server accepts only the game's own pages, and limits how many tables one address creates.

## Phase 14: Table server

- A server can run a table for one to four people, with bots in the other seats. It deals, checks every move, and sends each player only what they may know.
- A table survives a restart of the server, and is deleted 24 hours after its last move.
- When people play each other, everyone waits the same 5 seconds while a pair could be declared, so the pause does not give it away (PAIR-9).
- Nothing changes for players yet. The game itself does not use the server.

## Phase 13: Any seat

- The game can show and play the table from any seat, with that seat at the bottom and its partner at the top. This prepares for online tables.
- Matches against the computer are the same as before, and saved matches go on.

## Phase 12: Trump reveal

- When a player asks for trump, a coin flips over the table and lands on the suit or Joker.

## Rule changes: minimum bid and leading trump

- The minimum bid is now 16 or 17, instead of 15 or 16. The dealer's forced bid and the lowest target after a pair follow it.
- If the suit led turns out to be trump, its highest card wins the trick. Before, a trump led before the reveal could lose to a lower one played after it. A trump discarded without revealing it still does not count.
- A match saved before these changes cannot go on. The game says that it could not be read.

## Phase 11: Release

- The game is public at https://dpksharma307.github.io/game-29/.
- `npm run release` checks, builds and publishes it.

## Phase 10: Polish

- The table and cards have a finished look, and cards are larger on large screens.
- Played cards move in from their player, unless the system asks for less motion.
- A whole match can be played with the keyboard alone.
- Screen readers hear every event in words, and who played each card.
- Contrast and names are checked against WCAG AA, and the game is also tested in WebKit, the engine of Safari.

## Phase 9: Settings, help and saving

- A start screen offers the minimum bid, direction and last-trick point, and remembers them.
- The match is saved after every action and goes on after a reload. A damaged save is explained.
- A Rules panel shows the house rules of the match and a summary of the game. A match can be left from there.
- "Ask for trump" is always shown while trump is hidden, and explains when it is not allowed.
- A declared pair stays visible, with the old target. The result of a deal says more.
- The game waits while the rules or the last trick are open.

## Phase 8b: House rules

- The bidder can choose Joker, which means that no suit is trump.
- A team that takes less than half of its bid loses 2 game points.
- The match score is shown with a red and a black six for each team.
- A button shows the last trick at any time.
- The bots can choose Joker and play with it.

## Phase 8: Strategic bots

- The three bots now bid on the strength of their cards, count cards, support their partner, win cheaply and decide when to ask for trump.
- They won all 1,000 test matches against the random bots.
- `BOTS=strategic npm run simulate` simulates only these bots.

## Phase 7: First playable

- You can play a whole match in the browser as South, with three bots that play at random.
- The screen shows the score, bid, target, trump status, current trick and whose turn it is.
- Choosing an illegal card explains why it cannot be played.
- Each deal ends with an explanation of its score.

## Phase 6: Views, runner and simulation

- Each seat gets its own view of the game, without hidden cards or a trump it may not know.
- Bots that play random legal moves, and a runner that plays whole matches.
- `npm run simulate` plays 10,000 matches and checks every invariant after every action.
- `npm run check` now fails if any rule in `rules.md` has no passing test.

## Phase 5: Pair, scoring and match

- A player holding the K and Q of trump may declare them after their team wins a trick, which moves the target.
- Deals are scored or cancelled, the deal passes on, and the match ends at +6 or -6.
- The engine now plays a full match by the rules.

## Phase 4: Tricks and reveal

- The engine plays all eight tricks, finds each winner and counts points, with the optional last-trick point.
- A player who cannot follow suit may ask for trump, and must then play one if they can.
- Illegal plays are refused with the message from `rules.md`.

## Phase 3: Auction and trump

- The engine runs a full auction, refuses bids that are too low or too high with the right message, and finds the bidder.
- The bidder chooses trump in secret, and everyone then gets their second four cards.
- The engine lists what a player may do, and carries out each action or explains why not.
- Nothing changes on the screen yet.

## Phase 2: Cards and dealing

- The engine knows the 32 cards, their rank and points, the seats and teams, and the match settings.
- A deal gives each player four cards, then four more.
- Shuffles are fair and use the browser's secure random numbers. Tests can repeat a shuffle from a seed.
- Nothing changes on the screen yet.

## Phase 1: Skeleton

- The browser shows a placeholder table with four named seats.
- `npm run check` runs types, lint, tests, the rule coverage report and browser tests.
- Lint enforces which folders may import from each other, and keeps the clock and random numbers out of the engine.

## Phase 0: Workspace

- The project uses Node 24.
- `AGENTS.md` describes how to work here.
- The rule defaults in `mission.md` and the open decisions in `rules.md` are confirmed.
