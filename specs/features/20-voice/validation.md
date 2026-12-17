# Phase 20: Voice - validation

`npm run check` passes. All tests of the trial still pass, except the one that voice is missing from the published game.

## Automatic

The connections are real, and the microphone is pretended. Only Chromium can do that, so Safari is tested by hand.

| What | How |
|---|---|
| Mute with one press | From the card table and the waiting room, the others receive silence after one press, and sound after another |
| Who is speaking | The sign appears at the right seat while sound arrives, and goes away after a mute. It appears for oneself too. Four players never see it at a wrong seat, from any of the four seats |
| Silencing | The silenced person cannot be heard on this device and can be heard on the two others. Nothing about it is sent. It outlasts that person's leaving and returning |
| A stopped microphone | The table says so without opening the panel. One press brings it back. If the device returns it, the message goes |
| Joining and leaving | Each is shown and announced once. Muting and speaking are not announced |
| Switched off | The conversation ends with a sentence, the microphone is released, and the match goes on |
| The published game | It has "Talk" at online tables. It asks for no microphone and opens no connection before someone wants it. A match against the computer has none of it |
| An older page | The published game from phase 18 plays a deal at a table where others talk |
| Nothing is stored | Neither the database nor the device holds anything about voice |
| Screens | Every screen fits 360 × 640 with long names, everyone talking and one message shown, passes axe, has nothing that overlaps, and works with the keyboard |

## Deliberate failures

| Change | Expected failure |
|---|---|
| Show the sign at the seat opposite | Who is speaking |
| Leave the sign on after a mute | Who is speaking |
| Silence everyone instead of one person | Silencing |
| Tell the others about silencing | Silencing |
| Forget the silence when the person returns | Silencing |
| Show the stopped microphone only in the panel | A stopped microphone |
| Announce muting | Joining and leaving |
| End a switched-off conversation without a word | Switched off |
| Keep the microphone open after it was switched off | Switched off |
| Ask for the microphone when the table opens | The published game |

## By hand

With friends, on their own phones, for a whole match. At least one iPhone, one Android phone, and one phone on mobile data.

| Question | Good enough if |
|---|---|
| Does voice last through the match? | Yes, or one press brings it back |
| iPhone: lock it, switch apps, take a call | The table says what happened each time |
| Does the sign match who speaks? | Yes, and it does not distract from the cards |
| Can everyone find mute? | Without being told where it is |
| Headphones, with and without a cable, plugged in during a match | The voice goes on, or one press brings it back |
| VoiceOver or TalkBack during one deal | The game's own announcements can still be understood |
