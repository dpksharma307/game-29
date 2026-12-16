# Phase 7: First playable - requirements

Status: draft, 2026-12-16. Roadmap phase 7. Built without a separate spec review, as for phase 4.

## Goal

A person can play a whole match as South against random bots, in the browser.

## Rules covered

No new rules. The screen shows and explains the ones already built.

## Must do

1. Opening the page starts a match with the default settings.
2. The screen always shows South's hand, the current trick, whose turn it is, the bid and bidder, the target, points taken, trump status and match score.
3. South can bid, pass, choose trump, ask for trump, play a card, and declare or decline a pair. Each control appears only when it can be used.
4. Cards that may not be played are dimmed. Choosing one shows the message from rules.md.
5. Bots act one at a time with a short pause. A finished trick stays visible for a moment, with its winner marked.
6. After each deal, the result is explained and South starts the next deal. After the match, South can start a new one.

## Limits

- The interface uses only South's view and legal actions, and works out no rules itself.
- **Timing must not give a secret away.** When a bot decides about a pair, declining takes no extra time and changes nothing on the screen (PAIR-7).
- Fits a 360 px wide screen without sideways scrolling.
- Suits are shown by symbol as well as color.

## Out of scope

- Good bots (phase 8). The bots here play at random.
- Choosing settings, saving, and fuller help (phase 9).
- Final design, animation, and complete keyboard and screen reader support (phase 10). Controls are real buttons with names from the start.

## Choices made

| Choice | Reason |
|---|---|
| Bots pause 0.7 seconds, and a finished trick stays for 1.5 seconds | A first guess, to be judged by playing |
| The hand is sorted by suit, then from high to low | Easier to read than the order dealt |
| Browser tests speed up the page's timers and fix its random numbers from outside | The game itself needs no test settings that a player could find |
