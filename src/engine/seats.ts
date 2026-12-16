/** The four places at the table, counter-clockwise. The human always sits South (TABLE-1). */
export const SEATS = ['south', 'east', 'north', 'west'] as const;
export type Seat = (typeof SEATS)[number];

export type Team = 'south-north' | 'east-west';

export type Direction = 'counter-clockwise' | 'clockwise';

/** TABLE-1 */
export const teamOf = (seat: Seat): Team =>
  seat === 'south' || seat === 'north' ? 'south-north' : 'east-west';

const COUNTER_CLOCKWISE: Readonly<Record<Seat, Seat>> = {
  south: 'east',
  east: 'north',
  north: 'west',
  west: 'south',
};

const CLOCKWISE: Readonly<Record<Seat, Seat>> = {
  south: 'west',
  west: 'north',
  north: 'east',
  east: 'south',
};

/** TABLE-2 */
export const nextSeat = (seat: Seat, direction: Direction) =>
  (direction === 'clockwise' ? CLOCKWISE : COUNTER_CLOCKWISE)[seat];
