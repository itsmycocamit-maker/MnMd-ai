import type { SessionActor } from '../lib/session.js';

declare module 'hono' {
  interface ContextVariableMap {
    requestId: string;
    actor: SessionActor | null;
  }
}
