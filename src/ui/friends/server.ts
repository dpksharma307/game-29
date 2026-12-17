/**
 * Where the table server is. Published builds read it from .env.release. A build
 * without it offers only the computer.
 */
export const TABLE_SERVER: string | undefined = import.meta.env.DEV
  ? (import.meta.env.VITE_TABLE_SERVER ?? 'http://localhost:8787')
  : import.meta.env.VITE_TABLE_SERVER;
