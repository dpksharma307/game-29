# Phase 10: Polish - validation

`npm run check` passes.

## Automatic

| What | How |
|---|---|
| Touch | The phone match is played with taps |
| Keyboard | A whole match is played with Tab and Enter only |
| Focus | After every action in that match, focus is inside the controls |
| Overlap and overflow | Checked after every action of a phone match with the most bids possible |
| Announcements | Every event of a deal appears once, in words, without suit symbols |
| Contrast and names | axe finds no WCAG A or AA problem on the start screen, auction, play, result and both panels |
| Motion | Cards are animated, and not when reduced motion is set |
| Browsers | WebKit plays a deal, reloads and goes on. Firefox does the same with `npm run test:firefox` |

## Deliberate failures

| Change | Expected failure |
|---|---|
| Do not move focus after an action | Keyboard |
| Show only the last event to screen readers | Announcements |
| Lighter text on the table | Contrast |
| Make North's seat as wide as the table | Overlap |

## Not checked yet

On 2026-12-16 the Firefox test could not run: macOS refused to let the agent's programs create Firefox's data folder. Run `npm run test:firefox` from a normal terminal.

## By hand

1. Play a deal on your phone's browser.
2. Turn on VoiceOver (Cmd+F5) and play a trick with eyes closed. No automatic test replaces this.
