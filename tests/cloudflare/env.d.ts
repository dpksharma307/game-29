import type { Env as ServerEnv } from '../../src/server/worker';

declare global {
  // The types of `env` and `exports` in the tests come from here.
  namespace Cloudflare {
    // eslint-disable-next-line @typescript-eslint/no-empty-object-type
    interface Env extends ServerEnv {}
    interface GlobalProps {
      mainModule: typeof import('../../src/server/worker');
    }
  }
}
