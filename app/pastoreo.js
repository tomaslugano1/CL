/* Doña Cecilia — Pastoreo de los pensionados (pedido de Tomás, 15/12/2026).
   "Me gustaría añadirlo a la app para poder mirarlo en la parte de pensionadas y poder compartírselo a él."
   En Ver caballos → Pensionados aparece el cuadro "Pastoreo · cobro mensual", uno por dueño:
   - Tus caballos: cada uno con su categoría, que sale sola de los datos (preñada, último mes antes de parir,
     con cría al pie, vacía o descanso, destete). La cría al pie va incluida en el precio de la madre.
   - Próximo cobro: desde el día después del último cobro (o desde que llegó) hasta fin de mes, proporcional a los días.
   - Tarifas, qué incluye y qué va aparte (los trabajos del período: el desvase de las yeguas va incluido).
   Se manda por WhatsApp como imagen (igual que los otros cuadros) o como texto.
   Las tarifas y "cobrado hasta" se guardan en la configuración de la app (no en el código: el repo es público). */
const PAST_CATS=[['prenada','Yegua preñada'],['ultimo','Yegua preñada, último mes antes de parir'],['cria','Yegua con cría al pie'],['vacia','Yegua vacía o caballo a descanso'],['destete','Destete con ración']];
const PAST_TXT=Object.fromEntries(PAST_CATS);
const PAST_CORTO={prenada:'Preñada',ultimo:'Preñada, último mes',cria:'Con cría al pie',vacia:'Vacía / descanso',destete:'Destete con ración'};
const PAST_INCLUYE='pastoreo, cuidado diario, desvase de las yeguas y curaciones generales';
const PAST_APARTE='tratamientos y productos veterinarios (desparasitarios, vacunas, medicamentos) y desvase de destetes';
const pastCfg=()=>S.config.pastoreo||{};
// número escrito a la argentina: "112,50", "1.215,50" o "112.5" (en el iPhone el teclado pone coma: Tomás, 15/12)
const pastNum=t=>{t=String(t||'').trim().replace(/\s|U\$S|\$/g,'');if(t.includes(','))t=t.replace(/\./g,'').replace(',','.');return +t};
const pastTar=()=>{const t=pastCfg().tarifas;return t&&PAST_CATS.every(([k])=>+t[k]>0)?t:null};
const pastMon=()=>pastCfg().moneda||'U$S';
const pastPlata=v=>pastMon()+' '+(Math.round(v*100)/100).toLocaleString('es-AR',{minimumFractionDigits:2,maximumFractionDigits:2});
const pastDD=f=>fmt(f).slice(0,5);
const pastFinMes=f=>{const d=new Date(f.slice(0,7)+'-01T12:00:00');d.setMonth(d.getMonth()+1);d.setDate(0);return d.toISOString().slice(0,10)};
const pastDiasMes=f=>+pastFinMes(f).slice(8,10);

// los caballos de cada dueño (también los que se fueron: pueden tener días a cobrar)
function pastDuenos(){const m=new Map();for(const c of S.caballos.filter(c=>c.categoria==='Pensionadas')){const k=c.dueno||'Sin dueño cargado';if(!m.has(k))m.set(k,[]);m.get(k).push(c)}return m}
// cuándo llegó: el movimiento "Llegó…"; si no, lo que dice la observación; si nació acá, el día que nació
function pastLlegada(c){const e=S.eventos.filter(e=>e.caballoId===c.id&&e.tipo==='Movimiento'&&/^lleg/i.test(e.detalle||'')).sort((a,b)=>a.fecha.localeCompare(b.fecha))[0];if(e)return e.fecha;
  const m=(c.obs||'').match(/lleg[óo] el (\d\d)\/(\d\d)\/(\d{4})/i);if(m)return `${m[3]}-${m[2]}-${m[1]}`;return c.nac||''}
