import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdir, mkdtemp, writeFile, readFile, readlink, rm, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { EventEmitter } from 'node:events';
import { readFileSync, writeSync } from 'node:fs';
import { launchPorch } from './porch-launch.mjs';
import { LANAI_CODEX_RULES } from './summon-launch.mjs';
const bare = async () => null;
const gone = async path => { try { await stat(path); return false; } catch (e) { return e.code === 'ENOENT'; } };
const prompt = 'lares spirit om serpent stream=lar:///ha.ka.ba/shrine/spirit/serpent/porch.opens.host';
async function fixture(t) { const root = await mkdtemp(join(tmpdir(), 'porch-')); t.after(() => rm(root,{recursive:true,force:true})); const auth = join(root,'host-auth'); await writeFile(auth,'secret'); return {root,auth}; }
function fakeSpawn(bin,argv,options) { const child = new EventEmitter(); child.pid=42; fakeSpawn.call={bin,argv,options,heard:readFileSync(options.stdio[0],"utf8")}; return child; }
test('doors-only porch links host auth, launches plan, hums clean and burns its room',async t=>{ const {root,auth}=await fixture(t); const fields=[]; const r=await launchPorch({place:'herm-lanai',doorsOnly:true,island:'forge',cap:'codex-cli',prompt},{house:root,authFile:auth,spawn:fakeSpawn,card:bare,put:async f=>fields.push(f),standing:async()=>({returned:'x'})}); assert.equal(r.ok,true); assert.equal(await readlink(join(r.home,'auth.json')),auth); assert.equal(fakeSpawn.call.options.env.CODEX_HOME,r.home); assert.ok(!fakeSpawn.call.argv.includes('--ephemeral')); writeSync(fakeSpawn.call.options.stdio[1],'hello'); writeSync(fakeSpawn.call.options.stdio[2],'oops'); r.child.emit('exit',0,null); await r.finished; assert.equal(fields[0].breath,'om'); assert.equal(fields[1].breath,'hum'); assert.match(fields[1].exit,/code=0/); assert.equal(fields[1].log,'','the hum blanks the log wire'); assert.equal(fields[1].why,undefined,'a clean end carries no diagnostics'); assert.ok(await gone(r.body),'the room burns whole at hum'); assert.equal(await readFile(auth,'utf8'),'secret','the credential link burns as a link, never its target'); });
test('refuses missing auth and wrong place or mode',async t=>{const {root,auth}=await fixture(t); for (const ask of [{place:'elsewhere',doorsOnly:true},{place:'herm-lanai',doorsOnly:false}]) assert.equal((await launchPorch({...ask,island:'forge',cap:'codex-cli',prompt},{house:root,authFile:auth,spawn:fakeSpawn,card:bare})).ok,false); assert.equal((await launchPorch({place:'herm-lanai',doorsOnly:true,island:'forge',cap:'codex-cli',prompt},{house:root,authFile:join(root,'absent'),spawn:fakeSpawn,card:bare})).ok,false); });
test('refuses a malformed island and answers on any named island',async t=>{const {root,auth}=await fixture(t); const ok=await launchPorch({place:'herm-lanai',doorsOnly:true,island:'elyncia',cap:'codex-cli',prompt},{house:root,authFile:auth,spawn:fakeSpawn,card:bare}); assert.equal(ok.ok,true); ok.child.emit('exit',0,null); await ok.finished; const r=await launchPorch({place:'herm-lanai',doorsOnly:true,island:'../wikis',cap:'codex-cli',prompt},{house:root,authFile:auth,spawn:fakeSpawn,card:bare}); assert.equal(r.ok,false); });
test('Claude receives its own config home; a refused end folds its log tail into why, then burns',async t=>{const {root,auth}=await fixture(t); const fields=[]; const r=await launchPorch({place:'herm-lanai',doorsOnly:true,island:'forge',cap:'claude-cli',prompt},{house:root,authFile:auth,spawn:fakeSpawn,card:bare,put:async f=>fields.push(f)}); assert.equal(await readlink(join(r.home,'.credentials.json')),auth); assert.equal(fakeSpawn.call.options.env.CLAUDE_CONFIG_DIR,r.home); assert.ok(fakeSpawn.call.argv.includes('--strict-mcp-config')); const said=flag=>fakeSpawn.call.argv[fakeSpawn.call.argv.indexOf(flag)+1]; assert.equal(said('--add-dir'),fileURLToPath(new URL('..',import.meta.url)),'a lanai body reads the checkout'); assert.match(said('--tools'),/,Read,Grep,Glob$/); assert.doesNotMatch(said('--tools'),/Edit|Write/); assert.equal(said('--disallowedTools'),'Read(./home/**)','the login in its room stays unread'); writeSync(fakeSpawn.call.options.stdio[2],'warming\nauth expired\n'); r.child.emit('exit',1,null); await r.finished; const hum=fields.at(-1); assert.match(hum.exit,/code=1/); assert.equal(hum.breath,'refused'); assert.match(hum.why,/forge-body-died.*last words: warming auth expired$/); assert.ok(await gone(r.body)); assert.equal(await readFile(auth,'utf8'),'secret'); });
test('a second wake on one bearing takes a fresh room once the first burned',async t=>{const {root,auth}=await fixture(t); const ask={place:'herm-lanai',doorsOnly:true,island:'forge',cap:'codex-cli',prompt}; const first=await launchPorch(ask,{house:root,authFile:auth,spawn:fakeSpawn,card:bare}); writeSync(fakeSpawn.call.options.stdio[1],'first\n'); first.child.emit('exit',0,null); await first.finished; assert.ok(await gone(first.body)); const second=await launchPorch(ask,{house:root,authFile:auth,spawn:fakeSpawn,card:bare}); assert.equal(second.ok,true); assert.equal(second.body,first.body); writeSync(fakeSpawn.call.options.stdio[1],'second\n'); assert.equal(await readFile(join(second.log,'stdout.log'),'utf8'),'second\n','no first breath residue'); second.child.emit('exit',0,null); await second.finished; });
test('malformed wake refuses before creating a body',async t=>{const {root,auth}=await fixture(t); const r=await launchPorch({place:'herm-lanai',doorsOnly:true,island:'forge',cap:'codex-cli',prompt:'hello'},{house:root,authFile:auth,spawn:fakeSpawn,card:bare}); assert.equal(r.code,'launch-prompt-malformed'); });
test('named breaths get separate rooms',async t=>{const {root,auth}=await fixture(t); const ask={place:'herm-lanai',doorsOnly:true,island:'forge',cap:'codex-cli',prompt}; const one=await launchPorch({...ask,breath:'lar://forge/ha.ka.ba/shrine/spirit/serpent/porch.opens.host'},{house:root,authFile:auth,spawn:fakeSpawn,card:bare}); const two=await launchPorch({...ask,breath:'lar://forge/ha.ka.ba/shrine/spirit/other/porch.opens.host'},{house:root,authFile:auth,spawn:fakeSpawn,card:bare}); assert.notEqual(one.body,two.body,'two pets on one bearing take two rooms'); assert.match(one.body,/-[0-9a-f]{16}$/); one.child.emit('exit',0,null); two.child.emit('exit',0,null); await Promise.all([one.finished,two.finished]); });
test('the burn runs through the fs it is handed, after the hum lands, even when the put refuses',async t=>{const {root,auth}=await fixture(t); const calls=[]; const fs={rm:async(path,options)=>calls.push(['rm',path,options])}; const r=await launchPorch({place:'herm-lanai',doorsOnly:true,island:'forge',cap:'codex-cli',prompt},{house:root,authFile:auth,spawn:fakeSpawn,card:bare,fs,put:async f=>{calls.push(['put',f.breath]); if(f.breath!=='om') throw new Error('door shut');}}); r.child.emit('exit',null,'SIGKILL'); await assert.rejects(r.finished,/door shut/); const rmAt=calls.findIndex(c=>c[0]==='rm'); assert.ok(rmAt>calls.findIndex(c=>c[0]==='put'&&c[1]==='refused'),'the room burns after the end lands'); assert.deepEqual(calls[rmAt].slice(1),[r.body,{recursive:true,force:true}]); assert.equal(calls.filter(c=>c[0]==='rm').length,1); });
test("a Codex room carries Iris's CLI hand: the one rule that lets `lares` run unasked, in the room's own CODEX_HOME; a Claude room carries none",async t=>{const {root,auth}=await fixture(t); const codex=await launchPorch({place:'herm-lanai',doorsOnly:true,island:'forge',cap:'codex-cli',prompt},{house:root,authFile:auth,spawn:fakeSpawn,card:bare}); assert.equal(fakeSpawn.call.options.env.CODEX_HOME,codex.home); assert.equal(await readFile(join(codex.home,'rules','lares.rules'),'utf8'),LANAI_CODEX_RULES); codex.child.emit('exit',0,null); await codex.finished; const claude=await launchPorch({place:'herm-lanai',doorsOnly:true,island:'forge',cap:'claude-cli',prompt:'lares spirit om serpent stream=lar:///ha.ka.ba/shrine/spirit/serpent/porch.holds.both'},{house:root,authFile:auth,spawn:fakeSpawn,card:bare}); assert.equal(await gone(join(claude.home,'rules')),true); claude.child.emit('exit',0,null); await claude.finished; });

