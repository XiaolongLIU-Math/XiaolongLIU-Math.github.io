'use strict';
const nextPaint=()=>new Promise(r=>requestAnimationFrame(r));
const mastHeight=()=>byId('mast').getBoundingClientRect().height;
function textCeiling(){
  const nav=$('.switcher',main);
  return mastHeight()+(nav?nav.clientHeight:0)+15;
}
function readAnchor(){
  // 以原文字位或譯文的自然段存放閱讀點。寬度或字級有變才以此覆原。
  const start=textCeiling();
  const court=byId('courts');
  if(court&&court.getBoundingClientRect().top<start){
    const chosen=$$('.country,.stateList,.ministry',court).find(el=>el.getBoundingClientRect().bottom>=start);
    return {court:true,state:chosen?.dataset.state,top:(chosen||court).getBoundingClientRect().top};
  }
  for(const open of $$('.interpretation:not([hidden])',main)){
    const r=open.getBoundingClientRect();
    if(r.top>start||r.bottom<start)continue;
    const children=$$('p',open);
    const i=children.findIndex(p=>p.getBoundingClientRect().bottom>=start);
    if(i>=0)return {translation:open.id,i,top:children[i].getBoundingClientRect().top};
  }
  const t=visiblePosition();
  return t&&t.top<innerHeight?t:null;
}
function recoverAnchor(p){
  if(!p)return false;
  if(p.court||p.translation){
    const el=p.court?($$('.country',main).find(t=>t.dataset.state===p.state)||byId('courts')):byId(p.translation)?.querySelectorAll('p')[p.i];
    if(!el)return false;
    scrollBy(0,el.getBoundingClientRect().top-Math.min(p.top,innerHeight*.44));
    return true;
  }
  return alignText(p.b,p.at,Math.max(textCeiling(),Math.min(p.top,innerHeight*.48)));
}
function visiblePosition(){
  const start=textCeiling();
  let first=null;
  for(const p of $$('.raw p',main)){
    const box=p.getBoundingClientRect();
    if(!box.height||box.bottom<start)continue;
    if(!first)first=p;
    if(box.top>innerHeight)break;
    for(const t of $$('[data-pos]',p)){
      if(t.getBoundingClientRect().bottom<start)continue;
      const top=t.getBoundingClientRect().top;
      if(top>start||!t.firstChild)return {b:p.dataset.b,at:+t.dataset.pos,top};
      const r=document.createRange();let units=0,i=0;
      for(const c of glyphs(t.textContent)){
        r.setStart(t.firstChild,units);units+=c.length;r.setEnd(t.firstChild,units);
        const rect=r.getBoundingClientRect();
        if(rect.top>=start-4)return {b:p.dataset.b,at:+t.dataset.pos+i,top:rect.top};
        i++;
      }
    }
  }
  return first?{b:first.dataset.b,at:+first.dataset.begin,top:first.getBoundingClientRect().top}:null;
}
function locRect(bid,at=0){
  const boxes=$$('[data-original]',main).filter(el=>el.dataset.original===bid &&el.getBoundingClientRect().height);
  const raw=boxes.find(el=>+el.dataset.start<=at &&at<+el.dataset.end)||boxes[0];
  if(!raw)return byId(bid)?.getBoundingClientRect();
  const t=$$('[data-pos]',raw).find(el=>+el.dataset.pos<=at&&at<+el.dataset.stop);
  if(!t||!t.firstChild)return raw.getBoundingClientRect();
  const r=document.createRange(),index=at-(+t.dataset.pos),u=cut(t.textContent,0,index).length;
  r.setStart(t.firstChild,u);
  r.setEnd(t.firstChild,u+cut(t.textContent,index,index+1).length);
  return r.getBoundingClientRect();
}
function alignText(bid,at,top=mastHeight()+70){
  const rect=bid&&locRect(bid,at);
  if(rect&&rect.height){window.scrollBy(0,rect.top-top);return true;}
  return false;
}
function viewChange(view){
  if(page.view===view)return;
  const pos=visiblePosition(),ev=page.ev;
  let bid=pos?.b||page.bid,at=pos?.at??page.at,y=bid?atYear(bid):page.y,top=pos?.top;
  const visible=top&&top<innerHeight;
  if(!visible && page.view!=='all'){y=page.y;bid=page.bid;at=page.at;top=null;}
  if(view==='all'&&!ev.years.includes(y.bce)){
    const near=[...ev.years].sort((a,b)=>Math.abs(a-y.bce)-Math.abs(b-y.bce))[0];
    y=byBCE[near]; const row=ev.r.find(q=>atYear(q[0])===y);bid=row[0];at=row[1];top=null;
  }
  if(view!=='full'&&ev.years.includes(y.bce)){
    if(!ev.pieces[bid]){
      const bs=book(y).map(b=>b.id);
      bid=bs.slice(Math.max(0,bs.indexOf(bid))).find(k=>ev.pieces[k])||ev.r.find(r=>atYear(r[0])===y)[0];
      at=ev.pieces[bid][0][1];top=null;
    }else if(!ev.pieces[bid].some(([,x,z])=>x<=at&&at<z)){
      at=ev.pieces[bid][0][1];top=null;
    }
  }
  const kept=snap();
  jump(eventUrl(ev,y,bid,at,view),{...kept,year:y.bce,y:undefined,spotTop:top,origin:state.origin,retYear:state.retYear,noMove:!bid&&window.scrollY<55});
}
function outlineHighlight(){
  if(!isReading())return;
  const threshold=mastHeight()+Math.min(160,innerHeight*.26);
  const sections=$$('.block,.jingBox,#courts',main);
  let current=sections[0];
  for(const item of sections){
    if(item.getBoundingClientRect().top<=threshold)current=item;else break;
  }
  const key=current?.dataset.bid||current?.id;
  const rows=$$('[data-jump]',outline).filter(el=>el.dataset.jump===key);
  const active=rows.find(el=>el.dataset.at===current?.dataset.anchor)||rows[0];
  if(active&&!active.classList.contains('active')){
    for(const old of $$('[data-jump].active',outline))old.classList.remove('active');
    active.classList.add('active');
    if(!moving && (active.offsetTop<outline.scrollTop+60||active.offsetTop>outline.scrollTop+outline.clientHeight-30))outline.scrollTop=active.offsetTop-outline.clientHeight/2;
  }
  if(page.view==='all'&&key&&key!=='courts'&&atYear(key)!==page.y){
    page.y=atYear(key);updateTimeline();centerYear();refreshNav();
    for(const el of $$('.sideYear',outline))el.classList.toggle('active',+el.dataset.evYear===page.y.bce);
    const back=$('.returnYear',main);if(back)back.href=yearUrl(page.y,key,+current.dataset.anchor||0);
    const c=$('.eventHead .toCourt',main);if(c)c.href=courtUrl(page.y,prefs.country);
  }
}
function scrollToRoute(){
  if(page.type==='home'){window.scrollTo(0,0);return;}
  const roll=byId('yearRoll');
  if(state.rail!=null)roll.scrollTop=state.rail;
  centerYear();
  outline.scrollTop=state.left||0;
  if(!state.left&&page.ev){
    const t=$('.sideYear.active',outline);
    if(t&&t.offsetTop>outline.clientHeight-100)outline.scrollTop=t.offsetTop-80;
  }
  if(state.y!=null){
    const layout=[main.clientWidth,prefs.font,prefs.leading,prefs.face,prefs.variants,Number(prefs.classics)].join('/');
    if(!isReading()||layout===state.layout||!recoverAnchor(state.anchor))window.scrollTo(state.x||0,state.y);
  }else if(page.court){
    const target=state.pin?$$('[data-action="'+state.pin+'"]',main).find(t=>t.dataset.state===state.choice&&(!page.phase||t.dataset.phase===page.phase)):null;
    if(target&&state.pinTop!=null)window.scrollBy(0,target.getBoundingClientRect().top-state.pinTop);
    else byId('courts')?.scrollIntoView();
  }else if(state.noMove)window.scrollTo(0,0);
  else if(page.bid&&isReading()){
    if(page.at||page.end||state.spotTop!=null){
      if(!alignText(page.bid,page.at,state.spotTop?Math.min(Math.max(textCeiling(),state.spotTop),innerHeight*.7):textCeiling()+45))window.scrollTo(0,0);
    }else if(byId(page.bid))byId(page.bid).scrollIntoView();
    else window.scrollTo(0,0);
  }else if(page.view==='all'&&page.y!==atYear(page.ev.r[0][0])){
    const target=$('.readingYear[data-yr="'+page.y.bce+'"]',main);
    if(target)target.scrollIntoView();else window.scrollTo(0,0);
  }else window.scrollTo(0,0);
  if(state.selected){
    const selected=$$('[data-person]',main).filter(el=>el.dataset.person===state.selected);
    const item=selected.find(el=>+el.dataset.pos===state.pos&&el.closest('[data-original]')?.dataset.original===state.selBid)||selected.find(el=>el.getBoundingClientRect().top>0&&el.getBoundingClientRect().bottom<innerHeight);
    if(item){item.classList.add('returned');item.focus({preventScroll:true});}
  }
  outlineHighlight();
}
async function render(init={}){
  const id=++renderID;
  clearTimeout(timer);moving=true;
  hideDrawers();
  state={...init};
  page=decode(location.hash||'#/home');evidenceList=[];familyModel=null;
  refreshNav();
  if(page.type!=='home'&&!byId('yearRoll'))makeTimeline();
  main.setAttribute('aria-busy','true');
  try{
    switch(page.type){
      case 'home':renderHome();break;
      case 'year':case 'event':await renderReading(id);break;
      case 'events':eventIndex();break;
      case 'people':await peopleIndex(id);break;
      case 'person':await renderPerson(id);break;
      case 'name':await nameIndex(id);break;
      case 'search':await searchIndex(id);break;
      case 'about':aboutPage();break;
      default:failPage('未找到這一頁。');
    }
  }catch(err){if(id===renderID){console.error(err);failPage(err.message);}}
  if(id!==renderID)return;
  if(page.type!=='home')updateTimeline();
  await nextPaint();
  await document.fonts.ready;
  if(id!==renderID)return;
  main.removeAttribute('aria-busy');
  main.focus({preventScroll:true});
  scrollToRoute();
  await nextPaint();
  if(id!==renderID)return;
  moving=false;saveCurrent();
}
function chosenText(r){
  // 只擷取選區相交的原文文字節點。略去標簽、注號、譯文、圖表。
  const output=[];
  for(const raw of $$('.raw',main)){
    if(!r.intersectsNode(raw)||raw.closest('[hidden]'))continue;
    const lines=[];
    for(const p of $$('p',raw)){
      if(!r.intersectsNode(p))continue;
      const parts=[];
      for(const t of $$('[data-pos]',p)){
        const node=t.firstChild;
        if(!node||!r.intersectsNode(node))continue;
        const sel=document.createRange();
        sel.selectNodeContents(node);
        if(r.compareBoundaryPoints(Range.START_TO_START,sel)>0)sel.setStart(r.startContainer,r.startOffset);
        if(r.compareBoundaryPoints(Range.END_TO_END,sel)<0)sel.setEnd(r.endContainer,r.endOffset);
        parts.push(sel.toString());
      }
      const line=join(parts);
      if(line)lines.push(line);
    }
    if(lines.length)output.push(lines.join('\n'));
  }
  return output.join('\n\n');
}
document.addEventListener('copy',e=>{
  const s=getSelection();
  if(!s?.rangeCount||s.isCollapsed)return;
  const text=chosenText(s.getRangeAt(0));
  if(text&&e.clipboardData){e.preventDefault();e.clipboardData.setData('text/plain',text);}
});
async function copyOriginal(section){
  const plain=$$('.raw',section).map(raw=>cut(blockAt(raw.dataset.original).text,+raw.dataset.start,+raw.dataset.end)).join('\n\n');
  try{await navigator.clipboard.writeText(plain);}
  catch{
    const r=document.createRange();r.selectNodeContents(section);
    const sel=getSelection();sel.removeAllRanges();sel.addRange(r);
    if(!document.execCommand('copy')){notice('已選中原文，請使用複製快捷鍵');return;}
    sel.removeAllRanges();
  }
  notice('已複製原文');
}
function contextSwitch(el){
  const box=el.closest('.block'),bid=box.dataset.bid,b=blockAt(bid);
  const point=$('.raw',box),at=+box.dataset.anchor;
  const old=locRect(bid,at)?.top||point.getBoundingClientRect().top;
  const s=snap();state=s;
  state.long=box.classList.contains('context')?s.long.filter(k=>k!==box.id):unique([...s.long,box.id]);
  const parts=page.ev.pieces[bid],instance=box.id.slice(bid.length);
  const sub=page.view==='all'?[parts[(Number(instance.slice(1))||1)-1]]:parts;
  box.outerHTML=segment(b,true,sub,instance);
  const panel=byId('tr-'+bid+instance);
  if(panel&&!panel.hidden)reveal(panel);
  alignText(bid,at,Math.min(Math.max(mastHeight()+60,old),innerHeight/2));saveCurrent();
}
function eventReturn(){
  if(state.retYear && state.retYear.year===page.y.bce){jump(state.retYear.hash,state.retYear);return;}
  const pos=visiblePosition(),y=page.y;
  const r=page.ev?.r.find(r=>atYear(r[0])===y);
  const visible=pos&&pos.top<innerHeight&&atYear(pos.b)===y;
  go(yearUrl(y,visible?pos.b:r?.[0],visible?pos.at:r?.[1]),{spotTop:visible?pos.top:undefined});
}
function setBranch(el,act){
  if(act==='branch'){
    const k=el.dataset.branch,arr=state.branches||[];
    state.branches=arr.includes(k)?arr.filter(n=>n!==k):[...arr,k];
  }else if(act==='recenter'){
    state.panX=state.panY=0;state.zoom=treeScale();
  }else{
    const old=state.zoom||treeScale();state.zoom=Math.min(1.65,Math.max(.45,old+(act==='zoomIn'?.1:-.1)));
    state.panX=(state.panX||0)*state.zoom/old;state.panY=(state.panY||0)*state.zoom/old;
  }
  drawTree();saveCurrent();
}

