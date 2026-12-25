/**
 * face-folders — WHICH FACE WRITES WHICH FOLDER on this vessel. The worn face's daemon wiki and every lit hat's stand in islands
 * of their own, so no island sees another's folders; the vessel lights them all, and this book keeps each folder to one face.
 *
 * Canon: lar:///ha.ka.ba/lararium/mesh/sealed-store#/the-lit-set
 */
import { existsSync, realpathSync } from "node:fs";
import { basename, dirname, join, resolve, sep } from "node:path";

/** A root as the disk resolves it: the nearest folder that stands, through its links, joined with the rest of the path, so a hand-made
 *  link reads as the root it reaches. */
function realRoot(path: string): string {
  let head = resolve(path);
  const rest: string[] = [];
  while (!existsSync(head)) {
    const up = dirname(head);
    if (up === head) return resolve(path);
    rest.unshift(basename(head));
    head = up;
  }
  try { return join(realpathSync(head), ...rest); } catch { return resolve(path); }
}

/** The face root (`…/faces/<segment>`) a resolved root rests under, or null where it rests under none. */
function faceRootUnder(resolved: string, facesRoot: string): string | null {
  if (!resolved.startsWith(facesRoot + sep)) return null;
  const segment = resolved.slice(facesRoot.length + 1).split(sep)[0];
  return segment ? join(facesRoot, segment) : null;
}

/** Whether two roots share files: one stands at or under the other, or both rest under one face root, which belongs to its face whole. */
function rootsMeet(x: string, y: string, facesRoot: string): boolean {
  if (x === y || x.startsWith(y + sep) || y.startsWith(x + sep)) return true;
  const fx = faceRootUnder(x, facesRoot);
  return fx !== null && fx === faceRootUnder(y, facesRoot);
}

export interface FaceFolders {
  /** Take every root for `face`, or none: the answer names the face that holds a root it meets, and null says it took them. */
  take(face: number, roots: readonly string[]): { readonly holder: number; readonly root: string } | null;
  leave(face: number): void;
}

export function faceFolders(facesDir: string): FaceFolders {
  const held = new Map<number, readonly string[]>();
  return {
    take: (face, asked) => {
      const facesRoot = realRoot(facesDir), roots = asked.map(realRoot);
      for (const [holder, theirs] of held) {
        if (holder === face) continue;
        const root = roots.find((one) => theirs.some((other) => rootsMeet(one, other, facesRoot)));
        if (root !== undefined) return { holder, root };
      }
      held.set(face, roots);
      return null;
    },
    leave: (face) => { held.delete(face); },
  };
}