const pastServs=c=>S.servicios.filter(s=>norm(s.madre)===norm(c.nombre));
const pastMadreDe=c=>{const s=S.servicios.find(s=>s.criaId===c.id);return s?findByName(s.madre):null};
const pastDestete=c=>(S.eventos.filter(e=>e.caballoId===c.id&&(e.tipo==='Destete'||/destet/i.test((e.detalle||'')+' '+(e.obs||'')))).map(e=>e.fecha).sort()[0])||'';
const pastViva=(c,f)=>c.estado==='Activo'||!c.bajaFecha||c.bajaFecha>f;
// categoría de un caballo en una fecha (fijada a mano > automática)
function pastCat(c,f){const fijo=(pastCfg().fijo||{})[c.id];if(fijo&&PAST_TXT[fijo])return {k:fijo,det:'fijado a mano'};
  if(pastMadreDe(c)&&c.nac){const dd=pastDestete(c);return dd&&dd<=f?{k:'destete',det:'destetado el '+fmt(dd)}:{k:'pie',det:'al pie'+(c.sexo?' · '+c.sexo.toLowerCase():'')+' · nació el '+pastDD(c.nac)}}
  const ss=pastServs(c);
  for(const s of ss){const cr=s.criaId&&byId(s.criaId);
    if((s.estado==='Preñada'||(cr&&cr.nac&&cr.nac>f))&&s.fpp){const d=diff(s.fpp,f);return d<=30?{k:'ultimo',det:'pare aprox. el '+pastDD(s.fpp)}:{k:'prenada',det:'pare aprox. el '+pastDD(s.fpp)}}}
  for(const s of ss){const cr=s.criaId&&byId(s.criaId);
    if(cr&&cr.nac&&cr.nac<=f&&pastViva(cr,f)&&!(pastDestete(cr)&&pastDestete(cr)<=f))return {k:'cria',det:'parió el '+pastDD(cr.nac)+(cr.sexo?', '+cr.sexo.toLowerCase():'')}}
  return {k:'vacia',det:''}}
const pastPrecio=k=>{const t=pastTar();return t&&t[k]?+t[k]:0};

/* El estado de cuenta de un dueño: caballos con su precio por mes, y el próximo cobro hasta fin de este mes */
function pastCuenta(dueno){const l=(pastDuenos().get(dueno)||[]).map(c=>({c,lleg:pastLlegada(c)}));
  const ch=(pastCfg().cobradoHasta||{})[dueno]||'',hoyF=hoy(),fin=pastFinMes(hoyF);
  const llegs=l.map(x=>x.lleg).filter(Boolean).sort();
  const ini=ch?addDays(ch,1):(llegs[0]||hoyF);
  // ahora: los que están, con la categoría de fin de mes (la que se cobra este mes)
  const act=l.filter(x=>x.c.estado==='Activo').map(x=>{const k=pastCat(x.c,fin);return {...x,cat:k,precio:k.k==='pie'?0:pastPrecio(k.k)}});
  // el cobro: mes por mes, cada caballo por los días que estuvo
  const tramos=[];if(ini<=fin){let a=ini;while(a<=fin){const b=pastFinMes(a)<fin?pastFinMes(a):fin;tramos.push([a,b]);a=addDays(pastFinMes(a),1)}}
  const renglones=[];
  for(const [a,b] of tramos){const dm=pastDiasMes(a);
    for(const x of l){if(!x.lleg)continue;const desde=x.lleg>a?x.lleg:a,hasta=x.c.estado!=='Activo'&&x.c.bajaFecha&&x.c.bajaFecha<b?x.c.bajaFecha:b;if(desde>hasta)continue;
      const k=pastCat(x.c,hasta);if(k.k==='pie')continue;const dias=diff(hasta,desde)+1;
      renglones.push({c:x.c,lleg:x.lleg,mes:a.slice(0,7),desde,hasta,dias,dm,cat:k.k,imp:pastPrecio(k.k)*dias/dm})}}
  // agrupados: mismo mes, misma llegada, mismos días
  const grupos=[];for(const r of renglones){const g=grupos.find(g=>g.mes===r.mes&&g.lleg===r.lleg&&g.desde===r.desde&&g.hasta===r.hasta);if(g){g.l.push(r);g.imp+=r.imp}else grupos.push({mes:r.mes,lleg:r.lleg,desde:r.desde,hasta:r.hasta,dias:r.dias,dm:r.dm,l:[r],imp:r.imp})}
  const ids=new Set(l.map(x=>x.c.id)),enPer=e=>ids.has(e.caballoId)&&e.fecha>=ini&&e.fecha<=fin;
  const desv=S.eventos.filter(e=>enPer(e)&&e.tipo==='Desvasada'&&!['destete','pie'].includes(pastCat(byId(e.caballoId),e.fecha).k));
  const aparte=S.eventos.filter(e=>enPer(e)&&(['Veterinario','Vacuna','Desparasitación','Anemia','Muelas'].includes(e.tipo)||(e.tipo==='Desvasada'&&['destete','pie'].includes(pastCat(byId(e.caballoId),e.fecha).k))));
  const partos=S.eventos.filter(e=>enPer(e)&&e.tipo==='Parición').sort((a,b)=>a.fecha.localeCompare(b.fecha));
  const prox=act.filter(x=>['prenada','ultimo'].includes(x.cat.k)).map(x=>({c:x.c,s:pastServs(x.c).find(s=>s.estado==='Preñada')})).filter(x=>x.s?.fpp);
  return {dueno,act,ini,fin,ch,grupos,total:grupos.reduce((n,g)=>n+g.imp,0),mensual:act.reduce((n,x)=>n+x.precio,0),
    caballos:act.filter(x=>x.cat.k!=='pie').length,crias:act.filter(x=>x.cat.k==='pie').length,desv,aparte,partos,prox}}

