/** The words `hive-acts.mjs` answers, typed for the suites that press it. */
import type { HiveBackend } from "../src/hive-backend.js";

interface VesselActs {
  card(): Promise<string>;
  meet(card: string): Promise<unknown>;
  circle(id: string): Promise<void>;
  hear(events: readonly string[]): Promise<unknown>;
  events(who: string): Promise<string[]>;
  seat(on: string, who: string, power: string): Promise<void>;
  create(): Promise<{ readonly url: string; readonly store: string }>;
  carry(store: string): Promise<unknown>;
  begin(url: string): Promise<void>;
  write(url: string, from: number, count: number, size: number): Promise<unknown>;
  rewrite(url: string, times: number, size: number): Promise<string>;
  text(url: string, heads: string): Promise<string>;
  read(url: string): Promise<number>;
  until(url: string, count: number): Promise<number>;
  faults(): Promise<string[]>;
  weight(store: string): Promise<unknown>;
}
interface Channel { send(bytes: Uint8Array): void; hear(frame: (bytes: Uint8Array) => void): void; closed(then: () => void): void; close(): void }
export function standVessel(seed: number, rest: unknown, weigh?: (store: string) => Promise<unknown>): Promise<{
  readonly id: string; readonly backend: HiveBackend; readonly acts: VesselActs; wired(channel: Channel, called: string | null): void;
}>;
