/** How many characters a name may have, as people count them. */
export const NAME_LENGTH = 12;

/** Some characters are built from many parts. Nobody needs more than this for twelve of them. */
const MOST_PARTS = 60;

/** What the game itself calls the players. */
const RESERVED = ['you', 'bot', 'south', 'east', 'north', 'west'];

const characters = new Intl.Segmenter('en', { granularity: 'grapheme' });

/**
 * Tidies a name that someone typed, or returns null if it cannot be used. Invisible
 * characters are removed, except the two that join letters and emoji.
 */
export function usableName(text: string): string | null {
  if (text.length > 10 * MOST_PARTS) return null;
  const name = text
    .normalize('NFC')
    .replace(/\s+/gu, ' ')
    .replace(/(?![‌‍])[\p{C}\p{Zl}\p{Zp}]/gu, '')
    .trim();
  const visible = name.replace(/\p{Default_Ignorable_Code_Point}/gu, '');
  if (!/[\p{L}\p{N}\p{P}\p{S}]/u.test(visible)) return null;
  if (name.length > MOST_PARTS || [...characters.segment(name)].length > NAME_LENGTH) return null;
  return name;
}

/** Equal for names that look the same, such as "Asha" and "ASHA". */
const essence = (name: string) =>
  name
    .normalize('NFKC')
    .replace(/\p{Default_Ignorable_Code_Point}|\s/gu, '')
    .toLowerCase();

/** Whether a name could be mistaken for one of the others, or for a seat. */
export const isNameTaken = (name: string, others: readonly string[]): boolean =>
  [...RESERVED, ...others.map(essence)].includes(essence(name));
