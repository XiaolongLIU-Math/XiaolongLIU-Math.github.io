'use strict';
let evidenceList=[],familyModel=null;
const relativeWords={father:'生父',mother:'生母',spouse:'配偶',sibling:'兄弟姊妹',adopt:'收養',stepmother:'繼母',legalMother:'嫡母',heir:'繼嗣'};
const realName = key => CJ.get('persons')?.[key]?.name || key?.split('·').slice(1).join('·') || '未詳';
const cleanName = key => realName(key).split('〔')[0];
const whoLink = (key,cls='') => `<a href="${personUrl(key)}" class="personLink ${cls}" data-person="${esc(key)}" title="${esc(personLabel(key))}">${esc(realName(key))}</a>`;
function proofsOf(row){
  const list=[row.proof,...(row.proofs||[])].filter(Boolean);
  return list.filter((q,i)=>list.findIndex(t=>t.source===q.source && t.block===q.block && t.quote===q.quote && t.start===q.start)===i);
}
function evidenceButton(title,rows,label='據',css='cite',note=''){
  const proofs=rows.flatMap(proofsOf);
  if(!proofs.length)return '';
  const n=evidenceList.push({title,rows,proofs,note})-1;
  return `<button class="${css}" data-action="proof" data-proof="${n}" title="${esc(title)} · 查閱依據" aria-label="${esc(title)}，查閱依據">${esc(label)}</button>`;
}
function proofHTML(p){
  const y=p.block?atYear(p.block):null;
  const text=esc(p.quote||'');
  const where=esc(p.source||'')+(y?'　'+esc(blockAt(p.block)?.label||y.title)+printPage(blockAt(p.block),p.start,p.end):'');
  return `<section class="evidence"><div class="sourceTitle">${where}</div>${text?`<blockquote>${text}</blockquote>`:''}
    ${y?`<a href="${yearUrl(y,p.block,p.start,p.end)}" class="source">回到原句 →</a>`:''}
    ${p.url?external(p.url,'核對來源'):''}</section>`;
}
async function showEvidence(index){
  const entry=evidenceList[index];if(!entry)return;
  await Promise.all(unique(entry.proofs.filter(p=>p.block).map(p=>atYear(p.block))).map(loadBook));
  const note=unique([entry.note,...entry.rows.map(r=>r.note)].filter(Boolean)).join(' ');
  const list=entry.proofs.filter((q,i,all)=>all.findIndex(t=>q.source===t.source&&q.quote===t.quote&&q.start===t.start&&q.block===t.block)===i);
  dialog(entry.title,(note?`<p>${esc(note)}</p>`:'')+join(list.map(proofHTML)));
}
function courtData(y){return CJ.get('court-'+y.code)?.[y.bce];}
function courtMe(k){return k==='周'?'周王室':k;}
function countryView(y,k,selected=''){
  const phases=courtData(y).states[k] || [];
  const phase=phases.find(q=>q.id===selected)||phases[0];
  const h=esc(courtMe(k));
  if(!phase) return `<section class="country" data-state="${esc(k)}"><h3>${h}</h3><p class="muted">本年見於經傳，君臣資料未詳。</p></section>`;
  const tabs=phases.map(p=>`<a data-action="phase" data-state="${esc(k)}" data-phase="${p.id}" class="phase" ${p===phase?'aria-current="true"':''} href="${courtUrl(y,k,p.id)}">${esc(p.label)}</a>`);
  const ruler=phase.ruler;
  const rulerName=ruler?realName(ruler):'君名未詳';
  const head=phase.label==='本年'?'':phase.label;
  const groups=new Map();
  for(const m of phase.ministers){
    const g=m.group||'臣屬';
    if(!groups.has(g))groups.set(g,[]);
    groups.get(g).push(m);
  }
  const rulerProof=evidenceButton(k+' · '+rulerName+(head?'　'+head:''),[phase],proofsOf(phase).some(q=>q.block)?'據':'他據');
  const groupHTML=Array.from(groups,([g,items])=>{
    const names=items.map(m=>{
      const title=realName(m.id)+' · '+m.role;
      return `<li>${whoLink(m.id)}${evidenceButton(title,[m],m.role||'臣屬，職未詳','job',m.precision+(m.precision==='單次見證'?'，只記本事所見。':'。'))}</li>`;
    });
    return `<section class="ministry"><h4>${esc(g)}</h4><ul>${join(names)}</ul></section>`;
  });
  return `<section class="country" data-state="${esc(k)}" data-phase="${esc(phase.id)}">
    <header><h3>${h}</h3>${phases.length>1?`<nav aria-label="${h}時段">${join(tabs)}</nav>`:`<span>${esc(head)}</span>`}</header>
    <div class="courtChart">
      <div class="ruler">${ruler?whoLink(ruler):'君名未詳'}${rulerProof}</div>
      ${groupHTML.length?`<div class="roster" data-columns="${groups.size}" style="--g:${Math.min(4,groups.size)}">${join(groupHTML)}</div>`:''}
    </div>
    ${phase.note?`<p class="phaseNote">${esc(phase.note)}</p>`:''}
    ${groupHTML.length?`<p class="phaseSource">${phase.ministers.every(m=>m.precision==='單次見證')?'只列本事所見，非全年任期。':''}點按職掌查證。</p>`:''}
  </section>`;
}
function courtSection(y){
  const {states,seen}=courtData(y);
  const known=seen.filter(k=>states[k]);
  const rest=Object.keys(states).filter(k=>!seen.includes(k));
  const unknown=seen.filter(k=>!states[k]);
  const all=[...known,...rest,...unknown];
  let chosen=page.country || state.choice || prefs.country;
  if(!all.includes(chosen))chosen=known.find(k=>states[k].some(ph=>ph.ministers.length))||known[0]||rest[0]||unknown[0];
  state.choice=chosen;
  const compare=!!state.compare;
  const countrySet=(label,arr,css='')=>arr.length?`<div class="stateList ${css}"><h4>${label}</h4><nav>${join(arr.map(k=>`<a href="${courtUrl(y,k)}" data-state="${esc(k)}" data-action="country" ${chosen===k?'aria-current="true"':''}>${esc(courtMe(k))}</a>`))}</nav></div>`:'';
  const others=countrySet('本年未見而有他據',rest)+countrySet('本年見於經傳 · 君臣資料未詳',unknown,'incomplete');
  const single=countryView(y,chosen,page.phase||state.phase);
  return `<section id="courts" class="courts" tabindex="-1">
    <div class="rule"><h2>列國君臣</h2><span></span><a data-action="fromCourt" href="${yearUrl(y)}">回到原文 ↑</a></div>
    <div class="courtOptions"><h3>${y.title}　<span>本年可考君臣</span></h3>
      <label><input type="checkbox" id="keepState" ${prefs.country===chosen?'checked':''}> 記住此國</label>
    </div>
    ${countrySet('本年見於經傳',known)}
    ${others?`<details class="moreStates" data-key="also" ${!known.includes(chosen)?'open':''}><summary>其他國別與資料未詳者</summary>${others}</details>`:''}
    <div class="compareToggle"><button data-action="compare" aria-expanded="${compare}">${compare?'只看'+esc(courtMe(chosen)):'展開本年所見各國'} ${chevron}</button></div>
    ${single}
    ${compare?join([...known,...unknown].filter(k=>k!==chosen).map(k=>countryView(y,k,state.compared?.[k]))):''}
    <div class="courtEnd"><p>連線只表所事，職任、更替各見所據。</p><a data-action="fromCourt" href="${yearUrl(y)}">回到閱讀處 ↑</a></div>
  </section>`;
}
function moveCourt(k,phase,button){
  const y=page.y;
  const old=snap();
  const relative=button.getBoundingClientRect().top;
  if(prefs.country&&button.dataset.action==='country'){prefs.country=k;applyPrefs();}
  const extra=state.compare&&button.dataset.action==='phase'&&k!==state.choice;
  const next={...old,y:undefined,choice:k,phase,compare:old.compare,returnTo:state.returnTo,
    pin:button.dataset.action==='phase'?'phase':'country',pinTop:relative,compared:{...state.compared}};
  if(extra)next.compared[state.choice]=page.phase;
  jump(courtUrl(y,k,phase),next);
}
function changeComparison(){
  state=snap();state.compare=!state.compare;
  const old=$('.compareToggle button',main).getBoundingClientRect().top;
  byId('courts').outerHTML=courtSection(page.y);
  window.scrollBy(0,$('.compareToggle button',main).getBoundingClientRect().top-old);
  saveCurrent();
}

