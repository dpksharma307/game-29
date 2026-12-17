import type { Seat, Team } from '../engine/seats';

/** Where a seat is drawn. The player who is looking is always at the bottom. */
export type Position = 'bottom' | 'right' | 'top' | 'left';

/**
 * Where each player sees the seats (TABLE-3): themselves, the next seat
 * counter-clockwise, their partner, and the remaining seat.
 */
const PLACES: Readonly<Record<Seat, Readonly<Record<Seat, Position>>>> = {
  south: { south: 'bottom', east: 'right', north: 'top', west: 'left' },
  east: { east: 'bottom', north: 'right', west: 'top', south: 'left' },
  north: { north: 'bottom', west: 'right', south: 'top', east: 'left' },
  west: { west: 'bottom', south: 'right', east: 'top', north: 'left' },
};

const TEAMS: Readonly<Record<Team, readonly [Seat, Seat]>> = {
  'south-north': ['south', 'north'],
  'east-west': ['east', 'west'],
};

export const positionOf = (seat: Seat, you: Seat): Position => PLACES[you][seat];

/** All seats, starting with your own and going round counter-clockwise. */
export const seatsFrom = (you: Seat) => Object.keys(PLACES[you]) as [Seat, Seat, Seat, Seat];

export const membersOf = (team: Team) => TEAMS[team];

/** A player's own team, and then the other one. */
export const teamsFrom = (seat: Seat): readonly [own: Team, other: Team] =>
  TEAMS['south-north'].includes(seat)
    ? ['south-north', 'east-west']
    : ['east-west', 'south-north'];

/** The seat in an address such as `?seat=west`, or South. */
export function seatFromAddress(search: string): Seat {
  const name = new URLSearchParams(search).get('seat');
  return seatsFrom('south').find((seat) => seat === name) ?? 'south';
}
