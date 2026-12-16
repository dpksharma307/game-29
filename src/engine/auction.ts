import type { Action, GameEvent, Refusal } from './actions';
import { nextSeat, type Seat } from './seats';
import { maximumBid, type Settings } from './settings';
import type { Auction, Bid, ChoosingTrump } from './state';

/** BID-1 */
export const openAuction = (dealer: Seat, settings: Settings): Auction => ({
  name: 'auction',
  turn: nextSeat(dealer, settings.direction),
  passed: [],
  highest: null,
});

/** BID-2 */
const lowestBid = (auction: Auction, settings: Settings) =>
  auction.highest ? auction.highest.bid + 1 : settings.minimumBid;

export function legalAuctionActions(auction: Auction, settings: Settings): Action[] {
  const actions: Action[] = [{ type: 'pass' }];
  for (let bid = lowestBid(auction, settings); bid <= maximumBid(settings); bid++) {
    actions.push({ type: 'bid', bid });
  }
  return actions;
}

interface AuctionStep {
  readonly stage: Auction | ChoosingTrump;
  readonly events: readonly GameEvent[];
}

/** Takes a bid from the player whose turn it is. */
export function placeBid(
  auction: Auction,
  bid: number,
  settings: Settings,
): AuctionStep | { readonly refusal: Refusal } {
  if (!Number.isInteger(bid)) throw new Error(`A bid must be a whole number, not ${String(bid)}.`);
  const lowest = lowestBid(auction, settings);
  if (bid < lowest) return { refusal: { id: 'MSG-5', lowestBid: lowest } };
  const highest = maximumBid(settings);
  if (bid > highest) return { refusal: { id: 'MSG-6', highestBid: highest } };

  const made: Bid = { seat: auction.turn, bid };
  const event: GameEvent = { type: 'bid', ...made };
  if (bid === highest) return won(made, event);
  return { stage: giveTurn({ ...auction, highest: made }, settings), events: [event] };
}

/** Takes a pass from the player whose turn it is. */
export function pass(auction: Auction, dealer: Seat, settings: Settings): AuctionStep {
  const passed = [...auction.passed, auction.turn];
  const event: GameEvent = { type: 'passed', seat: auction.turn };
  if (passed.length === 3) {
    // With no bid, the three were the players before the dealer (BID-5).
    return won(auction.highest ?? { seat: dealer, bid: settings.minimumBid }, event);
  }
  return { stage: giveTurn({ ...auction, passed }, settings), events: [event] };
}

/** BID-6 */
const won = ({ seat, bid }: Bid, lastEvent: GameEvent): AuctionStep => ({
  stage: { name: 'choosing-trump', bidder: seat, bid },
  events: [lastEvent, { type: 'auction-won', seat, bid }],
});

/** Moves on to the next player who has not passed (BID-1, BID-3). */
function giveTurn(auction: Auction, settings: Settings): Auction {
  let turn = auction.turn;
  do turn = nextSeat(turn, settings.direction);
  while (auction.passed.includes(turn));
  return { ...auction, turn };
}