test("RED the porch says om as the forge does: the card rides the turn, the body hears which stream it serves, and no room writes a hook",async t=>{
  const {root,auth}=await fixture(t); const breath='lar://forge/ha.ka.ba/shrine/spirit/serpent/porch.opens.host';
  for (const cap of ['codex-cli','claude-cli']) {
    const asked=[];
    const r=await launchPorch({place:'herm-lanai',doorsOnly:true,island:'forge',cap,prompt,breath},{house:root,authFile:auth,spawn:fakeSpawn,card:async line=>{asked.push(line); return 'THE CARD WHOLE';}});
    assert.deepEqual(asked,[prompt]);
    assert.ok(fakeSpawn.call.heard.includes('THE CARD WHOLE')&&fakeSpawn.call.heard.trimEnd().endsWith(prompt),'the card, then the line that reads it fresh');
    assert.equal(fakeSpawn.call.options.env.LARES_SUMMONED,`serpent@${breath}`,'unnamed, its ah lands on the shrine root, never its stream');
    assert.equal(fakeSpawn.call.options.env.LARES_CARD_HANDED,'1');
    assert.equal(fakeSpawn.call.options.env.LARES_WORK,'read','a lanai body reads only');
    assert.equal(await gone(join(r.home,'config.toml')),true);
    r.child.emit('exit',0,null); await r.finished;
  }
});

