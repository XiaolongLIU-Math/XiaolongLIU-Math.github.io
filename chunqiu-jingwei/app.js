'use strict';
const $ = (q,root=document) => root.querySelector(q);
const $$ = (q,root=document) => [...root.querySelectorAll(q)];
const esc = x => String(x ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const enc = encodeURIComponent;
const byId = id => document.getElementById(id);
const join = arr => arr.join('');
const unique = a => [...new Set(a)];
const glyphs = s => Array.from(s || '');
const cut = (s,a,z) => glyphs(s).slice(a,z).join('');
const size = s => glyphs(s).length;
const strip = /[\s，、。：；！？「」『』《》〈〉【】〔〕（）．‧·…─—“”‘’.,:;!?()[\]\-\u200b\ufeff]/u;
const core = CJ.get('core'), years = core.years, events = core.events;
const fold = text => glyphs(text).filter(c=>!strip.test(c)).map(c=>core.norm[c]||c).join('').toLowerCase();
const digits = '〇一二三四五六七八九';
const han = n => n<10 ? digits[n] : (n<20?'':digits[Math.floor(n/10)])+'十'+(n%10?digits[n%10]:'');
const firstYears = years.filter(y=>y.num===1);
const byRoute = Object.fromEntries(years.map(y=>[y.id,y]));
const byBCE = Object.fromEntries(years.map(y=>[y.bce,y]));
const byEvent = Object.fromEntries(events.map(e=>[e.id,e]));
const atYear = bid => byBCE[Number(bid.slice(1,4))];
const book = y => CJ.get('book-'+y.code)?.[y.bce] || [];
const loadBook = async y => (await CJ.load('book-'+y.code))[y.bce];
const blockAt = bid => book(atYear(bid)).find(b=>b.id===bid);
function printPage(b,a,z){
  if(!b?.pdfPage||!Number.isInteger(a))return '';
  const at=n=>b.pdfPage+(b.turns||[]).filter(i=>i<=n).length;
  const first=at(a),last=at(Math.max(a,(z||a)-1));
  return '　PDF '+first+(last===first?'':'–'+last)+' 頁';
}
const loadAll = () => Promise.all(firstYears.map(loadBook));
const param = values => {
  const q = new URLSearchParams();
  for (const [k,v] of Object.entries(values)) if (v!=='' && v!=null) q.set(k,v);
  return q.size?'?'+q:'';
};
const yearUrl = (y,b='',at='',end='') => '#/year/'+y.id+param({b,at,end});
const eventUrl = (e,y=byBCE[e.first],b='',at='',view='',end='') => '#/event/'+e.id+'/'+y.id+param({b,at,end,view:view==='selected'?'':view});
const personUrl = k => '#/person/'+enc(k);
const courtSlugs = {周:'zhou',魯:'lu',晉:'jin',楚:'chu',齊:'qi',秦:'qin',宋:'song',鄭:'zheng',衛:'wei',陳:'chen',蔡:'cai',杞:'qi-state',邾:'zhu',莒:'ju',曹:'cao',許:'xu',滕:'teng',吳:'wu',越:'yue',北燕:'yan',薛:'xue'};
const slugState = Object.fromEntries(Object.entries(courtSlugs).map(([k,v])=>[v,k]));
const courtUrl = (y,k='',phase='') => '#/year/'+y.id+'/court'+(k?'/'+(courtSlugs[k]||enc(k)):'')+(phase?'/'+enc(phase):'');
const nameUrl = (word,b='',at='') => '#/name/'+enc(word)+param({b,at});
const external = (url,label) => /^https?:\/\//.test(url||'') ? `<a class="source" href="${esc(url)}" rel="noopener noreferrer" target="_blank">${esc(label)}&nbsp;↗</a>` : esc(label);
const dotIcon = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h16M4 12h16M4 19h16"/></svg>';
const backIcon = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 12H4m6-6-6 6 6 6"/></svg>';
const chevron = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="m3 6 5 5 5-5"/></svg>';
const iconCopy = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 8h12v13H8zM16 7V3H4v14h3"/></svg>';
const personLabel = k => core.display?.[k] || k;
const modeLabels = {person:'人名',state:'國名',clan:'氏族',place:'地名',name:'專名',title:'爵稱',uncertain:'稱謂待辨',collective:'合稱',star:'星名',book:'篇名',divinity:'神祇',object:'器物名',rite:'祭名',posthumous:'諡字',appellation:'稱謂'};
const yearEvents = {}, blockEvents = {}, blockRange = {};
for (const e of events) {
  e.years = unique(e.r.map(r=>atYear(r[0]).bce));
  e.first = Math.max(...e.years);
  e.last = Math.min(...e.years);
  e.pieces = {};
  for (const row of e.r) {
    const [bid,a,z] = row, y = atYear(bid).bce;
    (e.pieces[bid] ||= []).push(row);
    (blockRange[bid] ||= []).push({e,a,z});
    if (!(blockEvents[bid] ||= []).includes(e)) blockEvents[bid].push(e);
    if (!(yearEvents[y] ||= []).includes(e)) yearEvents[y].push(e);
  }
}
function local(key,fallback) {
  try {return JSON.parse(localStorage.getItem('cj.1.'+key)) ?? fallback;} catch {return fallback;}
}
function keep(key,val) {
  try {localStorage.setItem('cj.1.'+key,JSON.stringify(val));} catch {}
}
const defaultPrefs = {font:21,leading:2,lines:true,variants:'text',classics:true,hideLeft:false,country:'',face:'local'};
let prefs = Object.assign({},defaultPrefs,local('prefs',{}));
let page, state = {}, lastBook = null, renderID=0, moving=false, timer, noticeTimer, navNo=0;
const main = byId('reading'), outline = byId('outline'), timeline = byId('timeline'), popup = byId('dialog');
function applyPrefs(){
  const el=document.documentElement;
  el.style.setProperty('--size',prefs.font+'px');
  el.style.setProperty('--leading',prefs.leading);
  el.classList.toggle('plain',!prefs.lines);
  el.classList.toggle('folded',prefs.hideLeft);
  el.classList.toggle('song',prefs.face==='song');
  el.dataset.variants=prefs.variants;
  el.classList.toggle('noClassics',!prefs.classics);
  keep('prefs',prefs);
}
function notice(msg){
  const t=byId('toast');clearTimeout(noticeTimer);t.textContent=msg;t.classList.add('show');
  noticeTimer=setTimeout(()=>t.classList.remove('show'),2300);
}
function dialog(title,html,cls=''){
  byId('dialogTitle').textContent=title;
  byId('dialogBody').innerHTML=html;
  popup.className=cls;
  if (!popup.open) popup.showModal();
  byId('dialogBody').scrollTop=0;
}
function hideDrawers(){
  document.body.classList.remove('showYears','showOutline');
  byId('scrim').hidden=true;
  byId('yearHandle').setAttribute('aria-expanded','false');
  if (popup.open) popup.close();
}
function drawer(which) {
  const open = !document.body.classList.contains(which);
  hideDrawers();
  if (!open) return;
  document.body.classList.add(which);
  byId('scrim').hidden=false;
  byId('yearHandle').setAttribute('aria-expanded',String(which==='showYears'));
  (which==='showYears'?timeline:outline).focus({preventScroll:true});
  if(which==='showYears') centerYear(true);
}
function decode(hash){
  const [path,q='']=hash.substring(2).split('?');
  const parts=path.split('/').map(v=>{try{return decodeURIComponent(v);}catch{return '';}});
  const [type,a,b,c,d,f] = parts;
  const query=new URLSearchParams(q);
  let y,ev;
  if(type==='year') y=byRoute[a+'/'+b];
  if(type==='event'){ev=byEvent[a];y=byRoute[b+'/'+c] || (ev&&!b?atYear(ev.r[0][0]):null);}
  const yr=y || byBCE[state.year] || byBCE[lastBook?.year] || years[0];
  return {type,hash,parts,query,y:yr,ev,valid:type==='year'?!!y:type==='event'?!!(y&&ev):true,
    court:type==='year'&&c==='court',country:slugState[d]||d,phase:f,who:type==='person'?(core.redirects?.[a]||a):a,bid:query.get('b')||'',
    at:Math.max(0,Number(query.get('at'))||0),end:Math.max(0,Number(query.get('end'))||0),
    view:['full','all'].includes(query.get('view'))?query.get('view'):'selected'};
}
const isReading = () => page && ['year','event'].includes(page.type);
function snap(){
  if(!page)return state;
  const s={...state,hash:page.hash,year:page.y.bce,y:window.scrollY,x:window.scrollX,rail:byId('yearRoll')?.scrollTop||0,left:outline.scrollTop};
  if(isReading()){
    s.open=$$('details[open][data-key]',main).map(t=>t.dataset.key);
    s.trans=$$('.block:not(.closed) .interpretation:not([hidden])',main).map(t=>t.id.slice(3));
    s.long=$$('.block.context',main).map(t=>t.id);
    s.jing=$$('.jing[hidden]',main).map(t=>t.dataset.bid);
    s.seen=true;
    s.layout=[main.clientWidth,prefs.font,prefs.leading,prefs.face,prefs.variants,Number(prefs.classics)].join('/');
    s.anchor=window.scrollY>0?readAnchor():undefined;
  }
  return s;
}
function saveCurrent(){
  if(!page||moving || location.hash!==page.hash)return;
  state=snap();
  history.replaceState(state,'');
  if(isReading()&&page.valid){lastBook=bookSnapshot(state);keep('position',lastBook);}
}
function bookSnapshot(s){
  const trim=({trail,origin,from,sequence,returnTo,...rest})=>rest;
  const a=trim(s);
  if(s.returnTo)a.returnTo=trim(s.returnTo);
  return a;
}
function bookReturn(){
  const fallback={hash:yearUrl(page.y),year:page.y.bce};
  const s=state.origin || lastBook || fallback;
  jump(s.hash,{...s,returning:true});
}
// 首頁只讀取進度。保留舊版儲存的年、事目、段落與年末時段。
function readingStart(){
  return lastBook || {hash:yearUrl(years[0]),year:years[0].bce};
}
function loadPosition(){
  const s=local('position',lastBook);
  lastBook=typeof s?.hash==='string'&&/^#\/(year|event)\//.test(s.hash)&&decode(s.hash).valid?s:null;
  if(page?.type==='home')setResumeLinks();
}
function setResumeLinks(){
  const saved=readingStart(),where=byBCE[saved.year]||decode(saved.hash).y;
  for(const a of $$('[data-nav="year"],#enterBook')){
    a.href=saved.hash;
    a.dataset.action='resume';
    a.title=lastBook?'續讀'+where.title:'從隱公元年開始';
  }
}
function renderHome(){
  document.title='春秋經緯';
  outline.replaceChildren();
  main.replaceChildren(byId('titlePage').content.cloneNode(true));
  setResumeLinks();
}
function go(hash,extra={}){
  const s=snap(), next={year:page.y.bce,origin:isReading()?bookSnapshot(s):state.origin||lastBook,...extra};
  if (hash.startsWith('#/person/')){
    const trail=page.type==='person'?[...(state.trail||[]),{...s,trail:undefined}]:[];
    next.trail=trail.slice(-30);
  }
  jump(hash,next);
}
function jump(hash,next={}){
  if(!hash.startsWith('#/'))return;
  saveCurrent();
  const id=++navNo;
  const init={...next,hash,sequence:id};
  history.pushState(init,'',hash);
  render(init);
}
function backReading(label='返回原文'){
  const s=state.origin||lastBook;
  return `<a class="back" href="${esc(s?.hash||yearUrl(page.y))}" data-action="bookReturn">${backIcon}${label}</a>`;
}
function makeTimeline(){
  timeline.innerHTML=`<div class="railHead">
      <div><h2>十二公年表</h2><button class="railToday" data-action="currentYear">定位本年</button><button class="closeDrawer" data-action="dismiss" aria-label="收起年表">×</button></div>
      <nav aria-label="按公速查">${join(firstYears.map(y=>`<button title="魯${y.duke}公" data-action="duke" data-code="${y.code}">${y.duke}</button>`))}</nav>
    </div><div id="yearRoll" tabindex="0" aria-label="魯紀年，向下至哀公末年">${join(firstYears.map(y=>`<section class="era" id="era-${y.code}" aria-label="魯${y.duke}公">
      <div class="eraRows">${join(years.filter(t=>t.code===y.code).map(t=>`<div id="yr${t.bce}" class="yearRow" data-year="${t.bce}">
        <div class="evSlot"></div><a class="yearLink" href="${yearUrl(t)}" aria-label="${t.title} 前${t.bce}"><i></i><span>${t.title}</span><small>前${t.bce}</small></a>
      </div>`))}</div><div class="eraBracket"><span>魯${y.duke}公</span></div></section>`))}</div>`;
}
function centerYear(force=false){
  const roll=byId('yearRoll'),target=byId('yr'+page.y.bce);
  if(!target||!roll.clientHeight)return;
  const r=roll.getBoundingClientRect(),t=target.getBoundingClientRect();
  if(force||t.top<r.top+3||t.bottom>r.bottom-3) roll.scrollTop+=t.top-r.top-(roll.clientHeight-t.height)/2;
}
let railMode='';
function updateTimeline(){
  const ev=page.ev,yy=page.y.bce;
  const hits=page.hits;
  const mode=(ev?.id||'')+'-'+(page.view||'')+'-'+(hits?page.hash+'-'+page.hitLabel:'');
  for(const a of $$('[data-code]',timeline)) a.classList.toggle('active',a.dataset.code===page.y.code);
  for (const y of years){
    const n=y.bce,el=byId('yr'+n),a=$('.yearLink',el);
    el.classList.toggle('current',yy===n);
    if(yy===n)a.setAttribute('aria-current','date');else a.removeAttribute('aria-current');
    if(mode===railMode)continue;
    const active=ev?.years.includes(n), inRange=ev&&n<=ev.first&&n>=ev.last;
    el.classList.toggle('inRange',!!inRange);el.classList.toggle('hit',!!(active||hits?.[n]));
    const p=hits?.[n];
    a.href=ev?eventUrl(ev,y,'','',page.view==='full'?'full':''):p?yearUrl(y,...p):yearUrl(y);
    const slot=$('.evSlot',el), es=yearEvents[n] || [];
    if(ev){
      slot.innerHTML=active?`<a href="${eventUrl(ev,y)}" title="${esc(ev.title)}">${esc(ev.title)}</a>`:'';
    }else if(hits){
      slot.innerHTML=p?`<a href="${a.getAttribute('href')}">${esc(page.hitLabel||'原文')}</a>`:'';
    }else{
      // 內欄依年列事，無須滑鼠懸停即可展開其餘。
      const lead=es[0];
      slot.innerHTML=lead?`<a href="${eventUrl(lead,y)}" title="${esc(lead.title)}">${esc(lead.title)}</a>${es.length>1?`<button data-action="yearEvents" data-n="${n}" aria-label="${y.title}共${es.length}事">+${es.length-1}</button>`:''}`:'';
    }
  }
  railMode=mode;
}
function showYearEvents(n){
  const y=byBCE[n];dialog(y.title+'所涉事目',`<div class="simpleList">${join((yearEvents[n]||[]).map(e=>`<a href="${eventUrl(e,y)}"><small>卷${han(e.vol)}</small>${e.title}<span>→</span></a>`))}</div>`);
}
function outlineBox(title,body,more=''){
  outline.innerHTML=`<div class="outlineHead"><h2>${title}</h2><button class="collapse" data-action="contents" aria-label="收起段目" title="收起段目"><svg viewBox="0 0 24 24"><path d="M3 4h18v16H3zM10 4v16m7-11-3 3 3 3"/></svg></button><button class="closeDrawer" data-action="dismiss" aria-label="收起段目">×</button></div>${body}${more}`;
}
function refreshNav(){
  const nav=({events:'event',event:'event',people:'person',person:'person',name:'search'})[page.type]||page.type;
  for(const a of $$('[data-nav]')){
    if(a.dataset.nav===nav)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');
  }
  const link=$('[data-nav="year"]');
  link.href=yearUrl(page.y);
  delete link.dataset.action;
  link.removeAttribute('title');
  const brand=byId('brand');
  if(nav==='home')brand.setAttribute('aria-current','page');else brand.removeAttribute('aria-current');
  byId('aboutLink').classList.toggle('active',nav==='about');
  document.body.dataset.route=page.type;
}
function failPage(message){
  outlineBox('春秋經緯','');
  main.innerHTML=`<div class="empty"><h1>無法開啟此頁</h1><p>${esc(message)}</p><a class="back" href="#/year/yin/1">從隱公元年讀起</a></div>`;
}
