# Phase 9: Settings, help and saving - requirements

Status: approved by the user on 2026-12-16. Roadmap phase 9.

## Goal

Players choose their house rules, can always find out why something happened, and never lose a match by closing the page.

## Rules covered

No new rules. SET-1 to SET-4 become choices on the screen, and MSG-3 and MSG-4 can now be seen there. LOOK-1 must also hold after a reload.

## Must do

### Settings

1. A start screen offers the minimum bid, direction and last-trick point, with a short explanation of each. It shows the settings used last, or the defaults.
2. It appears on the first visit and after each match. While a match is saved, opening the page goes straight back to that match.
3. Settings cannot change during a match.

### Help

4. A **Rules** button is always on the table. It shows the active settings and a one-page summary of the game: card order and points, bidding, trump and Joker, asking for trump, pairs, scoring and the sixes.
5. During South's turn, while trump is hidden, "Ask for trump" is always shown. When asking is not allowed it is dimmed, and choosing it shows MSG-3 or MSG-4.
6. After a pair is declared, the seat that declared it is marked, and the target shows its old value too, such as "16 (was 20)".
7. The result of a deal shows the points of both teams, says when the last-trick point was counted, and explains the change in score.
8. A match can be left from the Rules panel, after a confirmation. It counts for nobody.

### Saving

9. The match is saved after every action, including those of bots. Reloading brings back the same cards, turn, score and last trick, also in the middle of a trick.
10. A save holds the version, settings, first dealer, every deck and every action. Resuming plays them again through the engine.
11. If a save cannot be read, has another version, contains an illegal action or gives another score than the one stored with it, the game says so and offers a new match. It never crashes or shows a half-restored match.
12. If the browser does not allow saving, the game still works and says that the match will not be kept.

## Limits

- Everything fits a 360 × 640 screen without scrolling. Only the help text may scroll, inside its own panel. With a minimum of 15 and a maximum of 29, the auction has 16 buttons, so it needs a third row or smaller buttons.
- The interface still asks the engine what is legal, and still sees only South's view. The save holds hidden cards, so only `src/match` may read it.
- A refusal uses only what South may know. Dimming "Ask for trump" must not depend on anything hidden.
- Nothing leaves the device.

## Out of scope

- A history of matches, or undo.
- A match open in two tabs: the last action saved wins.
- Final design and full keyboard and screen reader work (phase 10).

## Decisions

| # | Question | Decided |
|---|---|---|
| 1 | Does the game pause while the last trick or the Rules panel is open? | Yes. Otherwise the trick you are looking at is replaced by the next one |
| 2 | Is "Ask for trump" shown but dimmed when it is not allowed? | Yes. New players then learn when they can ask |
| 3 | Can a match be left before it ends? | Yes, with a confirmation, and nobody loses |
| 4 | Should a shorter match be a setting? A match takes about 27 deals | Not now. It would change MATCH-2, MATCH-3 and the sixes. Play a few matches first |