test('RED a lanai body that ends clean and silent reads refused with the log\'s last words; a returned one hums bare',async t=>{
  const {root,auth}=await fixture(t); const ask={place:'herm-lanai',doorsOnly:true,island:'forge',cap:'claude-cli',prompt};
  for (const [added,returned,breath,why] of [[[],null,'refused',/forge-body-silent.*the house went dark/],[['cc33'],null,'hum',/last words: the house went dark/],[[],'x','hum',null]]) {
    const fields=[], under=['aa11'];
    const r=await launchPorch(ask,{house:root,authFile:auth,spawn:fakeSpawn,card:bare,put:async f=>fields.push(f),standing:async()=>({stood:fields[0]?.stood,...(returned?{returned}:{})}),steps:async()=>[...under]});
    under.push(...added); writeSync(fakeSpawn.call.options.stdio[1],'the house went dark\n'); r.child.emit('exit',0,null); await r.finished;
    const end=fields.at(-1); assert.equal(fields[0].stood,'aa11'); assert.equal(end.breath,breath); assert.equal(end.log,'');
    if (why) assert.match(end.why,why); else assert.equal(end.why,undefined);
  }
});

test('RED a body outlives the keeper that asked for it: its own witness hears its end, lands it and burns the room',async t=>{
  const {root,auth}=await fixture(t); const { spawn } = await import('node:child_process'); const { chmod, readFile, writeFile, access } = await import('node:fs/promises');
  const { witnessArgs } = await import('./porch-launch.mjs');
  // A stand-in `lares` keeps every put; a stand-in `claude` works until a file stands, so the test ends it by an act.
  const bin=join(root,'bin'), puts=join(root,'puts'), go=join(root,'go'); await (await import('node:fs/promises')).mkdir(bin,{recursive:true});
  await writeFile(join(bin,'lares.mjs'),`import { appendFileSync } from 'node:fs'; const a=process.argv.slice(2); if (a[0]==='put') appendFileSync(${JSON.stringify(puts)}, a.find(x=>x.startsWith('fields='))+'\\n'); else if (a.includes('spirit') || a[0]==='act') console.log(JSON.stringify({ok:true,data:{card:'one',text:'the card'}})); else process.exit(1);\n`);
  await writeFile(join(bin,'lares'),`#!/bin/sh\nexec '${process.execPath}' '${join(bin,'lares.mjs')}' "$@"\n`); await chmod(join(bin,'lares'),0o755);
  await writeFile(join(bin,'claude'),`#!/bin/sh\ncat ${go}\n`); await chmod(join(bin,'claude'),0o755);
  await new Promise((done,fail)=>{ const p=spawn('mkfifo',[go]); p.once('error',fail); p.once('exit',c=>c===0?done():fail(new Error(`mkfifo ${c}`))); });
  const ask={place:'herm-lanai',doorsOnly:true,island:'forge',cap:'claude-cli',prompt,model:null,breath:null};
  const words=witnessArgs(ask,{title:'lar:///ha.ka.ba/shrine/spirit/serpent/one',house:root,authFile:auth,shore:null});
  // The keeper: it starts the witness and goes at once.
  const keeper=`import { witnessBody } from ${JSON.stringify(new URL('./porch-launch.mjs',import.meta.url).href)}; const r=await witnessBody(${JSON.stringify(ask)},${JSON.stringify({title:'lar:///ha.ka.ba/shrine/spirit/serpent/one',house:root,authFile:auth})}); console.log(r.pid);`;
  assert.ok(words.includes(`house=${root}`));
  const out=join(root,'out'); const { openSync, closeSync, watch } = await import('node:fs'); const fd=openSync(out,'a');
  const code=await new Promise(done=>spawn(process.execPath,['--input-type=module','-e',keeper],{stdio:['ignore',fd,fd],env:{...process.env,LAR_ROOT:root,PATH:`${bin}:${process.env.PATH}`,LARES_BIN:join(bin,'lares.mjs')}}).once('exit',done)); closeSync(fd);
  assert.equal(code,0,await readFile(out,'utf8'));
  const landed=async()=>(await readFile(puts,'utf8').catch(()=>'')).trim().split('\n').filter(Boolean).map(l=>JSON.parse(l.slice(7)));
  const until=want=>new Promise(done=>{ const look=async()=>{ const got=await landed(); if(want(got)){ w.close(); done(got); } }; const w=watch(root,look); void look(); });
  const [om]=await until(got=>got.length>0); assert.equal(om.breath,'om');
  await writeFile(go,'its last words\n');
  const end=(await until(got=>got.length>1)).at(-1);
  assert.deepEqual([end.breath,end.exit,end.log],['hum','code=0 signal=none','']); assert.match(end.why,/its last words/);
});

