/** MCP frame details kept apart from Iris's transport-independent state machine. */
export const MODERN_VERSION = "2026-07-28";
export const SUBSCRIPTION_KEY = "io.modelcontextprotocol/subscriptionId";
export const VERSION_KEY = "io.modelcontextprotocol/protocolVersion";
export const INFO_KEY = "io.modelcontextprotocol/clientInfo";
export const CAPS_KEY = "io.modelcontextprotocol/clientCapabilities";
export const SERVER_INFO_KEY = "io.modelcontextprotocol/serverInfo";
export type FrameObject = Record<string, unknown>;
export const frameObject = (x: unknown): x is FrameObject => typeof x === "object" && x !== null && !Array.isArray(x);
export const modernMeta = (params: unknown): FrameObject => {
  const meta = frameObject(params) && frameObject(params["_meta"]) ? params["_meta"] : {};
  return { [VERSION_KEY]: MODERN_VERSION, [INFO_KEY]: { name: "iris", version: "0" }, [CAPS_KEY]: {}, ...meta };
};
export const cacheResult = (result: FrameObject): FrameObject => ({ resultType: "complete", ttlMs: 0, cacheScope: "private", ...result });
export const completeResult = (result: FrameObject): FrameObject => ({ resultType: "complete", ...result });
export const discoveryResult = (result: FrameObject = {}): FrameObject => {
  const caps = frameObject(result["capabilities"]) ? result["capabilities"] : {};
  return cacheResult({ supportedVersions: [MODERN_VERSION], ...result, capabilities: { ...caps, tools: { ...(frameObject(caps["tools"]) ? caps["tools"] : {}), listChanged: true } }, _meta: result["_meta"] ?? { [SERVER_INFO_KEY]: { name: "iris", version: "0" } } });
};

/** The handshake road: the params a child reads at `initialize`, and the answer Iris gives a seat that opens with one. */
export const legacyParams = (params: unknown): FrameObject => {
  const meta = modernMeta(params);
  return { protocolVersion: "2025-06-18", clientInfo: meta[INFO_KEY], capabilities: meta[CAPS_KEY] };
};
export const legacyAnswer = (result: FrameObject | null, params: unknown): FrameObject => {
  const base = result ?? {
    protocolVersion: frameObject(params) && typeof params["protocolVersion"] === "string" ? params["protocolVersion"] : "2025-06-18",
    capabilities: {}, serverInfo: { name: "iris", version: "0" },
  };
  const caps = frameObject(base["capabilities"]) ? base["capabilities"] : {};
  return { ...base, capabilities: { ...caps, tools: { ...(frameObject(caps["tools"]) ? caps["tools"] : {}), listChanged: true } } };
};

/** Active listen requests belong to the client session, across child generations. */
export type SubscriptionId = string | number;
export interface IrisSubscription { id: SubscriptionId; tools: boolean }
export const subscriptionTable = (): Map<string, IrisSubscription> => new Map();
