{
const $=i=>document.getElementById(i);
const MES=['janeiro','fevereiro','março','abril','maio','junho','julho','agosto','setembro','outubro','novembro','dezembro'];
const CATS=['Alimentação','Casa','Contas da casa','Transportes','Saúde','Lazer','Roupa','Educação','Subscrições','Outras'];
const KIND={desp:'Despesa',rec:'Receita',dep:'Poupança',lev:'Levantamento'};
const nf=new Intl.NumberFormat('pt-PT',{style:'currency',currency:'EUR',useGrouping:'always'});
const eur=c=>nf.format(c/100);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const p2=n=>String(n).padStart(2,'0');
const today=()=>{const d=new Date();return d.getFullYear()+'-'+p2(d.getMonth()+1)+'-'+p2(d.getDate())};
const idx=m=>+m.slice(0,4)*12+ +m.slice(5,7)-1;
const ym=i=>Math.floor(i/12)+'-'+p2(i%12+1);
const mo=m=>MES[+m.slice(5,7)-1],mname=m=>mo(m)+' de '+m.slice(0,4);
const cap=s=>s[0].toUpperCase()+s.slice(1);
const sum=(a,f)=>a.reduce((t,x)=>t+f(x),0);

// "1.234,56", "1234.56", "1 234" -> cêntimos; null se não for um valor
function cents(s){
  s=s.replace(/[\s€]/g,'');
  if(/^\d{1,3}([.,]\d{3})+$/.test(s)&&!/^0/.test(s))s=s.replace(/[.,]/g,'');
  const m=/^(\d+|\d{1,3}(?:[.,]\d{3})+)(?:[.,](\d{1,2}))?$/.exec(s);
  if(!m)return null;
  const c=+m[1].replace(/[.,]/g,'')*100+ +(m[2]||'').padEnd(2,'0');
  return c<=1e11?c:null;
}
const toGoal=x=>x.kind==='dep'?x.amount:x.kind==='lev'?-x.amount:0;
const toAcc=x=>x.kind==='desp'||x.kind==='dep'?-x.amount:x.amount;

// O plano original (fixed) reparte o objetivo por igual desde o mês em que se começa.
// A quota é o que é preciso por mês a partir de agora; usa o saldo no início do mês, para não mudar a cada depósito.
function plan(g,cur){
  const c=idx(cur),at=new Date(g.at||Date.now()),fromI=g.from?idx(g.from):at.getFullYear()*12+at.getMonth(),end=idx(g.month);
  const its=items.filter(x=>x.goal===g.id),dep=i=>sum(its.filter(x=>idx(x.date)===i),toGoal);
  const now=dep(c),bal=g.start+sum(its,toGoal),base=g.start+sum(its.filter(x=>idx(x.date)<fromI),toGoal);
  const fixed=Math.max(0,Math.ceil((g.target-base)/Math.max(1,end-fromI+1)));
  const should=i=>i<fromI?base:Math.max(base,Math.min(g.target,base+fixed*(i-fromI+1)));
  const wait=c<fromI,left=end-Math.max(c,fromI)+1,miss=Math.max(0,g.target-bal);
  const quota=left>0?Math.max(0,Math.ceil((g.target-bal+(wait?0:now))/left)):0;
  const done=c-fromI,avg=done>0?Math.round(sum(its.filter(x=>idx(x.date)>=fromI&&idx(x.date)<c),toGoal)/done):now;
  return{its,dep,bal,now,base,fixed,should,fromI,end,c,wait,left,miss,quota,avg:Math.max(0,avg),diff:bal-should(c),
    due:wait?0:Math.min(miss,Math.max(0,quota-now)),later:left>1?Math.ceil(miss/(left-1)):0,
    pct:Math.max(0,Math.min(100,Math.floor(bal/g.target*100)))};
}
// Se guardar v por mês: este mês chega a v (se ainda não chegou) e os seguintes são v.
const future=(p,v,i)=>p.wait?p.bal+v*Math.max(0,i-p.fromI+1):p.bal+Math.max(0,v-p.now)+v*(i-p.c);
const sh=i=>MES[i%12].slice(0,3)+' '+Math.floor(i/12),mi=i=>mname(ym(i));
const n0=new Intl.NumberFormat('pt-PT',{maximumFractionDigits:0,useGrouping:'always'});
const sig=c=>(c>0?'+':c<0?'−':'')+eur(Math.abs(c));

function lineSvg(el,g,p,H,sim){
  const W=el.clientWidth;if(!W)return;
  const s=p.fromI-1,e=Math.max(p.end,p.c),B=H-24,T=22,a=Math.min(p.c,e),real=[];
  let acc=p.base;real.push([s,acc]);for(let i=p.fromI;i<=a;i++){acc+=p.dep(i);real.push([i,acc])}
  const max=Math.max(g.target,...real.map(q=>q[1])),x=i=>6+(i-s)/(e-s)*(W-14),y=v=>B-Math.max(0,v)/max*(B-T);
  const pts=q=>'M'+q.map(([i,v])=>x(i).toFixed(1)+' '+y(v).toFixed(1)).join('L');
  const pl=[];for(let i=s;i<=e;i++)pl.push([i,p.should(i)]);
  let o='';for(const v of[0,g.target/2,g.target])o+=`<line class="gr" x1="0" x2="${W}" y1="${y(v)}" y2="${y(v)}"/>`+(v?`<text x="0" y="${y(v)-5}">${n0.format(v/100)} €</text>`:'');
  o+=`<path class="pl" d="${pts(pl)}"/>`;
  const st=p.wait?s:p.c;
  if(sim>0&&p.miss&&p.end>st){const q=[[st,p.bal]];for(let i=st+1;i<=p.end;i++)q.push([i,Math.min(g.target,future(p,sim,i))]);o+=`<path class="si" d="${pts(q)}"/>`}
  o+=`<path class="re" d="${pts(real)}"/>`;
  const X=x(st),R=y(p.bal),S=y(p.should(st));
  if(!p.wait&&Math.abs(p.diff)>=1){
    o+=`<line class="ga" x1="${X}" x2="${X}" y1="${S}" y2="${R}"/>`;
    const ly=p.diff<0?(R+20>B-2?S-10:R+20):R-12,an=X>W-60?'end':X<60?'start':'middle';
    o+=`<text class="v" x="${an==='end'?W:an==='start'?Math.max(0,X-8):X}" y="${ly}" text-anchor="${an}">${sig(p.diff)}</text>`;
  }
  o+=`<circle cx="${X}" cy="${R}" r="5.5"/><text x="0" y="${H-5}">${sh(p.fromI)}</text><text x="${W}" y="${H-5}" text-anchor="end">${sh(e)}</text>`;
  if(X>90&&X<W-90)o+=`<text x="${X}" y="${H-5}" text-anchor="middle">hoje</text>`;
  el.setAttribute('height',H);el.innerHTML=o;
  return{at:px=>Math.max(s,Math.min(e,Math.round(s+(px-6)/(W-14)*(e-s))))};
}
// Colunas por mês. Com alvo: traço do plano e a diferença em cada mês; sem alvo: o valor.
function colSvg(el,rows,H,goal,sel){
  const W=el.clientWidth;if(!W)return;
  const B=H-24,T=26,max=Math.max(1,goal,...rows.map(r=>r.v)),w=W/rows.length,y=v=>B-Math.max(0,v)/max*(B-T),bw=Math.min(40,w*.56);
  let o=`<line class="gr" x1="0" x2="${W}" y1="${B}" y2="${B}"/>`;
  rows.forEach((r,k)=>{const cx=(k+.5)*w,h=B-y(r.v),q=Math.min(4,h);
    if(h>0)o+=`<path d="M${cx-bw/2} ${B}v${-(h-q)}q0 ${-q} ${q} ${-q}h${bw-2*q}q${q} 0 ${q} ${q}v${h-q}z" style="fill:var(--bar)" class="${(r.i===sel)===!!goal?'dim':''}"/>`;
    o+=`<text x="${cx}" y="${H-5}" text-anchor="middle">${MES[r.i%12].slice(0,3)}</text>`});
  if(goal)o+=`<line class="pl" x1="0" x2="${W}" y1="${y(goal)}" y2="${y(goal)}"/>`;
  rows.forEach((r,k)=>{if(r.f)return;let ly=y(r.v)-7;if(goal&&ly-14<y(goal)&&y(r.v)>=y(goal))ly=y(goal)-7;
    const d=r.v-goal,t=goal?(d>0?'+':d<0?'−':'')+n0.format(Math.abs(d)/100):r.v?n0.format(r.v/100):'';
    o+=`<text class="v" x="${(k+.5)*w}" y="${ly}" text-anchor="middle">${goal&&!d?'certo':t}</text>`});
  rows.forEach((r,k)=>o+=`<rect class="hit" data-i="${r.i}" x="${k*w}" y="0" width="${w}" height="${H}"/>`);
  el.setAttribute('height',H);el.innerHTML=o;
}

const APP='app' in document.documentElement.dataset;
let raw=[],col=null,ready=false,acc=null,goals=[],items=[],edit=null,gedit=null,det=null,dated=false,view=today().slice(0,7),undoFn=null,tt;
const TABS=['inicio','despesas','objetivos','movimentos'];

function toast(msg,undo){
  clearTimeout(tt);$('tmsg').textContent=msg;undoFn=undo||null;$('undo').hidden=!undo;$('toast').hidden=false;
  tt=setTimeout(()=>$('toast').hidden=true,undo?8000:4000);
}
const FAILED='Não foi possível guardar. Tenta outra vez.';

function status(g,p){
  if(!p.miss)return'Objetivo atingido.';
  if(p.wait)return`Começas em ${mi(p.fromI)}, com ${eur(p.quota)} por mês.`;
  if(p.left<1)return`O prazo acabou em ${mname(g.month)}. Escolhe um novo mês.`;
  if(p.due)return p.now>0?`Este mês guardaste ${eur(p.now)}, faltam ${eur(p.due)}.`:`Este mês faltam ${eur(p.due)}.`;
  return'Este mês está feito.'+(p.left>1?` A partir do próximo, ${eur(p.later)} por mês.`:'');
}
const bar=(g,p)=>`<div class="prog" role="progressbar" aria-label="Progresso de ${esc(g.name)}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${p.pct}"><i style="width:${p.pct}%"></i></div>`;

function home(cur){
  const has=ready&&acc,ps=goals.map(g=>[g,plan(g,cur)]);
  $('spcard').hidden=!has;$('setbal').hidden=!ready;$('setbal').textContent=has?'Acertar saldo':'Definir saldo';$('setbal').className=has?'':'go';
  if(ready){
    const bal=(acc?acc.start:0)+sum(items,toAcc),res=sum(ps,x=>x[1].due),s=bal-res;
    const d=new Date(),days=new Date(d.getFullYear(),d.getMonth()+1,0).getDate()-d.getDate()+1;
    $('hq').textContent=has?'Saldo atual':'Para começar';
    $('bal').textContent=has?eur(bal):'Quanto tens na conta?';
    $('hsub').textContent=has?'':'Com o teu saldo, a aplicação diz-te quanto podes gastar sem falhar os objetivos.';
    $('spend').textContent=eur(Math.max(0,s));
    $('hday').textContent=s<0?`Faltam ${eur(-s)} para cumprires os objetivos deste mês.`:days>1?`cerca de ${eur(Math.floor(s/days))} por dia até ao fim do mês`:'até ao fim do dia de hoje, o último do mês';
    $('res').textContent=res?'−'+eur(res):eur(0);
  }
  const its=items.filter(x=>x.date.slice(0,7)===cur),t=k=>sum(its.filter(x=>x.kind===k),x=>x.amount);
  $('mtitle').textContent=cap(mname(cur));
  $('mkv').innerHTML=[['Recebeste',t('rec')],['Gastaste',t('desp')],['Guardaste',t('dep')-t('lev')]].map(([a,b])=>`<div><span>${a}</span><b>${eur(b)}</b></div>`).join('');
  $('hgoals').innerHTML=ps.map(([g,p])=>`<button type="button" class="goal" data-g="${esc(g.id)}"><span class="sp"><b>${esc(g.name)}</b><span>${p.pct}%</span></span>${bar(g,p)}<span class="sm">${p.miss?'Faltam '+eur(p.miss)+' até '+mname(g.month):'Objetivo atingido'}</span></button>`).join('')||none();
}
const none=()=>ready?'<p class="empty">Ainda não tens objetivos.</p><button type="button" class="go" data-new>Criar objetivo</button>':'<p class="empty">A carregar…</p>';

const line=x=>{const g=goals.find(g=>g.id===x.goal),d=+x.date.slice(8)+' '+mo(x.date).slice(0,3),
  s=x.kind==='desp'?x.cat:x.kind==='rec'?'Receita':KIND[x.kind]+', '+(g?g.name:'objetivo apagado');
  return`<li><button type="button" data-x="${esc(x.id)}"><b>${esc(x.what||KIND[x.kind])}</b><strong>${toAcc(x)<0?'−':'+'}${eur(x.amount)}</strong><small>${d}, ${esc(s)}</small></button></li>`};
const order=(a,b)=>b.date.localeCompare(a.date)||b.at-a.at;
const norm=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');

function monthly(){
  const its=items.filter(x=>x.date.slice(0,7)===view),d=its.filter(x=>x.kind==='desp').sort(order),T=sum(d,x=>x.amount),cur=today().slice(0,7);
  document.querySelectorAll('.mn').forEach(e=>e.textContent=cap(mname(view)));
  document.querySelectorAll('[data-m="1"]').forEach(e=>e.disabled=view>=cur);
  $('tot').textContent=eur(T);
  const pm=ym(idx(view)-1),P=sum(items.filter(x=>x.kind==='desp'&&x.date.slice(0,7)===pm),x=>x.amount);
  $('cmp').textContent=P?`Em ${mo(pm)} gastaste ${eur(P)}`:'';
  const by={};d.forEach(x=>by[x.cat]=(by[x.cat]||0)+x.amount);
  const r=Object.entries(by).sort((a,b)=>b[1]-a[1]),nada=ready?'Sem despesas neste mês. Toca no + para registar.':'A carregar…';
  $('cats').innerHTML=r.map(([k,v])=>`<div class="row"><span>${esc(k)}</span><div class="tr"><i style="width:${v/r[0][1]*100}%"></i></div><em>${eur(v)}</em></div>`).join('')||`<p class="empty">${nada}</p>`;
  $('dlist').parentElement.hidden=!d.length;$('dlist').innerHTML=d.map(line).join('');
  const vi=idx(view),e6=[];for(let i=vi-5;i<=vi;i++)e6.push({i,v:sum(items.filter(x=>x.kind==='desp'&&idx(x.date)===i),x=>x.amount)});
  $('six').hidden=!e6.some(r=>r.v);colSvg($('ecols'),e6,180,0,vi);
  const f=$('filter').value,q=norm($('search').value.trim());
  $('mlist').innerHTML=its.filter(x=>(!f||(f==='poup'?x.kind==='dep'||x.kind==='lev':x.kind===f))&&(!q||norm(x.what+' '+(x.cat||'')+' '+(goals.find(g=>g.id===x.goal)?.name||'')).includes(q))).sort(order).map(line).join('')
    ||`<li class="empty">${!ready?'A carregar…':its.length?'Nada corresponde à procura.':'Nada registado neste mês.'}</li>`;
}

function goalTab(cur){
  $('saved').textContent=eur(sum(goals,g=>plan(g,cur).bal));$('newgoal').hidden=$('gleg').hidden=!ready||!goals.length;
  $('goals').innerHTML=goals.map(g=>{const p=plan(g,cur);return`<button type="button" class="goal" data-g="${esc(g.id)}"><b>${esc(g.name)}</b><span class="miss">${p.miss?'Faltam '+eur(p.miss):'Objetivo atingido'}</span><svg class="ch" data-line="${esc(g.id)}" role="img" aria-label="Plano e realidade de ${esc(g.name)}"></svg><span class="sp sm"><span>${eur(p.bal)} de ${eur(g.target)}</span><span>${p.pct}%</span></span>${p.miss&&p.left>0?`<span class="sp mes"><span>Por mês até ${mname(g.month)}</span><strong>${eur(p.quota)}</strong></span>`:''}<span class="st">${status(g,p)}</span></button>`}).join('')||none();
}

let geo=null,simv=0;
const pace=(p,v)=>{ // o que acontece se guardar v por mês
  if(!p.miss)return'';
  if(!(v>0))return'Escreve um valor para veres até onde chegas.';
  const st=p.wait?p.fromI:p.c,first=p.wait?p.miss:p.miss-Math.max(0,v-p.now),reach=st+(p.wait?Math.ceil(first/v)-1:first<=0?0:Math.ceil(first/v));
  if(reach>12*2500)return'Com esse valor não chegas lá.';
  const t=`Com ${eur(v)} por mês chegas ao objetivo em ${mi(reach)}`;
  if(p.left<1)return t+'.';
  if(reach<p.end)return t+`, ${p.end-reach} ${p.end-reach>1?'meses':'mês'} antes do prazo.`;
  if(reach===p.end)return t+', mesmo a tempo.';
  return`Com ${eur(v)} por mês, em ${mi(p.end)} ainda te faltavam ${eur(p.miss+p.bal-future(p,v,p.end))}. Só chegavas em ${mi(reach)}.`;
};
function readLine(p,i){
  const b=Math.max(i,p.fromI),d=p.should(b);
  if(b>p.c||p.wait)return`Até ao fim de ${mi(b)} deves ter ${eur(d)}.`+(simv>0&&p.miss&&b<=p.end?` A guardar ${eur(simv)} por mês, terás ${eur(Math.min(p.bal+p.miss,future(p,simv,b)))}.`:'');
  let r=p.base;for(let k=p.fromI;k<=b;k++)r+=p.dep(k);
  const f=r-d;return`Até ao fim de ${mi(b)} ${b===p.c?'deves':'devias'} ter ${eur(d)}. ${b===p.c?'Tens':'Tinhas'} ${eur(r)}: ${f<0?'faltam '+eur(-f):f>0?eur(f)+' a mais':'certo com o plano'}.`;
}
function readCol(p,i){
  if(i>p.c)return`Em ${mi(i)} o plano é guardar ${eur(p.fixed)}.`;
  const v=p.dep(i),d=v-p.fixed;
  return`Em ${mi(i)} o plano era ${eur(p.fixed)} e ${i===p.c?'até agora guardaste':'guardaste'} ${eur(v)}: ${d<0?'menos '+eur(-d):d>0?'mais '+eur(d):'certo'}.`;
}
function detail(){
  const g=goals.find(g=>g.id===det);if(!g){if($('d-det').open)$('d-det').close();return}
  const cur=today().slice(0,7),p=plan(g,cur);
  $('dname').textContent=g.name;
  $('dtop').innerHTML='<div class="tiles">'+[['Guardado',eur(p.bal)],['Falta',eur(p.miss)],['Plano por mês',eur(p.fixed)],...(p.miss&&p.left>0&&!p.wait?[['Agora precisas',eur(p.quota)]]:[])].map(([a,b])=>`<div><span>${a}</span><b>${b}</b></div>`).join('')+`</div><p style="margin-top:16px">${status(g,p)}</p>`;
  simv=cents($('sim').value)||0;
  geo=lineSvg($('dline'),g,p,220,simv);$('dread').textContent=readLine(p,p.c);
  $('sim').parentElement.hidden=!p.miss;$('simout').textContent=pace(p,simv);
  $('dmon').hidden=p.wait;if(p.wait)return;
  const a=Math.max(p.fromI,p.c-5),rows=[];
  for(let i=a;i<a+6&&(i<=p.c||i<=p.end);i++)rows.push({i,v:i<=p.c?p.dep(i):0,f:i>p.c});
  colSvg($('dcols'),rows,190,p.fixed,p.c);$('cread').textContent=readCol(p,p.c);
  let t='';for(let i=p.c;i>=p.fromI;i--){const v=p.dep(i);t+=`<tr><td>${sh(i)}</td><td>${eur(p.fixed)}</td><td>${eur(v)}</td><td>${sig(v-p.fixed)}</td></tr>`}
  $('dtab').innerHTML=t;
}
function openDet(id){det=id;const g=goals.find(g=>g.id===id);if(!g)return;const v=plan(g,today().slice(0,7)).avg;$('sim').value=v?plain(v):'';$('d-det').showModal();detail()}
const onDet=f=>e=>{const g=goals.find(g=>g.id===det);if(g)f(e,plan(g,today().slice(0,7)))};
['pointermove','pointerdown'].forEach(n=>{
  $('dline').addEventListener(n,onDet((e,p)=>{if(geo)$('dread').textContent=readLine(p,geo.at(e.clientX-$('dline').getBoundingClientRect().left))}));
  $('dcols').addEventListener(n,onDet((e,p)=>{const i=e.target.dataset.i;if(i)$('cread').textContent=readCol(p,+i)}));
});
$('sim').oninput=()=>detail();
$('ecols').onclick=e=>{const i=e.target.dataset.i;if(i){view=ym(+i);monthly()}};
function charts(){
  const cur=today().slice(0,7);
  document.querySelectorAll('[data-line]').forEach(e=>{const g=goals.find(g=>g.id===e.dataset.line);if(g)lineSvg(e,g,plan(g,cur),150,0)});
}
addEventListener('resize',()=>{charts();monthly();if($('d-det').open)detail()});
function render(){const cur=today().slice(0,7);home(cur);monthly();goalTab(cur);charts();copies();if($('d-det').open)detail()}

function route(){
  const h=location.hash.slice(1),t=TABS.includes(h)?h:'inicio';
  TABS.forEach(n=>{$('v-'+n).hidden=n!==t;const a=document.querySelector(`#tabs [href="#${n}"]`);n===t?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current')});
  view=today().slice(0,7);render();scrollTo(0,0);
}
addEventListener('hashchange',route);

const kind=()=>document.querySelector('[name=kind]:checked').value;
const plain=c=>(c/100).toFixed(2).replace('.',',');
function labels(){
  const k=kind(),s=k==='dep'||k==='lev';
  $('catbox').hidden=k!=='desp';$('goalbox').hidden=!s;
  $('wlabel').textContent=k==='desp'?'O que foi?':k==='rec'?'De onde veio? (opcional)':'Nota (opcional)';
  $('ftitle').textContent=edit?'Editar movimento':'Registar';$('del').hidden=!edit;
}
function stamp(){$('date').max=today();if(!dated&&!edit)$('date').value=today()}
function goalOpts(sel){$('goalsel').innerHTML=goals.map(g=>`<option value="${esc(g.id)}">${esc(g.name)}</option>`).join('')||'<option value="">Sem objetivos</option>';if(sel&&goals.some(g=>g.id===sel))$('goalsel').value=sel}
function openMov(k,x,gid){
  edit=x?x.id:null;dated=false;goalOpts(x?x.goal:gid);
  $('k-'+(x?x.kind:k)).checked=true;$('amount').value=x?plain(x.amount):'';$('what').value=x?x.what:'';if(x?.cat)$('cat').value=x.cat;
  if(x)$('date').value=x.date;$('err').textContent='';stamp();labels();$('d-mov').showModal();if(!x)$('amount').focus();
}
document.querySelectorAll('[name=kind]').forEach(r=>r.onchange=()=>{$('err').textContent='';labels()});
$('date').oninput=()=>dated=true;
$('add').onclick=()=>openMov(location.hash==='#objetivos'&&goals.length?'dep':'desp');
document.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>b.closest('dialog').close());
document.querySelectorAll('dialog').forEach(d=>d.onclick=e=>{if(e.target===d&&d.id==='d-det')d.close()});

async function put(btn,errEl,fn){
  btn.disabled=true;
  try{await fn();return true}catch(e){errEl.textContent=e?.code==='quota_exceeded'?'Não foi guardado: o espaço está cheio.':FAILED;return false}
  finally{btn.disabled=false}
}
$('form').onsubmit=async e=>{
  e.preventDefault();if(!ready||$('save').disabled)return;stamp();
  const k=kind(),a=cents($('amount').value),d=$('date').value,w=$('what').value.trim(),gid=$('goalsel').value,s=k==='dep'||k==='lev';
  const bad=(m,i)=>{$('err').textContent=m;$(i).focus()};
  if(!a)return bad('Escreve um valor, por exemplo 12,50.','amount');
  if(!/^\d{4}-\d\d-\d\d$/.test(d)||d>today())return bad('Escolhe uma data até hoje.','date');
  if(k==='desp'&&!w)return bad('Escreve o que foi a despesa.','what');
  if(s&&!gid)return bad('Cria primeiro um objetivo, no separador Objetivos.','goalsel');
  const old=edit&&items.find(x=>x.id===edit);
  if(k==='lev'){const g=goals.find(g=>g.id===gid),b=g.start+sum(items.filter(x=>x.goal===gid&&x.id!==edit),toGoal);if(a>b)return bad(`Só tens ${eur(b)} guardados neste objetivo.`,'amount')}
  const doc={kind:k,amount:a,date:d,what:w,at:old?old.at:Date.now()};if(k==='desp')doc.cat=$('cat').value;if(s)doc.goal=gid;
  $('err').textContent='';
  if(await put($('save'),$('err'),()=>(edit?col.doc(edit):col.doc()).set(doc))){view=d.slice(0,7);$('d-mov').close();render();toast('Guardado.')}
};
async function remove(x,dlg,btn,errEl,msg){
  const{id,...body}=x;
  if(await put(btn,errEl,()=>col.doc(id).delete())){dlg.close();toast(msg,()=>col.doc(id).set(body).then(()=>toast('Reposto.'),()=>toast(FAILED)))}
}
$('del').onclick=()=>{const x=items.find(i=>i.id===edit);if(x)remove(x,$('d-mov'),$('del'),$('err'),'Movimento apagado.')};
$('undo').onclick=()=>{const f=undoFn;undoFn=null;$('toast').hidden=true;f&&f()};

function openGoal(g){
  gedit=g?g.id:null;const m=g?g.month:ym(idx(today())+12),y=new Date().getFullYear(),a=[];
  for(let i=Math.min(y,+m.slice(0,4));i<=y+30;i++)a.push(i);$('g-year').innerHTML=a.map(i=>`<option>${i}</option>`).join('');
  const c=idx(today()),f=g?plan(g,today().slice(0,7)).fromI:c,o=[];for(let i=Math.min(f,c-24);i<=Math.max(f,c+24);i++)o.push(`<option value="${ym(i)}">${mi(i)}</option>`);
  $('g-from').innerHTML=o.join('');$('g-from').value=ym(f);
  $('g-name').value=g?g.name:'';$('g-target').value=g?plain(g.target):'';$('g-start').value=g?plain(g.start):'';
  $('g-month').value=m.slice(5);$('g-year').value=m.slice(0,4);$('gerr').textContent='';
  $('gtitle').textContent=g?'Editar objetivo':'Novo objetivo';$('gdel').hidden=!g;$('d-goal').showModal();if(!g)$('g-name').focus();
}
$('newgoal').onclick=()=>openGoal();
$('gform').onsubmit=async e=>{
  e.preventDefault();if($('gsave').disabled)return;
  const n=$('g-name').value.trim(),t=cents($('g-target').value),s=$('g-start').value.trim()?cents($('g-start').value):0,m=$('g-year').value+'-'+$('g-month').value;
  const bad=(x,i)=>{$('gerr').textContent=x;$(i).focus()};
  if(!n)return bad('Dá um nome ao objetivo.','g-name');
  if(!t)return bad('Escreve quanto queres juntar, por exemplo 5000.','g-target');
  if(s===null)return bad('O valor que já guardaste não está certo.','g-start');
  if(m<today().slice(0,7))return bad('Escolhe este mês ou um mês futuro.','g-month');
  if($('g-from').value>m)return bad('O mês em que começas tem de vir antes do prazo.','g-from');
  $('gerr').textContent='';const old=goals.find(g=>g.id===gedit);
  const g={kind:'goal',name:n,target:t,start:s,month:m,from:$('g-from').value,at:old?old.at:Date.now()};
  if(await put($('gsave'),$('gerr'),()=>(gedit?col.doc(gedit):col.doc()).set(g))){$('d-goal').close();toast('Objetivo guardado.')}
};
$('gdel').onclick=()=>{const g=goals.find(g=>g.id===gedit);if(g)remove(g,$('d-goal'),$('gdel'),$('gerr'),'Objetivo apagado. Os depósitos ficam nos movimentos.')};

$('setbal').onclick=()=>{$('b-val').value=acc?plain(acc.start+sum(items,toAcc)):'';$('berr').textContent='';$('d-bal').showModal()};
$('bform').onsubmit=async e=>{
  e.preventDefault();if($('bsave').disabled)return;
  const v=$('b-val').value.trim(),neg=/^[-−]/.test(v),c=cents(v.replace(/^[-−]/,''));
  if(c===null){$('berr').textContent='Escreve o saldo, por exemplo 850,00.';$('b-val').focus();return}
  $('berr').textContent='';
  if(await put($('bsave'),$('berr'),()=>col.doc('conta').set({kind:'conta',start:(neg?-c:c)-sum(items,toAcc)}))){$('d-bal').close();toast('Saldo guardado.')}
};

document.addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b)return;const d=b.dataset;
  if(d.g)openDet(d.g)
  else if('new' in d)openGoal();
  else if(d.x){const x=items.find(i=>i.id===d.x);if(x)openMov(null,x)}
  else if(d.m){view=ym(idx(view)+ +d.m);monthly()}
});
$('ddep').onclick=()=>{$('d-det').close();openMov('dep',null,det)};
$('dlev').onclick=()=>{$('d-det').close();openMov('lev',null,det)};
$('dedit').onclick=()=>{$('d-det').close();openGoal(goals.find(g=>g.id===det))};
$('filter').onchange=$('search').oninput=monthly;

