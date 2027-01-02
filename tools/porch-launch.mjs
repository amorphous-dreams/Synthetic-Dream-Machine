#!/usr/bin/env node
/**
 * A doors-only host porch. The caller owns the stream's breath through `put`. The porch SPEAKS ISLANDS
 * (lar:///ha.ka.ba/memory/rulings/who-at-island): it answers a `place=herm-lanai` ask on whatever island its shore holds, and the
 * body reads its stream at that island (the line's `lar://<island>/…`). No realm gates the ask: realms keep custody on bags and
 * leave the address. The body's room stays on the herm porch (`realms/herm/lanai`), where the lanai lives.
 *
 * THE WITNESS KEEPS THE LAST WORDS (lar:///ha.ka.ba/kina/a-reader-cannot-leave-words-in-the-dark): a lanai body reads only, so a house
 * that sleeps at its end leaves it no hand for its answer. Where a body ends with no return on its stream, the witness lands the body's
 * final answer (its stdout) as an ah on that stream, through the house's hand; a dark house holds the ah in the outbox and pours it on
 * waking. Words no door takes rest at `<house>/run/porch/unlanded/`, never burned with the room.
 *
 * THE ROOM BURNS AT ITS KAIROS (lar:///ha.ka.ba/memory/rulings/every-yang-names-its-yin): the body's hum burns its room whole
 * (`rm` the dir; the credential link burns as a link, never its target). Its conversation leaves first, into the memory intake
 * (`tools/room-words.mjs`); a copy that fails keeps the room, and the next keeper tries again. An end with no `returned` first folds its log tail,
 * bounded, into `why`, so the stream keeps the diagnostics once the room has gone.
 *
 * EACH BODY KEEPS ITS OWN WITNESS: only a parent hears its child's end, and a raise replaces the keeper while bodies work. So the
 * keeper starts this file detached, one process per body (`witnessBody`), and it stands until its body's end lands and the room burns.
 *
 * A ROOM NAMES WHO LIVES IN IT (`room.json`: its stream, and the owner records of its body and witness). A machine that goes down takes
 * both, so the next keeper reads each room as it stands: where the kernel holds neither, it lands the end nobody heard and burns the
 * room (`lostRooms`). The kernel's word decides, never a moment; a room that names nobody stays for a hand.
 */
