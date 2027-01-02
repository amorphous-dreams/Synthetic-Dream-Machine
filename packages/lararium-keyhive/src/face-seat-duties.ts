import { seatDutiesAskRefusal } from "@lararium/mesh/seat-duties";
import type { IslandMsg_Manifest, JoinedFaceAuth } from "@lararium/mesh/island-protocol";
import type { VerbReactor } from "@lararium/tw5";
import type { faceAsks } from "./face-ask.js";
import type { FleetSeatFacts } from "./fleet-seat-duties.js";

type Face = NonNullable<IslandMsg_Manifest["daemonAuth"]> | JoinedFaceAuth;

/** Admit a signed fleet ask under the face that answers it. */
export function faceSeatDuties(asks: ReturnType<typeof faceAsks>, run: (face: Face, facts: FleetSeatFacts) => Promise<object>): VerbReactor {
  return asks.forAFace("seat-duties", async (args, context) => {
    const face = asks.askerOf(context);
    const refusal = seatDutiesAskRefusal({ requestId: context.invocation.requestId, facts: args["facts"], ask: args["ask"], vesselVerifyingKey: face.atom!.key });
    if (refusal) throw new Error(`[daemon] seat-duties: ${refusal}`);
    if (!face.deviceEdge || !face.personaGroupId) throw new Error("[daemon] seat-duties: the asking face carries no device edge or group.");
    const facts = args["facts"] as FleetSeatFacts | undefined;
    if (!facts || typeof facts !== "object" || typeof facts.fleetRoot !== "string" || !Array.isArray(facts.acts) || !Array.isArray(facts.rolled)) {
      throw new Error("[daemon] seat-duties: no facts in args — carry {fleetRoot, acts, rolled}.");
    }
    return { verb: "seat-duties", ran: true, ...await run(face, facts) };
  });
}
