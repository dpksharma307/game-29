# Phase 19: Voice trial - plan

Each group ends with its tests passing and a commit.

1. **Cloudflare first.** See whether a relay key can be made without a payment card. If not, stop and ask. Keep the key as a secret of the server.
2. **Smallest possible try.** A page with nothing but "Talk", for two phones on different networks, one of them an iPhone. It shows early whether the idea works at all. **If it does not, stop here and report.**
3. **Server.**
   - Who has joined and who is muted, as part of what everyone sees of the table. It is not stored.
   - Passing on connection messages between two joined players. They are longer than the messages so far, so they get a limit of their own.
   - Relay keys for people with a seat, with limits, and the switch that turns everything off.
4. **Browser.** One connection for each pair of joined players, with clear rules for who calls whom. Connecting again after a change of network. The microphone is released on leaving. This lives in a folder of its own, apart from the game.
5. **Interface.** "Talk", "Mute" and "Leave the conversation", who is there, the problems in words, and the text in "What is stored?".
6. **Trial.** Server, then preview, both only when the user says so. The user plays a match with friends, and we look at what was used.
7. **Decide.** Write down what worked and what did not. Then keep, extend or drop it.

A build shows "Talk" only with a setting of its own, which the preview has and the published game does not.