function familyFor(id){
  const people=CJ.get('persons'),all=CJ.get('family');
  const list=all.filter(r=>r.a===id||r.b===id);
  const parents=k=>all.filter(r=>r.b===k&&['father','mother'].includes(r.kind));
  const children=k=>all.filter(r=>r.a===k&&['father','mother'].includes(r.kind));
  const partners=k=>all.filter(r=>r.kind==='spouse'&&(r.a===k||r.b===k));
  const other=(r,k=id)=>r.a===k?r.b:r.a;
  function groupKids(k){
    const pool=new Map();
    for(const r of children(k)){
      const p=parents(r.b),partner=p.find(t=>t.a!==k)?.a;
      const key=partner||'?'+r.b;
      if(!pool.has(key))pool.set(key,{parent:k,partner,blank:r.kind==='father'?'母未詳':'父未詳',kids:[],marriage:partners(k).filter(m=>other(m,k)===partner)});
      pool.get(key).kids.push({key:r.b,p});
    }
    for(const m of partners(k)){
      const o=other(m,k);
      if(!pool.has(o))pool.set(o,{parent:k,partner:o,kids:[],marriage:[m]});
    }
    return [...pool.values()].sort((a,b)=>(Number(!!b.kids.length)-Number(!!a.kids.length))||(Number(!!b.partner)-Number(!!a.partner)));
  }
  const pp=parents(id);
  const siblingIDs=unique([...pp.flatMap(r=>children(r.a).map(t=>t.b)),...list.filter(r=>r.kind==='sibling').map(r=>other(r))]).filter(k=>id!==k);
  const brothers=siblingIDs.map(key=>{
    const adults=parents(key);
    const shared=adults.filter(r=>pp.some(t=>t.a===r.a&&r.kind===t.kind));
    const proof=[...list.filter(q=>q.kind==='sibling'&&other(q)===key),...shared,...pp.filter(q=>shared.some(r=>r.a===q.a))];
    return {key,adults,shared,proof};
  });
  const others=list.filter(r=>!['spouse','father','mother','sibling'].includes(r.kind));
  return {id,p:people[id],list,pp,children,parents,partners,other,groupKids,brothers,groups:groupKids(id),others};
}
const relTitle = r=> r.kind==='spouse'?cleanName(r.a)+'與'+cleanName(r.b)+' · 配偶':r.kind==='sibling'?cleanName(r.a)+'與'+cleanName(r.b)+' · 兄弟姊妹':cleanName(r.b)+' · '+(r.role||relativeWords[r.kind])+' '+cleanName(r.a);
function relativeRows(f){
  const label=r=>({spouse:'配偶',sibling:'兄弟姊妹',father:r.b===f.id?'生父':'子女',mother:r.b===f.id?'生母':'子女',stepmother:r.b===f.id?(r.role||'繼母'):'繼子女',adopt:r.b===f.id?'養親':'養子女'})[r.kind]||relativeWords[r.kind];
  const keys=['生父','生母','配偶','共同生親','兄弟姊妹','子女','繼母','繼子女','養親','養子女'];
  const lines=[];
  for(const r of f.list)lines.push({word:label(r),k:f.other(r),proof:evidenceButton(relTitle(r),[r])});
  for(const s of f.brothers){
    if(lines.some(l=>l.k===s.key&&l.word==='兄弟姊妹'))continue;
    const shared=s.shared.length===2?'同父母':s.shared[0]?.kind==='father'?'同父':'同母';
    lines.push({word:'兄弟姊妹',k:s.key,proof:evidenceButton(cleanName(s.key)+'、'+cleanName(f.id)+' · '+shared,s.proof)});
  }
  for(const g of f.groups){
    if(g.partner&&!g.marriage.length)lines.push({word:'共同生親',k:g.partner,proof:evidenceButton('共同生親 · '+cleanName(g.partner),g.kids.flatMap(k=>k.p))});
  }
  return join(unique([...keys,...lines.map(t=>t.word)]).map(word=>{
    const rs=lines.filter(r=>r.word===word);
    return rs.length?`<section class="kinRow"><h3>${word}</h3><div>${join(rs.map(r=>`<span>${whoLink(r.k)}${r.proof}</span>`))}</div></section>`:'';
  }));
}
// 雙親均明才合併親本。母未詳、父未詳是本支的文字，不建立人物。
function chartData(f){
  const step=140,H=158,nodes=[],paths=[],controls=[],shown=new Set(),open=state.branches||[];
  const node=(k,x,y,title='',blank='')=>{
    const repeated=k&&shown.has(k);if(k)shown.add(k);
    nodes.push({k,x,y,title,blank,repeated});
  };
  const control=(x,y,html)=>controls.push({x,y,html});
  function line(d,rows,title,style=''){
    const proof=evidenceList.push({title,rows,proofs:rows.flatMap(proofsOf)})-1;
    paths.push(`<g class="edge ${style}" data-action="proof" data-proof="${proof}"><title>${esc(title)}</title><path d="${d}"/><path d="${d}" class="touchLine"/></g>`);
  }
  function branch(k,x,y,name){
    control(x,y,`<button class="branch" data-action="branch" data-branch="${esc(k)}">${open.includes(k)?'−':'＋'} ${esc(name)}</button>`);
  }
  function couple(a,b,x1,x2,y,marriage,children){
    const cx=(x1+x2)/2, proofs=marriage.length?marriage:children.flatMap(c=>c.p);
    const title=marriage.length?relTitle(marriage[0]):(a&&b?'共同生親':'一方未詳');
    const type=marriage.length?'wedding':(a&&b?'together':'unknown');
    line(`M${x1+46} ${y}H${x2-46}`,proofs,title,type);
    if(a&&b)control(cx,y,evidenceButton(title,proofs,marriage.length?'配':'合','union'));
    for(const child of children){
      const sy=y+72;
      line(`M${cx} ${y}V${sy}H${child.x}V${y+H-27}`,child.p,'生親 · '+cleanName(child.key));
      control(child.x,y+H-49,evidenceButton(cleanName(child.key)+' · 生親',child.p,'生','born'));
    }
  }
  function birth(key,pp,x,y,children,more=false){
    const a=pp.find(r=>r.kind==='father')?.a,b=pp.find(r=>r.kind==='mother')?.a;
    const marriage=a&&b?f.partners(a).filter(r=>f.other(r,a)===b):[];
    const gap=more&&pp.some(r=>open.includes('up:'+r.a))?step*2:step;
    const x1=x-gap/2,x2=x+gap/2;
    node(a,x1,y,'生父','父未詳');node(b,x2,y,'生母','母未詳');
    couple(a,b,x1,x2,y,marriage,children);
    if(more)for(const [k,v]of [[a,x1],[b,x2]]){
      const grand=k?f.parents(k):[];
      if(!grand.length)continue;
      branch('up:'+k,v+55,y-47,'上溯');
      if(open.includes('up:'+k))birth(k,grand,v,y-H,[{key:k,x:v,p:grand}]);
    }
  }
  node(f.id,0,0,'本人');
  const siblings=f.brothers.filter(b=>b.shared.length===2),halves=f.brothers.filter(b=>b.shared.length<2);
  const cap=open.includes('siblings')?Infinity:3;
  const sibs=siblings.slice(0,cap),otherSibs=halves.slice(0,Math.max(0,cap-sibs.length));
  if(f.pp.length){
    const same=[{key:f.id,x:0,p:f.pp}];
    sibs.forEach((s,i)=>{
      const x=-(i+1)*step;
      node(s.key,x,0,'同父母');same.push({key:s.key,x,p:s.adults});
    });
    birth(f.id,f.pp,-sibs.length*step/2,-H,same,true);
  }
  let left=-step*(Math.max(0,sibs.length)+1);
  if(f.pp.length && f.pp.some(p=>open.includes('up:'+p.a)))left-=step/2;
  for(const s of otherSibs){
    const word=s.shared.length?(s.shared[0].kind==='father'?'同父':'同母'):'兄弟姊妹';
    left-=s.adults.length?step:0;
    node(s.key,left,0,word);
    if(s.adults.length)birth(s.key,s.adults,left,-H,[{key:s.key,x:left,p:s.adults}]);
    else control(left,46,evidenceButton(relTitle(s.proof[0]),s.proof,'手足','branch'));
    left-=step;
  }
  if(f.brothers.length>3){branch('siblings',left+22,0,'手足 '+f.brothers.length+' 人');left-=step;}
  for(const r of f.others){
    node(f.other(r),left,0,r.b===f.id?(r.role||relativeWords[r.kind]):'旁系');
    control(left,47,evidenceButton(relTitle(r),[r],r.role||relativeWords[r.kind],'branch'));
    left-=step;
  }
  function descendants(groups,start,y,depth=0){
    let right=start;
    groups.forEach((g,i)=>{
      const widths=g.kids.map(ch=>{
        const expanded=depth===0&&open.includes('down:'+ch.key);
        const more=expanded?f.groupKids(ch.key):[];
        return {ch,more,w:Math.max(1,more.reduce((sum,p)=>sum+Math.max(2,p.kids.length)+1,0))};
      });
      const w=Math.max(2,widths.reduce((s,t)=>s+t.w,0));
      const x=i===0?start:right+(w-2)*step/2;
      const cx=x+step/2;
      if(i>0)node(g.parent,x,y,'同人');
      node(g.partner,x+step,y,g.marriage.length?'配偶':(g.partner?'共同生親':''),g.blank);
      const cells=[];
      let xx=cx-widths.reduce((s,t)=>s+t.w,0)*step/2;
      for(const {ch,more,w:span}of widths){
        const k=ch.key,px=xx+(more.length?Math.max(2,more[0].kids.length)-1:span)*step/2;
        xx+=span*step;
        cells.push({...ch,x:px});node(k,px,y+H,depth?'孫輩':'子女');
        const next=f.children(k);
        if(!depth&&next.length){
          branch('down:'+k,px+45,y+H+49,'子女 '+next.length);
          if(more.length)descendants(more,px,y+H,1);
        }
      }
      couple(g.parent,g.partner,x,x+step,y,g.marriage,cells);
      right=cx+(w+2)*step/2;
    });
    return right;
  }
  const capG=open.includes('groups')?Infinity:3;
  const right=descendants(f.groups.slice(0,capG),0,0);
  if(f.groups.length>3)branch('groups',right,0,'親本 '+f.groups.length+' 支');
  return {nodes,paths,controls};
}
function treeScale(){
  return Math.min(1,Math.max(.71,((byId('treeScroll')?.clientWidth||500)-12)/384));
}
function drawTree(){
  const host=byId('treeScroll');
  if(!host||!familyModel)return;
  const {nodes,paths,controls}=chartData(familyModel);
  const points=[...nodes,...controls];
  const scale=state.zoom||treeScale(),pad=Math.max(90,host.clientWidth/2/scale);
  const cx=pad-Math.min(0,...points.map(n=>n.x)),cy=Math.max(225/scale,-Math.min(...points.map(n=>n.y))+84);
  const w=cx+Math.max(0,...points.map(n=>n.x))+pad;
  const h=cy+Math.max(225/scale,Math.max(0,...points.map(n=>n.y))+82);
  const style=(x,y)=>`left:${cx+x}px;top:${cy+y}px`;
  const shape=nodes.map(({k,x,y,title,blank,repeated})=>{
    if(!k)return `<div class="node missing" style="${style(x,y)}">${blank}</div>`;
    const focused=k===familyModel.id&&!repeated;
    return `<a class="node${focused?' focus':''}${repeated?' same':''}" data-person="${esc(k)}" href="${personUrl(k)}" style="${style(x,y)}" title="${esc(personLabel(k))}">
      <small>${repeated?'同人':title}</small><span>${esc(cleanName(k))}</span></a>`;
  });
  host.innerHTML=`<div class="treeBounds" style="width:${w*scale}px;height:${h*scale}px"><div class="tree" style="width:${w}px;height:${h}px;transform:scale(${scale})">
    <svg class="branches" width="${w}" height="${h}" viewBox="${-cx} ${-cy} ${w} ${h}" aria-hidden="true">${join(paths)}</svg>
    ${join(shape)}${join(controls.map(({x,y,html})=>`<div class="handle" style="${style(x,y)}">${html}</div>`))}
  </div></div>`;
  byId('zoomValue').textContent=Math.round(scale*100)+'%';
  const x0=cx*scale-host.clientWidth/2,y0=cy*scale-host.clientHeight/2;
  host.scrollTo(x0+(state.panX||0),y0+(state.panY||0));
  host.onscroll=()=>{if(!moving){state.panX=host.scrollLeft-x0;state.panY=host.scrollTop-y0;}};
  let drag;
  host.onpointerdown=e=>{
    if(e.pointerType!=='mouse'||e.button!==0||e.target.closest('a,button'))return;
    drag={x:e.clientX,y:e.clientY,l:host.scrollLeft,t:host.scrollTop};host.classList.add('panning');
  };
  host.onpointermove=e=>{
    if(!drag)return;
    if(Math.abs(e.clientX-drag.x)+Math.abs(e.clientY-drag.y)>5)host.setPointerCapture(e.pointerId);
    host.scrollTo(drag.l+drag.x-e.clientX,drag.t+drag.y-e.clientY);
  };
  host.onpointerup=host.onpointercancel=host.onlostpointercapture=()=>{drag=null;host.classList.remove('panning');};
}
function showTree(){
  return `<div class="treePanel"><header><h2>婚姻世系</h2><nav>
    <button data-action="zoomOut" aria-label="縮小">−</button><span id="zoomValue"></span><button data-action="zoomIn" aria-label="放大">＋</button>
    <button data-action="recenter">回到本人</button></nav></header>
    <div id="treeScroll" role="region" aria-label="婚姻世系圖，可平移或按方向鍵捲動" tabindex="0"></div>
    <p class="legend"><span>配　配偶</span><span>合　共同生親</span><span>生　生親</span><span>虛線　一方未詳</span></p>
    <p class="hint">點按連線查據，可拖曳圖面。「同人」標出另支重列者。</p></div>`;
}
function setHits(rows,label){
  const hits={};
  for(const [bid,a,z]of rows)hits[atYear(bid).bce] ||= [bid,a,z];
  page.hits=hits;page.hitLabel=label;
}
async function renderPerson(id){
  const key=page.who;
  const [persons,rels,idx]=await Promise.all(['persons','family','occurrences'].map(k=>CJ.load(k)));
  if(renderID!==id)return;
  const p=persons[key];if(!p)throw new Error('未見此人，請從人物索引查找。');
  const f=familyModel=familyFor(key),occ=idx[key]||[];
  await Promise.all(unique(occ.map(r=>atYear(r[0]).code)).map(code=>CJ.load('book-'+code)));
  if(renderID!==id)return;
  setHits(occ,p.name);
  if(!state.origin&&!state.year&&occ.length)page.y=atYear(occ[0][0]);
  document.title=p.name+' · 婚姻世系｜春秋經緯';
  const links=unique(f.list.map(r=>f.other(r))).map(k=>whoLink(k));
  outlineBox('親屬',`<nav class="nameNav">${join(links)}${!links.length?'<p class="muted">未見可證親屬</p>':''}</nav><div class="sideFoot"><a href="#/people">人物索引 →</a>${backReading()}</div>`);
  const back=state.trail?.length?`<button data-action="priorPerson">上位人物</button>`:'';
  const names=unique([p.clan,p.given?'名'+p.given:'',p.style?'字'+p.style:'',p.posthumous?'諡'+p.posthumous:''].filter(Boolean));
  const aliases=p.aliases.filter(v=>v!==p.name);
  const peopleSource=external(p.url,p.source);
  const concordance=join((p.catalog||[]).map(([tag,forms])=>{
    const [name,url]=core.bibliography[tag];
    return `<p class="sourceLine">${external(url,name)}　${esc(forms.join('、'))}</p>`;
  }));
  const discussion=join((p.discussion||[]).map((d,i)=>`<details class="fold" data-key="discuss${i}"><summary>辨證　${esc(d.subject)}</summary><p>${esc(d.decision)}</p><p class="remark">${esc(d.reason)}</p>${d.peers?.length?`<p class="remark">參看　${d.peers.map(k=>whoLink(k)).join('、')}</p>`:''}${join(Object.entries(d.refs).map(([label,u])=>external(u,label)+'　'))}</details>`));
  const sources=occ.map(([bid,a,z,w,method,note])=>snippetLink(bid,a,z,['核','訂','表'].includes(method)?note:method==='爵'?'據本年爵稱與君位對讀':'依名氏譜或已錄異稱對讀'));
  main.innerHTML=`<article class="reference personPage">
     <div class="minor">${backReading()}${back}<a href="#/people">人物索引</a></div>
     <h1>${esc(p.name)}<small>${esc(p.state)}</small></h1>
     ${p.alsoStates?.length?`<p class="remark">另見於${esc(p.alsoStates.join('、'))}。國別按原譜與經傳分列，任職年代另見各年君臣表。</p>`:''}
     <div class="identity">${esc(names.join('　'))}${aliases.length?'　又稱'+esc(aliases.join('、')):''}</div>
     ${f.list.length?showTree()+`<div class="relatives">${relativeRows(f)}</div>`:'<p class="absence">未見可核實的親屬記載。</p>'}
     ${discussion}<div class="sourceLine">名氏所據　${peopleSource}</div>${concordance}
     <div class="rule"><h2>原文所見</h2><span></span><small>${occ.length} 處</small></div>
     ${p.forms?.length?`<p class="remark">本書另見稱作${esc(p.forms.join('、'))}，僅指下列各處。</p>`:''}<div class="results">${join(sources)||'尚無能確定指向本人的原文。'}</div>
     ${backReading()}</article>`;
  if(f.list.length)drawTree();
}
