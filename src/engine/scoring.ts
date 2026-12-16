import type { GameEvent } from './actions';
import { teamOf, type Team } from './seats';
import type { Settings } from './settings';
import type { Finished, MatchState, Playing } from './state';
import { pointsTaken } from './tricks';

type GamePoints = MatchState['gamePoints'];

const MATCH_POINTS = 6;

/** The team that has won the match, or null while it goes on (MATCH-2, MATCH-3). */
export function matchWinner(gamePoints: GamePoints): Team | null {
  const [a, b] = ['south-north', 'east-west'] as const;
  if (gamePoints[a] >= MATCH_POINTS || gamePoints[b] <= -MATCH_POINTS) return a;
  if (gamePoints[b] >= MATCH_POINTS || gamePoints[a] <= -MATCH_POINTS) return b;
  return null;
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
      stage: { name: 'finished', ...contract, outcome: 'cancelled' }, // SCORE-2
      gamePoints,
      events: [{ type: 'deal-cancelled' }],
    };
  }

  const team = teamOf(bidder);
  const points = pointsTaken(tricks, settings)[team];
  const made = points >= target; // SCORE-3
  const updated = { ...gamePoints, [team]: gamePoints[team] + (made ? 1 : -1) };
  const events: GameEvent[] = [{ type: 'deal-scored', team, made, points, target }];
  const winner = matchWinner(updated);
  if (winner) events.push({ type: 'match-won', team: winner });
  return {
    stage: { name: 'finished', ...contract, outcome: made ? 'made' : 'failed' },
    gamePoints: updated,
    events,
  };
}
