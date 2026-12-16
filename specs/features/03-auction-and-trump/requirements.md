# Phase 3: Auction and trump - requirements

Status: draft, 2026-12-16. Roadmap phase 3.

## Goal

From the first four cards to a bidder, a bid, a secret trump and eight cards in every hand. This phase also sets up how every later action works: ask what is legal, act, and get back a new state or a reason.

## Rules covered

| Rules | What this phase builds |
|---|---|
| BID-1 to BID-6 | The auction, from the first turn to a winner |
| TRUMP-1, TRUMP-2, TRUMP-4 | The bidder's one choice of trump, and a full hand of eight |
| MSG-5, MSG-6 | The reasons for refusing a bid that is too low or too high |
| DEAL-4 | The part left from phase 2: the second four cards come only after trump is chosen |

## Must do

1. `startDeal` opens the auction, with the player next to the dealer to speak.
2. `legalActions(state, seat)` lists everything that seat may do now. During the auction that is a pass and every legal bid. For the bidder choosing trump it is the four suits. For anyone whose turn it is not, it is empty.
3. `applyAction(state, seat, action)` accepts a bid, a pass or a choice of trump. It returns the new state and a list of events, or a refusal.
4. A refusal leaves the state unchanged and holds the message ID and the number the message needs, such as `MSG-5` with 19.
5. The wording of each message is built from its ID and number, and matches rules.md exactly.
6. Choosing trump deals the second four cards in the same action. Nothing else can deal them.
7. Events report each pass, each bid, who won the auction and at what bid, that trump was chosen, and that cards were dealt.

## Limits

- **No event names the trump suit or any card dealt.** Events will reach every player, so they hold only what everyone may know. The suit itself is only in the full state.
- State is never changed in place.
- `legalActions` and `applyAction` must agree: every listed action is accepted, and every other one is refused or is an error.

## Out of scope

- Playing cards, and everything after the second deal (phase 4).
- The target, which starts equal to the bid (phase 5).
- Each seat's limited view, including `TRUMP-3` (phase 6).
- Bidding controls on the screen (phase 7) and sensible bids by bots (phase 8).

## Choices made

| Choice | Reason |
|---|---|
| When the first three players pass, the auction ends at once with the dealer as bidder at the minimum. The dealer gets no turn and cannot bid higher | This is how BID-5 reads |
| Acting out of turn, choosing trump during the auction, or bidding a number that is not whole is an error in the program, not a refusal | rules.md has no message for these, and the interface will offer only legal actions. Same approach as a bad deck in phase 2 |
| The engine returns message IDs and values. The wording lives in `src/ui` | The wording is presentation, and other languages are planned for later |