// filas de "Tus caballos": los lotes grandes del mismo día y la misma categoría van en un solo renglón
function pastFilas(q){const filas=[],usados=new Set(),madreDe=new Map();
  for(const x of q.act)if(x.cat.k==='pie'){const m=pastMadreDe(x.c);if(m){if(!madreDe.has(m.id))madreDe.set(m.id,[]);madreDe.get(m.id).push(x)}}
  const crias=m=>(madreDe.get(m.c.id)||[]).map(y=>{usados.add(y.c.id);return {a:'↳ '+y.c.nombre,b:'Cría '+y.cat.det,c:'incluida',lleg:y.lleg,n:0,cria:1}});
  const orden=[...q.act].filter(x=>x.cat.k!=='pie').sort((a,b)=>(a.lleg||'').localeCompare(b.lleg||'')||sortCab(a.c,b.c));
  for(const x of orden){if(usados.has(x.c.id))continue;const igual=orden.filter(y=>!usados.has(y.c.id)&&y.lleg===x.lleg&&y.cat.k===x.cat.k&&!y.cat.det&&!madreDe.has(y.c.id));
    if(igual.length>=4){igual.forEach(y=>usados.add(y.c.id));filas.push({a:igual.length+' caballos',b:PAST_CORTO[x.cat.k]+' · '+igual.length+' × '+pastPlata(x.precio),c:pastPlata(x.precio*igual.length),lleg:x.lleg,n:igual.length});continue}
    usados.add(x.c.id);filas.push({a:x.c.nombre,b:PAST_CORTO[x.cat.k]+(x.cat.det?' · '+x.cat.det:''),c:pastPlata(x.precio),lleg:x.lleg,n:1},...crias(x))}
  for(const x of q.act)if(!usados.has(x.c.id))filas.push({a:x.c.nombre,b:'Cría '+x.cat.det,c:'incluida',lleg:x.lleg,n:0,cria:1});
  return filas}
