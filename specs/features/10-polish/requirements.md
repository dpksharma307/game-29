# Phase 10: Polish - requirements

Status: 2026-12-16. Roadmap phase 10. Built without a separate review, because the user asked for all remaining phases at once.

## Goal

The game looks like a card table, and everyone can play it: by touch, mouse, keyboard or screen reader, in every browser listed in tech-stack.md.

## Rules covered

No new rules.

## Must do

1. The table and cards have a finished look. Cards are larger where the screen has room.
2. A played card moves in from its player, and the winning card stands out. With the system's reduced-motion setting, nothing moves.
3. A whole match can be played with the keyboard alone. After each action, focus stays at the controls and is never lost.
4. Every event is announced to screen readers in words, such as "East plays Jack of hearts", and so is South's turn. Fast bots must not cause events to be skipped.
5. Each card on the table says who played it.
6. Text and controls have enough contrast (WCAG AA), and every control has a name.
7. At 360 px wide nothing overlaps or is cut off, at any moment of a match.
8. The game works in Chromium (Chrome, Edge), Firefox and WebKit (Safari).

## Limits

- Nothing new is shipped to players: styles and animation are plain CSS.
- Announcements come from the same events as the screen, so they cannot reveal more (PAIR-7).

## Out of scope

- Sound, themes, languages, and installing to the home screen.
