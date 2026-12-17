# Phase 14: Table server - plan

1. **Shared pacing.** Split the pacing of a match (bots, pauses, what each screen gets) from the solo session, so that it works for any number of people. The solo game uses it too and stays the same.
2. **PAIR-9.** Add the rule, the equal wait and its tests, still without a server.
3. **Messages.** Define what players and server send each other, and check everything that arrives. Both sides share the definition.
4. **Server.** One Cloudflare Durable Object for each table: create, connect, play, store, wake up and delete. Add `src/server` to the folder limits: it may import `match`, `bots` and `engine`, and nothing may import it.
5. **Test players.** Programs that play whole matches through real connections to a server on this computer.
6. **Measure.** Put it on Cloudflare, play whole matches, and write the real use into tech-stack.md.

Commit after each group. Groups 1 to 5 need no Cloudflare account.

## New development tools

None of them is shipped to players. The versions are the newest on 2026-12-17.

| Tool | Version | Purpose |
|---|---|---|
| Wrangler | 4.175.0 | Runs the server on this computer, and publishes it |
| `@cloudflare/vitest-plugin` | 1.12.1 | Tests inside Cloudflare's own runtime. It supports our Vitest 5 |
| `@cloudflare/workers-types` | 5.20261216.1 | Types |

## What the user does, only for group 6

1. Create a free Cloudflare account at cloudflare.com, without adding a payment method.
2. Run `npx wrangler login` and approve it in the browser.
3. Approve the first upload. The server then has a public address.
