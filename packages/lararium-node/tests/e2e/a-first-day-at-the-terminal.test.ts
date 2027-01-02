/**
 * A PERSON'S FIRST DAY AT THE TERMINAL, typed on the built `lares` command: each face writes a page, finds it by its words and reads it back,
 * holds a wiki open and lets it go, and takes a page out as plain text. A save meant for a wiki rests in that wiki and never in its canon.
 */
import { afterAll, beforeAll, expect, test, vi } from "vitest";
import { execFile, execFileSync } from "node:child_process";
import { join } from "node:path";
import { standTwoFaces, type TwoFaces } from "../support/two-faces.js";

const REPO = join(import.meta.dirname, "..", "..", "..", ".."), CLI = join(REPO, "packages/lares-cli/dist/src/bin/lares.js");
const FACES = [0, 1] as const, PET = ["ana", "ben"], TITLE = "lar:///ha.ka.ba/notes/hello", BREAD = "ha.ka.ba/bread";
const words = (face: number): string => `a quiet morning with ${PET[face]}`, kitchen = (face: number): string => `kitchen-${PET[face]}`;
let two: TwoFaces;

/** One typed line, as the worn face; throws with both streams where it exits with another code. */
const typed = (args: readonly string[], code = 0): Promise<string> => new Promise((resolve, reject) => {
  const env: NodeJS.ProcessEnv = { ...process.env, LAR_ROOT: two.root, HOME: join(two.root, "home"), NO_COLOR: "1" };
  for (const name of ["LARES_OUTBOX", "LARES_HOUSE", "LARES_BIN", "LAR_PORT", "LAR_GENESIS"]) delete env[name];
  const child = execFile(process.execPath, [CLI, ...args], { cwd: REPO, env }, (error, out, err) => {
    const ended = error === null ? 0 : (error as { code?: unknown }).code;
    if (ended === code) resolve(out); else reject(new Error(`lares ${args.join(" ")} ended ${String(ended)}:\n${out}\n${err}`));
  });
  child.stdin?.end();
});
const filesHolding = (said: string): string[] => execFileSync("sh", ["-c", `grep -rlF --exclude-dir=.git --exclude-dir=hearth "$1" "$2" || true`, "sh", said, two.root], { encoding: "utf8" }).split("\n").filter(Boolean);

beforeAll(async () => {
  two = await standTwoFaces();
  await vi.waitFor(() => expect([...two.vessel.composedOrdinals()].sort()).toEqual([0, 1]), { timeout: 60_000 });
});
afterAll(async () => { await two?.close(); });

test.each(FACES)("h%i writes a page, finds it by its words, and takes it out as plain text", async (face) => {
  await two.wear(face);
  await typed(["put", `title=${TITLE}`, `text=${words(face)}`, "create=true", "json=false"]);
  expect(await typed(["get", `filter=[search[quiet morning]]`, "fields=title", "all=true", "json=false"])).toContain("notes/hello");
  const text = await typed(["get", `title=${TITLE}`, "json=false"]);
  expect(text).toContain(words(face));
  expect(text, "another face's page of the same name stays that face's").not.toContain(words(1 - face));
  await vi.waitFor(() => expect(filesHolding(words(face)).filter((path) => path.includes(`/faces/${PET[face]}/`))).toHaveLength(1), { timeout: 30_000 });
  expect(filesHolding(words(face)).filter((path) => path.includes(`/faces/${PET[1 - face]}/`))).toEqual([]);
});

test.each(FACES)("h%i holds a wiki open, saves into it, and lets it go", async (face) => {
  await two.wear(face);
  const made = await two.place("init-wiki", { face, slug: kitchen(face) }), id = /id-[a-z2-7]{20,}/.exec(made)?.[0] ?? "";
  expect(id, made).not.toBe("");
  expect(await typed(["wiki", "hold", kitchen(face), "json=false"])).toContain(id);
  await typed(["put", `title=lar://${kitchen(face)}/${BREAD}`, `text=bread of ${PET[face]}`, "create=true", "json=false"]);
  const held = await typed(["get", `title=lar://${kitchen(face)}/${BREAD}`, "json=true"]);
  expect(held).toContain(`bread of ${PET[face]}`);
  expect(held, "the page rests in the wiki's working layer").toContain(`wikis/${id}/working`);
  // The canon bag of the wiki, asked by its own name: it holds no such page.
  expect(await two.call({ title: `lar:///${BREAD}`, bag: id }, "get", face), "the canon holds none of it").not.toContain(`bread of ${PET[face]}`);
  await vi.waitFor(() => expect(filesHolding(`bread of ${PET[face]}`)).toHaveLength(1), { timeout: 30_000 });
  expect(filesHolding(`bread of ${PET[face]}`)[0]).toContain("/wikis/");
  expect(await typed(["wiki", "release", kitchen(face), "json=false"])).toMatch(new RegExp(`released ${id}\\s+your hold list \\(0\\)`));
  expect(await typed(["get", `title=lar://${kitchen(face)}/${BREAD}`, "json=false"]), "a wiki let go still answers").toContain(`bread of ${PET[face]}`);
});
