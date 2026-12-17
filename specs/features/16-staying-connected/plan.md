# Phase 16: Staying connected - plan

1. **Stand-ins.** Let a running match change who plays a seat, a person or a bot, at any moment. This includes the middle of a bot's pause, a pair offer and choosing trump. Their moves are saved like any others, so saves and stored tables need no change.
2. **Clocks.** The rules TIME-1 to TIME-5 on the server, in a part of its own that knows nothing about Cloudflare. Add SET-6. Send the time left separately from the state, so that an unchanged state is still not sent again (PAIR-7, PAIR-9).
3. **Noticing and sleeping.** Close connections that have gone silent, so that the browser connects again by itself. After sleep, the table must know which seats a bot had taken over, without writing more rows for each turn.
4. **Screens.** The time left, "Time is up", "bot is playing", "Play on" and the new text for leaving.
5. **Measure.** Whole matches with slow and missing players on this computer. Then ask before updating the server and the preview, and measure there.

Commit after each group. Update rules.md and tech-stack.md with the code they describe.

## Watch out for

- A move and the end of the time can come at the same moment. Exactly one of them counts.
- A player can come back while the bot is "thinking". The bot's move must then not happen.
- If two people lose the connection together, each has their own 60 seconds.
- Tables that were started before the update go on.
