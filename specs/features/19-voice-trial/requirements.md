# Phase 19: Voice trial - requirements

Status: built, to be tried by friends, 2026-12-17. Roadmap phase 19.

## Goal

Find out whether friends can talk to each other inside the game, on the phones they really have, and whether they like it. This is a trial on the preview, with the least that is needed: talk and mute. Afterwards we keep it, extend it or drop it.

The published game does not change, and no rule of play does.

**Result, 2026-12-17:** the user reported that voice worked on both phones and that the friends liked it. It stays, and phase 20 makes the full version. Which phones and networks were used is not recorded yet.

## Settled first

**How do the devices reach each other?** Directly (**decided 2026-12-17**). Voice was first planned through a relay, but no free one fits:

- **Cloudflare** wants a payment method before its relay can be used. $0 is due, 1,000 GB a month are included, and each further GB costs $0.05. No way to cap the cost was found. Nothing was entered or activated.
- **Metered** offers its service only for business purposes and forbids accounts for personal, family or household purposes ([terms](https://www.metered.ca/terms), 2.2). Its pages also disagree about the free amount: [20 GB a month](https://www.metered.ca/tools/openrelay/) or [500 MB](https://www.metered.ca/pricing). No account was opened.

A direct connection is free, but the talkers' devices see each other's internet address, and some networks do not allow it. The trial shows how often that happens.

## Must do

1. **Joining.** At an online table, from the waiting room on, there is a button "Talk". It opens a panel that says what joining means, and the browser asks for the microphone only after "Turn on microphone" is pressed there. Whoever does not press it hears nothing and is not heard, and can play exactly as before.
2. **Mute.** Once someone has joined, one button in the panel mutes and unmutes their microphone. The button on the table says "Talking" or "Muted". Another one leaves the conversation. The microphone is really off after that, so the browser's own sign for it goes out.
3. **Who is there.** Everyone at the table sees who has joined and who is muted, also those who have not joined.
4. **Everyone hears everyone.** Whoever joins is connected with all others who have. Nobody can talk to one player alone, so partners cannot whisper.
5. **Problems are explained.** No permission, no microphone, no connection, or a microphone that the phone has stopped: each has a sentence and a button to try again. A problem with the voice never stops the game.
6. **Coming back.** After a reload, or after the phone was locked, the player can join again with one press. The game does not open the microphone by itself.
7. **An end.** Leaving the table, closing the page or losing the seat ends the conversation for that player.
8. **What is stored.** The page says that the sound is encrypted and never recorded, and that the others' devices see the own internet address. The panel says so too, before anyone joins.

## Limits

- **Only players of this table.** The server passes messages about connections only between people who sit at the same table and have joined. It stores and logs none of them.
- **Addresses** are shown only to people who have joined the conversation themselves. Whoever does not join gets nobody's address, and nobody gets theirs.
- **A switch.** `VOICE` in `wrangler.jsonc` turns voice off on the server, without a new release of the game.
- **Costs.** None. The server only passes on a few short messages when someone joins. Cloudflare's free service tells each device how it can be reached.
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

Also decided on 2026-12-17, with the user's go-ahead to build:

| # | Question | Decision |
|---|---|---|
| 1 | How does the sound travel? | Directly between the browsers. See "Settled first" |
| 2 | Is the microphone on after joining? | Yes, because "Talk" was just pressed. The button then reads "Mute" |
| 3 | Can the host turn voice off for a table? | Not in the trial. Nobody has to join, and everyone can leave |
| 4 | Who can join? | Only people with a seat. Bots are silent |
| 5 | Where is it? | Only on the preview |

## Sources

Read on 2026-12-17: Cloudflare on [the relay](https://developers.cloudflare.com/realtime/turn/), [its keys](https://developers.cloudflare.com/realtime/turn/generate-credentials/), [questions about it](https://developers.cloudflare.com/realtime/turn/faq/) and [prices](https://developers.cloudflare.com/realtime/sfu/platform/pricing/). On iPhones: [a report to WebKit](https://bugs.webkit.org/show_bug.cgi?id=241400) and [one to Apple](https://developer.apple.com/forums/thread/774239). Both are reports by users, not statements by Apple.
