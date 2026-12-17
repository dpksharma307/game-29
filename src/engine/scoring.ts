import type { GameEvent } from './actions';
import { teamOf, type Team } from './seats';
import type { Settings } from './settings';
import type { Finished, MatchState, Playing } from './state';
import { pointsTaken } from './tricks';

type GamePoints = MatchState['gamePoints'];

/** The team that has won the match, or null while it goes on (MATCH-2, MATCH-3). */
export function matchWinner({
  gamePoints,
  settings: { matchLength },
}: Pick<MatchState, 'gamePoints' | 'settings'>): Team | null {
  const [a, b] = ['south-north', 'east-west'] as const;
  if (gamePoints[a] >= matchLength || gamePoints[b] <= -matchLength) return a;
  if (gamePoints[b] >= matchLength || gamePoints[a] <= -matchLength) return b;
  return null;
}

/** What a deal is worth to the bidding team (SCORE-3, SCORE-5). */
export function dealWorth(points: number, target: number, bid: number): 1 | -1 | -2 {
  if (points >= target) return 1;
  return points * 2 < bid ? -2 : -1;
}

/** Scores a deal after its eighth trick. */
export function finishDeal(
  stage: Playing,
  gamePoints: GamePoints,
  settings: Settings,
): { stage: Finished; gamePoints: GamePoints; events: GameEvent[] } {
  const { bidder, bid, target, trump, trumpRevealed, pairDeclaredBy, tricks } = stage;
  const contract = { bidder, bid, target, trump, trumpRevealed, pairDeclaredBy, tricks };
  if (!trumpRevealed) {
    return {
      stage: { name: 'finished', ...contract, outcome: 'cancelled', gamePoints: 0 }, // SCORE-2
      gamePoints,
      events: [{ type: 'deal-cancelled' }],
    };
  }

  const team = teamOf(bidder);
  const points = pointsTaken(tricks, settings)[team];
  const worth = dealWorth(points, target, bid);
  const made = worth > 0;
  // SCORE-6
  const updated = {
    ...gamePoints,
    [team]: Math.max(gamePoints[team] + worth, -settings.matchLength),
  };
  const events: GameEvent[] = [
    { type: 'deal-scored', team, made, points, target, gamePoints: worth },
  ];
  const winner = matchWinner({ gamePoints: updated, settings });
  if (winner) events.push({ type: 'match-won', team: winner });
  return {
    stage: { name: 'finished', ...contract, outcome: made ? 'made' : 'failed', gamePoints: worth },
    gamePoints: updated,
    events,
  };
}
