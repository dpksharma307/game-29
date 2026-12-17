/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** The address of the table server, without a slash at the end. */
  readonly VITE_TABLE_SERVER?: string;
  /** "on" adds voice to online tables. */
  readonly VITE_VOICE?: string;
}
