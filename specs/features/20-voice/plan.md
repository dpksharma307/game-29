# Phase 20: Voice - plan

Each group ends with its tests passing and a commit.

1. **Layout first.** Try the mute button, the sign for speaking and the message about the microphone together on 360 × 640: in the waiting room, the auction, a trick, and the result with long names. Settle decision 5.
2. **Voice.** In `src/voice/`: notice who is speaking, including oneself, silence one person, and tell apart a conversation that was left from one that was switched off.
3. **Interface.** Mute with one press, the signs at the seats, silencing in the panel, joining and leaving as short messages, and the message when the microphone is gone.
4. **Published build.** Remove `VITE_VOICE`, so that every build with a table server has voice. The switch on the server remains. Update the text in "What is stored?".
5. **Specs.** `tech-stack.md` and the changelog. Tick nothing yet.
6. **Preview.** Only when the user says so. The server changes only if group 3 needs it. The user plays a match with friends, by the list in validation.md.
7. **Release.** Only when the user says so. Afterwards try voice on the real site, and an older page that is still open.

If the trial's open questions have bad answers, stop after group 1 and ask.
