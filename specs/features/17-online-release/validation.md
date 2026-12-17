# Phase 17: Online release - validation

`npm run check` passes.

## Automatic

| What | How |
|---|---|
| Release build | It offers "Play with friends" and names exactly one server, which is ours and encrypted. A build without an address offers only the computer |
| Nothing online without asking | Starting the game and playing with the computer sends nothing to the server |
| What is stored | The page can be opened when creating and when joining, and leads back without losing what was entered. It fits, passes axe and works with the keyboard |
| The text is true | The periods and the number of tables in the text are the ones in the code. The server's database holds nothing that the text does not name |
| No half release | With a server that does not answer, the release script stops |

## Deliberate failures

| Change | Expected failure |
|---|---|
| Store the ready-made messages with the members | The text is true |
| Store the visitor's address | The text is true |
| Contact the server on the start screen | Nothing online without asking |
| Leave the address out of `.env.release` | Release build |

## By hand

1. A group who know 29 finish a match to 3 online, without asking for help.
2. One of them is on mobile data, and one locks the phone for a while.
3. After the release: the same from the normal address, starting with "Play with friends".
