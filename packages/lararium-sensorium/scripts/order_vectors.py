"""order_vectors — evidence-preserving adapters from sensorium ground to ordered vectors."""
from __future__ import annotations

import os
import numpy as np


def source_ordered_vectors(sensorium: str, *, require_one_source: bool = False):
    """Read vectors in declared source/chunk order, never inventing cross-source history."""
    try:
        from mempalace.palace import get_collection
        col = get_collection(os.path.join(sensorium, "content"), _skip_identity_check=True)
        got = col.get(include=["embeddings", "metadatas"])
    except Exception as exc:  # noqa: BLE001 — a read adapter names its unavailable ground
        return [], [], f"bands-skipped: content readback ({type(exc).__name__})"
    entries = []
    for cid, embedding, meta in zip(got.get("ids", []), got.get("embeddings", []), got.get("metadatas", [])):
        if embedding is None:
            continue
        meta = meta or {}
        entries.append((meta.get("source_file", ""), meta.get("chunk_index", 1 << 30), cid,
                     np.asarray(embedding, dtype=float)))
    if len(entries) < 2:
        return [], [], f"bands-skipped: too few vectors ({len(entries)})"
    sources = {entry[0] for entry in entries}
    if require_one_source and len(sources) != 1:
        return [], [], ("bands-skipped: observed sequence spans "
                        f"{len(sources)} causal islands")
    entries.sort(key=lambda entry: (entry[0], entry[1] if entry[1] is not None else 1 << 30, entry[2]))
    return [entry[2] for entry in entries], np.vstack([entry[3] for entry in entries]), f"source-order: {len(entries)} vectors"
