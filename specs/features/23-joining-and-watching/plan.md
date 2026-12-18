# Phase 23: Joining and watching - plan

1. **Protocol.** Client messages `ask-to-watch {name}`, `let-watch {id, yes}`, `watch {seat}`, `send-away {id}`. The room view gets `spectators: {id, name, seat | null}[]`, `asking` (for the host) and `taking` (seats given to a newcomer from the next deal). A spectator gets `state` messages for the seat they watch, with no actions. Talkers get an optional spectator ID instead of a seat.
2. **Server: taking a seat.** `sit` during a match is allowed for a seat that is a stand-in. The room changes the member at once and stores it. The table keeps the bot on that seat until the next deal starts, and sends that seat's state to nobody until then. The earlier member, if still connected, becomes a visitor without a seat.
3. **Server: spectators.** Visitors without a seat are no longer closed when a match starts. A spectator is a visitor whose request the host has answered yes. The table sends each spectator the state of the seat they watch, at the same time as that seat's player. Spectators are kept in the connection's attachment, so a sleeping table remembers them, and nowhere else. Those sent away join the refused key hashes.
4. **Browser.** `OnlineSession` knows whether it plays, waits for a seat or watches. The table screen gets a watching mode: no action buttons, a bar with the watched name and the choices. The waiting room during a match shows "Take this seat" and "Ask to watch". The host gets the questions as an alert.
5. **Voice.** Spectators take part as talkers, the server passes on their signals as for players, and the voice panel names them.
6. **"What is stored?"** says that spectators' names are not stored.
7. **Preview,** with the server.
