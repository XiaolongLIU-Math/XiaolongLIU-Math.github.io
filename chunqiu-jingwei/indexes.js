'use strict';
function snippetLink(bid,a,z,note='',kind='',person=''){
  const b=blockAt(bid),y=atYear(bid);
  if(!b)return '';
  const t=b.text,start=Math.max(a-17,0),end=Math.min(size(t),z+25);
  const line=(start?'…':'')+esc(cut(t,start,a))+'<mark>'+esc(cut(t,a,z))+'</mark>'+esc(cut(t,z,end))+(end<size(t)?'…':'');
  return `<div class="result"><a href="${yearUrl(y,bid,a,z)}" class="snippet">
    <small>${b.label}　前${y.bce}${printPage(b,a,z)} ${esc(kind)}</small>
    <p>${line}</p></a>${note?`<div class="remark">${esc(note)}</div>`:''}${person?whoLink(person):''}</div>`;
}
const pathQuery=(base,q)=>base+param({...Object.fromEntries(page.query.entries()),...q});
function pager(total,count,base,render){
  const last=Math.max(1,Math.ceil(total/count));
  const n=Math.min(last,Math.max(1,Number(page.query.get('p'))||1));
  const pn=j=>pathQuery(base,{p:j===1?null:j});
  return render((n-1)*count,n*count)+(last>1?`<nav class="pager">${n>1?`<a href="${pn(n-1)}">← 上一頁</a>`:'<span></span>'}
    <small>第 ${n} 頁 ／ 共 ${last} 頁</small>${n<last?`<a href="${pn(n+1)}">下一頁 →</a>`:'<span></span>'}</nav>`:'');
}
function inputBar(type,placeholder,extra=''){
  const q=page.query.get('q')||'';
  return `<form id="lookup" data-form="${type}" role="search"><div class="inputLine"><input type="search" name="q" placeholder="${esc(placeholder)}" value="${esc(q)}" aria-label="${esc(placeholder)}" autocomplete="off"><button type="submit">查找</button></div>${extra}</form>`;
}
function indexHeading(title,sub=''){
  document.title=title+'｜春秋經緯';
  return `<div class="minor">${backReading()}</div><h1>${title}</h1>${sub?`<p class="intro">${sub}</p>`:''}`;
}
function indexSide(title,body=''){
  outlineBox(title,`<nav class="indexNav">${body}</nav><div class="sideFoot">${backReading()}<a href="#/about">凡例與底本</a></div>`);
}
function eventIndex(){
  const year=Number(page.query.get('year')),vol=Number(page.query.get('vol')),chrono=page.query.get('sort')==='year';
  const query=fold(page.query.get('q'));
  const selectedYear=byBCE[year];
  const unmatched=page.query.has('unassigned');
  const set=q=>pathQuery('#/events',{...q,p:null});
  const index=Array.from({length:12},(_,i)=>i+1);
  indexSide('左傳事緯',`<a href="#/events" ${!vol?'class="active"':''}>全部事目</a>`+join(index.map(n=>`<a href="${set({vol:n,unassigned:null})}" class="${vol===n?'active':''}">卷${han(n)}<small>${events.filter(e=>e.vol===n).length} 篇</small></a>`))+`<a href="${set({unassigned:1})}">未分類<small>${core.stats.unassigned.length} 段</small></a>`);
  const candidates=events.filter(e=>(!vol||e.vol===vol)&&(!selectedYear||e.years.includes(year))&&(!query||fold(e.title).includes(query)));
  if(chrono)candidates.sort((a,b)=>b.first-a.first);
  let prev=0,html='';
  for(const e of candidates){
    if(prev!==e.vol&&!chrono) html+=`<div class="rule"><h2>卷${han(e.vol)}</h2><span></span></div>`;
    const start=selectedYear||atYear(e.r[0][0]),[bid,a]=e.r.find(r=>atYear(r[0])===start);
    const first=byBCE[e.first],last=byBCE[e.last];
    const heading=first.title+(first!==last?' 至 '+last.title:'');
    html+=`<div class="eventItem"><div><a href="${eventUrl(e,start,bid,a)}" class="itemName">${chrono?'<small>卷'+han(e.vol)+'</small>':''}${esc(e.title)}</a>
      <span>${heading}</span></div>
      <details><summary>所涉 ${e.years.length} 年</summary><div class="chips">
      ${join([...e.years].sort((a,b)=>b-a).map(n=>`<a href="${eventUrl(e,byBCE[n])}">${byBCE[n].title}</a>`))}</div></details></div>`;
    prev=e.vol;
  }
  const free=core.stats.unassigned.map(bid=>`<a href="${yearUrl(atYear(bid),bid)}">${atYear(bid).title}　${bid}　歸屬待核</a>`);
  main.innerHTML=`<article class="reference">${indexHeading('事緯','馬驌《左傳事緯》十二卷，依篇次讀傳。')}
    ${inputBar('events','查篇名')}
    <nav class="filterBar">
    <a href="${set({sort:null})}" class="${chrono?'':'active'}">馬氏原次</a><a href="${set({sort:'year'})}" class="${chrono?'active':''}">按首見年</a>
    <a href="${set({year:selectedYear?null:page.y.bce})}" class="${selectedYear?'active':''}">${selectedYear?selectedYear.title+' ×':'本年所涉'}</a>
    ${query||vol||unmatched?'<a href="#/events">清除篩選</a>':''}
    </nav>${unmatched?`<h2>未分類傳文</h2>${join(free)||'<p>各傳文塊均有對應的馬氏選文。</p>'}`:html||'<p class="absence">未見相符的事目。</p>'}</article>`;
}
const personStates=p=>unique([p.state,...p.alsoStates||[]]);
const matchesPerson=(p,key)=>unique([p.name,...p.aliases,...p.forms||[],p.given,p.style,p.posthumous,p.clan,p.id,...personStates(p).map(s=>s+'·'+p.name)].filter(Boolean)).some(v=>fold(v).includes(key));
function personIndexHTML(p){
  const aliases=unique([...p.aliases,p.given&&p.given.length>1?p.given:'',p.style].filter(n=>n&&n!==p.name));
  return `<a href="${personUrl(p.id)}" class="catalogPerson"><span>${esc(p.name)}<small>${esc(p.state)}</small></span>
    <small>${esc(aliases.slice(0,4).join('、')||p.clan||'')}</small></a>`;
}
async function peopleIndex(id){
  const people=Object.values(await CJ.load('persons'));
  if(renderID!==id)return;
  const stateKey=page.query.get('state'),q=fold(page.query.get('q'));
  const groups={};for(const p of people)if(matchesPerson(p,q))for(const s of personStates(p))groups[s]=(groups[s]||0)+1;
  const states=Object.keys(groups).sort((a,b)=>groups[b]-groups[a]);
  const scoped=people.filter(p=>(!stateKey||personStates(p).includes(stateKey))&&matchesPerson(p,q));
  const ref=s=>pathQuery('#/people',{state:s,p:null});
  indexSide('按國查人',`<a href="${ref(null)}">全部國別</a>`+join(states.map(k=>`<a href="${ref(k)}" class="${stateKey===k?'active':''}">${esc(k)}<small>${groups[k]}</small></a>`)));
  const exact=p=>[p.name,...p.aliases,...p.forms||[],p.given,p.style].some(s=>s&&fold(s)===q)?1:0;
  scoped.sort((a,b)=>exact(b)-exact(a)||b.count-a.count);
  main.innerHTML=`<article class="reference">${indexHeading('人物','按國別、名、字、諡及別稱查婚姻世系。')}
    ${inputBar('people','查姓名或別稱，如舅犯、原軫')}
    <div class="filterBar"><select aria-label="國別" id="nation"><option value="">全部國別</option>${join(states.map(k=>`<option ${k===stateKey?'selected':''} value="${esc(k)}">${esc(k)}（${groups[k]}）</option>`))}</select>
    <span>${scoped.length} 人</span>${q||stateKey?'<a href="#/people">清除篩選</a>':''}</div>
    ${pager(scoped.length,72,'#/people',(a,z)=>`<div class="personGrid">${join(scoped.slice(a,z).map(personIndexHTML))}</div>`)}
    ${scoped.length?'':'<p class="absence">名氏譜中未見相符的人物，可改用全文檢索。</p>'}</article>`;
}
async function nameIndex(id){
  const w=page.who,q=fold(w);
  const [_,places,persons]=await Promise.all([loadAll(),CJ.load('places'),CJ.load('persons')]);
  if(id!==renderID)return;
  const rows=[];
  for(const y of years)for(const b of book(y))for(const [a,z,k,key,note]of b.m){
    const t=cut(b.text,a,z);if(fold(t)!==q)continue;
    rows.push([b.id,a,z,k,key,note]);
  }
  const current=rows.find(r=>r[0]===page.bid &&r[1]===page.at);
  const type=current?.[3]||'name',same=page.query.has('same');
  const subset=same?rows.filter(r=>r[3]===type):rows;
  setHits(subset,w);
  const candidates=Array.isArray(current?.[4])?current[4]:[];
  const geographic=!current || type==='place' || type==='state' || type==='name';
  const location=geographic?(places.gloss[q]||[]):[];
  const oldGeo=join((geographic?(places.catalog[q]||[]):[]).map(([tag,head])=>{
    const [name,url]=core.bibliography[tag];
    return `<p class="sourceLine">${external(url,name)}　${tag==='c4'?'一地異名':'同名異地'}　${esc(head)}</p>`;
  }));
  const proof=join(location.map(([n,quote])=>`<section class="placeProof"><h3>${byBCE[n].title}</h3><p>${esc(quote)}</p>${external(places.zy[n]?.url,'杜注 · 正義卷'+han(places.zy[n]?.vol||1))}</section>`));
  const cards=join(candidates.map(k=>{const p=persons[k];return p?`<div class="candidate">${personIndexHTML(p)}<div class="remark">${external(p.url,p.source)}</div></div>`:'';}));
  indexSide('專名索引',`<a href="#/search?q=${enc(w)}">全文檢索「${esc(w)}」</a><a href="#/people?q=${enc(w)}">名氏譜</a>`);
  const base='#/name/'+enc(w);
  main.innerHTML=`<article class="reference">${indexHeading(esc(w))}
    <div class="identity">${modeLabels[type]}${type==='title'?'，名號未詳':''}${current?.[5]?'　'+esc(current[5]):''}</div>
    ${current?snippetLink(...current.slice(0,3)):''}
    ${cards?(type==='collective'?'<h2>此處並稱</h2>':'<h2>可能所指</h2><p>下列為名氏或君位相合的候選，尚不能確指。</p>')+cards:''}
    ${oldGeo?`<h2>地名辨異</h2>${oldGeo}`:''}
    ${proof?`<h2>同名地望</h2><p class="muted">按杜注所繫年份列出，注中「今」指注者時代。各條須分別核對。</p>${proof}`:''}
    <div class="rule"><h2>同名用例</h2><span></span><small>${subset.length} 處</small></div>
    <nav class="filterBar"><a href="${pathQuery(base,{same:null,p:null})}" class="${same?'':'active'}">全部</a><a href="${pathQuery(base,{same:1,p:null})}" class="${same?'active':''}">僅看${modeLabels[type]}</a></nav>
    ${pager(subset.length,45,base,(i,j)=>join(subset.slice(i,j).map(([bid,a,z,k,key,note])=>snippetLink(bid,a,z,note,modeLabels[k],k==='person'?key:''))))}</article>`;
}
function searchRows(value,scope=''){
  const q=glyphs(fold(value)),result=[];
  if(!q.length)return [];
  for(const y of years)for(const b of book(y)){
    if(scope&&b.type!==scope)continue;
    const chars=glyphs(b.text),at=[],t=[];
    chars.forEach((c,j)=>{if(!strip.test(c)){t.push(core.norm[c]||c);at.push(j);}});
    for(let i=0;i<=t.length-q.length;i++){
      if(t[i]!==q[0])continue;
      let j=1;while(j<q.length&&t[i+j]===q[j])j++;
      if(j===q.length)result.push([b.id,at[i],at[i+j-1]+1]);
    }
  }
  return result;
}
async function searchIndex(id){
  const text=(page.query.get('q')||'').trim(),q=fold(text),scope=page.query.get('scope')||'';
  const examples=['鄭伯克段于鄢','晉公子重耳','原軫','舅犯','趙孟','𧌒'];
  const link=w=>'#/search?q='+enc(w);
  const quick=join(examples.map(w=>`<a href="${link(w)}">${w}</a>`));
  indexSide('試查原文',quick);
  let results='';
  if(q){
    const [_,persons,occ]=await Promise.all([loadAll(),CJ.load('persons'),CJ.load('occurrences')]);
    if(id!==renderID)return;
    const found=searchRows(text,scope),people=Object.values(persons).filter(p=>[p.name,...p.aliases,...p.forms||[],p.given,p.style].some(s=>s&&fold(s)===q));
    const mode=page.query.get('match')||'';
    const also=[];
    if(people.length)for(const p of people)for(const [bid,a,z,word]of occ[p.id]||[]){
      if(fold(word)!==q && (!scope||blockAt(bid).type===scope))also.push([bid,a,z,'','異稱 · '+p.name]);
    }
    also.sort((a,b)=>atYear(b[0]).bce-atYear(a[0]).bce);
    const hits=mode==='alias'||(!mode&&!found.length&&also.length)?also:found;
    setHits(hits,text);
    const base='#/search';
    results=`${people.length?`<div class="related">相關人物　${join(people.map(p=>whoLink(p.id)))}</div>`:''}
      <nav class="filterBar"><a class="${hits===found?'active':''}" href="${pathQuery(base,{match:'exact',p:null})}">原文 ${found.length}</a>
      ${also.length?`<a class="${hits===also?'active':''}" href="${pathQuery(base,{match:'alias',p:null})}">同人異稱 ${also.length}</a>`:''}
      <a href="${nameUrl(text)}">專名用例</a></nav>
      ${pager(hits.length,40,base,(i,j)=>join(hits.slice(i,j).map(r=>snippetLink(...r))))}
      ${hits.length?'':'<p class="absence">未查到相符文字。</p>'}`;
  }
  const tabs=join([['','經傳'],['jing','經'],['zhuan','傳']].map(([k,v])=>`<label><input type="radio" name="scope" value="${k}" ${scope===k?'checked':''}> ${v}</label>`));
  main.innerHTML=`<article class="reference">${indexHeading('檢索','檢索全書原文，略去標點，通查繁簡及常見異體。')}
    ${inputBar('search','輸入人名、地名或一段原文','<div class="scope">'+tabs+'</div>')}
    ${results||'<div class="chips">'+quick+'</div>'}</article>`;
}
function aboutPage(){
  const urls=core.urls;
  indexSide('凡例',`<button data-action="scrollID" data-id="editions">經傳底本</button><button data-action="scrollID" data-id="sw">事緯及專名</button><button data-action="scrollID" data-id="notes">校記與引書</button><button data-action="scrollID" data-id="use">資料使用</button>`);
  main.innerHTML=`<article class="reference about">${indexHeading('凡例與底本')}
    <p>以魯紀年為經，馬驌事目為緯。點左上書名可回首頁。首頁的「進入」與「編年」都會接續上次讀到的位置。首次從隱公元年起讀。由獨立網址進入時，以指定頁面為先。</p>
    <h2 id="editions">經傳底本</h2>
    <p>正文從讀者提供的《春秋左傳》直排白文本，據卷末說明，王海寶校改，以楊伯峻《春秋左傳注》中華書局一九九〇年第二版為主要底本。直排本另有校改，並非楊氏注本原頁。保留原字、異體及標點，橫排，原檔自造字依字形轉為通用碼。</p>
    <p>前七二二年至前四六八年共二百五十五年。經、傳分列，號次參照直排本欄端數字。隱元先傳在本站列於經後，哀十六止經，傳至哀二十七，末附「悼之四年」。追敘留在見載的年份。</p>
    <p>各段另附可展收的本站試譯，參考杜預注、孔穎達疏。譯文供讀者參酌，與出版譯本無涉。節錄時仍可讀完整一段譯文。</p>
    <h2 id="sw">事緯及專名</h2>
    <p>馬驌${external(urls['sw-index'],'《左傳事緯》四庫本')}正文十二卷一百零八篇。依${external(urls['sw-intro'],'提要')}、${external(urls['sw-rules'],'例畧')}與各卷篇界取目。所選經傳均由同一份正文取出。篇末論及他事者列作互見。年表淡色表跨度，實點表有選文，朱色為所讀年。</p>
    <p>人名、國名、山川、邑里與氏族均用字下細線，承直排本專名線，依上下文分合。人名參照${external(urls.qian07,'前集卷七《春秋名氏譜》')}等，分別記錄本段辨認、譜名對讀及按年爵稱。未能確指的稱呼保留用例與候選，點地名可按年查同名記載。</p>
    <p>舊譜互校用${['f1','f2','c7','c8','c9'].map(tag=>{const [name,url]=core.bibliography[tag];return external(url,name)}).join('、')}。按國別及原稱同查，${core.catalog.people} 人有兩稱以上相合，附在相應人物頁。書中所舉年份只作辨名線索。同一年也有同名異人，如昭十九年楚令尹子瑕與鄭駟乞。地名另可參程氏卷四至六。</p>
    <p>親屬據原文、古注及${external(urls.qian05,'前集卷五世系圖')}等。雙親俱明才共用親本組，父母未詳者只在本支示缺。祖孫可逐支展開。「同人」表示同一人在不同支中重列。人物所見年指原文記載年，與生卒年有別。</p>
    <p>年末君臣按國分時。先列本年可由經傳國名、爵稱或人物辨出的國家，追敘中的國名也可能列在本年。沒有本年君臣證據時標為未詳。任職僅據明文與可考任期，某役所見不推為常任。</p>
    <h2 id="notes">校記與引書</h2>
    <p>「校」可對看${external(urls['zuo-index'],'維基文庫《春秋左氏傳》')}的錄文，校本先剔除欄題、處理私用區缺字，再按字位對讀。純標點略去，字形差異可在閱讀設定開啟。頁碼均為所附檔案的 PDF 頁次。異文提示只記差別，不逕斷正誤。</p>
    <p>點卦象讀今本《周易》卦爻辭。詩書注另列傳世對文，保留所引與今本的差異。《詩》據毛詩系統，《書》只以今文二十八篇為今本對讀範圍。今文未見而為偽古文所收者列為逸書，另記所見篇目；只有相近文句時標明文近。</p>
    <h2 id="use">資料使用</h2>
    <p>本地讀書用本，各處古籍連結可核對維基文庫及其修訂歷史。公版古籍原作與現代校點、編排、數位轉錄的權利範圍各異。維基文庫轉錄的使用條件見${external('https://creativecommons.org/licenses/by-sa/4.0/deed.zh-hant','CC BY-SA 4.0')}及各頁說明。整理包括分段、字位對應、專名、校記和索引。公開發布前須另核讀者所供版本的使用權。</p>
    <p>本地字型含 Noto Serif CJK TC 及花園明朝的本站子集。<a href="fonts/OFL-Noto.txt" target="_blank">思源字型授權</a> · <a href="fonts/Hanazono-LICENSE.txt" target="_blank">花園明朝授權</a>。瀏覽時無須聯網，外部校本連結除外。</p>
    ${backReading()}</article>`;
}
function preferences(){
  const control=(id,label,min,max,step)=>`<label>${label} <input type="range" name="${id}" min="${min}" max="${max}" step="${step}" value="${prefs[id]}"><output>${prefs[id]}</output></label>`;
  const toggle=(id,label)=>`<label>${label}<input type="checkbox" name="${id}" ${prefs[id]?'checked':''}></label>`;
  const choice=(id,label,opts)=>`<label>${label}<select name="${id}">${join(opts.map(([k,w])=>`<option value="${k}" ${prefs[id]===k?'selected':''}>${w}</option>`))}</select></label>`;
  dialog('閱讀設定',`<form id="prefForm">
    ${control('font','字級',17,30,1)}
    ${control('leading','行距',1.6,2.6,.1)}
    ${choice('face','正文宋體',[['local','系統宋體優先'],['song','本站宋體優先']])}
    ${toggle('lines','顯示專名號')}
    ${choice('variants','校記',[['text','文字異同'],['all','兼列字形差異'],['off','收起行間校記']])}
    ${toggle('classics','《詩》《書》腳注')}
    <p>卦象可直接點按。選取經傳複製時，專名號及腳注自動略去。</p>
    <div class="minor"><button type="button" data-action="resetPrefs">恢復預設</button><a href="#/about">凡例與底本 →</a></div>
  </form>`,'prefsDialog');
}