$('cat').innerHTML=CATS.map(c=>`<option>${c}</option>`).join('');
$('g-month').innerHTML=MES.map((m,i)=>`<option value="${p2(i+1)}">${m}</option>`).join('');

// ---- Dados na app instalada: ficam só neste aparelho, no armazenamento do browser.
const KEY='contas-dados',KCOPY='contas-copia';
function localCol(){
  let cb;const read=()=>JSON.parse(localStorage.getItem(KEY)||'{}');
  const tell=()=>{const d=read();cb({metadata:{fromCache:false},docs:Object.keys(d).map(id=>({id,data:()=>d[id]}))})};
  const save=d=>{localStorage.setItem(KEY,JSON.stringify(d));tell()};
  addEventListener('storage',e=>{if(e.key===KEY&&cb)tell()});
  return{
    doc:(id=Date.now().toString(36)+Math.random().toString(36).slice(2,8))=>({set:async v=>{const d=read();d[id]=v;save(d)},delete:async()=>{const d=read();delete d[id];save(d)}}),
    replace:async d=>save(d),
    onSnapshot(f,err){cb=f;try{tell()}catch(e){err(e)}}
  };
}
const dump=()=>JSON.stringify({app:'contas',v:1,docs:Object.fromEntries(raw.map(({id,...d})=>[id,d]))});
function parse(t){
  let o;try{o=JSON.parse(t).docs}catch{return null}
  if(!o||typeof o!=='object')return null;
  const N=Number.isSafeInteger,M=/^\d{4}-(0[1-9]|1[0-2])$/,D=/^\d{4}-(0[1-9]|1[0-2])-\d\d$/,S=(v,n)=>String(v??'').slice(0,n),out={};
  for(const[id,d]of Object.entries(o)){
    if(!/^[\w-]{1,80}$/.test(id)||id==='__proto__'||!d)continue;
    if(id==='conta'){if(N(d.start))out[id]={kind:'conta',start:d.start}}
    else if(d.kind==='goal'){if(N(d.target)&&d.target>0&&N(d.start)&&M.test(d.month)){out[id]={kind:'goal',name:S(d.name,60),target:d.target,start:d.start,month:d.month,at:N(d.at)?d.at:Date.now()};if(M.test(d.from))out[id].from=d.from}}
    else if(Object.hasOwn(KIND,d.kind)&&N(d.amount)&&d.amount>0&&D.test(d.date)){const x=out[id]={kind:d.kind,amount:d.amount,date:d.date,what:S(d.what,120),at:N(d.at)?d.at:0};if(d.kind==='desp')x.cat=S(d.cat,40);if(d.goal)x.goal=S(d.goal,80)}
  }
  return Object.keys(out).length?out:null;
}
function copies(){
  $('sec-app').hidden=!APP||!ready;$('sec-claude').hidden=APP||!ready||!raw.length;if(!APP)return;
  let t=0;try{t=+localStorage.getItem(KCOPY)}catch{}
  const d=new Date(t);$('lastcopy').textContent='Os dados ficam só neste aparelho. Se apagares a app, perdem-se, por isso guarda uma cópia de vez em quando. '+(t?`Última cópia: ${d.getDate()} de ${MES[d.getMonth()]} de ${d.getFullYear()}.`:'Ainda não guardaste nenhuma.');
}
$('bcopy').onclick=async()=>{
  const f=new File([dump()],'contas-'+today()+'.txt',{type:'text/plain'});
  try{
    if(navigator.canShare?.({files:[f]}))await navigator.share({files:[f]});
    else{const a=document.createElement('a');a.href=URL.createObjectURL(f);a.download=f.name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),9000)}
    localStorage.setItem(KCOPY,Date.now());copies();toast('Cópia criada.');
  }catch(e){if(e.name!=='AbortError')toast('Não foi possível criar a cópia.')}
};
$('bclip').onclick=async()=>{try{await navigator.clipboard.writeText(dump());toast('Copiado. Cola na app, em Repor cópia.')}catch{toast('Não foi possível copiar. Tenta outra vez.')}};
$('brest').onclick=()=>{$('rform').reset();$('rerr').textContent='';$('d-rep').showModal()};
$('rfile').onchange=async()=>{const f=$('rfile').files[0];if(f)$('rtext').value=f.size<5e6?await f.text():''};
$('rform').onsubmit=async e=>{
  e.preventDefault();const d=parse($('rtext').value.trim());
  if(!d){$('rerr').textContent='Isto não é uma cópia desta app. Escolhe o ficheiro certo ou cola os dados inteiros.';return}
  const old=Object.fromEntries(raw.map(({id,...x})=>[id,x]));
  if(await put($('rsave'),$('rerr'),()=>col.replace(d))){$('d-rep').close();toast('Dados repostos.',()=>col.replace(old).then(()=>toast('Voltou ao que estava.'),()=>toast(FAILED)))}
};

