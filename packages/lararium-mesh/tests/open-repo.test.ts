import { describe, expect, it } from "vitest";
import type { DocumentId, PeerId } from "@automerge/automerge-repo";
import { openRepo, shareWithEveryPeer } from "../src/automerge-repo.js";
import { shareConfigOf } from "../src/federation-gate.js";

const peer = "a-peer" as PeerId;

describe("openRepo", () => {
  it("seats the opener's share rule on both hooks, and each Repo keeps its own", async () => {
    const closed = openRepo({ share: shareConfigOf(async () => false), signer: null });
    const open = openRepo({ share: shareWithEveryPeer, signer: null });
    const beside = openRepo({ share: shareWithEveryPeer, signer: null });
    const id = open.create({}).documentId as DocumentId;
    expect([await closed.shareConfig.announce(peer, id), await closed.shareConfig.access(peer, id)]).toEqual([false, false]);
    open.sharePolicy = async () => false;   // the engine writes into the config it holds
    expect([await beside.shareConfig.announce(peer, id), await beside.shareConfig.access(peer, id)]).toEqual([true, true]);
    await Promise.all([closed, open, beside].map((repo) => repo.shutdown()));
  });

  it("refuses an opening that names no share rule or no signer, at the typecheck", () => {
    // @ts-expect-error the share rule carries no default
    void (() => openRepo({ signer: null }));
    // @ts-expect-error the signer is named even while the engine needs none
    void (() => openRepo({ share: shareWithEveryPeer }));
  });
});