document.addEventListener('click',async e=>{
  const el=e.target.closest('[data-action],a[href]');
  if(!el||e.button!==0||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey||e.defaultPrevented)return;
  const a=el.dataset.action,href=el.getAttribute('href')||'';
  if(!a&&!href.startsWith('#/'))return;
  e.preventDefault();
  const data=el.dataset;
  try{
    switch(a){
      case 'focusMain':main.focus({preventScroll:true});return;
      case 'resume':{
        const saved=readingStart();
        jump(saved.hash,saved);return;
      }
      case 'close':popup.close();return;
      case 'dismiss':hideDrawers();return;
      case 'contents':
        if(matchMedia('(max-width:1120px)').matches)drawer('showOutline');
        else{const pos=visiblePosition();prefs.hideLeft=!prefs.hideLeft;applyPrefs();if(pos&&pos.top<innerHeight)alignText(pos.b,pos.at,pos.top);if(familyModel)drawTree();}
        return;
      case 'years':drawer('showYears');return;
      case 'currentYear':centerYear(true);return;
      case 'duke':{
        const t=byId('era-'+data.code);
        byId('yearRoll').scrollTop=t.offsetTop;
        for(const old of $$('[data-code]',timeline))old.classList.toggle('active',old===el);
        return;
      }
      case 'prefs':preferences();return;
      case 'resetPrefs':prefs={...defaultPrefs};applyPrefs();preferences();return;
      case 'yearEvents':showYearEvents(+data.n);return;
      case 'jing':{
        const t=byId(el.getAttribute('aria-controls'));
        t.hidden=!t.hidden;el.setAttribute('aria-expanded',String(!t.hidden));
        $('span',el).textContent=t.hidden?'展開':'收起';saveCurrent();return;
      }
      case 'copy':await copyOriginal(el.closest('.block'));return;
      case 'translate':await toggleTranslation(el);return;
      case 'original':el.closest('.block').scrollIntoView();return;
      case 'hideTranslation':{
        const target=el.closest('.block').querySelector('.translate');
        const bottom=!!el.closest('.trFoot');await toggleTranslation(target);if(bottom)target.scrollIntoView({block:'center'});target.focus({preventScroll:true});return;
      }
      case 'variant':showVariants(blockAt(data.b),+data.index);return;
      case 'allVariants':showVariants(blockAt(data.b));return;
      case 'quote':await showQuote(blockAt(data.b).q[+data.index]);return;
      case 'hex':await showHex(+data.index);return;
      case 'context':contextSwitch(el);return;
      case 'view':viewChange(data.view);return;
      case 'returnYear':eventReturn();return;
      case 'bookReturn':bookReturn();return;
      case 'scrollID':hideDrawers();byId(data.id)?.scrollIntoView();return;
      case 'top':window.scrollTo(0,0);return;
      case 'proof':await showEvidence(+data.proof);return;
      case 'country':case 'phase':moveCourt(data.state,data.phase||'',el);return;
      case 'compare':changeComparison();return;
      case 'fromCourt':
        if(state.returnTo){jump(state.returnTo.hash,state.returnTo);return;}
        if(page.ev){go(eventUrl(page.ev,page.y));return;}
        go(yearUrl(page.y,page.bid,page.at));return;
      case 'priorPerson':{
        const trail=[...state.trail],prev=trail.pop();
        if(prev)jump(prev.hash,{...prev,trail});return;
      }
      case 'zoomIn':case 'zoomOut':case 'recenter':case 'branch':setBranch(el,a);return;
    }
    if(!href.startsWith('#/'))return;
    if(href==='#/home'){
      if(page.type!=='home')jump(href);
      else byId('enterBook')?.focus({preventScroll:true});
      return;
    }
    if(el.dataset.person){
      state.selected=data.person;state.pos=Number(data.pos);state.selBid=el.closest('[data-original]')?.dataset.original;
    }
    if(el.closest('.toCourt,.jumpCourt')||data.jump==='courts'){
      go(href,{returnTo:bookSnapshot(snap())});return;
    }
    if(el.closest('.topics')&&page.type==='year'){
      const e=byEvent[data.eid],bid=el.closest('.block').dataset.bid;
      const spot=visiblePosition(),valid=t=>e.pieces[bid].some(([,a,z])=>t>=a&&t<z);
      let to=href,spotTop;
      if(page.bid===bid&&page.end>page.at&&valid(page.at)){
        to=eventUrl(e,page.y,bid,page.at,'selected',page.end);
      }else if(spot&&spot.b===bid&&spot.top<innerHeight&&valid(spot.at)){
        to=eventUrl(e,page.y,bid,spot.at);spotTop=spot.top;
      }
      go(to,{retYear:bookSnapshot(snap()),spotTop});return;
    }
    if(href.startsWith('#/event/')&&page.type==='event'){
      go(href,{retYear:state.retYear,origin:state.origin});return;
    }
    if(el.dataset.nav==='year'&&page.type!=='year'){
      if(page.ev){eventReturn();return;}
      if(state.origin){bookReturn();return;}
    }
    if(href===page.hash&&el.classList.contains('focus')){setBranch(el,'recenter');return;}
    const extra={};
    if(el.closest('#timeline')&&page.hits)extra.origin=state.origin;
    go(href,extra);
  }catch(err){console.error(err);notice('此處暫時無法開啟');}
});
document.addEventListener('input',e=>{
  const t=e.target;
  if(!t.closest('#prefForm'))return;
  const spot=visiblePosition();
  prefs[t.name]=t.type==='checkbox'?t.checked:t.type==='range'?Number(t.value):t.value;
  if(t.type==='range')t.nextElementSibling.value=t.value;
  applyPrefs();
  if(spot&&spot.top<innerHeight)alignText(spot.b,spot.at,spot.top);
  if(familyModel)drawTree();
});
document.addEventListener('change',e=>{
  if(e.target.id==='keepState'){prefs.country=e.target.checked?state.choice:'';applyPrefs();}
  if(e.target.id==='nation')go(pathQuery('#/people',{state:e.target.value,p:null}));
  if(e.target.name==='scope'&&e.target.form?.elements.q.value)e.target.form.requestSubmit();
});
document.addEventListener('submit',e=>{
  e.preventDefault();
  const name=e.target.dataset.form;
  if(!name)return;
  const fields=Object.fromEntries(new FormData(e.target));
  if(name==='people')fields.state=page.query.get('state');
  go('#/'+name+param(fields));
});
popup.addEventListener('click',e=>{
  const r=popup.getBoundingClientRect();
  if(e.target===popup&&(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom))popup.close();
});
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&!popup.open)hideDrawers();
  if(e.key==='/'&&!popup.open&&!e.target.closest('input,select,textarea')){
    e.preventDefault();go('#/search');setTimeout(()=>$('#lookup input')?.focus(),100);
  }
  if(e.key==='Tab'&&!byId('scrim').hidden&&!popup.open){
    const panel=document.body.classList.contains('showYears')?timeline:outline;
    const stops=$$('a,button,[tabindex="0"]',panel).filter(t=>t.offsetWidth);
    if(e.shiftKey&&(document.activeElement===stops[0]||document.activeElement===panel)){stops.at(-1)?.focus();e.preventDefault();}
    else if(!e.shiftKey&&document.activeElement===stops.at(-1)){stops[0]?.focus();e.preventDefault();}
  }
});
let scrollFrame=0;
window.addEventListener('scroll',()=>{
  if(moving||!page)return;
  if(!scrollFrame)scrollFrame=requestAnimationFrame(()=>{scrollFrame=0;outlineHighlight();});
  clearTimeout(timer);timer=setTimeout(saveCurrent,125);
},{passive:true});
window.addEventListener('pagehide',saveCurrent);
let resizeTask;
window.addEventListener('resize',()=>{
  if(page)centerYear();if(familyModel)drawTree();
  clearTimeout(resizeTask);
  if(!moving&&isReading()&&state.anchor&&parseInt(state.layout)!==main.clientWidth){
    const spot=state.anchor,token=renderID;
    resizeTask=setTimeout(()=>{if(!moving&&token===renderID){recoverAnchor(spot);saveCurrent();}},60);
  }
});
window.addEventListener('storage',e=>{
  if(e.key==='cj.1.position'||e.key===null){
    if(!e.newValue)lastBook=null;
    loadPosition();
  }
});
window.addEventListener('pageshow',e=>{if(e.persisted&&page?.type==='home')loadPosition();});
function openRoute(){
  if(!location.hash.startsWith('#/')||location.hash==='#/'){
    history.replaceState({hash:'#/home'},'','#/home');
  }
  render(history.state?.hash===location.hash?history.state:{});
}
window.addEventListener('popstate',openRoute);
window.addEventListener('hashchange',()=>{if(page?.hash!==location.hash)openRoute();});
history.scrollRestoration='manual';
// 單獨開啟離線閱讀器時，上層資料夾未必有學術主頁。
if(location.protocol==='file:'){
  byId('returnHome').href=/\/chunqiu-jingwei\/index\.html$/.test(location.pathname)?'../index.html':'https://xiaolongliu-math.github.io/';
}
applyPrefs();loadPosition();openRoute();
