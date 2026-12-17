/**
 * Where the table server is. The published game has none until phase 17, and then
 * offers only the computer. Preview builds set the variable.
 */
export const TABLE_SERVER: string | undefined = import.meta.env.DEV
  ? (import.meta.env.VITE_TABLE_SERVER ?? 'http://localhost:8787')
  : import.meta.env.VITE_TABLE_SERVER;
