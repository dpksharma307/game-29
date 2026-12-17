# Phase 19: Voice trial - validation

`npm run check` passes.

## Automatic

Browsers can pretend to have a microphone, and Chromium can do so in the tests. So the connections and the buttons can be tested, but not how it sounds. Only Chromium can, so Safari is tested by hand.

| What | How |
|---|---|
| Talking | Four players join one after the other. Each receives sound from the three others |
| Mute and leave | After "Mute", the others receive silence. After leaving, they receive nothing, and the microphone is released |
| Nothing without asking | Before "Talk" is pressed, the page asks for no microphone and opens no connection |
| Only this table | Messages from someone without a seat, or to or from someone who has not joined, go nowhere |
| Limits | Messages that are too long and nonsense are ignored. Far too many messages end the connection |
| Trouble | Refused permission, no microphone, networks that do not allow a connection, and a stopped microphone each show their sentence. The match goes on in each case |
| A gap | When the table is out of reach for a moment, the conversation comes back without asking for the microphone again |
| Sleep | A table that has slept still knows who is talking |
| The switch | With voice turned off on the server, nobody can join, and playing works |
| Nothing is stored | The database holds nothing about voice |
| The published game | Its build has no "Talk", and does not contain the code for it |
| Screens | Every screen with voice fits 360 × 640, passes axe and works with the keyboard |

## Deliberate failures

| Change | Expected failure |
|---|---|
| Keep the microphone open after leaving | Mute and leave |
| Ask for the microphone when the page opens | Nothing without asking |
| Pass messages on to people who have not joined | Only this table |
| Let an error in the voice code reach the table | Trouble |
| Mute only in words | Mute and leave |
| Keep the ID when someone joins again | Only this table |
| Try to connect only once and say nothing | Trouble |
| Forget who talks when the table sleeps | Sleep |
| Put voice into the published game | The published game |

## By hand: the trial itself

With friends, on their own phones, for at least one match to 3. At least one iPhone, one Android phone, and one phone on mobile data.

| Question | Good enough if |
|---|---|
| Does everyone hear everyone? | Yes, without anyone explaining how |
| Does it last? | 15 minutes without joining again, with the screens on |
| What happens after locking the phone or answering a call? | The game says so, and one press brings the voice back |
| Is there an echo? | Not with each person in a room of their own |
| Do the networks allow it? | Every pair connects, also with one phone on mobile data. If not, note which networks |
| Do people like it better than a group call? | Their answer decides what comes next |
