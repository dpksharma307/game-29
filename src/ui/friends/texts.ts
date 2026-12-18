import type { Settings } from '../../engine/settings';
import type { Trouble } from '../../match/online';
import type { SeatProblem, Talker, WatchProblem } from '../../match/protocol';
import type { LinkStatus, VoiceProblem } from '../../voice/voice';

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
    case 'removed':
      return 'The host has removed you from this table.';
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

/** Why someone does not watch (WATCH-1). */
export const watchProblemText = (problem: WatchProblem): string =>
  ({
    refused: 'The host has said no.',
    full: 'Four people are watching already.',
    'name-taken': 'This name is already used here. Please choose another one.',
    'name-unusable': 'Please enter a name of 1 to 12 characters.',
  })[problem];

export const voiceProblemText = (problem: VoiceProblem): string =>
  ({
    denied:
      'The browser does not allow the microphone. Allow it for this page in the settings of your browser, and try again.',
    'no-microphone': 'No microphone was found.',
    unsupported: 'This browser cannot use the microphone here.',
    failed: 'The microphone could not be started. Perhaps another app is using it.',
    stopped:
      'Your device has stopped the microphone, for example because of a call or because it was locked.',
    'switched-off': 'Talking is switched off at the moment. You can play on.',
    silent: 'Your browser does not play the sound of the others.',
  })[problem];

/** What another person at the table is doing, and whether the own device reaches theirs. */
export function talkerText(talker: Talker | undefined, link: LinkStatus | undefined): string {
  if (!talker) return 'not in the conversation';
  if (link === 'connecting') return 'connecting…';
  if (link === 'failed') return 'no connection. One of your networks may not allow it';
  return talker.muted ? 'muted' : 'microphone on';
}