const pastLotes=q=>{const m=new Map();for(const x of q.act)if(x.cat.k!=='pie')m.set(x.lleg,(m.get(x.lleg)||0)+1);return [...m].sort((a,b)=>(a[0]||'').localeCompare(b[0]||'')).map(([f,n])=>`${n} ${n===1?'llegó':'llegaron'} el ${pastDD(f)}`).join(' · ')};
const pastConcepto=(q,g)=>{const lotes=new Set(q.grupos.map(x=>x.lleg)).size>1;return (lotes?(g.l.length===1?g.l[0].c.nombre:`Llegados el ${pastDD(g.lleg)} (${g.l.length})`)+' · ':'')+(g.desde.slice(8)==='01'&&g.hasta===pastFinMes(g.desde)?PAST_MESES[+g.mes.slice(5)-1]:pastDD(g.desde)+' al '+pastDD(g.hasta))};
const PAST_MESES=['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
const pastIncluye=q=>`Incluye: ${pastCfg().incluye||PAST_INCLUYE}.`+(q.desv.length?` ${(d=>d.length===1?'El desvase del '+pastDD(d[0]):'Los desvases del '+d.map(pastDD).join(' y '))([...new Set(q.desv.map(e=>e.fecha))].sort())} (${plural(new Set(q.desv.map(e=>e.caballoId)).size,'caballo','caballos')}) ya está hecho e incluido.`:'');
const pastAparte=()=>`Aparte, al costo y avisando antes: ${pastCfg().aparte||PAST_APARTE}.`;
const pastPartos=q=>{const p=[];if(q.partos.length)p.push(`${q.partos.length===1?'el parto':'los '+q.partos.length+' partos'} (${q.partos.map(e=>byId(e.caballoId)?.nombre+' el '+pastDD(e.fecha)).join(', ')}) ${q.partos.length===1?'salió':'salieron'} bien`);
  if(q.prox.length)p.push('se vigila '+q.prox.map(x=>'el de la '+x.c.nombre+' (aprox. '+pastDD(x.s.fpp)+')').join(' y '));return p.length?'Partos: '+p.join('; ')+'.':''};

/* ---- En la lista de Pensionados: el resumen, que abre el detalle ---- */
function tarjetaPastoreo(){const d=[...pastDuenos().entries()].filter(([,l])=>l.some(c=>c.estado==='Activo'));if(!d.length)return '';
  if(!pastTar())return canWrite?`<div class="panel toca" data-act="pastTarifas" role="button" tabindex="0" style="margin:8px 0"><b>Pastoreo · cobro mensual ›</b><div class="small muted">Cargá las tarifas por categoría para calcular lo que paga cada dueño.</div></div>`:'';
  return d.map(([k])=>{const q=pastCuenta(k);return `<div class="panel toca" data-act="pastoreo" data-dueno="${esc(k)}" role="button" tabindex="0" style="margin:8px 0">
    <div class="row" style="justify-content:space-between;align-items:baseline"><b>Pastoreo · ${esc(k)} ›</b><span class="small muted">${plural(q.caballos,'caballo','caballos')}${q.crias?' + '+plural(q.crias,'cría','crías')+' al pie':''}</span></div>
    <div class="row" style="gap:18px;margin-top:4px"><div><div class="small muted">Por mes</div><b style="font-size:1.15em">${pastPlata(q.mensual)}</b></div><div><div class="small muted">Cobro al ${pastDD(q.fin)}</div><b style="font-size:1.15em">${pastPlata(q.total)}</b></div></div></div>`}).join('')}

/* ---- El detalle ---- */
let PAST_Q=null;
function pantallaPastoreo(dueno){const q=pastCuenta(dueno);PAST_Q=q;const t=pastTar();
  const tabla=(cab,rows,tot)=>`<table class="ptab"><thead><tr>${cab.map((h,i)=>`<th${i===cab.length-1?' class="r"':''}>${h}</th>`).join('')}</tr></thead><tbody>${rows.map(r=>`<tr>${r.map((v,i)=>`<td${i===r.length-1?' class="r"':''}>${v}</td>`).join('')}</tr>`).join('')}</tbody>${tot?`<tfoot><tr>${tot.map((v,i)=>`<td${i===tot.length-1?' class="r"':''}>${v}</td>`).join('')}</tr></tfoot>`:''}</table>`;
  const sel=x=>canWrite&&x.cat.k!=='pie'?`<select data-pastfijo="${x.c.id}" class="small"><option value="">Automática (${esc(PAST_TXT[pastCat({...x.c,id:'__'},q.fin).k]||'')})</option>${PAST_CATS.map(([k,v])=>`<option value="${k}" ${(pastCfg().fijo||{})[x.c.id]===k?'selected':''}>${v}</option>`).join('')}</select>`:'';
  pantalla('Pastoreo · '+dueno,`<style>.ptab{width:100%;border-collapse:collapse;margin:6px 0 4px;font-size:14px}.ptab th{text-align:left;font-size:11px;letter-spacing:.06em;text-transform:uppercase;color:var(--muted,#777);border-bottom:2px solid currentColor;padding:4px 2px}.ptab td{padding:6px 2px;border-bottom:1px solid var(--line,#ddd);vertical-align:top}.ptab .r{text-align:right;white-space:nowrap}.ptab tfoot td{font-weight:700;background:var(--soft,#f1f4ee);padding:8px 6px}.pkpi{display:flex;gap:10px;flex-wrap:wrap;margin:4px 0 10px}.pkpi>div{flex:1;min-width:130px;background:var(--soft,#f1f4ee);border-radius:10px;padding:8px 10px}.pkpi b{font-size:1.25em;display:block}.ph{margin:16px 0 2px;font-size:15px}</style>
   <div class="pkpi"><div><span class="small muted">Por mes</span><b>${pastPlata(q.mensual)}</b></div><div><span class="small muted">Cobro al ${fmt(q.fin)}</span><b>${pastPlata(q.total)}</b></div><div><span class="small muted">Caballos</span><b>${q.caballos}${q.crias?' <span class="small">+ '+plural(q.crias,'cría','crías')+' al pie</span>':''}</b></div></div>
   <h3 class="ph">1 · Tus caballos</h3>
   ${tabla(['Caballo','Categoría','Por mes'],pastFilas(q).map(f=>[esc(f.a),esc(f.b),f.c]),['Total por mes','',pastPlata(q.mensual)])}
   <p class="small muted">${pastLotes(q)}. Las crías van incluidas en el precio de la madre.</p>
   <h3 class="ph">2 · Cobro al ${fmt(q.fin)}</h3>
   ${q.grupos.length?tabla(['Concepto','Días','Importe'],q.grupos.map(g=>[esc(pastConcepto(q,g)),g.dias+' de '+g.dm,pastPlata(g.imp)]),['Total a pagar','',pastPlata(q.total)]):'<p class="small muted">No hay días para cobrar todavía.</p>'}
   <p class="small muted">Se cobra a fin de cada mes, por los días que estuvo cada uno.${q.ch?' Último cobro: hasta el '+fmt(q.ch)+'.':''}</p>
   <h3 class="ph">3 · Tarifas por animal</h3>
   ${tabla(['Categoría','Por mes'],PAST_CATS.map(([k,v])=>[v,pastPlata(+t[k])]))}
   <p class="small muted">Cuando un caballo cambia de categoría (pare, se desteta la cría), desde ese mes se cobra la nueva.</p>
   <h3 class="ph">4 · Qué incluye</h3>
   <p>${esc(pastIncluye(q))}</p><p>${esc(pastAparte())}</p>${q.aparte.length?`<p><b>Aparte en este período:</b> ${q.aparte.map(e=>esc(fmt(e.fecha)+' '+(byId(e.caballoId)?.nombre||'')+' · '+(e.detalle||e.tipo)+(e.precio?' · $ '+(+e.precio).toLocaleString('es-AR'):''))).join(' · ')}</p>`:''}${pastPartos(q)?`<p>${esc(pastPartos(q))}</p>`:''}
   <div class="row" style="margin-top:14px;flex-wrap:wrap">${puedeCompartirArchivos()?'<button class="btn pri" data-act="pastImg">Mandar por WhatsApp</button>':''}<button class="btn ${puedeCompartirArchivos()?'':'pri'}" data-act="pastBajar">Descargar imagen</button><button class="btn" data-act="pastTexto">Mandar como texto</button></div>
   ${canWrite?`<div class="row" style="margin-top:8px;flex-wrap:wrap"><button class="btn" data-act="pastCobrado">Marcar cobrado hasta el ${pastDD(q.fin)}</button><button class="btn" data-act="pastTarifas">Tarifas</button></div>
   <details style="margin-top:10px"><summary class="small muted">Cambiar la categoría de un caballo a mano</summary>${q.act.filter(x=>x.cat.k!=='pie').map(x=>`<div class="row" style="justify-content:space-between;align-items:center;margin:4px 0"><span>${esc(x.c.nombre)}</span>${sel(x)}</div>`).join('')}<p class="note">Lo normal es dejarla en automática: sale de los servicios, los partos y los destetes.</p></details>`:''}`)}

/* ---- Como imagen (una página, para WhatsApp) ---- */
async function dibujarPastoreo(q){await cargarFuentesFicha();
  const SER='"Playfair Display", Georgia, serif',SAN='Inter, system-ui, sans-serif',W=1080,M=60,TW=W-2*M,V='#2f4a32',G='#777',CL='#f1f4ee';
  const me=document.createElement('canvas').getContext('2d');
  const envolver=(t,font,w)=>{me.font=font;const out=[];let l='';for(const p of t.split(' ')){const n=l?l+' '+p:p;if(me.measureText(n).width>w&&l){out.push(l);l=p}else l=n}if(l)out.push(l);return out};
  const filas=pastFilas(q),t=pastTar(),RH=52;
  const parr=[pastIncluye(q),pastAparte(),...(q.aparte.length?['Aparte en este período: '+q.aparte.map(e=>fmt(e.fecha)+' '+(byId(e.caballoId)?.nombre||'')+' · '+(e.detalle||e.tipo)).join(' · ')+'.']:[]),pastPartos(q)].filter(Boolean).map(p=>envolver(p,'400 25px '+SAN,TW));
  const C1=[['Caballo',M+8,'left',250],['Categoría',M+280,'left',500],['Por mes',W-M-8,'right']],C2=[['Concepto',M+8,'left',600],['Días',M+660,'left'],['Importe',W-M-8,'right']],C3=[['Categoría',M+8,'left',700],['Por mes',W-M-8,'right']];
  const celdas=(cols,r,last)=>cols.map(([,,,mw],j)=>mw?envolver(String(r[j]??''),(last||j===0?'700 ':'400 ')+(j===1?23:25)+'px '+SAN,mw).slice(0,3):[String(r[j]??'')]);
  const altoR=(cols,r,last)=>RH+28*(Math.max(...celdas(cols,r,last).map(l=>l.length))-1);
  const R1=[...filas.map(f=>[f.a,f.b,f.c]),['Total por mes','',pastPlata(q.mensual)]],R2=[...q.grupos.map(g=>[pastConcepto(q,g),g.dias+' de '+g.dm,pastPlata(g.imp)]),['Total a pagar','',pastPlata(q.total)]],R3=PAST_CATS.map(([k,v])=>[v,pastPlata(+t[k])]);
  const alto=(cols,rows,tot)=>70+rows.reduce((n,r,i)=>n+altoR(cols,r,tot&&i===rows.length-1),0);
  const N1=envolver(pastLotes(q)+'. Las crías van incluidas en el precio de la madre.','400 21px '+SAN,TW),N2=envolver('Se cobra a fin de cada mes, por los días que estuvo cada uno.','400 21px '+SAN,TW),N3=envolver('Cuando un caballo cambia de categoría (pare, se desteta la cría), desde ese mes se cobra la nueva.','400 21px '+SAN,TW);
  let H=120+150+150+alto(C1,R1,1)+alto(C2,R2,1)+alto(C3,R3,0)+[N1,N2,N3].reduce((n,l)=>n+l.length*28+24,0)+70+parr.reduce((n,p)=>n+p.length*36+14,0)+60+70;
  const cv=document.createElement('canvas');cv.width=W;cv.height=H;const x=cv.getContext('2d');
  x.fillStyle='#fff';x.fillRect(0,0,W,H);x.fillStyle='#0E0E0E';x.fillRect(0,0,W,120);await logoFicha(x,M);
  x.textBaseline='middle';x.fillStyle='#fff';x.font='600 30px '+SAN;x.letterSpacing='6px';x.fillText('DOÑA CECILIA',M+110,62);x.textAlign='right';x.font='500 22px '+SAN;x.letterSpacing='3px';x.fillText('PASTOREO',W-M,62);x.letterSpacing='0px';x.textAlign='left';x.textBaseline='alphabetic';
  x.fillStyle='#111';x.font='700 52px '+SER;x.fillText('Pastoreo · '+q.dueno,M,205);x.fillStyle=G;x.font='500 25px '+SAN;x.fillText('Cobro mensual · al '+fmt(hoy()),M,248);
  let y=280;const kp=[['POR MES',pastPlata(q.mensual)],['COBRO AL '+fmt(q.fin),pastPlata(q.total)],['CABALLOS',q.caballos+(q.crias?'  + '+q.crias+' al pie':'')]];const kw=(TW-2*16)/3;
  kp.forEach(([a,b],i)=>{const bx=M+i*(kw+16);x.fillStyle=CL;x.beginPath();x.roundRect(bx,y,kw,118,14);x.fill();x.fillStyle=G;x.font='600 19px '+SAN;x.letterSpacing='2px';x.fillText(a,bx+20,y+40);x.letterSpacing='0px';x.fillStyle='#111';let fs=36;x.font='700 36px '+SAN;while(x.measureText(b).width>kw-36&&fs>22){fs-=2;x.font=`700 ${fs}px ${SAN}`}x.fillText(b,bx+20,y+90)});
  y+=150;
  const titulo=(n,tx)=>{y+=30;x.fillStyle='#9aa894';x.font='700 28px '+SAN;x.fillText(n,M,y);x.fillStyle=V;x.fillText(tx,M+34,y);y+=20};
  const tabla=(cols,rows,tot)=>{x.fillStyle=G;x.font='600 18px '+SAN;x.letterSpacing='2px';cols.forEach(([h,cx,al])=>{x.textAlign=al||'left';x.fillText(h.toUpperCase(),cx,y+22)});x.letterSpacing='0px';x.textAlign='left';y+=34;x.fillStyle=V;x.fillRect(M,y,TW,2);
    rows.forEach((r,i)=>{const last=tot&&i===rows.length-1,h=altoR(cols,r,last),cs=celdas(cols,r,last);if(last){x.fillStyle=CL;x.fillRect(M,y+2,TW,h)}
      const cria=String(r[0]).startsWith('↳');
      cols.forEach(([,cx,al],j)=>{x.textAlign=al||'left';x.fillStyle=cria?'#777':j===1&&!last?'#444':'#111';x.font=(last||(j===0&&!cria)?'700 ':'400 ')+(j===1?23:25)+'px '+SAN;cs[j].forEach((l,k)=>x.fillText(l,cx,y+RH/2+10+k*28))});
      x.textAlign='left';y+=h;if(!last){x.fillStyle='#E4E4E0';x.fillRect(M,y,TW,1)}})};
  const nota=ls=>{x.fillStyle=G;x.font='400 21px '+SAN;ls.forEach((l,k)=>x.fillText(l,M,y+30+k*28));y+=ls.length*28+24};
  titulo('1','Tus caballos');tabla(C1,R1,true);nota(N1);
  titulo('2','Cobro al '+fmt(q.fin));tabla(C2,R2,true);nota(N2);
  titulo('3','Tarifas por animal');tabla(C3,R3,false);nota(N3);
  titulo('4','Qué incluye');y+=10;x.fillStyle='#222';x.font='400 25px '+SAN;for(const p of parr){for(const l of p){y+=36;x.fillText(l,M,y)}y+=14}
  x.fillStyle='#0E0E0E';x.fillRect(0,H-70,W,70);x.fillStyle='#fff';x.font='500 22px '+SAN;x.textBaseline='middle';x.fillText('Doña Cecilia · Pastoreo · '+q.dueno+' · '+fmt(hoy()),M,H-35);
  return await new Promise((ok,no)=>cv.toBlob(b=>b?ok(b):no(new Error('toBlob')),'image/jpeg',.92))}

function textoPastoreo(q){const t=pastTar(),o=[`*Pastoreo · ${q.dueno}*`,`_Doña Cecilia · ${fmt(hoy())}_`,'',`*Por mes: ${pastPlata(q.mensual)}*`,`*Cobro al ${fmt(q.fin)}: ${pastPlata(q.total)}*`,'','*Tus caballos*'];
  for(const f of pastFilas(q))o.push(f.cria?`   ↳ ${f.a.replace('↳ ','')} — ${f.b} — ${f.c}`:`• *${f.a}* — ${f.b} — ${f.c}`);o.push('_'+pastLotes(q)+'. Las crías van incluidas en el precio de la madre._','',`*Cobro al ${fmt(q.fin)}*`);
  for(const g of q.grupos)o.push(`• ${pastConcepto(q,g)} (${g.dias} de ${g.dm} días): ${pastPlata(g.imp)}`);o.push(`*Total a pagar: ${pastPlata(q.total)}*`,'','*Tarifas por animal, por mes*');
  for(const [k,v] of PAST_CATS)o.push(`• ${v}: ${pastPlata(+t[k])}`);o.push('',pastIncluye(q),pastAparte());const p=pastPartos(q);if(p)o.push(p);return o.join('\n')}

/* ---- Tarifas (una sola vez; se pueden cambiar cuando haga falta) ---- */
function pantallaTarifas(){const c=pastCfg(),t=c.tarifas||{},ch=c.cobradoHasta||{},du=[...pastDuenos().keys()];
  pantalla('Tarifas de pastoreo',`<p class="small muted">Precio por mes y por animal. La cría al pie va incluida en el de la madre.</p>
   <div class="form">${PAST_CATS.map(([k,v])=>`<label class="full">${v}<input id="pt-${k}" type="text" inputmode="decimal" autocomplete="off" placeholder="ej: 112,50" value="${t[k]!=null?String(t[k]).replace('.',','):''}"></label>`).join('')}
   <label>Moneda<input id="pt-mon" value="${esc(c.moneda||'U$S')}"></label>
   <label class="full">Incluye<textarea id="pt-inc">${esc(c.incluye||PAST_INCLUYE)}</textarea></label>
   <label class="full">Aparte (se cobra al costo)<textarea id="pt-apa">${esc(c.aparte||PAST_APARTE)}</textarea></label>
   ${du.map((d,i)=>`<label class="full">Cobrado hasta · ${esc(d)}<input id="pt-ch-${i}" type="date" value="${ch[d]||''}"></label>`).join('')}</div>
   <p class="note">"Cobrado hasta" vacío = el primer cobro va desde que llegó cada caballo.</p>
   <div class="row" style="justify-content:flex-end"><button class="btn" data-act="close">Cancelar</button><button class="btn pri" data-act="pastGuardar">Guardar</button></div>`)}
async function guardarPastoreo(p,msg){await db.doc('config/app').set({...S.config,pastoreo:{...pastCfg(),...p}});S.config.pastoreo={...pastCfg(),...p};if(msg)toast(msg)}

EXTRA_ACTS.pastoreo=d=>{if(!pastTar()){pantallaTarifas();return}pantallaPastoreo(d.dueno)};
EXTRA_ACTS.pastTarifas=()=>pantallaTarifas();
EXTRA_ACTS.pastGuardar=async()=>{const t={};for(const [k] of PAST_CATS){const v=pastNum(document.getElementById('pt-'+k).value);if(!(v>0)){toast('Falta la tarifa de “'+PAST_TXT[k]+'”');return}t[k]=v}
  const ch={...(pastCfg().cobradoHasta||{})};[...pastDuenos().keys()].forEach((d,i)=>{const v=document.getElementById('pt-ch-'+i)?.value||'';if(v)ch[d]=v;else delete ch[d]});
  try{await guardarPastoreo({tarifas:t,moneda:document.getElementById('pt-mon').value.trim()||'U$S',incluye:document.getElementById('pt-inc').value.trim(),aparte:document.getElementById('pt-apa').value.trim(),cobradoHasta:ch},'Tarifas guardadas')}catch(e){console.error(e);toast('No se pudo guardar.');return}
  const d=[...pastDuenos().entries()].find(([,l])=>l.some(c=>c.estado==='Activo'));if(d)pantallaPastoreo(d[0]);else navAtras()};
EXTRA_ACTS.pastCobrado=async()=>{const q=PAST_Q;if(!q)return;if(!confirm(`¿Marcar como cobrado hasta el ${fmt(q.fin)} (${pastPlata(q.total)})? El próximo cobro arranca el ${fmt(addDays(q.fin,1))}.`))return;
  try{await guardarPastoreo({cobradoHasta:{...(pastCfg().cobradoHasta||{}),[q.dueno]:q.fin}},'Listo: cobrado hasta el '+fmt(q.fin))}catch(e){console.error(e);toast('No se pudo guardar.');return}pantallaPastoreo(q.dueno)};
document.addEventListener('change',async e=>{const id=e.target?.dataset?.pastfijo;if(!id||!PAST_Q)return;const f={...(pastCfg().fijo||{})};if(e.target.value)f[id]=e.target.value;else delete f[id];
  try{await guardarPastoreo({fijo:f},'Categoría guardada')}catch(err){console.error(err);toast('No se pudo guardar.');return}pantallaPastoreo(PAST_Q.dueno)});
let PAST_IMG=null;
const pastArchivo=async()=>{const b=await dibujarPastoreo(PAST_Q);PAST_IMG=new File([b],nomArch('Pastoreo '+PAST_Q.dueno+' '+fmt(hoy()).replace(/\//g,'-'))+'.jpg',{type:'image/jpeg'});return PAST_IMG};
EXTRA_ACTS.pastImg=async()=>{if(!PAST_Q)return;toast('Armando el cuadro…');try{const f=await pastArchivo();await navigator.share({files:[f]})}catch(e){if(e?.name!=='AbortError'){console.error(e);toast('No se pudo compartir. Probá “Descargar imagen”.')}}};
EXTRA_ACTS.pastBajar=async()=>{if(!PAST_Q)return;let f;try{f=await pastArchivo()}catch(e){console.error(e);toast('No se pudo armar el cuadro.');return}
  if(downloads){try{await downloads.save({filename:f.name,data:f});toast('Imagen lista')}catch(e){if(e?.code!=='declined')toast('No se pudo descargar.')}return}
  const a=document.createElement('a');a.href=URL.createObjectURL(f);a.download=f.name;document.body.appendChild(a);a.click();a.remove()};
EXTRA_ACTS.pastTexto=async()=>{if(!PAST_Q)return;const txt=textoPastoreo(PAST_Q);
  if(navigator.share){try{await navigator.share({text:txt});return}catch(e){if(e?.name==='AbortError')return}}
  pantalla('Texto · Pastoreo',`<textarea id="comp-t" readonly style="width:100%;min-height:50vh;font:15px/1.45 system-ui,sans-serif;padding:10px;border-radius:10px;border:1px solid var(--line)">${esc(txt)}</textarea>
    <div class="row" style="margin-top:10px"><a class="btn pri" href="https://wa.me/?text=${encodeURIComponent(txt)}" target="_blank" rel="noopener">Abrir WhatsApp</a><button class="btn" data-act="compCopiar">Copiar</button></div>`)};
