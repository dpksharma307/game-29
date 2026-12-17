import type { Settings } from '../../engine/settings';
import type { Trouble } from '../../match/online';
import type { SeatProblem } from '../../match/protocol';

/** When the free plan of the server starts anew, in the player's own time. */
function nextDayOfServer(now = new Date()): string {
  const midnight = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1));
  return midnight.toLocaleTimeString('en', { hour: 'numeric', minute: '2-digit' });
}

export function troubleText(trouble: Trouble): string {
  switch (trouble) {
    case 'unreachable':
      return 'The server for online tables cannot be reached. Please check your internet connection.';
    case 'limit':
      return `Online play has reached its limit for today. It works again after ${nextDayOfServer()}.`;
    case 'busy':
      return 'There were too many tries at once. Please wait a minute.';
    case 'gone':
      return 'This table no longer exists.';
    case 'started':
      return 'This match has already started, so nobody else can join.';
    case 'replaced':
      return 'You have opened this table in another window, so this one has stopped.';
  }
}

export const problemText = (problem: SeatProblem): string =>
  ({
    'seat-taken': 'Someone was faster. Please choose another seat.',
    'name-taken': 'This name is already used here. Please choose another one.',
    'name-unusable': 'Please enter a name of 1 to 12 characters.',
  })[problem];

/** The house rules in one line. */
export const settingsText = ({
  matchLength,
  turnTime,
  minimumBid,
  direction,
  lastTrickPoint,
  doubling,
}: Settings) =>
  [
    `First to ${String(matchLength)}`,
    `minimum bid ${String(minimumBid)}`,
    direction,
    `last-trick point ${lastTrickPoint ? 'on' : 'off'}`,
    `doubling ${doubling ? 'on' : 'off'}`,
    `${String(turnTime)} s a turn`,
  ].join(', ');
