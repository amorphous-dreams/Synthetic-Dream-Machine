#!/usr/bin/env node
// witness-image-tag — the tree half of a witness's own image tag: 12 hex of the source digest `stamp-build.mjs` reads over
// `<root>/packages`. A witness that builds the product image from its tree tags it `lares-surface-witness:<project>-<these 12>`
// and never `lares-surface:local`, the tag the house's shim stands the vessel from (kīnā raise-rerun-splits-the-digest).
//
//   node tools/witness-image-tag.mjs <checkout root>
import { join, resolve } from "node:path";
import { sourceDigest } from "./stamp-build.mjs";

const root = process.argv[2];
if (!root) { console.error("usage: node tools/witness-image-tag.mjs <checkout root>"); process.exit(2); }
process.stdout.write(`${sourceDigest(join(resolve(root), "packages")).slice(0, 12)}\n`);
