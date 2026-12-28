/**
 * THE KEY THE WORN FACE SIGNS ITS PAGES WITH, read off a page that face just wrote in its own wiki. A page keeps the key; the pet name
 * rests in each reader's own book (lar:///ha.ka.ba/course/names-stay-in-the-book).
 */
import { expect } from "vitest";

interface Told { readonly stdout: string; readonly stderr: string }

export async function wornKey(cli: (args: string[]) => Promise<Told>): Promise<string> {
  const title = `title=lar:///ha.ka.ba/probe/whose-key-${process.pid}-${Math.random().toString(36).slice(2, 8)}`;
  const said = ({ stdout, stderr }: Told): string => `${stdout}\n${stderr}`;
  const put = said(await cli(["put", title, "text=my own page", "create=true", "json=false"])), read = said(await cli(["get", title, "json=false"]));
  const key = /modifier: ([0-9a-f]{12})\b/.exec(read)?.[1];
  expect(key, `a face's own page keeps its key: ${put}\n${read}`).toBeDefined();
  return key!;
}
