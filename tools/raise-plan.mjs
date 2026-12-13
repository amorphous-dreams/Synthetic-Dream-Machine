#!/usr/bin/env node
/**
 * raise-plan — which containers a raise recreates, and why, read with no docker. The shim gathers the readings and this
 * tool decides; so the plan reads testable apart from any daemon.
 *
 *   node tools/raise-plan.mjs plan <service> <running-image> <running-hash> <target-image> <target-hash> [...]
 *       one group of five per service (`-` `-` names no container standing; `?` names a reading that failed). stdout carries
 *       the services the `up` raises (every service whose plan reads other than keep), space-joined; stderr carries one
 *       line per service naming what the raise does to it and why.
 *   node tools/raise-plan.mjs closure <tree>
 *       prints `sha256:<hex>`, the forge's own closure in a source tree: Dockerfile.forge and every context input its COPY
 *       lines read (a `--from` copy reads another stage or the vessel image, never the context, so it stays out). A
 *       vessel-only change leaves it unmoved; a source it cannot read (gone, or a wildcard) refuses, exit 1.
 *
 * A container recreates where its own image moved (the image id it runs against the id its tag names now) or its own service
 * definition moved (the `com.docker.compose.config-hash` label it carries against `compose config --hash`), and only there.
 */
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { pathToFileURL } from 'node:url';

const short = (id) => (id.startsWith('sha256:') ? id.slice(7, 19) : id.slice(0, 12));

/**
 * One plan entry per service: keep · recreate · create · unread (a reading failed, so compose decides by its own reading) · hold.
 * THE RAISE NEVER ORPHANS A BODY: `bodies` names the benches a live body works in inside the forge (null: the reading failed;
 * absent: none offered). A forge that would recreate (or that compose would decide) holds while one works or while they read
 * unknown, for an unknown never licenses a kill. KUKULU TAKES ONE CYCLE (vulcan-benches#13): the held line names the forge-alone
 * finish (`lares up forge`), so a held forge never asks a whole rite again. No clock decides: the forge reads each body's pid by
 * the kernel's word.
 */
export function planRaise(services, { bodies } = {}) {
  const entries = services.map(({ service, running, target }) => {
    if (running === null) return { service, act: 'create', why: `no ${service} container stands` };
    if (!running.image || !running.hash || !target.image || !target.hash) return { service, act: 'unread', why: 'a reading failed, so compose decides by its own' };
    if (running.image !== target.image) return { service, act: 'recreate', why: `its image moved (${short(running.image)} -> ${short(target.image)})` };
    if (running.hash !== target.hash) return { service, act: 'recreate', why: `its service definition moved (config hash ${running.hash.slice(0, 12)} -> ${target.hash.slice(0, 12)})` };
    return { service, act: 'keep', why: 'its image and service definition stand unmoved' };
  });
  if (bodies === undefined || (Array.isArray(bodies) && bodies.length === 0)) return entries;
  const working = bodies === null ? 'its bodies read unknown, so none is killed'
    : `${bodies.length} live ${bodies.length === 1 ? 'body works' : 'bodies work'} in it (${bodies.join(', ')})`;
  return entries.map((p) => (p.service === 'forge-node' && (p.act === 'recreate' || p.act === 'unread')
    ? { service: p.service, act: 'hold', why: `${p.why}, and ${working}; the rest of the raise stands without it, and once they hum the forge finishes alone, no rite again: lares up forge` } : p));
}

/** The context sources Dockerfile.forge's COPY lines read; a `--from` copy reads no context and stays out. */
export function forgeInputs(dockerfile) {
  const lines = dockerfile.replace(/\\\r?\n/g, ' ').split(/\r?\n/);
  const out = [];
  for (const line of lines) {
    const words = line.trim().split(/\s+/);
    if (words[0]?.toUpperCase() !== 'COPY') continue;
    const args = words.slice(1);
    if (args.some((a) => a.startsWith('--from='))) continue;
    const plain = args.filter((a) => !a.startsWith('--'));
    for (const src of plain.slice(0, -1)) if (!out.includes(src)) out.push(src);
  }
  return out;
}

function walk(root, rel, entries) {
  const at = join(root, rel);
  if (statSync(at).isDirectory()) { for (const name of readdirSync(at).sort()) walk(root, join(rel, name), entries); return; }
  entries.push(`${createHash('sha256').update(readFileSync(at)).digest('hex')}  ${relative(root, at)}`);
}

/** The forge's own closure: Dockerfile.forge plus every context input it reads, each file's digest beside its path. */
export function forgeClosure(tree, dockerfile = 'Dockerfile.forge') {
  const entries = [];
  walk(tree, dockerfile, entries);
  for (const src of forgeInputs(readFileSync(join(tree, dockerfile), 'utf8'))) {
    if (/[*?[]/.test(src)) throw new Error(`raise-plan: ${src} carries a wildcard, so the forge's closure reads it nowhere`);
    if (!existsSync(join(tree, src))) throw new Error(`raise-plan: ${src} stands nowhere in ${tree}, so the forge's closure reads it nowhere`);
    walk(tree, src, entries);
  }
  return `sha256:${createHash('sha256').update([...new Set(entries)].sort().join('\n')).digest('hex')}`;
}

function main(argv) {
  const [verb, ...rest] = argv;
  if (verb === 'closure') {
    if (!rest[0] || !existsSync(rest[0])) { process.stderr.write('raise-plan: name the source tree to read\n'); return 2; }
    try { process.stdout.write(`${forgeClosure(rest[0])}\n`); return 0; } catch (e) { process.stderr.write(`${e.message}\n`); return 1; }
  }
  if (verb === 'plan') {
    // `bodies=<a,b>` names the forge's live bodies (`-` none, `?` a reading that failed).
    let bodies;
    if (rest[0]?.startsWith('bodies=')) {
      const word = rest.shift().slice(7).trim();
      bodies = word === '?' ? null : word === '-' || word === '' ? [] : word.split(',').filter(Boolean);
    }
    if (rest.length === 0 || rest.length % 5 !== 0) { process.stderr.write('raise-plan: plan takes groups of five: <service> <running-image> <running-hash> <target-image> <target-hash>\n'); return 2; }
    const v = (s) => (s === '-' || s === '?' ? '' : s);
    const services = [];
    for (let i = 0; i < rest.length; i += 5) {
      const [service, ri, rh, ti, th] = rest.slice(i, i + 5);
      services.push({ service, running: ri === '-' && rh === '-' ? null : { image: v(ri), hash: v(rh) }, target: { image: v(ti), hash: v(th) } });
    }
    const plan = planRaise(services, { bodies });
    const say = { keep: (p) => `${p.service} stays standing: ${p.why}`, recreate: (p) => `recreates ${p.service}: ${p.why}`, create: (p) => `creates ${p.service}: ${p.why}`, unread: (p) => `raises ${p.service} as compose reads it: ${p.why}`, hold: (p) => `holds ${p.service}: ${p.why}` };
    for (const p of plan) process.stderr.write(`lares-container: raise: ${say[p.act](p)}\n`);
    process.stdout.write(`${plan.filter((p) => p.act !== 'keep' && p.act !== 'hold').map((p) => p.service).join(' ')}\n`);
    return 0;
  }
  process.stderr.write('raise-plan: plan <groups of five> | closure <tree>\n');
  return 2;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) process.exitCode = main(process.argv.slice(2));
