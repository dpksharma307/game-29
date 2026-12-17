import type { GameEvent } from './actions';
import { teamOf, type Team } from './seats';
import type { Settings } from './settings';
import type { Finished, MatchState, Playing, Stakes } from './state';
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

/** What the bidding team gains or loses (SCORE-3, DOUBLE-4). */
export function dealWorth(points: number, target: number, bid: number, stakes: Stakes): number {
  if (points >= target) return stakes;
  // SCORE-5 counts only without a double (DOUBLE-5).
  if (stakes === 1 && points * 2 < bid) return -2;
  return -stakes;
}

/** Scores a deal after its eighth trick. */
export function finishDeal(
  stage: Playing,
  gamePoints: GamePoints,
  settings: Settings,
): { stage: Finished; gamePoints: GamePoints; events: GameEvent[] } {
  const { bidder, bid, stakes, target, trump, trumpRevealed, pairDeclaredBy, tricks } = stage;
  const contract = { bidder, bid, stakes, target, trump, trumpRevealed, pairDeclaredBy, tricks };
  if (!trumpRevealed) {
    return {
      stage: { name: 'finished', ...contract, outcome: 'cancelled', gamePoints: 0 }, // SCORE-2
      gamePoints,
      events: [{ type: 'deal-cancelled' }],
    };
  }

  const team = teamOf(bidder);
  const points = pointsTaken(tricks, settings)[team];
  const worth = dealWorth(points, target, bid, stakes);
  const made = worth > 0;
  // SCORE-6, DOUBLE-6
  const { matchLength } = settings;
  const updated = {
    ...gamePoints,
    [team]: Math.min(Math.max(gamePoints[team] + worth, -matchLength), matchLength),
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
