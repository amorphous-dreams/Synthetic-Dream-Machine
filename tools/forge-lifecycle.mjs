// The host supplies the house's CAS, open-edge reading, and compose stop doors.
// A failed door propagates: in particular, never call stop after an unreadable count.
export async function stopIfIdle(forge, doors) {
  for (;;) {
    const state = await doors.read(forge);
    if (state.phase !== "running") return { decision: state.phase };
    if (await doors.openEdges(forge) !== 0) return { decision: "busy" };
    const claimed = await doors.cas(forge, state, { phase: "stopping", nonce: state.nonce });
    if (!claimed) continue;
    // An edge can land between the first count and the stopping claim.
    if (await doors.openEdges(forge) !== 0) {
      if (!await doors.cas(forge, claimed, { phase: "running", nonce: state.nonce })) {
        throw new Error("forge-state-conflict: could not release the stopping claim; inspect the forge state");
      }
      return { decision: "busy" };
    }
    await doors.stop(forge);
    if (!await doors.cas(forge, claimed, { phase: "stopped", nonce: state.nonce })) {
      throw new Error("forge-state-conflict: forge stopped but its state moved; inspect the forge state");
    }
    return { decision: "stopped" };
  }
}
