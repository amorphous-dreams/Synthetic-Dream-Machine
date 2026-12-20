#!/usr/bin/env node
/**
 * A doors-only host porch. The caller owns the stream's breath through `put`. The porch SPEAKS ISLANDS
 * (lar:///ha.ka.ba/memory/rulings/who-at-island): it answers a `place=herm-lanai` ask on whatever island its shore holds, and the
 * body reads its stream at that island (the line's `lar://<island>/…`). No realm gates the ask: realms keep custody on bags and
 * leave the address. The body's room stays on the herm porch (`realms/herm/lanai`), where the lanai lives.
 *
 * THE ROOM BURNS AT ITS KAIROS (lar:///ha.ka.ba/memory/rulings/every-yang-names-its-yin): the body's hum burns its room whole
 * (`rm` the dir; the credential link burns as a link, never its target). A non-zero end first folds its log tail, bounded, into
 * the hum's `why`, so the stream keeps the refusal's diagnostics once the room has gone.
 */
import { spawn as spawnProcess } from 'node:child_process';
import { createHash } from 'node:crypto';
import { closeSync, openSync } from 'node:fs';
import { mkdir, readFile, realpath, rm, stat, symlink, writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { bodyEnvOf, cardOf } from './body-wake.mjs';
import { LANAI_CODEX_RULES, launchPlan } from './summon-launch.mjs';
import { answerFields, answerPutArgs, humFields } from './forge-launch.mjs';

/** An island petname: the authority slot of `lar://<island>/…`. */
export const ISLAND_WORD = /^[a-z0-9][a-z0-9_-]{0,62}$/; // the wiki word (packages/lararium-mesh/src/realm-prefix.ts): digits may open it, no dot

/** The log tail a refused end folds into its hum: the last few non-blank lines, stderr before stdout, bounded. */
export const TAIL_LINES = 6;
export const TAIL_CHARS = 600;
export async function logTail(log, { read = readFile } = {}) {
  const lines = [];
  for (const name of ['stderr.log', 'stdout.log']) {
    let text = '';
    try { text = String(await read(join(log, name), 'utf8')); } catch { /* an absent log reads empty */ }
    lines.push(...text.split(/\r?\n/).map(line => line.trim()).filter(Boolean).slice(-TAIL_LINES));
    if (lines.length >= TAIL_LINES) break;
  }
  const tail = lines.slice(0, TAIL_LINES).join(' | ');
  return tail.length > TAIL_CHARS ? `…${tail.slice(-(TAIL_CHARS - 1))}` : tail;
}

/** The fs the room's burn touches; a test passes a fake. `rm` never follows a link: the credential's target survives. */
export const ROOM_FS = { readFile, rm };

/** Start exactly one body; return its receipt and an awaitable end. */
export async function launchPorch(ask, { house, authFile, spawn = spawnProcess, put = async () => {}, fs = ROOM_FS, card = cardOf } = {}) {
  const refuse = (code, message) => ({ok:false,code,message});
  // No place names the herm lanai, the default summon place (as the worn daemon face stands as the default recipe).
  if ((ask?.place ?? 'herm-lanai') !== 'herm-lanai' || ask.doorsOnly !== true) return refuse('porch-place-refused','Name place=herm-lanai or no place, and doors-only=true.');
  // The island rides as one petname word (vessel-local today), or none (the stream breathes here, hostless).
  if (ask.island != null && !ISLAND_WORD.test(ask.island)) return refuse('porch-island-malformed','Name the island the porch answers on as one petname word (island=<a-z0-9_->), or none.');
  if (!['codex-cli','claude-cli'].includes(ask.cap)) return refuse('porch-cap-refused','The porch supports codex-cli and claude-cli.');
  let plan;
  const planOf = held => launchPlan({cap:ask.cap,prompt:ask.prompt,model:ask.model ?? null,breath:ask.breath ?? null,doorsOnly:true,card:held});
  try { plan = planOf(null); }
  catch (e) { return refuse(e.code ?? 'porch-plan-refused',e.message); }
  const root = resolve(house ?? join(homedir(),'.lares'));
  const authName = ask.cap === 'codex-cli' ? 'auth.json' : '.credentials.json';
  const source = resolve(authFile ?? join(homedir(), ask.cap === 'codex-cli' ? '.codex' : '.claude', authName));
  try { if (!(await stat(source)).isFile()) throw new Error('not a file'); }
  catch { return refuse('porch-auth-absent',`Host harness auth file unavailable: ${source}`); }
  // The launcher says om here as the forge's does (summon-launch `cardOf`): the card rides the turn, and a dark house leaves the one line.
  plan = planOf(await card(ask.prompt));
  let body, home, log;
  try {
    const parent = join(root,'realms','herm','lanai');
    await mkdir(parent,{recursive:true});
    const realRoot = await realpath(root), realParent = await realpath(parent);
    if (!realParent.startsWith(realRoot + sep) || realParent !== join(realRoot,'realms','herm','lanai')) throw new Error('porch path crosses a symlink');
    // One room per stream: the stream's address, hashed (a stream title ends in its bearing, which two pets may share).
    const suffix = plan.breath ? `-${createHash('sha256').update(plan.breath).digest('hex').slice(0,16)}` : '';
    body=join(parent,`${plan.pet}-${plan.bearing}${suffix}`); home=join(body,'home'); log=join(body,'log');
    await mkdir(home,{recursive:true}); await mkdir(log,{recursive:true});
    try { await symlink(source,join(home,authName)); } catch (e) { if (e.code !== 'EEXIST') throw e; }
    // Iris's CLI hand: a Codex room carries the one execpolicy rule that lets `lares` run unasked (the room's home stands fresh, so no tunnel reaches it).
    if (ask.cap === 'codex-cli') { await mkdir(join(home,'rules'),{recursive:true}); await writeFile(join(home,'rules','lares.rules'),LANAI_CODEX_RULES); }
  } catch(e) { return refuse('porch-room-refused',e.message); }
  // spawn takes an open descriptor for a file, never a stream still opening: the body's two logs open here, whole.
  const stdout=openSync(join(log,'stdout.log'),'a'), stderr=openSync(join(log,'stderr.log'),'a');
  const closeLogs=()=>{ closeSync(stdout); closeSync(stderr); };
  let child;
  try { child=spawn(plan.bin,plan.argv,{cwd:body,env:{...process.env,...bodyEnvOf(plan),[ask.cap === 'codex-cli' ? 'CODEX_HOME' : 'CLAUDE_CONFIG_DIR']:home},stdio:['ignore',stdout,stderr]}); }
  catch(e) { closeLogs(); return refuse('porch-spawn-refused',e.message); }
  const receipt={ok:true,pid:child.pid,log,home,body,child};
  // Attach immediately so even a fast child cannot outrun the exit observer.
  const ended=new Promise(resolveEnd=>{ child.once('error',e=>resolveEnd({code:null,signal:null,error:e.message})); child.once('exit',(code,signal)=>resolveEnd({code,signal})); });
  receipt.finished=(async()=>{
    const startWrite=Promise.resolve().then(()=>put(answerFields({ask:{cwd:body}},receipt))).then(()=>null,e=>e);
    const end=await ended; closeLogs();
    // The hum blanks `log` (a wire lives one breath: the room it names burns now); a refused end carries its tail in `why`.
    const fields={...humFields(end.code,end.signal),log:''};
    const tail=end.code===0 ? '' : await logTail(log,{read:fs.readFile});
    const why=[end.error,tail].filter(Boolean).join(' | ');
    if(why) fields.why=why;
    const startError=await startWrite;
    try { await put(fields); } finally { await fs.rm(body,{recursive:true,force:true}); }
    if(startError) throw startError; return fields; })();
  return receipt;
}

// The caller names the stream; writes pass through the existing Lares door.
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args=Object.fromEntries(process.argv.slice(2).map(s=>{const i=s.indexOf('='); return [s.slice(0,i),s.slice(i+1)];}));
  // The answer lands in the space this vessel runs for the island (petnames ride vessel-local: the island names its space).
  const island = args.island ?? 'forge';
  const put=fields=>new Promise((resolvePut,reject)=>{ const p=spawnProcess('lares',answerPutArgs(args.title,island,fields),{stdio:'inherit'}); p.once('error',reject); p.once('exit',c=>c===0?resolvePut():reject(new Error(`lares put exited ${c}`))); });
  if (!args.title) { console.error('Name title=<stream tiddler>.'); process.exitCode=2; }
  else { const r=await launchPorch({place:args.place,doorsOnly:args['doors-only']==='true',island,cap:args.cap,prompt:args.prompt,model:args.model,breath:args.breath},{put}); if (!r.ok) { await put(answerFields({ask:{}},r)); console.error(JSON.stringify(r)); process.exitCode=2; } else { console.log(JSON.stringify({ok:true,pid:r.pid,log:r.log})); await r.finished; } }
}
