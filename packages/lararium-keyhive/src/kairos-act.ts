/** Pay one trigger's word through its face's call and record doors. */
export function kairosActEffect(run: (verb: string, args: Record<string, unknown>, id: string) => Promise<unknown>) {
  // Retain an answer while a failed record write retries in this process.
  const answers = new Map<string, unknown>();
  return async (raw: unknown, at: { intentId: string; intent: { readonly [field: string]: unknown } }): Promise<unknown> => {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) throw new Error("kairos-act: expected arguments");
    const { trigger, act, args } = raw as Record<string, unknown>;
    const digest = at.intent.nonce;
    if (typeof trigger !== "string" || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(trigger) ||
        typeof act !== "string" || !act.startsWith("lar:///") ||
        !args || typeof args !== "object" || Array.isArray(args) ||
        typeof digest !== "string" || !/^[0-9a-f]{16}$/.test(digest)) throw new Error("kairos-act: malformed trigger, act, args or digest");
    if (!answers.has(at.intentId)) answers.set(at.intentId, await run("call", { verb: act, params: args }, at.intentId));
    const answer = answers.get(at.intentId);
    const title = `kairos/${trigger}/${digest.slice(0, 12)}`;
    await run("tiddler-put", { recipe: "default", title, create: true, text: JSON.stringify({ trigger, digest, act, args, answer }) }, `${at.intentId}-record`);
    answers.delete(at.intentId);
    return { title, answer };
  };
}
