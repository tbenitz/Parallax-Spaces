'use strict';
const $=id=>document.getElementById(id);
const icons={
  cube:'M12 2L3 7v10l9 5 9-5V7ZM3 7l9 5 9-5M12 12v10M7.5 4.5l9 5',
  search:'M16 16l5 5 M18 10.5a7.5 7.5 0 1 0-15 0 7.5 7.5 0 1 0 15 0',
  grid:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',shuffle:'M3 5h2c6 0 8 14 14 14h2m-3-3 3 3-3 3M3 19h2q3 0 5-4m4-6q2-4 5-4h2m-3-3 3 3-3 3',
  keyboard:'M4 5h16q2 0 2 2v10q0 2-2 2H4q-2 0-2-2V7q0-2 2-2M6 9h.1M10 9h.1M14 9h.1M18 9h.1M6 12h.1M10 12h.1M14 12h.1M18 12h.1M8 15h8',
  link:'M10 13a4.7 4.7 0 0 0 7 .3l3-3a4.7 4.7 0 1 0-6.6-6.7L11.8 5M14 11a4.7 4.7 0 0 0-7-.3l-3 3a4.7 4.7 0 1 0 6.6 6.7l1.6-1.4',
  pause:'M6 4h4v16H6z M14 4h4v16h-4z',play:'M6 3v18l14-9z',
  prev:'M15 5l-7 7 7 7',next:'M9 5l7 7-7 7',
  full:'M9 3H3v6M15 3h6v6M3 15v6h6M21 15v6h-6',
  exit:'M3 9h6V3M15 3v6h6M3 15h6v6M21 15h-6v6',
  pan:'M12 2v20M2 12h20M9 5l3-3 3 3M9 19l3 3 3-3M5 9l-3 3 3 3M19 9l3 3-3 3',
  motion:'M2 12h4l3-9 5 18 3-9h5',down:'M5 9l7 7 7-7',
  person:'M13 7a4 4 0 1 0-8 0 4 4 0 1 0 8 0M2 21v-2a5 5 0 0 1 5-5h4a5 5 0 0 1 5 5v2M17 4q5 3 0 7M18 14q4 1 4 6v1',
  bulb:'M9 18h6M10 21h4M9 15q0-1-2-3a6.5 6.5 0 1 1 10 0q-2 2-2 3Z',
  cam:'M4 6h10q2 0 2 2v8q0 2-2 2H4q-2 0-2-2V8q0-2 2-2M16 10l6-3v10l-6-3',
  close:'M5 5l14 14 M5 19L19 5'
};
const icon=name=>'<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+icons[name]+'"/></svg>';
document.querySelectorAll('[data-icon]').forEach(e=>e.insertAdjacentHTML('afterbegin',icon(e.dataset.icon)));
const params=new URLSearchParams(location.search);
const embed=params.has('embed'),reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
const stage=$('stage'),lib=$('library'),preset=$('preset'),dialog=$('dialog');
let filter=0,results=SPACES,dragging=false,visible=true,last=0,hold=0,quietTimer;
for(let key of ['people','lights','auto','playing'])state[key]=params.has(key)?params.get(key)!=='0':!(reduced&&['auto','playing'].includes(key));
if(params.has('seed'))state.time=rand(Number(params.get('seed'))||0)*7;
else if(embed)state.time=Math.random()*5;
const normalize=s=>s.normalize('NFD').replace(/[\u0300-\u036f’']/g,'').toLowerCase();
function populate(){
  let query=normalize($('search').value).trim();
  results=SPACES.filter(s=>{
    const keys=s.outside?OUTDOOR:INDOOR;
    let terms=[s.name,s.group,s.tags,...s.actions.concat(s.effects).map(k=>keys[k])].join(' ');
    return (!filter||(filter===2)===s.outside)&&query.split(/\s+/).every(t=>normalize(terms).includes(t))
  });
  if(embed)return;
  lib.replaceChildren();
  if(!results.length){
    lib.innerHTML='<div class="empty">No matching spaces. Try a different search.</div>';return
  }
  for(let s of results){
    const b=document.createElement('button');
    b.dataset.id=s.id;b.className='item';
    b.innerHTML='<i class="thumb" style="background-position:'+((s.id%7)*100/6)+'% '+(Math.floor(s.id/7)*100/9)+'%"></i><span><b>'+s.name+'</b><small>'+s.group+'</small></span>';
    b.onclick=()=>{select(s.id);if(innerWidth<=850)window.scrollTo({top:0,behavior:reduced?'instant':'smooth'})};
    lib.append(b)
  }
  highlight(false)
}
function highlight(scroll=true){
  const old=lib.querySelector('[aria-current=true]');
  if(old){old.removeAttribute('aria-current');old.querySelector('em')?.remove()}
  const b=lib.querySelector('[data-id="'+state.id+'"]');if(!b)return;
  b.setAttribute('aria-current','true');
  b.insertAdjacentHTML('beforeend','<em aria-hidden="true"><i></i><i></i><i></i></em>');
  if(scroll&&innerWidth>850)b.scrollIntoView({block:'nearest'})
}
function sync(){
  document.body.classList.toggle('paused',!state.playing);
  $('play').innerHTML=icon(state.playing?'pause':'play');$('play').setAttribute('aria-label',state.playing?'Pause':'Play');
  $('badge').lastElementChild.textContent=state.playing?'Live':'Paused';
  for(let k of ['people','lights','auto'])$(k).setAttribute('aria-pressed',state[k]);
  state.dirty=true;
}
function select(id,initial=false){
  const s=SPACES[id];state.id=id;state.pan=state.target=state.vertical=state.tilt=0;
  if(!initial)state.time=0;hold=0;
  state.mode='mix';
  $('type').textContent=s.outside?'Outdoor':'Indoor';
  $('group').textContent=s.group;$('name').textContent=s.name;
  $('count').textContent=String(s.id+1).padStart(2,'0');
  $('scene').setAttribute('aria-label',s.name+'. Drag to move the camera.');
  document.title=s.name+' · Parallax Spaces';
  preset.replaceChildren(new Option('Scene mix','mix'));
  let source=s.outside?OUTDOOR:INDOOR;
  for(let [label,items] of [['Performances',s.actions],['Atmosphere',s.effects]]){
    const group=document.createElement('optgroup');group.label=label;
    for(let k of items)group.append(new Option(source[k],k));
    preset.append(group)
  }
  preset.append(new Option('Empty space','still'));
  if(initial&&Array.from(preset.options).some(o=>o.value===params.get('activity'))){
    state.mode=preset.value=params.get('activity');if(state.mode==='still')state.people=false
  }
  sync();highlight();background(s);
}
function step(dir){
  if(!results.length)return;
  let idx=results.findIndex(s=>s.id===state.id);
  let next=idx<0?(dir<0?results.length-1:0):(idx+dir+results.length)%results.length;
  select(results[next].id)
}
$('next').onclick=()=>step(1);$('prev').onclick=()=>step(-1);
$('shuffle').onclick=()=>{
  const candidates=results.filter(s=>s.id!==state.id);
  if(candidates.length)select(candidates[Math.floor(Math.random()*candidates.length)].id);
  else if(results.length)select(results[0].id)
};
$('search').oninput=()=>{populate();lib.scrollTop=0};
$('search').onkeydown=e=>{if(e.key==='Enter'&&results.length){select(results[0].id);$('search').blur();window.scrollTo(0,0)}};
Array.from($('filters').children).forEach((b,i)=>b.onclick=()=>{
  filter=i;for(let k of $('filters').children)k.setAttribute('aria-pressed',k===b);
  populate();lib.scrollTop=0;
  if(results.length&&!results.some(s=>s.id===state.id))select(results[0].id)
});
preset.onchange=()=>{
  state.mode=preset.value;state.time=0;hold=0;
  if(state.mode==='still')state.people=false;
  else if(SPACES[state.id].actions.includes(state.mode)||state.mode==='mix')state.people=true;
  sync()
};
$('depth').onclick=()=>{location.href='room.html?scene='+(state.id<50?state.id+1:1)};
$('wall').onclick=()=>{location.href='wall.html?scene='+(state.id+1)};
$('play').onclick=()=>{state.playing=!state.playing;sync()};
for(let k of ['auto','people','lights'])$(k).onclick=()=>{
  state[k]=!state[k];
  if(k==='auto'){hold=0;state.target=state.pan;state.vertical=state.tilt}
  if(k==='people'&&state.people&&state.mode==='still')preset.value=state.mode='mix';
  sync()
};
function expanded(){return !!document.fullscreenElement||stage.classList.contains('expanded')}
function screenChanged(){
  $('full').innerHTML=icon(expanded()?'exit':'full');document.body.classList.remove('quiet');showHUD();resize();
}
$('full').onclick=async()=>{
  if(document.fullscreenElement)return document.exitFullscreen();
  if(stage.classList.contains('expanded'))stage.classList.remove('expanded');
  else try{await stage.requestFullscreen()}catch{stage.classList.add('expanded')}
  screenChanged()
};
document.addEventListener('fullscreenchange',screenChanged);
function showHUD(){
  clearTimeout(quietTimer);document.body.classList.remove('quiet');
  if(expanded())quietTimer=setTimeout(()=>document.body.classList.add('quiet'),2700)
}
stage.addEventListener('pointermove',showHUD);stage.addEventListener('pointerdown',showHUD);
let panOrigin;
canvas.onpointerdown=e=>{
  canvas.setPointerCapture(e.pointerId);dragging=true;
  panOrigin=[e.clientX,e.clientY,state.pan,state.tilt];state.target=state.pan;state.vertical=state.tilt
};
canvas.onpointermove=e=>{
  if(!dragging)return;
  state.target=clamp(panOrigin[2]+(e.clientX-panOrigin[0])*3.6/canvas.clientWidth,-1,1);
  state.vertical=clamp(panOrigin[3]+(e.clientY-panOrigin[1])*3.4/canvas.clientHeight,-1,1);
  state.dirty=true
};
canvas.onlostpointercapture=()=>{dragging=false;hold=state.time+3.4};
canvas.ondblclick=()=>{if(!embed)$('full').click()};
$('close').onclick=()=>dialog.close();
function show(title){dialog.querySelector('h2').textContent=title;$('body').replaceChildren();dialog.showModal()}
$('keys').onclick=()=>{
  show('Keyboard shortcuts');
  for(let row of [['Previous / next','←  →'],['Pause or play','Space'],['Toggle people','P'],['Lighting','L'],['Auto pan','A'],['Shuffle','R'],['Fullscreen','F'],['Search','/'],['Shortcuts','?']]){
    let e=document.createElement('div');e.className='keys';e.innerHTML='<span>'+row[0]+'</span><kbd>'+row[1]+'</kbd>';$('body').append(e)
  }
};
$('share').onclick=()=>{
  show('Share '+SPACES[state.id].name);
  const u=new URL(location.href);u.hash='';u.search='';u.searchParams.set('scene',state.id+1);
  u.searchParams.set('activity',state.mode);
  for(let k of ['people','lights','auto','playing'])u.searchParams.set(k,+state[k]);
  const link=u.href;u.searchParams.set('embed','1');
  for(let [label,txt] of [['Copy link',link],['Copy embed code','<iframe title="'+SPACES[state.id].name+'" src="'+u.href.replaceAll('&','&amp;')+'" style="aspect-ratio:1.6;width:100%;border:0" loading="lazy"></iframe>']]){
    let area=document.createElement('textarea');area.readOnly=true;area.rows=label==='Copy link'?3:5;area.value=txt;
    area.setAttribute('aria-label',label);
    let copy=document.createElement('button');copy.textContent=label;
    copy.onclick=async()=>{area.select();try{await navigator.clipboard.writeText(txt);copy.textContent='Copied'}catch{copy.textContent=document.execCommand('copy')?'Copied':'Select and copy'}};
    $('body').append(area,copy)
  }
  if(location.protocol==='file:')$('body').append('These links use the local folder. Open the hosted gallery for public links.')
};
document.addEventListener('keydown',e=>{
  if(dialog.open||e.ctrlKey||e.altKey||e.metaKey)return;
  let k=e.key.toLowerCase();
  if(k==='escape'&&stage.classList.contains('expanded'))return $('full').click();
  if(['INPUT','SELECT','TEXTAREA'].includes(e.target.tagName)){if(k==='escape')e.target.blur();return}
  if(k==='/'&&!expanded()){e.preventDefault();$('search').focus();return}
  const key=({arrowright:'next',arrowleft:'prev',' ':'play',r:'shuffle',l:'lights',p:'people',a:'auto',f:'full','?':'keys'})[k];
  if(key&&(!expanded()||key!=='keys')){e.preventDefault();$(key).click();showHUD()}
});
function resize(){
  let w=canvas.clientWidth,h=canvas.clientHeight;
  let density=Math.min(1.6,devicePixelRatio,1600/Math.max(1,w),1200/Math.max(1,h));
  canvas.width=Math.max(1,Math.round(w*density));canvas.height=Math.max(1,Math.round(h*density));state.dirty=true
}
new ResizeObserver(resize).observe(stage);
new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;last=0;state.dirty=true}).observe(stage);
function animate(now){
  requestAnimationFrame(animate);
  if(!visible||document.hidden)return;
  const dt=last?Math.min(.09,(now-last)/1000):0;
  const moving=Math.abs(state.pan-state.target)+Math.abs(state.tilt-state.vertical)>.0004;
  const small=canvas.clientWidth<240;
  if(last&&dt<(small?.066:.015)&&!state.dirty)return;
  last=now;
  if(state.playing&&!small)state.time+=dt;
  if(!small&&state.playing&&state.auto&&!dragging&&state.time>hold){
    state.target=.83*sin(state.time*.36+state.id*2.91);
    state.vertical=.3*sin(state.time*.48+state.id)
  }
  const k=1-Math.exp(-dt*(dragging?22:4.3));
  state.pan=mix(state.pan,state.target,k);state.tilt=mix(state.tilt,state.vertical,k);
  if(state.dirty||moving||state.playing&&!small){paint();state.dirty=false}
}
// A parent can drive multiple windows with a normalized camera and no per-frame DOM reads.
addEventListener('message',e=>{
  if(!embed||e.source!==parent||e.data?.type!=='parallax-spaces')return;
  const msg=e.data;
  if(Number.isFinite(msg.x)){state.auto=false;state.target=clamp(msg.x,-1,1)}
  if(Number.isFinite(msg.y)){state.auto=false;state.vertical=clamp(msg.y,-1,1)}
  for(let k of ['people','lights','playing','auto'])if(typeof msg[k]==='boolean')state[k]=msg[k];
  state.dirty=true;
});
populate();resize();select(clamp(parseInt(params.get('scene'),10)||1,1,70)-1,true);requestAnimationFrame(animate);
$('goCity').onclick=()=>location.href='city.html?scene='+(state.id+1);
