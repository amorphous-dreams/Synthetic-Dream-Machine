/**
 * browser-keeper-admit — THE ADMITTED IMAGES: which bundles a browser keeper serves keys to (pulama-browser K5; node's
 * `pulama-admit.ts` holds the same law over a container image).
 *
 * The keeper worker reads the image its vessels run (`browser-bundle-closure.ts`: the sha256 of the closure record whose every
 * file it re-hashed) and binds it to each door the page hands it; the vessel names none, since a vessel could name any. The keeper's gate serves a
 * hello only for an admitted image; any other answers `pulama-image-unadmitted` (or `pulama-image-unverified` where no closure
 * verified), and the vessel stands at its floor: the keys stay where they rest.
 *
 * An image stands admitted by one of two acts, and by no other:
 *   by the founding  the first hello a place's keeper serves while it holds no admission admits the image that founded it
 *                    (`light admit=true` on node): a house founded on a bundle runs that bundle
 *   by the hand      the page's hand door (`pulama admit`, the person at the glass, the place unlocked) admits the image the
 *                    keeper read for its newest vessel door; `pulama unadmit <image>` ends one
 *
 * THE ONE ROW rests in custody under the place tree (`admitted-images`), so it reads and writes only while the place stands
 * unlocked, and a row written by anything that never held the tree key opens as nothing. No vessel session reaches it: the
 * holder classifies it as a warded row, which every session refuses (`browser-keeper-holder.ts`). It holds digests and the act that admitted each,
 * no time: no clock decides an admission.
 *
 * Meme: lar:///ha.ka.ba/lares/docs/pono/the-worn-house#/the-pulama
 */
import { readKeystoreRecord, writeKeystoreRecord } from "./browser-custody.js";

/** The custody row the admitted images rest in. */
export const ADMITTED_IMAGES_RECORD = "admitted-images";

/** One admitted image and the act that admitted it. */
export interface AdmittedImage { readonly image: string; readonly act: "founding" | "hand" }

const IMAGE = /^[0-9a-f]{64}$/;

/** Is `image` the shape an image takes (a sha256, lowercase hex)? */
export function isImageDigest(image: unknown): image is string { return typeof image === "string" && IMAGE.test(image); }

function parseAdmitted(bytes: unknown): readonly AdmittedImage[] {
  if (!(bytes instanceof Uint8Array)) return [];
  let v: unknown;
  try { v = JSON.parse(new TextDecoder().decode(bytes)); } catch { return []; }
  const list = (v as { images?: unknown } | null)?.images;
  if (!Array.isArray(list)) return [];
  return list.flatMap((x: { image?: unknown; act?: unknown } | null) =>
    x && isImageDigest(x.image) && (x.act === "founding" || x.act === "hand") ? [{ image: x.image, act: x.act }] : []);
}

/** The images this place admits; none where the row rests absent. Reads only while the place stands unlocked. */
export async function readAdmittedImages(idbName: string): Promise<readonly AdmittedImage[]> {
  // A ROW THAT OPENS AS NOTHING throws (`row-unopened`): the gate then faults and serves no key, rather than reading a tampered
  // row as "no admission yet", which the founding rule would answer by admitting whatever image asked.
  return parseAdmitted(await readKeystoreRecord(idbName, ADMITTED_IMAGES_RECORD));
}

async function writeAdmittedImages(idbName: string, images: readonly AdmittedImage[]): Promise<void> {
  const sorted = [...images].sort((a, b) => a.image.localeCompare(b.image));
  await writeKeystoreRecord(idbName, ADMITTED_IMAGES_RECORD, new TextEncoder().encode(JSON.stringify({ schema: "lararium-admitted-images", images: sorted })));
}

/** Admit `image` by `act`; an image already admitted keeps the act that first admitted it. */
export async function admitImage(idbName: string, image: string, act: AdmittedImage["act"]): Promise<readonly AdmittedImage[]> {
  if (!isImageDigest(image)) throw new Error(`[browser-keeper-admit] ${JSON.stringify(image)} names no image (a sha256 in lowercase hex)`);
  const standing = await readAdmittedImages(idbName);
  if (standing.some((a) => a.image === image)) return standing;
  const next = [...standing, { image, act }];
  await writeAdmittedImages(idbName, next);
  return next;
}

/** End the admission of `image`; answers the images that stay admitted. A session the keeper already served keeps running. */
export async function unadmitImage(idbName: string, image: string): Promise<readonly AdmittedImage[]> {
  const standing = await readAdmittedImages(idbName);
  const next = standing.filter((a) => a.image !== image);
  if (next.length !== standing.length) await writeAdmittedImages(idbName, next);
  return next;
}

/**
 * THE GATE'S READING for a hello whose door reports `image`: admitted, admitted now by the founding (the place admits no image
 * yet), or refused by name.
 */
export async function gateImage(idbName: string, image: string | null): Promise<{ readonly ok: true; readonly act: AdmittedImage["act"] } | { readonly ok: false; readonly reading: string; readonly why: string }> {
  if (!isImageDigest(image)) return { ok: false, reading: "pulama-image-unverified", why: "no closure verified for the bundle this vessel runs, so the keeper serves it no key" };
  const standing = await readAdmittedImages(idbName);
  const held = standing.find((a) => a.image === image);
  if (held) return { ok: true, act: held.act };
  if (standing.length === 0) { await admitImage(idbName, image, "founding"); return { ok: true, act: "founding" }; }
  return { ok: false, reading: "pulama-image-unadmitted", why: `the bundle ${image.slice(0, 12)}… stands unadmitted here; the person admits it at the glass (pulama admit)` };
}
