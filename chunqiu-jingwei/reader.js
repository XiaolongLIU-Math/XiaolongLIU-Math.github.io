'use strict';
function rawSegment(b,a=0,z=size(b.text),highlight=[]){
  const s=glyphs(b.text), notes={}, marks=b.m, h=new Set([a,z]);
  const boundaries=(x,y)=>{if(x>a&&x<z)h.add(x);if(y>a&&y<z)h.add(y);};
  const search=b.id===page.bid&&page.end>page.at?[page.at,page.end]:null;
  if(search)boundaries(...search);
  if(b.id===page.bid)boundaries(page.at,page.at);
  for(const [x,y]of marks)boundaries(x,y);
  for(const [,x,y]of highlight)boundaries(x,y);
  const addNote=(where,cls,what,index,label,mark)=>{
    if(where<=a||where>z)return;
    // 注號不切開同一專名。注中仍核對實際字位。
    const word=marks.find(([x,y])=>x<where&&where<y);
    const pos=word?Math.min(word[1],z):where;
    (notes[pos] ||= []).push(`<button class="note ${cls}" data-action="${what}" data-index="${index}" data-b="${b.id}" data-symbol="${mark}" aria-label="${esc(label)}" title="${esc(label)}"></button>`);
    h.add(pos);
  };
  for(const [i,v]of (b.v||[]).entries()){
    const [x,y,other,,kind]=v;
    const where=x===y?(x===0?1:x):y;
    addNote(where,kind==='形'?'graph':'variant','variant',i,'校記 '+(cut(b.text,x,y)||'此處')+'，校本'+(other?'作'+other:'無此文'),'校');
  }
  for(const [i,d]of (b.d||[]).entries())addNote(d[1],'variant','variant',-i-1,'校記 · '+d[2],'校');
  for(const [i,q]of (b.q||[]).entries())addNote(q.end,'classic','quote',i,q.book+' · '+q.title,q.book==='詩經'?'詩':'書');
  for(let i=a;i<z;i++){
    if(s[i]==='\n'||(s[i]>='䷀'&&s[i]<='䷿')){h.add(i);h.add(i+1);}
  }
  let prev,rows=[],paragraph='',begin=a;
  const flush=()=>{if(paragraph)rows.push(`<p data-b="${b.id}" data-begin="${begin}">${paragraph}</p>`);paragraph='';};
  for(const pos of [...h].sort((x,y)=>x-y)){
    if(prev===undefined){prev=pos;continue;}
    let start=prev;prev=pos;
    if(pos<=start)continue;
    const text=s.slice(start,pos).join('');
    if(text==='\n'){flush();begin=pos;continue;}
    const mark=marks.find(([x,y])=>x<=start&&pos<=y);
    const hit=highlight.some(([,x,y])=>x<=start&&pos<=y);
    const found=search&&search[0]<=start&&pos<=search[1];
    const cls=(hit?' selected':'')+(found?' found':'');
    let out=esc(text);
    const pt=`data-pos="${start}" data-stop="${pos}"`;
    if(mark){
      const [x,y,k,key,note,basis]=mark;
      const word=s.slice(x,y).join('');
      const isPerson=k==='person',href=isPerson?personUrl(key):nameUrl(word,b.id,x);
      const title=isPerson?personLabel(key).replace('·',' · '):(modeLabels[k]||'專名')+' · '+word;
      out=`<a href="${esc(href)}" class="term ${k}${cls}${start>x?' continued':''}${pos<y?' continues':''}" ${pt} title="${esc(title)}" data-word="${esc(word)}" ${isPerson?'data-person="'+esc(key)+'"':''}>${out}</a>`;
    }else if(s[start]>='䷀'&&s[start]<='䷿'){
      const n=s[start].codePointAt(0)-0x4dbf;
      out=`<button class="hex${cls}" ${pt} data-action="hex" data-b="${b.id}" data-index="${n}" title="查閱《周易》卦辭與爻辭" aria-label="${text} 第${n}卦，查閱周易">${text}</button>`;
    }else out=`<span ${pt} class="${cls.trim()}">${out}</span>`;
    paragraph+=out+join(notes[pos]||[]);
  }
  flush();
  return `<div class="raw" lang="zh-Hant" data-original="${b.id}" data-start="${a}" data-end="${z}">${join(rows)}</div>`;
}
function segmentHead(b,offset){
  const anchor=page.ev?eventUrl(page.ev,atYear(b.id),b.id,offset??page.ev.pieces[b.id]?.[0][1]??0,page.view):yearUrl(atYear(b.id),b.id);
  return `<div class="segmentMeta"><a class="paraNo" href="${anchor}" data-action="permalink" title="定位至此段">${b.label}</a>${b.tail?`<span class="noteText">悼公附敘</span>`:''}${b.preface?'<span class="noteText">原列經前</span>':''}<span class="tools">
       ${(b.v?.length||b.d?.length)?`<button class="vlist" data-action="allVariants" data-b="${b.id}" title="對看校本">校記</button>`:''}
       <button data-action="copy" data-b="${b.id}" title="複製原文" aria-label="複製${b.label}原文">${iconCopy}</button>
    </span></div>`;
}
function jingBlock(b){
  const hidden=state.jing?.includes(b.id) && b.id!==page.bid;
  return `<section class="jingBox" id="${b.id}" data-bid="${b.id}">
    <div class="rule"><h2>經</h2><span></span>${(b.v?.length||b.d?.length)?`<button data-action="allVariants" data-b="${b.id}">校記</button>`:''}<button data-action="jing" aria-expanded="${!hidden}" aria-controls="text-${b.id}"><span>${hidden?'展開':'收起'}</span>${chevron}</button></div>
    <div class="jing" data-bid="${b.id}" id="text-${b.id}" ${hidden?'hidden':''}>${rawSegment(b)}</div></section>`;
}
const clipRanges = (b,ev) => ev.pieces[b.id] || [];
function segment(b,only=false,subranges=null,instance=''){
  const y=atYear(b.id), ev=page.ev, bid=b.id, len=size(b.text);
  const ranges=subranges || (ev?clipRanges(b,ev):[]);
  const partial=only&&ranges.length&&(ranges.length>1||ranges[0][1]!==0||ranges[0][2]!==len);
  const context=partial&&state.long?.includes(bid+instance);
  const trOpen=state.trans?.includes(bid+instance);
  let raw='',prev=0;
  if (only&&!context){
    for(const [,a,z]of ranges){
      if(prev<a)raw+=`<button class="omission" data-action="context" aria-label="展開前後文">···</button>`;
      raw+=rawSegment(b,a,z);prev=z;
    }
    if(prev<len)raw+=`<button class="omission" data-action="context" aria-label="展開前後文">···</button>`;
  }else raw=rawSegment(b,0,len,ranges);
  const links=(blockEvents[bid] || []).map(e=>{
    const [_,start]=e.pieces[bid][0];
    return `<a class="topic${ev===e?' currentTopic':''}" href="${eventUrl(e,y,bid,start)}" data-eid="${e.id}">${esc(e.title)}</a>`;
  });
  const translate=`<button class="translate" data-action="translate" aria-expanded="${!!trOpen}" aria-controls="tr-${bid}${instance}"><span>譯文</span>${chevron}</button>`;
  return `<section class="block${context?' context':''}" id="${bid}${instance}" data-bid="${bid}" data-anchor="${ranges[0]?.[1]||0}">
    ${segmentHead(b,ranges[0]?.[1])}
    ${partial?`<div class="excerpt">節錄 <button data-action="context">${context?'收起上下文':'展開上下文'}</button></div>`:''}
    ${raw}
    <div class="blockFoot">${translate}<span class="topics">${links.length?join(links):'<span class="unset">未分類</span>'}</span></div>
    <div class="interpretation" data-id="${bid}" id="tr-${bid}${instance}" ${trOpen?'':'hidden'}></div>
  </section>`;
}
function yearBody(y,blocks){
  const jing=blocks.find(b=>b.type==='jing');
  const trans=blocks.filter(b=>b.type==='zhuan');
  return (jing?jingBlock(jing):'<p class="absence">此年無經，以下為傳。</p>')+
    `<div class="rule"><h2>傳</h2><span></span></div>${trans.length?join(trans.map(b=>segment(b))):'<p class="absence">此年無傳。</p>'}`;
}
function yearTitle(y){
  return `<header class="yearTitle"><div><h1>${y.title}</h1><span>公元前 ${y.bce} 年</span></div>
    <a class="toCourt" href="${courtUrl(y,prefs.country)}">至列國君臣 <span>↓</span></a></header>`;
}
function yearNav(y){
  const prev=byBCE[y.bce+1],next=byBCE[y.bce-1];
  return `<nav class="yearNav" aria-label="前後年">${prev?`<a href="${yearUrl(prev)}">← ${prev.title}</a>`:'<span></span>'}
     <button data-action="top" class="top">卷首 ↑</button>${next?`<a href="${yearUrl(next)}">${next.title} →</a>`:'<a href="#/events">事緯目錄 →</a>'}</nav>`;
}
function sideYears(y,blocks){
  const list=blocks.map(b=>{
    const isJ=b.type==='jing';
    const word= isJ?'經':b.preface?'先':han(b.number);
    const title=b.tail?'悼之四年':cut(b.text.replace(/[\n「」]/g,''),0,13);
    return `<a data-jump="${b.id}" href="${yearUrl(y,b.id)}" title="${esc(b.label+'　'+title)}"><b>${word}</b><span>${esc(title)}</span></a>`;
  });
  outlineBox('本年段目',`<nav class="outlineList">${join(list)}<a data-jump="courts" href="${courtUrl(y,prefs.country)}"><b>末</b><span>列國君臣</span></a></nav>`,`<div class="sideFoot"><button data-action="yearEvents" data-n="${y.bce}">本年事目 <span>${yearEvents[y.bce]?.length||0}</span></button><a href="#/events?year=${y.bce}">按卷查看 →</a></div>`);
}
function sideEvents(e,y){
  const rows=[];
  for (const [bid,a,z] of e.r){
    const t=atYear(bid),b=blockAt(bid);
    if(rows.at(-1)?.year!==t.bce) rows.push({year:t.bce,items:[]});
    rows.at(-1).items.push(`<a data-jump="${bid}" data-at="${a}" href="${eventUrl(e,t,bid,a,page.view)}"><b>${b.preface?'先':han(b.number)}</b><span>${esc(cut(b.text,a,Math.min(z,a+12)))}</span></a>`);
  }
  outlineBox('本事年段',`<nav class="outlineList">${join(rows.map(row=>`<a class="sideYear ${row.year===y.bce?'active':''}" data-ev-year="${row.year}" href="${eventUrl(e,byBCE[row.year],'','',page.view)}">${byBCE[row.year].title}<small>前${row.year}</small></a>${join(row.items)}`))}</nav>`);
}
function eventPrevNext(e,y){
  const earlier=e.years.filter(n=>n>y.bce).sort((a,b)=>a-b)[0];
  const later=e.years.filter(n=>n<y.bce).sort((a,b)=>b-a)[0];
  const view=page.view==='all'?'selected':page.view;
  const link=(n,word)=>n?`<a href="${eventUrl(e,byBCE[n],'','',view)}" title="${byBCE[n].title}">${word}</a>`:`<span aria-disabled="true">${word}</span>`;
  return `<nav class="eventTurns">${link(earlier,'← 上個有文年')}<strong>${y.title}</strong>${link(later,'下個有文年 →')}</nav>`;
}
function eventHead(e,y){
  const first=byBCE[e.first],last=byBCE[e.last];
  return `<header class="eventHead">
    <div class="minor"><a href="#/events?vol=${e.vol}">左傳事緯　卷${han(e.vol)}</a><a class="toCourt" href="${courtUrl(y,prefs.country)}">至列國君臣 ↓</a></div>
    <h1>${e.title}</h1><div class="period">${first.title}${e.first!==e.last?' 至 '+last.title:''}　·　${e.years.length} 年有選文</div>
  </header>
    <nav class="switcher" aria-label="事目讀法">${join([['selected','本事選文'],['full','當年全文'],['all','原次連讀']].map(([v,t])=>`<a data-action="view" data-view="${v}" href="${eventUrl(e,y,page.bid,page.at,v)}" ${page.view===v?'aria-current="page"':''}>${t}</a>`))}<a class="returnYear" data-action="returnYear" href="${yearUrl(y,page.bid,page.at)}">${backIcon}<span>返回</span>編年</a></nav>
    ${page.view!=='all'?eventPrevNext(e,y):''}`;
}
function eventFoot(e,y){
  const i=events.indexOf(e);
  const sibling=(t,word)=>t?`<a href="${eventUrl(t,atYear(t.r[0][0]))}"><small>${word}</small>${t.title}</a>`:'<span></span>';
  const refs=(e.refs||[]).map(q=>`<p>${esc(q.source)}「${esc(q.quote)}」　<a href="${eventUrl(byEvent[q.event],atYear(q.block),q.block,q.start,'selected',q.end)}">${byEvent[q.event].title} · ${atYear(q.block).title}</a></p>`);
  return `<footer class="eventEnd">
    ${refs.length?`<details class="fold" data-key="xref"><summary>篇末論互見 · 非本事選文</summary>${join(refs)}</details>`:''}
    <div class="sourceLine">${external(core.urls['sw'+String(e.vol).padStart(2,'0')],'《左傳事緯》卷'+han(e.vol))}　${e.leaf}起</div>
    <nav class="pair">${sibling(events[i-1],'上篇')}${sibling(events[i+1],'下篇')}</nav></footer>`;
}
function allEvent(e){
  let output='',previous=null;
  const count={};
  for(const row of e.r){
    const [bid,a]=row,b=blockAt(bid),y=atYear(bid);
    if(y!==previous){
      output+=`<div class="rule readingYear" data-yr="${y.bce}"><h2>${y.title}</h2><span></span><a class="toCourt" href="${courtUrl(y,prefs.country)}">列國君臣</a><a href="${yearUrl(y,bid,a)}">回到編年 ↗</a></div>`;
      previous=y;
    }
    count[bid]=(count[bid]||0)+1;
    output+=segment(b,true,[row],count[bid]>1?'-'+count[bid]:'');
  }
  return output;
}
function eventBody(e,y){
  if(page.view==='all')return allEvent(e);
  if(!e.years.includes(y.bce))return `<div class="absence">本年無本事選文，以下列當年全文。<a href="${eventUrl(e,atYear(e.r[0][0]))}">返回篇首</a></div>`+yearBody(y,book(y));
  if(page.view==='full')return yearBody(y,book(y));
  return join(book(y).filter(b=>e.pieces[b.id]).map(b=>segment(b,true)));
}
async function renderReading(id){
  const y=page.y,e=page.ev;
  if(!page.valid)throw new Error('找不到此年或事目。');
  const chosen=e?unique([...e.years,y.bce].map(n=>byBCE[n].code)):[y.code];
  const withCourt=!e || (page.view!=='all' && (page.view==='full'||!e.years.includes(y.bce)));
  await Promise.all([...chosen.map(k=>CJ.load('book-'+k)),...(withCourt?[CJ.load('court-'+y.code)]:[])]);
  if(id!==renderID)return;
  const blocks=book(y);
  const title=e?e.title+' · '+y.title:y.title;
  document.title=title+'｜春秋經緯';
  if(e)sideEvents(e,y);else sideYears(y,blocks);
  let body=e?eventHead(e,y)+eventBody(e,y):yearTitle(y)+yearBody(y,blocks);
  if(withCourt) body+=courtSection(y);
  else if(e&&page.view!=='all')body+=`<a class="jumpCourt" href="${courtUrl(y,prefs.country)}">至${y.title}列國君臣 →</a>`;
  if(!e) body+=yearNav(y);
  else body+=(page.view!=='all'?eventPrevNext(e,y):'')+eventFoot(e,y);
  main.innerHTML=`<article class="reader">${body}</article>`;
  for(const t of $$('details[data-key]',main))if(state.open?.includes(t.dataset.key))t.open=true;
  await Promise.all($$('.interpretation:not([hidden])',main).map(t=>reveal(t)));
}
async function reveal(panel){
  const bid=panel.dataset.id, y=atYear(bid);
  const words=(await CJ.load('trans-'+y.code))[bid];
  panel.innerHTML=`<div class="translationHead"><strong>本站試譯</strong>${panel.closest('.block').querySelector('.excerpt')?' · 全段譯文':''}<button data-action="hideTranslation" aria-label="收起譯文">收起 ↑</button></div>${words?join(words.split('\n').map(line=>`<p>${esc(line)}</p>`)):'<p>本段尚無核過的白話稿。</p>'}${words?.length>400?'<div class="trFoot"><button data-action="original">回到段首 ↑</button><button data-action="hideTranslation">收起譯文</button></div>':''}`;
}
async function toggleTranslation(button){
  const panel=byId(button.getAttribute('aria-controls'));
  const show=panel.hidden;
  if(show)await reveal(panel);
  button.setAttribute('aria-expanded',String(show));panel.hidden=!show;saveCurrent();
  if(show&&panel.getBoundingClientRect().top>innerHeight-115)button.scrollIntoView({block:'center'});
}
function variantBody(b,i){
  if(i<0){
    const [a,z,note,quote,vol,url]=b.d[-i-1];
    return `<div class="variantEntry"><p class="example"><mark>${esc(cut(b.text,a,z))}</mark></p><p>${esc(note)}</p><p class="remark">杜預注「${esc(quote)}」</p>${external(url,'《春秋左傳正義》卷'+han(vol))}</div>`;
  }
  const [a,z,other,pg,kind]=b.v[i],s=cut(b.text,a,z);
  const l=cut(b.text,Math.max(0,a-7),a),r=cut(b.text,z,z+7),y=atYear(b.id);
  const cyclical=s==='末'&&other==='未'&&l.endsWith('辛')&&[669,497].includes(y.bce);
  const special=cyclical?'干支應讀「辛未」。直排本作「辛末」，《春秋左傳正義》卷'+(y.bce===669?'九':'五十六')+'作「辛未」。正文保留底本，讀作「辛未」。':y.bce===568&&b.type==='jing'&&s.includes('莒子')?'冬救陳一條，直排本在曹伯與齊世子光之間多列莒、邾、滕、薛四君。《春秋左傳正義》卷三十此處也無四君。此頁從直排本。':'';
  return `<div class="variantEntry">
    <p class="example">${esc(l)}<mark>${esc(s||'︱')}</mark>${esc(r)}</p>
    <dl class="collation"><dt>直排本</dt><dd>${s?'「'+esc(s)+'」':'此處無文'} <small>第 ${pg} 頁</small></dd>
    <dt>校本</dt><dd>${other?'「'+esc(other)+'」':'無此文'} <small>${kind==='形'?'異體或字形':'文字異同'}</small></dd></dl>
    ${special?`<p>${special}</p>`:''}
  </div>`;
}
function showVariants(b,i){
  const order=[...(b.v||[]).map((v,k)=>[v[0],k]),...(b.d||[]).map((d,k)=>[d[0],-1-k])].sort((a,b)=>a[0]-b[0]);
  const rows=i===undefined?order.map(([,k])=>variantBody(b,k)):[variantBody(b,i)];
  dialog('校記　'+b.label,join(rows)+`<div class="sourceLine">直排白文本與${external(core.urls[atYear(b.id).book],'維基文庫《春秋左氏傳》')}對讀。純標點差別略去。${i!==undefined&&order.length>1?`<button data-action="allVariants" data-b="${b.id}">本段全部校記（${order.length}）</button>`:''}</div>`);
}
async function showHex(n){
  const yi=(await CJ.load('yi'))[n];
  const graphic=glyphs(yi.bits).reverse().map(t=>`<i class="line${t}"></i>`).join('');
  dialog('周易　第'+han(n)+'卦',`<div class="hexLead"><div class="trigrams" aria-label="${yi.name}卦">${graphic}</div><h3>${yi.name}<small>${yi.structure}</small></h3></div>
    <div class="ancient"><p>${esc(yi.gua)}</p>${join(yi.lines.map(l=>`<p>${esc(l)}</p>`))}</div>
    ${yi.forms?.length?'<p class="remark">異文　'+esc(yi.forms.join('，'))+'。</p>':''}
    <details class="fold"><summary>彖傳、象傳</summary><div class="ancient"><p>${esc(yi.tuan)}</p><p>${esc(yi.xiang)}</p></div></details><div class="sourceLine">${external(yi.url,'《周易·'+yi.name+'》原頁')}</div>`);
}
async function showQuote(q){
  const works=await CJ.load('classics'),b=blockAt(q.block);
  const renderWork=k=>{
    const w=works[k];
    if(!w)return '';
    return `<details class="fold" ${q.quote?'':'open'}><summary>今本《${w.book}》${esc(w.section||'')}〈${esc(w.title)}〉全篇</summary><div class="ancient">${esc(w.text)}</div>${external(w.url,'核對原頁')}</details>`;
  };
  dialog(q.book+'　'+(q.title||q.kind),`<p class="minor">${esc(q.kind)} · ${b.label}</p>
    <blockquote>${esc(cut(b.text,q.start,q.end))}</blockquote>
    ${q.quote?`<h3>今本對文</h3><div class="ancient">${esc(q.quote)}</div>`:''}
    <p>${esc(q.note)}</p>${join(unique([q.work,...q.related||[]].filter(Boolean)).map(renderWork))}
    <div class="sourceLine">${external(q.url,q.source||'出處')}</div>`);
}
