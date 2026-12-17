# Phase 17: Online release - requirements

Status: draft, 2026-12-17. The user asked to build phases 16 and 17 together, so this was built before it was reviewed. Roadmap phase 17.

## Goal

Everyone who opens the published game can play with friends, and can read what the server stores about them.

No rule of play changes.

## Must do

1. **In the published game.** `npm run release` builds the game with "Play with friends". The table server's address stands in one file, which the preview uses too.
2. **What is stored.** A page "What is stored?" can be opened before anyone creates or joins a table. It says in plain words:
   - the server stores the names, seats, house rules, cards and moves of a table, and a code that recognizes each player's browser;
   - it deletes a table 24 hours after its last move, or after an hour if the match never starts;
   - there are no accounts, no ads and no tracking, and ready-made messages are not stored;
   - Cloudflare, which runs the server, sees the internet address of every visitor, as every website's host does, and counts requests by it for a minute;
   - the device itself keeps the name, the choices and the keys of the last 20 tables.
3. **Nothing online without asking for it.** The game contacts the table server only when someone creates or opens a table. Playing with the computer works without it, as before.
4. **No half release.** `npm run release` stops if the server does not answer, before anything is published.
5. **Descriptions.** The README, the description for search engines and the specs say that friends can play online.

## Limits

- The text must match what the server does. A change to what is stored changes the text too.
- Every new screen fits 360 × 640, meets WCAG AA and works with the keyboard.
- The free plan stays the limit. When it is used up, the game says when online play works again (phase 15).

## Out of scope

- Playing with strangers, accounts and rankings.
- A legal privacy policy. This is a plain description of what happens. If the game ever grows beyond friends and family, someone who knows the law should look at it.

## Decisions

Made while building. Please confirm or change them.

| # | Question | Choice |
|---|---|---|
| 1 | Where is the explanation? | On a page of its own, opened from the screens for creating and joining. The game never asks for consent, because it stores only what playing needs |
| 2 | What happens to the preview? | Releasing the game removes it, as decided in phase 15. Tables created there can then no longer be opened from their link |
| 3 | Can online play be switched off again? | Yes. Without the address in `.env.release`, a release offers only the computer |
