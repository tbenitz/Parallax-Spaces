// Run against a local static server. Intercept .pack files to emulate
// byte ranges even on a development server that only returns whole rows.
const {chromium}=require('playwright'),fs=require('fs'),assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME,args:['--enable-unsafe-swiftshader']});
 try{
   const page=await browser.newPage({viewport:{width:900,height:550},reducedMotion:'reduce'});
   const errors=[];
   page.on('pageerror',e=>errors.push(e.message));
   page.setDefaultTimeout(90000);
   const base=process.env.SERVER||'http://127.0.0.1:8080';
   const ranges=[];
   await page.route('**/*.pack*',async route=>{
     const req=route.request(),m=req.headers().range.match(/bytes=(\d+)-(\d+)/);
     const name=new URL(req.url()).pathname.split('/').pop();
     assert.match(name,/^\d+-[0-4]\.pack$/);
     const file=fs.readFileSync('art/fields/'+name);
     const slice=file.subarray(+m[1],+m[2]+1);
     assert.equal(slice.readUInt32LE(4)+8,slice.length);
     ranges.push(slice.length);
     await route.fulfill({status:206,headers:{'content-range':'bytes '+m[1]+'-'+m[2]+'/'+file.length},body:slice})
   });
   await page.goto(base+'/index.html?scene=7');
   for(const id of [6,7,12,6]){
     if(ranges.length)await page.evaluate(i=>{
       const button=document.getElementById(i>focusId?'nextPlace':'prevPlace');
       for(let j=0;j<50&&focusId!==i;j++)button.click()
     },id);
     await page.waitForFunction(i=>Fields.stats().hdId===i&&!Fields.stats().pending,id);
     const [s,glError]=await page.evaluate(()=>[Fields.stats(),renderer.getContext().getError()]);
     assert.equal(glError,0);
     assert.equal(s.hd,1);assert(s.ready<=3);
     assert.equal(s.bytes,s.hdBytes+s.compactBytes);
     if(s.bc1){
       assert.equal(s.hdBytes,3538944);
       assert.equal(s.compactBytes,s.ready*1382400)
     }
   }
   assert.deepEqual(errors,[]);
   console.log('Range requests and room transitions passed',ranges)
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