test('RED a room whose body and witness went with the machine lands its end and burns; a living, foreign or unnamed room stays',async t=>{
  const {root}=await fixture(t); const { mkdir } = await import('node:fs/promises'); const { closeLostRoom, lostRooms } = await import('./porch-launch.mjs');
  const parent=join(root,'realms','herm','lanai'), title='lar:///ha.ka.ba/shrine/spirit/serpent/one';
  const room=async(name,owners)=>{ await mkdir(join(parent,name,'log'),{recursive:true}); await writeFile(join(parent,name,'log','stderr.log'),'the lights went out\n'); if (owners) await writeFile(join(parent,name,'room.json'),JSON.stringify({title,island:'herm',cap:'claude-cli',owners:owners.map(o=>JSON.stringify(o))})); };
  const at=(pid,host='here')=>({pid,start:'7',host});
  await room('gone',[at(1),at(2)]); await room('witnessed',[at(1),at(3)]); await room('working',[at(3),at(2)]); await room('elsewhere',[at(1,'there'),at(2,'there')]); await room('unnamed',null);
  const lost=await lostRooms(root,{host:'here',probe:pid=>pid===3});
  assert.deepEqual(lost.map(r=>r.body),[join(parent,'gone')]);
  const fields=[]; const hands={put:async f=>{fields.push(f);},standing:async()=>({stood:'none'}),steps:async()=>['aa11']};
  await assert.rejects(closeLostRoom(lost[0],{...hands,put:async()=>{throw new Error('door down');}}),/door down/); assert.equal(await gone(lost[0].body),false,'an end that did not land keeps the room');
  await closeLostRoom(lost[0],hands); assert.equal(await gone(lost[0].body),true);
  assert.deepEqual([fields[0].breath,fields[0].refused,fields[0].exit,fields[0].log],['refused','forge-body-died','code=none signal=lost','']); assert.match(fields[0].why,/the lights went out/);
  assert.equal((await lostRooms(root,{host:'here',probe:pid=>pid===3})).length,0);
});

