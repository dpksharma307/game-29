# Phase 20: Voice - requirements

Status: accepted, 2026-12-17. Roadmap phase 20.

## Goal

Friends at an online table can talk to each other in the published game, and it is pleasant to use through a whole match: muting takes one press, everyone sees who is speaking, and one person can be silenced.

No rule of play changes. Matches against the computer have no voice.

## What the trial showed

Reported by the user on 2026-12-17: voice worked on both phones, and the friends liked it.

**Still to be answered,** because the spec depends on it:

| Question | If the answer is bad |
|---|---|
| Was an iPhone among the phones, and what happened after it was locked or switched to another app? | Must do 6 gets more weight, and is tried first |
| Was a phone on mobile data, and did every pair connect? | Decision 1 has to be made again |
| Did it last for a whole match? | Find out why before publishing |

## Must do

1. **In the published game.** "Talk" is at every online table, from the waiting room on. Joining works as in the trial: the panel says what it means, and the microphone is asked for only after "Turn on microphone".
2. **Mute with one press.** While someone is in the conversation, a button on the card table mutes and unmutes without opening the panel. It says in words which it is now. The waiting room has it too.
3. **Who is speaking.** A sign at the seat shows who is speaking at the moment, also for oneself, so that people see that their microphone works. It has a shape and not only a color, stays calm with reduced motion, and covers nothing that is needed for playing.
4. **Who is muted or not there** can be seen at the seat or in the panel, as in the trial. Everyone at the table sees it, also those who have not joined.
5. **Silencing one person.** In the panel, each other talker has "Silence", which turns that person's sound off on this device only. Nobody is told. It lasts until it is undone or the page is closed, also if that person leaves the conversation and returns.
6. **When the phone takes the microphone away,** for a call, the lock screen or another app, the table itself says so in words, and not only the panel. One press brings the voice back. If the device returns the microphone by itself, the message goes away.
7. **When someone joins or leaves the conversation,** the others read it for a moment, for example "Ben has joined the conversation." A screen reader says it once. Muting and speaking are not announced, because that would never stop.
8. **If voice is switched off on the server** during a conversation, it ends with a sentence that says so, and the match goes on.
9. **What is stored.** The text of the trial becomes part of the published game: encrypted, never recorded, and the others' devices see the internet address.
10. **Fair play.** The panel asks in one sentence not to talk about the own cards while a deal is running.

## Limits

- **Speaking is noticed on each device,** from the sound that arrives there. Nothing about it is sent to the server, so it costs nothing and is not known to those who have not joined.
- **Nothing new is stored,** on the server or on the device.
- **The switch stays.** `VOICE` on the server turns voice off for everyone without a new release.
- **The table server** stays within the free plan. The sound does not pass through it.
- **No new library** for players.
- Every screen still fits 360 × 640, also while everything above is shown at once, meets WCAG AA and works with the keyboard.
- **An older page** that is still open keeps working with the new server, without voice.

## Known weak points

- **iPhones** may stop the microphone when locked. A web page cannot prevent that. It can only say so and make coming back easy.
- **Some networks** do not allow a direct connection. Then two people cannot hear each other, and both are told.
- **Internet addresses** of those who talk are visible to each other's devices. The panel says so before anyone joins.
- **Mobile data:** about 25 kbit/s in each direction for each other talker, measured with a pretend microphone. For four talkers that is an estimated 70 to 100 MB an hour for each phone.
- **Cards can be given away.** Must do 10 asks, but nothing can enforce it.

## Out of scope

- A relay, unless decision 1 changes.
- Choosing the volume of each person, or pressing a button while speaking.
- The host silencing someone for everyone.
- Video, recording, typed chat, and voice with strangers.

## Decisions

Decided by the user on 2026-12-17: voice stays and gets a full version. `mission.md` now says so.

Also decided on 2026-12-17:

| # | Question | Decision |
|---|---|---|
| 1 | What about networks that do not allow a direct connection? | Stay without a relay, and say clearly when two people cannot connect. The known way out, Cloudflare's relay, needs a payment method on file, and no cap on its cost was found |
| 2 | Does a silenced person learn about it? | No. It would cause arguments, and it only changes the own device |
| 3 | Can the host turn voice off for a table? | No. Nobody has to join, and everyone can mute, silence or leave |
| 4 | Do people who have not joined see who is speaking? | No. Their device receives no sound to notice it from. They see who has joined |
| 5 | Where is the mute button on a small phone? | The corner button itself mutes once someone has joined, and "Who is talking" in the panel "Say" opens the rest. A second button did not fit, because the table becomes lower when a result is shown |

## Settled while building

- **Loudness** is read from the statistics that browsers keep for each connection. A device therefore knows about its own microphone only once it is connected with someone.
- **A silenced person** is not decoded at all, so there is no sign at their seat on that device either.
- **The corner button** says both what is so and what pressing does: "Mic on, Mute", "Muted, Unmute", or "Mic stopped, Try again".
- **Silence belongs to a name,** so it stays when the person comes back or changes seats.
