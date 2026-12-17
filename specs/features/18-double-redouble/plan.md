# Phase 18: Double and redouble - plan

Each group ends with its tests passing and a commit.

1. **Rules and setting.** Put the rules into rules.md and the examples into its tables, and take doubling out of "Not in the first release". Add SET-7 to the settings. Saves, tables and choices from before have it off. The save format keeps its version.
2. **Engine.**
   - A new stage "doubling" between choosing trump and playing: who is asked, and whether the deal is doubled. The last four cards are dealt when it ends. With SET-7 off it never occurs.
   - New actions: double, redouble and no. New events for all three.
   - Scoring with DOUBLE-4 to DOUBLE-6, in the one place that scores a deal.
   - Views: the new stage by name, and the level in the contract. Nothing else.
3. **Bots.**
   - First count, with many simulated deals, how often a bid succeeds for each strength of a defender's four cards. Then choose the limits for doubling and redoubling from that, not by feeling.
   - The random bot needs nothing new: it picks from what is allowed.
4. **Match and server.** Read the new actions from messages and saves. When the time is up, the answer is "no" (TIME-2). Bots keep their usual pause.
5. **Interface.** The setting, the question, the scoreboard, the log, the result, the rules panel and the text in the waiting room.
6. **Whole matches.** Simulate with doubling on, in the browser, and online with a player who does not answer. Then the deliberate failures.
7. **Documents.** Mission (the table of differences, and the later list), roadmap, changelog, README.

**Publishing,** when the user asks: server first, then the game.