test('RED a room hands its conversation to the memory intake before it burns; a copy that fails keeps the room, and the next keeper burns it with no second end',async t=>{
  const {root,auth}=await fixture(t); const { mkdir, readdir } = await import('node:fs/promises'); const { closeLostRoom, lostRooms } = await import('./porch-launch.mjs');
  const title='lar:///ha.ka.ba/shrine/spirit/serpent/one', ask={place:'herm-lanai',doorsOnly:true,island:'herm',cap:'claude-cli',prompt}, fields=[];
  const said='{"type":"user","message":"why the second recipe left"}\n', aside='{"type":"assistant"}\n';
  const work=async(extra={})=>{ const r=await launchPorch(ask,{house:root,authFile:auth,title,spawn:fakeSpawn,card:bare,put:async f=>{fields.push(f);},standing:async()=>({returned:'x'}),...extra});
    await mkdir(join(r.home,'projects','-room','s1','subagents'),{recursive:true}); await writeFile(join(r.home,'projects','-room','s1.jsonl'),said); await writeFile(join(r.home,'projects','-room','s1','subagents','a.jsonl'),aside); await mkdir(join(r.home,'projects','-room','s1','tool-results')); await writeFile(join(r.home,'projects','-room','s1','tool-results','t.txt'),'a long answer');
    r.child.emit('exit',0,null); await r.finished; return r; };
  const first=await work(); assert.equal(await gone(first.body),true);
  const intake=join(root,'sensoriums','intake','claude'), [room]=await readdir(intake), kept=join(intake,room);
  assert.equal(await readFile(join(kept,'projects','-room','s1.jsonl'),'utf8'),said); assert.equal(await readFile(join(kept,'projects','-room','s1','subagents','a.jsonl'),'utf8'),aside);
  const source=JSON.parse(await readFile(join(kept,'source.json'),'utf8'));
  assert.deepEqual([source.stream,source.pet,source.harness,source.sessions,source.room,source.cwd,Object.keys(source.files).length],[title,'serpent','claude',['s1'],room,first.body,3]);
  assert.equal(await readFile(join(kept,'projects','-room','s1','tool-results','t.txt'),'utf8'),'a long answer','what a transcript points at crosses with it');
  assert.deepEqual((await readdir(kept)).sort(),['projects','source.json'],'neither the sign-in link nor a half copy crosses'); assert.equal((await stat(kept)).mode & 0o777,0o700);
  await work(); assert.deepEqual((await readdir(intake)).sort(),[room,`${room}-2`],'a second life never writes over the first');
  // A copy that fails: the end landed once, the room stands, and the next keeper hands it over and burns it.
  const third=await work({keep:async()=>{ throw new Error('the disk is full'); }}); assert.equal(await gone(third.body),false);
  const ends=fields.length, [lost]=await lostRooms(root,{probe:()=>false}); assert.deepEqual([lost.body,lost.ended],[third.body,true]);
  await closeLostRoom(lost,{put:async f=>{fields.push(f);},standing:async()=>({}),steps:async()=>null});
  assert.equal(await gone(third.body),true); assert.equal(fields.length,ends,'no second end'); assert.ok((await readdir(intake)).includes(`${room}-3`));
});

