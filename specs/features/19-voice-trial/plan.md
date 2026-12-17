# Phase 19: Voice trial - plan

Each group ends with its tests passing.

1. **Settle the connection.** No free relay fits, so the devices connect directly. See requirements.md.
2. **Server.** Who has joined and who is muted is part of what everyone sees of the table. It is kept with the open connection and not stored. Messages about connections are passed on between two joined players, with a limit of their own for their length. A switch turns all of it off.
3. **Browser.** `src/voice/`, apart from the game. One connection for each pair of talkers. The one with the higher ID calls, up to three times for 15 seconds. A talker gets a new ID each time they join, so nothing meant for an earlier connection can reach them. Joining again after the table was out of reach needs no new permission, because the microphone was never given up.
4. **Interface.** The panel "Talk" in the waiting room and in the free corner of the card table, and the text in "What is stored?".
5. **Trial.** Server, then preview, both only when the user says so. Two phones on different networks come first, one of them an iPhone. **If that does not work, stop and report.** Then a match with friends.
6. **Decide.** Write down what worked and what did not. Then keep, extend or drop it.

The smallest try with a page of its own was left out: phones allow the microphone only on a published page, and two people at a table are the same test.

A build has "Talk" only with `VITE_VOICE=on`, which `npm run release:preview` sets and `npm run release` does not.
