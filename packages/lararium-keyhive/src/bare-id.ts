/** bare-id: a key, a face, a circle or a lock by its bare lowercase hex. A record may carry the same id behind `0x`; a hive answers bare. */
export const bareId = (id: string): string => id.trim().replace(/^0x/i, "").toLowerCase();