test('RED a reader that ends with no return leaves its answer on its trail, ahead of its end; a returned one leaves none',async t=>{
  const {root,auth}=await fixture(t); const breath='lar://forge/ha.ka.ba/shrine/spirit/serpent/porch.opens.host';
  for (const returned of [null,'x']) {
    const seen=[];
    const r=await launchPorch({place:'herm-lanai',doorsOnly:true,island:'forge',cap:'codex-cli',prompt,breath},{house:root,authFile:auth,spawn:fakeSpawn,card:bare,
      put:async f=>seen.push(['put',f.breath]), ah:async(words,at)=>seen.push(['ah',words,at]), standing:async()=>{ if(returned) return {returned}; throw new Error('the house sleeps'); }});
    writeSync(fakeSpawn.call.options.stdio[1],'THE WHOLE ANSWER\nin two lines\n'); writeSync(fakeSpawn.call.options.stdio[2],'progress noise\n');
    r.child.emit('exit',0,null); await r.finished;
    const ahs=seen.filter(s=>s[0]==='ah');
    if (returned) { assert.equal(ahs.length,0); continue; }
    assert.equal(ahs.length,1);
    assert.match(ahs[0][1],/THE WHOLE ANSWER\nin two lines$/); assert.doesNotMatch(ahs[0][1],/progress noise/);
    assert.deepEqual(ahs[0][2],{pet:'serpent',summoned:`serpent@${breath}`});
    assert.deepEqual(seen.map(s=>s[0]),['put','ah','put'],'the words land ahead of the end');
    assert.ok(await gone(r.body));
  }
});

test('RED words no door takes rest beside the run state, never burned with the room',async t=>{
  const {root,auth}=await fixture(t); const { readdir } = await import('node:fs/promises');
  const r=await launchPorch({place:'herm-lanai',doorsOnly:true,island:'forge',cap:'claude-cli',prompt},{house:root,authFile:auth,spawn:fakeSpawn,card:bare,ah:async()=>{ throw new Error('no door'); }});
  writeSync(fakeSpawn.call.options.stdio[1],'only copy of the answer\n'); r.child.emit('exit',0,null); await r.finished;
  const dir=join(root,'run','porch','unlanded'), [name]=await readdir(dir);
  assert.match(await readFile(join(dir,name),'utf8'),/only copy of the answer/);
  assert.equal((await stat(join(dir,name))).mode&0o777,0o600);
  assert.ok(await gone(r.body));
});

test('RED: a hand whose release leaves under it lands its next word through the release that stands', async () => {
  const house=await mkdtemp(join(tmpdir(),'porch-cleared-')), old=join(house,'cli/old/lares.mjs'), now=join(house,'cli/current/packages/lares-cli/bin/lares.mjs'), said=join(house,'said');
  const keep={LARES_BIN:process.env.LARES_BIN,LAR_ROOT:process.env.LAR_ROOT};
  try {
    for (const [bin,word] of [[old,'old'],[now,'now']]) { await mkdir(join(bin,'..'),{recursive:true}); await writeFile(bin,`import {appendFileSync} from 'node:fs'; appendFileSync(${JSON.stringify(said)},'${word} ');\n`); }
    Object.assign(process.env,{LARES_BIN:old,LAR_ROOT:house});
    const {porchHands}=await import('./porch-launch.mjs');
    const {put}=porchHands('lar:///ha.ka.ba/shrine/spirit/serpent/one','herm');
    await put({breath:'ah'});
    await rm(old);
    await put({breath:'hum'});
    assert.equal(await readFile(said,'utf8'),'old now ');
  } finally {
    for (const [key,value] of Object.entries(keep)) if (value===undefined) delete process.env[key]; else process.env[key]=value;
    await rm(house,{recursive:true,force:true});
  }
});

test('RED the porch\'s ah hand lands through `lares spirit ah` under the body\'s summons; a queued write reads landed',async t=>{
  const {root}=await fixture(t); const { porchHands } = await import('./porch-launch.mjs');
  const bin=join(root,'lares.mjs'), seen=join(root,'seen');
  await writeFile(bin,`import { readFileSync, writeFileSync } from 'node:fs'; writeFileSync(${JSON.stringify(seen)}, JSON.stringify([process.argv.slice(2), process.env.LARES_SUMMONED, readFileSync(0,'utf8')])); process.exit(Number(process.env.STAND_IN_EXIT ?? 6));`);
  const {ah}=porchHands('lar:///ha.ka.ba/shrine/spirit/serpent/one','herm',{call:[process.execPath,[bin]]});
  await ah('words',{pet:'serpent',summoned:'serpent@lar://herm/x'});
  assert.deepEqual(JSON.parse(await readFile(seen,'utf8')),[['spirit','ah','serpent'],'serpent@lar://herm/x','words']);
  process.env.STAND_IN_EXIT='1'; t.after(()=>{ delete process.env.STAND_IN_EXIT; });
  await assert.rejects(ah('words',{pet:'serpent',summoned:'serpent'}),/exited 1/);
});
