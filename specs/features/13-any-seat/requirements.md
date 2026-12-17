# Phase 13: Any seat - requirements

Status: accepted, 2026-12-16. Roadmap phase 13.

## Goal

A person can play from any of the four seats, and sees the table from there. This is the first step towards online tables, where four people each have their own seat.

Matches against the computer do not change: the person still sits South.

## Rules covered

These changes go into rules.md together with the code, because a rule without a test fails the checks.

| ID | Change |
|---|---|
| TABLE-1 | "The human sits South" becomes "In a match against the computer, the person sits South" |
| TABLE-3 (new) | Each player sees their own seat at the bottom of the table, their partner at the top, the next seat counter-clockwise on the right, and the other on the left. Seats keep their names |

For someone in West, the table looks like this:

```text
            East (partner)
  North                      South
            West (you)
```

Play still passes to the right when the direction is counter-clockwise, and to the left when it is clockwise, whichever seat you have.

## Must do

1. The seat of the person is given when a match starts. The other three are bots, as now. Only that seat's view and legal actions reach the screen.
2. The table, the current trick, the last trick and the movement of played cards are all turned to that seat.
3. The wording follows the seat: "You" is the person, "Your partner" sits opposite, and teams read "You and East" and "South and North".
4. The person's own team comes first in the scoreboard. The sixes stay with the teams (MATCH-6), so East and West always have 6♦ and 6♣.
5. Screen readers hear the same wording as on the screen.
6. A match against the computer looks, sounds and plays exactly as before. A match that is already saved goes on.

## Limits

- No seat's hidden cards may reach another seat's screen (INV-5). This now has to hold for a person in each of the four seats.
- The engine and bots do not change.
- Nothing needs a server yet, and nothing leaves the device.
- It still fits a 360 × 640 screen from every seat.

## Out of scope

- Names chosen by players, joining a table, and two or more people in one match (phases 14 and 15).
- A choice of seat on the start screen.

## Decisions

Confirmed by the user on 2026-12-16.

| # | Question | Decision |
|---|---|---|
| 1 | Do seats keep their compass names, so that someone in West sees "West, You" at the bottom? | Yes. Everyone at an online table can then talk about the same seats |
| 2 | Can you choose your seat against the computer? | No. It would change nothing about the game, and add a choice to the start screen |
| 3 | How can you try the other seats yourself? | With an address such as `?seat=west`, which works only in a development build, such as `npm run dev`, and is not part of the published game |
