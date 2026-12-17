# Phase 21: Host controls - requirements

Status: accepted, 2026-12-17. Roadmap phase 21.

## Goal

The host of an online table can end a match for everyone, remove a player and change the house rules, without a new table and a new link.

No rule of play changes. Matches against the computer do not change.

## Must do

1. **End match for everyone.** In the panel "Rules", after a question that needs a yes. Everyone is then back in the waiting room with the same link, seats and house rules, and reads who ended the match. An unfinished match counts for nobody. After a finished match the same way leads to the waiting room, for other people or rules.
2. **Back in the waiting room** everything works as before the first match: new people can take free seats, seats can be changed, and the host can start. A conversation goes on.
3. **Remove a player.** In the waiting room under "Manage table", and during a match in the panel "Rules", after a question that needs a yes. In the waiting room the seat becomes free. During a match a bot plays it until the end, without a name.
4. **The removed player** reads that the host has removed them. The link does not bring them back to this table.
5. **Change house rules.** In the waiting room, also under "Manage table", the host can change everything that could be chosen when the table was created. Everyone sees the new rules at once. During a match they cannot change.
6. **Only the host** sees and can do this. The server decides who that is.

## Limits

- **A table in the waiting room** is kept for an hour, as before. The hour starts anew when a match is ended, or the table could disappear at once.
- **What is stored:** for a removed player the hash of their key, as for every player, until the table is deleted.
- Every screen fits 360 × 640, meets WCAG AA and works with the keyboard.

## Known weak points

- **A removed player can come back** with another browser or after clearing its data, as long as the match has not started and a seat is free. Without accounts nobody can be told apart for sure. Then only a new table helps.
- **An older page** that is still open does not know that its player was removed. It says that the server cannot be reached.

## Out of scope

- Voting, or a host who is chosen. Handing the role to someone else.
- Removing someone from the conversation only. Everyone can silence them.

## Decisions

Decided by the user on 2026-12-17, by following the proposals:

| # | Question | Decision |
|---|---|---|
| 1 | May the player who stands in for an absent host do this too? | Yes, or the others could be stuck |
| 2 | Can a removed player come back with the link? | No, not to this table |
| 3 | Can the host change the house rules in the waiting room? | Yes |