// Se a página for atualizada a meio de um registo, repõe a janela aberta e o que estava escrito.
const FIELDS=['amount','date','what','cat','goalsel','g-name','g-target','g-start','g-month','g-year','g-from','b-val','sim'];
const hot=window.claude?.hot;let pending=null;
hot?.snapshot?.(()=>({v:FIELDS.map(i=>$(i).value),k:kind(),edit,gedit,det,dated,view,open:document.querySelector('dialog[open]')?.id||''}));
function reopen(){
  const s=pending;pending=null;if(!s?.v)return;view=s.view||view;det=s.det;
  if(s.open==='d-mov')openMov(s.k,items.find(x=>x.id===s.edit));
  else if(s.open==='d-goal')openGoal(goals.find(g=>g.id===s.gedit));
  else if(s.open==='d-bal')$('d-bal').showModal();
  else if(s.open==='d-det'){$('d-det').showModal();detail()}
  if(s.open==='d-det'&&s.v[FIELDS.indexOf('sim')]){$('sim').value=s.v[FIELDS.indexOf('sim')];detail()}
  if(s.open&&s.open!=='d-det'){FIELDS.forEach((f,i)=>{if(s.v[i])$(f).value=s.v[i]});$('k-'+s.k).checked=true;dated=s.dated;stamp();labels()}
}
function stop(t,m){$('hq').textContent='';$('bal').textContent=t;$('hsub').textContent=m}
async function start(s){
  if(APP){
    navigator.serviceWorker?.register('sw.js').catch(()=>{});
    if(navigator.serviceWorker?.controller)navigator.serviceWorker.addEventListener('controllerchange',()=>{if(!document.querySelector('dialog[open]'))location.reload()},{once:true});
    const ios=/iP(hone|ad|od)/.test(navigator.userAgent)||(/Mac/.test(navigator.userAgent)&&navigator.maxTouchPoints>1);
    if(ios&&!navigator.standalone&&!matchMedia('(display-mode: standalone)').matches){$('install').hidden=false;TABS.forEach(n=>$('v-'+n).hidden=true);$('tabs').hidden=true;return}
    navigator.storage?.persist?.().catch(()=>{});
  }
  pending=s;route();
  const wait=setTimeout(()=>{if(!ready)stop('Sem ligação','Ainda não foi possível chegar aos teus dados. A tentar outra vez.')},12000);
  if(APP)col=localCol();else{
  const[db,user]=await Promise.all([window.claude?.use?.('db'),window.claude?.use?.('user')]);
  const id=await user?.id();
  if(!db||!id){clearTimeout(wait);stop('Inicia sessão','Abre esta página em claude.ai com a tua conta para veres e guardares os teus dados.');return}
  col=db.collection('data/users/'+id)}
  col.onSnapshot(q=>{
    if(q.metadata.fromCache&&!ready)return;
    clearTimeout(wait);
    const all=q.docs.map(d=>({...d.data(),id:d.id}));
    raw=all;acc=all.find(x=>x.id==='conta')||null;
    goals=all.filter(x=>x.kind==='goal'&&x.target>0).sort((a,b)=>a.at-b.at);
    items=all.filter(x=>KIND[x.kind]&&Number.isFinite(x.amount)&&/^\d{4}-\d\d-\d\d$/.test(x.date));
    const f=!ready;ready=true;$('add').disabled=false;render();if(f){reopen();render()}
  },()=>{clearTimeout(wait);$('add').disabled=true;ready?toast('Perdeu-se a ligação. Volta a abrir a página.'):stop('Sem ligação','Não foi possível abrir os teus dados. Volta a abrir a página.')});
}
document.addEventListener('visibilitychange',()=>{if(!document.hidden){stamp();render()}});
hot?.ready?hot.ready(start):start(hot?.data);
}
