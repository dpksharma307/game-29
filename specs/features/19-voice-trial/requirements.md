# Phase 19: Voice trial - requirements

Status: draft, 2026-12-17. Roadmap phase 19.

## Goal

Find out whether friends can talk to each other inside the game, on the phones they really have, and whether they like it. This is a trial on the preview, with the least that is needed: talk and mute. Afterwards we keep it, extend it or drop it.

The published game does not change, and no rule of play does.

## Decide first

**Does Cloudflare want a payment card for the relay?** The first 1,000 GB a month are free, then it costs $0.05 for each GB. The documentation I read does not say whether a card is needed, and it names no way to cap the use. So the first step is to look in the account, before any code.

**Found on 2026-12-17:** a payment method is needed. "Get Started" for the relay opens a payment page, with $0 due now, 1,000 GB a month included and $0.05 for each further GB. Nothing was entered or activated. The choice between a card and another way is open.

**Metered's free relay was checked on 2026-12-17 and does not fit.** [Its terms](https://www.metered.ca/terms) (2.2) offer the service only for business purposes and forbid accounts for personal, family or household purposes. Its pages also disagree about the free amount: [20 GB a month](https://www.metered.ca/tools/openrelay/) or [500 MB](https://www.metered.ca/pricing). No account was opened.

- If no card is needed, go on.
- **If a card is needed, stop and ask.** With a card on file, misuse could cost money. The way out would be direct connections without a relay. They are free, but fail in some networks, and they show the players' internet addresses to each other.

## Must do

1. **Joining.** At an online table, from the waiting room on, there is a button "Talk". The browser asks for the microphone only after it is pressed. Whoever does not press it hears nothing and is not heard, and can play exactly as before.
2. **Mute.** Once someone has joined, one button mutes and unmutes their microphone, and shows which it is in words. Another one leaves the conversation. The microphone is really off after that, so the browser's own sign for it goes out.
3. **Who is there.** Everyone at the table sees who has joined and who is muted, also those who have not joined.
4. **Everyone hears everyone.** Whoever joins is connected with all others who have. Nobody can talk to one player alone, so partners cannot whisper.
5. **Problems are explained.** No permission, no microphone, no connection, or a microphone that the phone has stopped: each has a sentence and a button to try again. A problem with the voice never stops the game.
6. **Coming back.** After a reload, or after the phone was locked, the player can join again with one press. The game does not open the microphone by itself.
7. **An end.** Leaving the table, closing the page or losing the seat ends the conversation for that player.
8. **What is stored.** The page says that the sound is encrypted, passes through Cloudflare and is never recorded, and that Cloudflare sees internet addresses and times.

## Limits

- **Only players of this table.** The server passes messages about connections only between people who sit at the same table and have joined. It stores and logs none of them.
- **Addresses stay hidden.** All sound goes through the relay, so no player gets another one's internet address. A test makes sure of it.
- **Keys for the relay** are given only to people with a seat, work for a few hours at most, and are limited for each player and each table. Otherwise strangers could use our relay for their own purposes. The main key never reaches a browser.
- **A switch.** Voice can be turned off on the server at once, without a new release.
- **Costs.** A table of four uses about 0.2 GB an hour by my estimate, so 1,000 GB are thousands of hours. The trial measures the real amount.
- **The table server** must stay within the free plan. The sound does not pass through it.
- **No new library** for players. Browsers can do this themselves.
- Every screen still fits 360 × 640, meets WCAG AA and works with the keyboard. Nothing that is needed for playing is only said aloud.

## Known weak points

- **iPhones.** People report that Safari stops the microphone when the phone is locked, and sometimes when switching to another app. The trial has to show how bad that is in practice. A phone call does not have this problem.
- **Cards can be given away.** The ready-made messages avoid this on purpose. Voice relies on the players, as a real table does.
- **Echo.** Browsers remove most of it. Several phones in the same room will still whistle, so people who sit together should leave one phone to talk.

## Out of scope

These are for the phase after the trial, if there is one:

- A sign at the seat of whoever is speaking.
- Silencing one person for yourself, and choosing the volume.
- Pressing a button while speaking.
- Voice in the published game.

Not planned at all: video, recording, typed chat, and voice with strangers.

## Decisions

Decided by the user on 2026-12-17: build a trial of voice chat. This changes mission.md, which says that there is no free chat. It is updated only if the voice stays after the trial.

Proposed. Please confirm or change them:

| # | Question | Proposal |
|---|---|---|
| 1 | How does the sound travel? | Between the browsers, always through Cloudflare's relay. Direct connections would show internet addresses |
| 2 | Is the microphone on after joining? | Yes, because "Talk" was just pressed. The button then reads "Mute" |
| 3 | Can the host turn voice off for a table? | Not in the trial. Nobody has to join, and everyone can leave |
| 4 | Who can join? | Only people with a seat. Bots are silent |
| 5 | Where is it? | Only on the preview |

## Sources

Read on 2026-12-17: Cloudflare on [the relay](https://developers.cloudflare.com/realtime/turn/), [its keys](https://developers.cloudflare.com/realtime/turn/generate-credentials/), [questions about it](https://developers.cloudflare.com/realtime/turn/faq/) and [prices](https://developers.cloudflare.com/realtime/sfu/platform/pricing/). On iPhones: [a report to WebKit](https://bugs.webkit.org/show_bug.cgi?id=241400) and [one to Apple](https://developer.apple.com/forums/thread/774239). Both are reports by users, not statements by Apple.
