/**
 * gate-peer — a peer vessel at a live gate: its own place hive, one Repo over it, and the dial the house's vessels use
 * (`GateDial`). One dial per peer.
 */
import { randomBytes } from "node:crypto";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { standVesselHives, type VesselHives } from "@lararium/keyhive/vessel-hives";
import { hearthPinIndex } from "@lararium/mesh/admit-gate-pin";
import { openRepo, type AutomergeUrl, type Repo } from "@lararium/mesh/automerge-repo";
import type { LarDoc } from "@lararium/mesh/base-doc";
import type { GateBundlePin } from "@lararium/mesh/gate-bundle-door";
import { GateDial } from "@lararium/mesh/gate-dial";
import { wireKey } from "@lararium/mesh/proven-wire";
import type { CrossingFace } from "../../probes/crossing-synthetic-world.js";
import { openHiveFiles } from "../../src/hive-files.js";
import { nodeDialSocket } from "../../src/node-dial-socket.js";

export class GatePeer {
  /** How many of this peer's linked sessions ended. */
  ended = 0;
  /** Whether the gate seated this peer: a line that never opened refuses nothing. */
  met = false;
  readonly #linked: Promise<void>;
  private constructor(readonly repo: Repo, private readonly dial: GateDial, private readonly drop: () => Promise<void>, once: boolean) {
    let seated!: () => void, up = false;
    this.#linked = new Promise<void>((resolve) => { seated = resolve; });
    dial.onState((state) => {
      if (state.state === "connected") { up = true; this.met = true; seated(); return; }
      if (up && state.state !== "connecting") { up = false; this.ended += 1; if (once) void dial.disconnect(); }
    });
    dial.connect();
  }

  /** Stand a peer wearing `face` and dial the gate at `url`. `once` leaves a fallen link down. */
  static async stand(url: string, pin: GateBundlePin, face: CrossingFace, audience: string, opts: { once?: boolean } = {}): Promise<GatePeer> {
    const dir = mkdtempSync(join(tmpdir(), "gate-peer-"));
    const seed = Uint8Array.from(randomBytes(32));
    const hives: VesselHives = await standVesselHives({ seed: async () => Uint8Array.from(seed), rests: await openHiveFiles(join(dir, "place")) },
      (where, error) => { console.warn(`[gate-peer] ${where}: ${String(error)}`); });
    const pins = hearthPinIndex();
    pins.put("hearth", pin);
    const repo = openRepo({ backend: hives.backend });
    const dial = new GateDial({
      url, pins, hearth: "hearth", nexus: pin.nexus, audience, dialSocket: () => nodeDialSocket(url),
      presentation: { certificate: face.certificate, signer: face.signer, arm: face.arm, history: face.history },
      key: wireKey(seed), backend: hives.place.backend,
    });
    const drop = async (): Promise<void> => { await hives.close(); rmSync(dir, { recursive: true, force: true }); };
    return new GatePeer(repo, dial, drop, opts.once === true);
  }

  /** Whether the gate seats this peer within `ms`. */
  seated(ms: number): Promise<boolean> {
    return Promise.race([this.#linked.then(() => true), new Promise<boolean>((r) => setTimeout(() => r(false), ms))]);
  }

  /** Ask once for `url` over the seated link; false where no bytes arrived before `signal` or the far end holds none. */
  async reads(url: string, signal?: AbortSignal): Promise<boolean> {
    if (signal?.aborted) return false;   // a signal that already fired speaks to no late listener
    const gone = new Promise<void>((resolve) => { signal?.addEventListener("abort", () => resolve(), { once: true }); });
    await Promise.race([this.#linked, gone]);
    if (signal?.aborted) return false;
    try { const h = await this.repo.find<LarDoc>(url as AutomergeUrl, signal ? { signal } : {}); return h.isReady() && Boolean(h.doc()); } catch { return false; }
  }

  /** Ask for all of `urls` at once: the first whose bytes arrive, or null once each was answered none. */
  async firstOf(urls: readonly string[], until?: AbortSignal): Promise<string | null> {
    const done = new AbortController();
    const heard = until ? AbortSignal.any([until, done.signal]) : done.signal;
    try { return await Promise.any(urls.map(async (url) => { if (await this.reads(url, heard)) return url; throw new Error("answered none"); })); }
    catch { return null; }
    finally { done.abort(); }
  }

  /** Hold one query open until the document's bytes arrive, however late; throw where none arrive within `ms`. */
  async readsAtLast(url: string, ms = 45_000): Promise<void> {
    let timer: ReturnType<typeof setTimeout>, drop = (): void => {};
    try {
      await new Promise<void>((resolve, reject) => {
        timer = setTimeout(() => reject(new Error(`[gate-peer] ${url} never answered this peer within ${ms}ms`)), ms);
        const query = this.repo.query<LarDoc>(url as AutomergeUrl);
        const read = (): void => { const state = query.state(); if (state.status === "ready" && state.handle.doc()) resolve(); };
        drop = query.subscribe(read); read();
      });
    } finally { clearTimeout(timer!); drop(); }
  }

  async leave(): Promise<void> { await this.dial.disconnect(); await this.repo.shutdown().catch(() => {}); await this.drop(); }
}
