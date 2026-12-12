/**
 * process-hold — keep a stayed-down process's loop open with no timer.
 *
 * A fallen vessel that stays down holds its process up so the supervisor never raises it again. A ref'ed MessagePort
 * with a listener keeps the event loop open until someone closes it; no tick fires and no clock takes part. `release`
 * closes the port and lets the loop drain.
 */
import { MessageChannel } from "node:worker_threads";

export interface ProcessHold { release(): void; }

export function holdProcessOpen(): ProcessHold {
  const { port1, port2 } = new MessageChannel();
  port1.on("message", () => { /* nothing ever posts; the listener alone refs the port */ });
  return { release: () => { port1.close(); port2.close(); } };
}
