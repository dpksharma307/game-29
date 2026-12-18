# Phase 23: Joining and watching - requirements

Status: accepted, 2026-12-17. Roadmap phase 23.

## Goal

People who arrive late are not shut out. They can take over a bot, or watch a friend's game and talk along.

Rules: `JOIN-1` to `JOIN-4` and `WATCH-1` to `WATCH-7` in `rules.md`.

## Must do

### Taking a bot's seat

1. **Who sees it:** someone who opens the link during a match sees the table's seats. Every seat a bot plays has "Take this seat", including the seat of someone who is away.
2. **What happens:** after the name, the seat is theirs at once. Until the deal ends they see the scores and "You play West from the next deal", but no cards of that seat. Then they play like everyone else. Between deals they take over at once.
3. **What others see:** everyone reads "Eva takes West from the next deal". A player who lost their seat this way reads on returning "Eva has taken your seat", and can watch or take another bot's seat.

### Watching

4. **Asking:** someone without a seat, during a match, can ask to watch with their name. The host sees "Eva wants to watch" with Yes and No, wherever they are in the match. Until then the person waits and sees no cards.
5. **Watching:** after the yes, they choose a player. They see that player's screen, hand included, without any button that acts. "Watch someone else" changes the player, "Take this seat" is offered when a bot plays one, and "Leave" ends it.
6. **Who watches whom:** beside each player's name, everyone sees who watches them, for example "Asha · Eva watching".
7. **Talking:** spectators have the same "Talk" button and panel as players. Players see them in the panel and can silence them, as anyone.
8. **Sending away:** the host's "Rules" panel lists spectators with "Send away", after a question that needs a yes.
9. **Limits:** at most four spectators, and as before at most twelve connections to a table. A fifth one reads that the table has no more room for spectators.
10. **After the match:** spectators are in the waiting room, and can take a free seat for the next match.

## Limits

- Every new screen fits 360 × 640, meets WCAG AA and works with the keyboard.
- Spectators are not stored. Their name lives only as long as their connection. A spectator sent away is stored like a removed player: the hash of their key.
- **Hidden means hidden** still holds for the server: a spectator is sent exactly one seat's view, and nothing before the host's yes.

## Known weak points

- **A spectator sees a whole hand and may talk.** They could tell the hand to its partner or to the other team. Decided on purpose: watching needs the host's yes, and everyone sees who watches whom.
- **A player on a second phone** could ask to watch an opponent. The host sees the name and decides.
- **Taking an away player's seat** is allowed. Someone whose connection drops for a minute can lose the seat.

## Decisions

Decided by the user on 2026-12-17:

| # | Question | Decision |
|---|---|---|
| 1 | Which bot seats can be taken? | Any seat a bot plays, also of someone away |
| 2 | Must the host allow taking a seat? | No, the link is enough |
| 3 | When does the newcomer play? | From the next deal, without seeing the bot's hand |
| 4 | Who allows watching? | The host |
| 5 | May spectators talk? | Yes, like players |
| 6 | How many spectators? | Up to four |

## Out of scope

- Watching from the waiting room, or watching all four hands.
- A delay for spectators.
- Watching matches against the computer.