import { spawn as spawnProcess } from 'node:child_process';
import { createHash } from 'node:crypto';
import { closeSync, existsSync, openSync, writeFileSync } from 'node:fs';
import { mkdir, readFile, readdir, realpath, rm, stat, symlink, writeFile } from 'node:fs/promises';
import { homedir, hostname } from 'node:os';
import { basename, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { bodyEnvOf, cardOf, turnFd } from './body-wake.mjs';
import { LANAI_CODEX_RULES, launchPlan } from './summon-launch.mjs';
import { keepWords } from './room-words.mjs';
import { ownerStanding, startOf } from '../packages/lararium-mesh/src/owner-lives.ts';
import { answerFields, endFields } from '../packages/lararium-tw5/src/breath/breath-answers.ts';
import { STREAM_DIR, answerPutArgs, logTail, ownerRecord, shoreRecords, standingOf, stepsOf } from './shore-hand.mjs';
import { STOOD_FIELD, stoodOf, wakeSteps } from '../packages/lares-cli/.claude-plugin/hooks/lares-hum-core.mjs';

/** An island petname: the authority slot of `lar://<island>/…`. */
export const ISLAND_WORD = /^[a-z0-9][a-z0-9_-]{0,62}$/; // the wiki word (packages/lararium-mesh/src/realm-prefix.ts): digits may open it, no dot

/** The fs the room's burn touches; a test passes a fake. `rm` never follows a link: the credential's target survives. */
export const ROOM_FS = { rm };

/** The checkout this porch runs from: a reader's task names its files, so the body reads them where they stand. */
const CHECKOUT = fileURLToPath(new URL('..', import.meta.url));

/** The room's own word on who lives in it. */
export const ROOM_FILE = 'room.json';

/** The most of a body's answer one ah carries (characters, from its end). The whole conversation also rests in the intake. */
export const WORDS_MAX = 100_000;

/** What a room's end lands, read as the forge's does (`endFields`): the stream's `fields`, and the `words` an unreturned body answered. */
async function roomEnd(body, end, { standing, steps }) {
  const stands=await standing().catch(()=>({}));
  const tails=['stderr.log','stdout.log'].map(name=>logTail(join(body,'log',name)).catch(()=>''));
  const words=stands?.returned ? '' : [end.error,...await Promise.all(tails)].filter(Boolean).join(' | ');
  // `log` blanks: a wire lives one breath, and the room it names burns now.
  const fields={...endFields(end.code,end.signal,stands,words,null,stands?.returned?null:wakeSteps(stands,await steps().catch(()=>null))),log:''};
  // Both harnesses print their final answer on stdout, and their progress on stderr.
  const answer=stands?.returned ? '' : (await readFile(join(body,'log','stdout.log'),'utf8').catch(()=>'')).trim().slice(-WORDS_MAX);
  return {fields,words:answer};
}

/** Land an unreturned body's answer on its trail; words no door takes rest beside the house's run state, open to their owner alone. */
async function leaveWords(body, house, words, { ah, pet, summoned }) {
  if (!words || !pet || !summoned) return;
  const said=`The witness keeps this body's last words: it ended with no return on its stream, so its own answer lands here.\n\n${words}`;
  try { await ah(said,{pet,summoned}); }
  catch (error) {
    const dir=join(house,'run','porch','unlanded'), at=join(dir,`${basename(body)}-${createHash('sha256').update(said).digest('hex').slice(0,16)}.md`);
    await mkdir(dir,{recursive:true,mode:0o700});
    await writeFile(at,`${summoned}\n\n${said}\n`,{mode:0o600});
    console.error(`porch: ${summoned}: the last words took no door (${String(error?.message??error)}); they rest at ${at}`);
  }
}

/**
 * Hand the room's conversation over, then burn it. A copy that fails throws and keeps the room; where the room's end landed already,
 * its own word says so, and the next keeper hands over and burns without landing a second end.
 */
async function burnRoom(body, house, source, { fs, keep = keepWords, landed = true }) {
  try { await keep(body,house,source); }
  catch (error) {
    const at=await readFile(join(body,ROOM_FILE),'utf8').then(JSON.parse).catch(()=>null);
    if (at && landed) await writeFile(join(body,ROOM_FILE),JSON.stringify({...at,ended:true})).catch(()=>{});
    throw new Error(`the room stands, its conversation unkept: ${String(error?.message??error)}`);
  }
  await fs.rm(body,{recursive:true,force:true});
}

/** The rooms whose body and witness the kernel holds no more. A foreign, unreadable or living owner keeps its room. */
export async function lostRooms(house, { host = hostname(), probe } = {}) {
  const parent=join(house,'realms','herm','lanai'), lost=[];
  for (const name of (await readdir(parent).catch(()=>[])).sort()) {
    const at=await readFile(join(parent,name,ROOM_FILE),'utf8').then(JSON.parse).catch(()=>null);
    if (typeof at?.title!=='string' || !Array.isArray(at.owners) || at.owners.length===0) continue;
    if (at.owners.every(raw=>ownerStanding(String(raw),host,probe).state==='gone')) lost.push({body:join(parent,name),house,title:at.title,island:at.island??'forge',cap:at.cap,pet:at.pet??null,summoned:at.summoned??null,model:at.model??null,ended:at.ended===true});
  }
  return lost;
}

/** The rooms somebody lives in: the kernel holds the body or its witness. A room from another host reads as lived in, since nobody here can ask. */
export async function livingRooms(house, { host = hostname(), probe } = {}) {
  const parent=join(house,'realms','herm','lanai'), living=[];
  for (const name of (await readdir(parent).catch(()=>[])).sort()) {
    const at=await readFile(join(parent,name,ROOM_FILE),'utf8').then(JSON.parse).catch(()=>null);
    if (Array.isArray(at?.owners) && at.owners.some(raw=>['lives','foreign'].includes(ownerStanding(String(raw),host,probe).state))) living.push(name);
  }
  return living;
}

/** Land one lost room's end on its stream, then burn it. `hands(room)` answers its `put`, `ah`, `standing` and `steps`. */
export async function closeLostRoom(room, { put, ah = async () => {}, standing, steps, fs = ROOM_FS, keep }) {
  // A room whose end landed stands for its conversation alone: its stream keeps the end it has.
  const end=room.ended?null:await roomEnd(room.body,{code:null,signal:'lost'},{standing,steps});
  const fields=end?.fields??null;
  if (end) { await leaveWords(room.body,room.house,end.words,{ah,pet:room.pet,summoned:room.summoned}); await put(fields); }
  await burnRoom(room.body,room.house,{cap:room.cap,stream:room.title,pet:room.pet,model:room.model},{fs,keep});
  return fields;
}

/** Start exactly one body; return its receipt and an awaitable end. */
export async function launchPorch(ask, { house, authFile, spawn = spawnProcess, put = async () => {}, ah = async () => {}, standing = async () => ({}), steps = async () => null, fs = ROOM_FS, keep, card = cardOf, title = null } = {}) {
  const refuse = (code, message) => ({ok:false,code,message});
  // No place names the herm lanai, the default summon place (as the worn daemon face stands as the default recipe).
  if ((ask?.place ?? 'herm-lanai') !== 'herm-lanai' || ask.doorsOnly !== true) return refuse('porch-place-refused','Name place=herm-lanai or no place, and doors-only=true.');
  // The island rides as one petname word (vessel-local today), or none (the stream breathes here, hostless).
  if (ask.island != null && !ISLAND_WORD.test(ask.island)) return refuse('porch-island-malformed','Name the island the porch answers on as one petname word (island=<a-z0-9_->), or none.');
  if (!['codex-cli','claude-cli'].includes(ask.cap)) return refuse('porch-cap-refused','The porch supports codex-cli and claude-cli.');
  let plan;
  const planOf = held => launchPlan({cap:ask.cap,prompt:ask.prompt,model:ask.model ?? null,breath:ask.breath ?? null,doorsOnly:true,card:held,reads:CHECKOUT,contained:ask.contained===true});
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
  // The ahs standing before the body starts ride its om (`stood`), so its end reads which one it landed, as the forge's does.
  const before=await steps().catch(()=>null);
  let child, words;
  try { words=turnFd(plan.turn); child=spawn(plan.bin,plan.argv,{cwd:body,env:{...process.env,...bodyEnvOf(plan),[ask.cap === 'codex-cli' ? 'CODEX_HOME' : 'CLAUDE_CONFIG_DIR']:home},stdio:[words,stdout,stderr]}); }
  catch(e) { closeLogs(); return refuse('porch-spawn-refused',e.message); }
  finally { if (words !== undefined) closeSync(words); }
  const receipt={ok:true,pid:child.pid,log,home,body,child};
  if (title && child.pid) writeFileSync(join(body,ROOM_FILE),JSON.stringify({title,island:ask.island??null,cap:ask.cap,pet:plan.pet,summoned:bodyEnvOf(plan).LARES_SUMMONED,model:ask.model??null,owners:[ownerRecord(hostname(),child.pid,startOf(child.pid)),ownerRecord(hostname())]}));
  // Attach immediately so even a fast child cannot outrun the exit observer.
  const ended=new Promise(resolveEnd=>{ child.once('error',e=>resolveEnd({code:null,signal:null,error:e.message})); child.once('exit',(code,signal)=>resolveEnd({code,signal})); });
  receipt.finished=(async()=>{
    const startWrite=Promise.resolve().then(()=>put({...answerFields({ask:{cwd:body}},receipt),...(before===null?{}:{[STOOD_FIELD]:stoodOf(before)})})).then(()=>null,e=>e);
    const end=await ended; closeLogs();
    const {fields,words:answer}=await roomEnd(body,end,{standing,steps});
    const startError=await startWrite;
    // The words land ahead of the end, so a dark house pours them in that order.
    await leaveWords(body,root,answer,{ah,pet:plan.pet,summoned:bodyEnvOf(plan).LARES_SUMMONED});
    let landed=false;
    try { await put(fields); landed=true; }
    finally { await burnRoom(body,root,{cap:ask.cap,stream:title??plan.breath??null,pet:plan.pet,model:ask.model??null},{fs,keep,landed}).catch(error=>console.error(`porch: ${title??body}: ${error.message}`)); }
    if(startError) throw startError; return fields; })();
  return receipt;
}

/** The `lares` a porch hand calls: the released tree's bin where the stand named one (`LARES_BIN`), else the release the house runs
 *  now, else the host's own on PATH. A witness outlives raises, and a raise clears old releases, so each call asks afresh. */
export const laresCall = (env = process.env, stands = existsSync) => {
  const house = (env.LAR_ROOT ?? '').trim();
  const bin = [(env.LARES_BIN ?? '').trim(), house && join(house, 'cli/current/packages/lares-cli/bin/lares.mjs')].find(path => path && stands(path));
  return bin ? [process.execPath, [bin]] : ['lares', []];
};

/** The words one witness takes: the ask, its stream, and the house and shore its hands read. Pure. */
export const witnessArgs = (ask, { title, house, authFile, shore }) => Object.entries({ title, house, authfile: authFile, shore, island: ask.island, place: ask.place, 'doors-only': String(ask.doorsOnly === true), contained: ask.contained ? 'true' : null, cap: ask.cap, prompt: ask.prompt, model: ask.model, breath: ask.breath })
  .flatMap(([key, value]) => (value == null ? [] : [`${key}=${value}`]));

/** Start one body under its own witness, detached: a keeper that goes leaves the body heard. Answers once the witness stands. */
export function witnessBody(ask, at, { spawn = spawnProcess } = {}) {
  return new Promise(answer => {
    const child = spawn(process.execPath, [fileURLToPath(import.meta.url), ...witnessArgs(ask, at)], { detached: true, stdio: ['ignore', 'inherit', 'inherit'] });
    child.once('error', error => answer({ ok: false, code: 'porch-witness-refused', message: error.message }));
    child.once('spawn', () => { child.unref(); answer({ ok: true, pid: child.pid }); });
  });
}

/** The hands one stream's end lands through, over the house's doors. */
export function porchHands(title, island, { shore = null, call = null } = {}) {
  const now = () => call ?? laresCall();
  return {
    // Exit 6 names a write the outbox holds for a dark house: it pours when the house stands, so the answer landed.
    put: fields=>new Promise((resolvePut,reject)=>{ const [cmd,lead]=now(); const p=spawnProcess(cmd,[...lead,...answerPutArgs(title,island,fields)],{stdio:'inherit'}); p.once('error',reject); p.once('exit',c=>c===0||c===6?resolvePut():reject(new Error(`lares put exited ${c}`))); }),
    // The ah rides the summons word the body wore, so it lands on the stream the body served.
    ah: (words,{pet,summoned})=>new Promise((resolveAh,reject)=>{ const [cmd,lead]=now(); const p=spawnProcess(cmd,[...lead,'spirit','ah',pet],{stdio:['pipe','inherit','inherit'],env:{...process.env,LARES_SUMMONED:summoned}}); p.once('error',reject); p.once('exit',c=>c===0||c===6?resolveAh():reject(new Error(`lares spirit ah exited ${c}`))); p.stdin.on('error',()=>{}); p.stdin.end(words); }),
    // A door that answers no read (the house dark at the body's end) leaves the shore's view to decide, as the forge does.
    standing: ()=>standingOf(title,island,now()).catch(async()=>(shore?await shoreRecords(shore,[STREAM_DIR]):[]).find(f=>f.title===title)??{}),
    steps: ()=>stepsOf(title,island,now()),
  };
}

// The caller names the stream; writes pass through the existing Lares door.
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args=Object.fromEntries(process.argv.slice(2).map(s=>{const i=s.indexOf('='); return [s.slice(0,i),s.slice(i+1)];}));
  // The answer lands in the space this vessel runs for the island (petnames ride vessel-local: the island names its space).
  const island = args.island ?? 'forge', title = args.title;
  if (!title) { console.error('Name title=<stream tiddler>.'); process.exitCode=2; }
  else {
    const hands=porchHands(title,island,{shore:args.shore}), {put}=hands;
    const r=await launchPorch({place:args.place,doorsOnly:args['doors-only']==='true',contained:args.contained==='true',island,cap:args.cap,prompt:args.prompt,model:args.model,breath:args.breath},{house:args.house,authFile:args.authfile,title,...hands})
      .catch(error=>({ok:false,code:'porch-act-refused',message:String(error?.message??error)}));
    if (!r.ok) { await put(answerFields({ask:{}},r)); console.error(JSON.stringify(r)); process.exitCode=2; }
    else { console.log(JSON.stringify({ok:true,pid:r.pid,log:r.log})); await r.finished.catch(async error=>{ process.exitCode=1; const why=String(error?.message??error).replace(/\s+/g,' '); console.error(`porch: ${title}: porch-end-refused: ${why}`); await put({refused:'porch-end-refused',why}).catch(()=>{}); }); }
  }
}
