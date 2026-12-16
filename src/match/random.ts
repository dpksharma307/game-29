/** Returns a random whole number from 0 up to, but not including, 2^32. */
export type RandomSource = () => number;

const RANGE = 2 ** 32;

/** The source used in real games. */
export const cryptoSource: RandomSource = () => {
  const [value] = crypto.getRandomValues(new Uint32Array(1));
  if (value === undefined) throw new Error('No random number was produced.');
  return value;
};

/** A whole number from 0 up to, but not including, `limit`, each equally likely. */
export function randomBelow(limit: number, random: RandomSource): number {
  // 2^32 rarely divides evenly by the limit. Values past the last whole multiple
  // would favor low numbers, so they are discarded.
  const usable = RANGE - (RANGE % limit);
  let value = random();
  while (value >= usable) value = random();
  return value % limit;
}
