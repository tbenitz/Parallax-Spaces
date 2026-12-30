// Run with node test/check.cjs. No packages needed for the geometry checks.
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const assert=require('node:assert/strict');
process.chdir(path.resolve(__dirname,'..'));
const html=fs.readFileSync('room.html','utf8');
const selector=html.match(/<select id="action3d"[^>]*>([^]*?)<\/select>/)[1];
assert.deepEqual([...selector.matchAll(/<option value="(\w+)">[^<]+<\/option>/g)].map(m=>m[1]),
  ['walk','shop','browse','wave','point','cheer','wait']);
assert.equal((html.match(/id="switches"/g)||[]).length,1);
const runtime=vm.createContext({Image:class {},document:{querySelector:()=>null},assert,fs,console});
for(const src of ['catalog.js','cast.js','scene.js'])vm.runInContext(fs.readFileSync(src,'utf8'),runtime,{filename:src});
vm.runInContext(`
assert.equal(SPACES.length,70);
assert.equal(new Set(SPACES.map(s=>s.name)).size,70);
for(let outside of [false,true]){
  const set=SPACES.filter(s=>s.outside===outside);
  assert.equal(set.length,outside?20:50);
  const names=new Set(set.flatMap(s=>s.actions.concat(s.effects)));
  assert.deepEqual([...names].sort(),Object.keys(outside?OUTDOOR:INDOOR).sort());
  assert.equal(names.size,outside?30:20)
}
let samples=0;
for(let s of SPACES){
  assert.equal(fs.readFileSync('art/'+s.id+'.webp').toString('ascii',8,12),'WEBP');
  for(let a of s.actions)for(let seed of [0,1,2,3,5,6,7,11]){
    const duration=placement(s,a,0,seed).duration;
    assert.ok(duration>0&&Number.isFinite(duration));
    for(let frame=0;frame<90;frame++){
      const p=placement(s,a,duration*frame/90,seed);
      assert.ok(Number.isFinite(p.x+p.y+p.h+p.amount+p.distance));
      assert.ok(p.y<650&&p.h>0);
      if(s.id===52&&a==='guitar'){
        assert.ok(p.x>280&&p.x<410&&p.y<502);
      }else{
        // Foreground floor must be clear even at maximum vertical pan.
        assert.ok(p.y-s.floor*H>12,s.name+' / '+a)
      }
      if(s.id===64)assert.ok(p.x>675);
      if(s.id===67)assert.ok(p.x>460&&p.x<760);
      samples++
    }
  }
}
console.log('70 locations, 50 activities and '+samples+' route samples passed.');
`,runtime);
