/* Doña Cecilia — Pastoreo de los pensionados (pedido de Tomás, 15/12/2026).
   "Me gustaría añadirlo a la app para poder mirarlo en la parte de pensionadas y poder compartírselo a él."
   En Ver caballos → Pensionados aparece el cuadro "Pastoreo · cobro mensual", uno por dueño:
   - Tus caballos: cada uno con su categoría, que sale sola de los datos (preñada, último mes antes de parir,
     con cría al pie, vacía o descanso, destete). La cría al pie va incluida en el precio de la madre.
   - Una factura por mes (la primera, desde que llegó), hasta el último día del mes, proporcional a los días. Las anteriores quedan para ver.
   - Tarifas, qué incluye y qué va aparte (los trabajos del período: el desvase de las yeguas va incluido).
   Se manda por WhatsApp como PDF (hoja A4, "Pastoreo diciembre 2026.pdf") o como texto.
   Las tarifas y "cobrado hasta" se guardan en la configuración de la app (no en el código: el repo es público). */
const PAST_CATS=[['prenada','Yegua preñada'],['ultimo','Yegua preñada, último mes antes de parir'],['cria','Yegua con cría al pie'],['vacia','Yegua vacía'],['descanso','Descanso'],['polo','Caballo de polo en training'],['destete','Destete con ración']];
const PAST_TXT=Object.fromEntries(PAST_CATS);
const PAST_CORTO={prenada:'Preñada',ultimo:'Preñada, último mes',cria:'Con cría al pie',vacia:'Vacía',descanso:'Descanso',polo:'Polo · en training',destete:'Destete con ración'};
const PAST_INCLUYE='pastoreo, cuidado diario, desvase de las yeguas madres y curaciones generales';
const PAST_APARTE='tratamientos y productos veterinarios (desparasitarios, vacunas, medicamentos) y desvase de destetes';
const pastCfg=()=>S.config.pastoreo||{};
// número escrito a la argentina: "112,50", "1.215,50" o "112.5" (en el iPhone el teclado pone coma: Tomás, 15/12)
const pastNum=t=>{t=String(t||'').trim().replace(/\s|U\$S|\$/g,'');if(t.includes(','))t=t.replace(/\./g,'').replace(',','.');return +t};
/* ---- Facturas por mes (Tomás, 31/12): una por mes, cerrada al último día, y las anteriores se pueden volver a ver ----
   config.pastoreo.facturas[dueño][mes] = {foto, cobrada}: "foto" es la factura como se mandó, para que después no cambie sola.
   config.pastoreo.ant = [{hasta:'2026-12', tarifas, fijo}]: lo que regía hasta ese mes, para que un cambio no toque los meses de atrás. */
const PAST_PRIMER='2026-12'; // la primera factura: diciembre, que incluye los días de noviembre de los que llegaron antes
const pastMesMas=(m,n)=>{const t=+m.slice(0,4)*12+(+m.slice(5,7)-1)+n;return Math.floor(t/12)+'-'+String(t%12+1).padStart(2,'0')};
const pastRige=m=>(pastCfg().ant||[]).slice().sort((a,b)=>a.hasta.localeCompare(b.hasta)).find(a=>a.hasta>=m)||pastCfg();
// aplica un cambio de tarifas o de categoría a mano desde el mes "m" en adelante
function pastDesde(m,cambio){let ant=(pastCfg().ant||[]).map(a=>({...a}));const prev=pastMesMas(m,-1);
  if(m>PAST_PRIMER&&!ant.some(a=>a.hasta===prev)){const v=pastRige(prev);if(v.tarifas)ant.push({hasta:prev,tarifas:v.tarifas,fijo:v.fijo||{}})}
  ant=ant.map(a=>a.hasta>=m?{...a,...cambio(a)}:a).sort((a,b)=>a.hasta.localeCompare(b.hasta));return {ant,...cambio(pastCfg())}}
const pastGuardada=(d,m)=>((pastCfg().facturas||{})[d]||{})[m]||{};
const guardarFactura=(d,m,x)=>{const f=pastCfg().facturas||{},v={...pastGuardada(d,m),...x};for(const k in v)if(v[k]==null)delete v[k];return guardarPastoreo({facturas:{...f,[d]:{...(f[d]||{}),[m]:v}}})};
const pastTar=(m=hoy().slice(0,7))=>{const t0=pastRige(m).tarifas;if(!t0)return null;const t={...t0,polo:+t0.polo>0?t0.polo:t0.vacia,descanso:+t0.descanso>0?t0.descanso:t0.vacia};return PAST_CATS.every(([k])=>+t[k]>0)?t:null};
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
function pastCat(c,f){const fijo=(pastRige(f.slice(0,7)).fijo||{})[c.id];if(fijo&&PAST_TXT[fijo])return {k:fijo,det:'fijado a mano'};
  if(c.pastoreoCat&&PAST_TXT[c.pastoreoCat])return {k:c.pastoreoCat,det:''};
  if(pastMadreDe(c)&&c.nac){const dd=pastDestete(c);return dd&&dd<=f?{k:'destete',det:'destetado el '+fmt(dd)}:{k:'pie',det:'al pie'+(c.sexo?' · '+c.sexo.toLowerCase():'')+' · nació el '+pastDD(c.nac)}}
  const ss=pastServs(c);
  for(const s of ss){const cr=s.criaId&&byId(s.criaId);
    if((s.estado==='Preñada'||(cr&&cr.nac&&cr.nac>f))&&s.fpp){const d=diff(s.fpp,f);return d<=30?{k:'ultimo',det:'pare aprox. el '+pastDD(s.fpp)}:{k:'prenada',det:'pare aprox. el '+pastDD(s.fpp)}}}
  for(const s of ss){const cr=s.criaId&&byId(s.criaId);
    if(cr&&cr.nac&&cr.nac<=f&&pastViva(cr,f)&&!(pastDestete(cr)&&pastDestete(cr)<=f))return {k:'cria',det:'parió el '+pastDD(cr.nac)+(cr.sexo?', '+cr.sexo.toLowerCase():'')}}
  return {k:'vacia',det:''}}
const pastPrecio=(k,m)=>{const t=pastTar(m);return t&&t[k]?+t[k]:0};

// los meses de un dueño, del primero al actual
function pastMeses(dueno){const ll=(pastDuenos().get(dueno)||[]).map(pastLlegada).filter(Boolean).sort()[0],act=hoy().slice(0,7);if(!ll)return [act];
  let m=ll.slice(0,7)>PAST_PRIMER?ll.slice(0,7):PAST_PRIMER;const o=[];while(m<act){o.push(m);m=pastMesMas(m,1)}o.push(act);return o}
// todas las facturas de un dueño (de la más vieja a la más nueva), y las que faltan cobrar
const pastFacturas=dueno=>pastMeses(dueno).map(m=>pastCuenta(dueno,m)).filter(q=>q.total>0);
const pastSinCobrar=dueno=>pastFacturas(dueno).filter(q=>!q.cobrada);
/* La factura de un dueño en un mes: siempre cierra el último día de ese mes */
function pastCuenta(dueno,mes=hoy().slice(0,7)){const l=(pastDuenos().get(dueno)||[]).map(c=>({c,lleg:pastLlegada(c)}));
  const ch=(pastCfg().cobradoHasta||{})[dueno]||'',hoyF=hoy(),fin=pastFinMes(mes+'-01'),g0=pastGuardada(dueno,mes),foto=g0.foto||null;
  const llegs=l.map(x=>x.lleg).filter(Boolean).sort();
  // arranca el 1 del mes; la primera, desde que llegaron. Si antes de las facturas ya se había cobrado una parte, desde ahí
  let ini=mes+'-01';if(mes===pastMeses(dueno)[0]&&llegs[0])ini=llegs[0];if(ch&&ch>=ini&&ch<fin)ini=addDays(ch,1);
  // ahora: los que están, con la categoría de fin de mes (la que se cobra este mes)
  const act=l.filter(x=>(!x.lleg||x.lleg<=fin)&&(x.c.estado==='Activo'||(x.c.bajaFecha&&x.c.bajaFecha>fin))).map(x=>{const k=pastCat(x.c,fin);return {...x,cat:k,precio:k.k==='pie'?0:pastPrecio(k.k,mes)}});
  // el cobro: mes por mes, cada caballo por los días que estuvo
  const tramos=[];if(ini<=fin){let a=ini;while(a<=fin){const b=pastFinMes(a)<fin?pastFinMes(a):fin;tramos.push([a,b]);a=addDays(pastFinMes(a),1)}}
  const renglones=[];
  for(const [a,b] of tramos){const dm=pastDiasMes(a);
    for(const x of l){if(!x.lleg)continue;const desde=x.lleg>a?x.lleg:a,hasta=x.c.estado!=='Activo'&&x.c.bajaFecha&&x.c.bajaFecha<b?x.c.bajaFecha:b;if(desde>hasta)continue;
      const k=pastCat(x.c,hasta);if(k.k==='pie')continue;const dias=diff(hasta,desde)+1;
      renglones.push({c:x.c,lleg:x.lleg,mes:a.slice(0,7),desde,hasta,dias,dm,cat:k.k,imp:pastPrecio(k.k,a.slice(0,7))*dias/dm})}}
  // agrupados: mismo mes, misma llegada, mismos días
  const grupos=[];for(const r of renglones){const g=grupos.find(g=>g.mes===r.mes&&g.lleg===r.lleg&&g.desde===r.desde&&g.hasta===r.hasta);if(g){g.l.push(r);g.imp+=r.imp}else grupos.push({mes:r.mes,lleg:r.lleg,desde:r.desde,hasta:r.hasta,dias:r.dias,dm:r.dm,l:[r],imp:r.imp})}
  const ids=new Set(l.map(x=>x.c.id)),enPer=e=>ids.has(e.caballoId)&&e.fecha>=ini&&e.fecha<=fin;
  const desv=S.eventos.filter(e=>enPer(e)&&e.tipo==='Desvasada'&&!['destete','pie'].includes(pastCat(byId(e.caballoId),e.fecha).k));
  const aparte=S.eventos.filter(e=>enPer(e)&&(['Veterinario','Vacuna','Desparasitación','Anemia','Muelas'].includes(e.tipo)||(e.tipo==='Desvasada'&&['destete','pie'].includes(pastCat(byId(e.caballoId),e.fecha).k))));
  // herrajes: los paga el dueño directo al herrero, pero van en el cuadro (Tomás, 18/12)
  const herr=S.eventos.filter(e=>enPer(e)&&!e.anulado&&e.tipo==='Herrada');
  const partos=S.eventos.filter(e=>enPer(e)&&e.tipo==='Parición').sort((a,b)=>a.fecha.localeCompare(b.fecha));
  const prox=act.filter(x=>['prenada','ultimo'].includes(x.cat.k)).map(x=>({c:x.c,s:pastServs(x.c).find(s=>s.estado==='Preñada')})).filter(x=>x.s?.fpp);
  // lo que va hasta hoy (se cuenta día por día)
  const van=renglones.reduce((n,x)=>{const h=x.hasta<hoyF?x.hasta:hoyF;return h<x.desde?n:n+x.imp*(diff(h,x.desde)+1)/x.dias},0);
  const q={dueno,mes,cobrada:g0.cobrada||(ch>=fin?ch:''),foto,van,act,ini,fin,ch,grupos,total:grupos.reduce((n,g)=>n+g.imp,0),mensual:act.reduce((n,x)=>n+x.precio,0),
    caballos:act.filter(x=>x.cat.k!=='pie').length,crias:act.filter(x=>x.cat.k==='pie').length,desv,aparte,herr,partos,prox};
  return foto?{...q,ini:foto.ini,total:foto.total,caballos:foto.caballos,crias:foto.crias}:q}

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
function tarjetaPastoreo(){const d=[...pastDuenos().entries()].filter(([k,l])=>l.some(c=>c.estado==='Activo')||(pastTar()&&pastFacturas(k).length));if(!d.length)return '';
  if(!pastTar())return canWrite?`<div class="panel toca" data-act="pastTarifas" role="button" tabindex="0" style="margin:8px 0"><b>Pastoreo · cobro mensual ›</b><div class="small muted">Cargá las tarifas por categoría para calcular lo que paga cada dueño.</div></div>`:'';
  return d.map(([k])=>{const q=pastCuenta(k);return `<div class="panel toca" data-act="pastoreo" data-dueno="${esc(k)}" role="button" tabindex="0" style="margin:8px 0">
    <div class="row" style="justify-content:space-between;align-items:baseline"><b>Pastoreo · ${esc(k)} ›</b><span class="small muted">${plural(q.caballos,'caballo','caballos')}${q.crias?' + '+plural(q.crias,'cría','crías')+' al pie':''}</span></div>
    <div class="row" style="gap:18px;margin-top:4px"><div><div class="small muted">Por mes</div><b style="font-size:1.15em">${pastPlata(q.mensual)}</b></div><div><div class="small muted">Cobro al ${pastDD(q.fin)}</div><b style="font-size:1.15em">${pastPlata(q.total)}</b></div></div>${(v=>v.length?`<div class="small" style="margin-top:4px;color:var(--bad)">Falta cobrar: ${v.map(x=>pastMes(x)+' ('+pastPlata(x.total)+')').join(' · ')}</div>`:'')(pastSinCobrar(k).filter(x=>x.fin<hoy()))}</div>`}).join('')}

/* ---- El detalle ---- */
let PAST_Q=null;
function pantallaPastoreo(dueno,mes){const q=pastCuenta(dueno,mes);PAST_Q=q;const fs=pastFacturas(dueno).reverse(),R=q.foto?.R,actual=q.mes===hoy().slice(0,7);
  const tabla=(cab,rows,tot)=>`<table class="ptab"><thead><tr>${cab.map((h,i)=>`<th${i===cab.length-1?' class="r"':''}>${h}</th>`).join('')}</tr></thead><tbody>${rows.map(r=>`<tr>${r.map((v,i)=>`<td${i===r.length-1?' class="r"':''}>${v}</td>`).join('')}</tr>`).join('')}</tbody>${tot?`<tfoot><tr>${tot.map((v,i)=>`<td${i===tot.length-1?' class="r"':''}>${v}</td>`).join('')}</tr></tfoot>`:''}</table>`;
  const sel=x=>canWrite&&x.cat.k!=='pie'?`<select data-pastfijo="${x.c.id}" class="small"><option value="">Automática (${esc(PAST_TXT[pastCat({...x.c,id:'__'},q.fin).k]||'')})</option>${PAST_CATS.map(([k,v])=>`<option value="${k}" ${(pastRige(q.mes).fijo||{})[x.c.id]===k?'selected':''}>${v}</option>`).join('')}</select>`:'';
  pantalla('Pastoreo · '+dueno,`<style>.ptab{width:100%;border-collapse:collapse;margin:6px 0 4px;font-size:14px}.ptab th{text-align:left;font-size:11px;letter-spacing:.06em;text-transform:uppercase;color:var(--muted,#777);border-bottom:2px solid currentColor;padding:4px 2px}.ptab td{padding:6px 2px;border-bottom:1px solid var(--line,#ddd);vertical-align:top}.ptab .r{text-align:right;white-space:nowrap}.ptab tfoot td{font-weight:700;background:var(--soft,#f1f4ee);padding:8px 6px}.pkpi{display:flex;gap:10px;flex-wrap:wrap;margin:4px 0 10px}.pkpi>div{flex:1;min-width:130px;background:var(--soft,#f1f4ee);border-radius:10px;padding:8px 10px}.pkpi b{font-size:1.25em;display:block}.ph{margin:16px 0 2px;font-size:15px}</style>
   <div class="small muted">Facturas (tocá un mes para verlo)</div>
   <div class="row" style="flex-wrap:wrap;gap:6px;margin:4px 0 10px">${fs.map(f=>`<button class="chip ${f.mes===q.mes?'on':''}" data-act="pastoreo" data-dueno="${esc(dueno)}" data-mes="${f.mes}">${pastMes(f)}${f.cobrada?' ✓':''}</button>`).join('')}</div>
   <p style="margin:0 0 8px"><b>${pastMes(q).replace(/^./,c=>c.toUpperCase())}</b> · del ${pastDD(q.ini)} al ${fmt(q.fin)} · ${q.cobrada?'cobrada ✓':q.fin<hoy()?'falta cobrar':'cierra el '+pastDD(q.fin)}${actual&&hoy()<q.fin&&!R?`<br><span class="small muted">Hasta hoy van ${pastPlata(q.van)}</span>`:''}${R?`<br><span class="small muted">Quedó guardada el ${fmt(q.foto.fecha)}, así no cambia.</span>`:''}</p>
   <div class="pkpi"><div><span class="small muted">Por mes</span><b>${pastPlata(q.mensual)}</b></div><div><span class="small muted">Cobro al ${fmt(q.fin)}</span><b>${pastPlata(q.total)}</b></div><div><span class="small muted">Caballos</span><b>${q.caballos}${q.crias?' <span class="small">+ '+plural(q.crias,'cría','crías')+' al pie</span>':''}</b></div></div>
   ${R?`<h3 class="ph">1 · Caballos</h3>${tabla(['Caballo','Categoría'],q.foto.F.map(f=>[esc(f.a),esc(f.b)]))}<h3 class="ph">2 · Cobro</h3>${tabla(['Concepto','Detalle','Importe'],R.cobro.map(f=>[esc(f.a),esc(f.b),f.c]),['Total a pagar','',pastPlata(q.total)])}${R.trabajos.length?`<h3 class="ph">3 · En el período</h3>${tabla(['Trabajo','Caballos'],R.trabajos.map(t=>[pastDD(t.f)+' · '+esc(t.a),esc(t.b)]))}`:''}`:`<h3 class="ph">1 · Tus caballos</h3>
   ${tabla(['Caballo','Categoría','Por mes'],pastFilas(q).map(f=>[esc(f.a),esc(f.b),f.c]),['Total por mes','',pastPlata(q.mensual)])}
   <p class="small muted">${pastLotes(q)}. Las crías van incluidas en el precio de la madre.</p>
   <h3 class="ph">2 · Cobro al ${fmt(q.fin)}</h3>
   ${q.grupos.length?tabla(['Concepto','Días','Importe'],q.grupos.map(g=>[esc(pastConcepto(q,g)),g.dias+' de '+g.dm,pastPlata(g.imp)]),['Total a pagar','',pastPlata(q.total)]):'<p class="small muted">No hay días para cobrar todavía.</p>'}
   <p class="small muted">Se cobra a fin de cada mes, por los días que estuvo cada uno.</p>
   <h3 class="ph">3 · Tarifas por animal</h3>
   ${tabla(['Categoría','Por mes'],PAST_CATS.map(([k,v])=>[v,pastPlata(+pastTar(q.mes)[k])]))}
   <p class="small muted">Cuando un caballo cambia de categoría (pare, se desteta la cría), desde ese mes se cobra la nueva.</p>
   <h3 class="ph">4 · Qué incluye</h3>
   <p>${esc(pastIncluye(q))}</p><p>${esc(pastAparte())}</p>${q.aparte.length?`<p><b>Aparte en este período:</b> ${q.aparte.map(e=>esc(fmt(e.fecha)+' '+(byId(e.caballoId)?.nombre||'')+' · '+(e.detalle||e.tipo)+(e.precio?' · $ '+(+e.precio).toLocaleString('es-AR'):''))).join(' · ')}</p>`:''}${pastPartos(q)?`<p>${esc(pastPartos(q))}</p>`:''}`}
   <div class="row" style="margin-top:14px;flex-wrap:wrap">${puedeCompartirArchivos()?'<button class="btn pri" data-act="pastImg">Mandar por WhatsApp</button>':''}<button class="btn ${puedeCompartirArchivos()?'':'pri'}" data-act="pastBajar">Descargar PDF</button><button class="btn" data-act="pastTexto">Mandar como texto</button></div>
   ${canWrite?`<div class="row" style="margin-top:8px;flex-wrap:wrap">${pastGuardada(dueno,q.mes).cobrada?'<button class="btn" data-act="pastNoCobrado">Desmarcar cobrada</button>':q.cobrada?'':`<button class="btn" data-act="pastCobrado">Marcar ${PAST_MESES[+q.mes.slice(5)-1]} como cobrada</button>`}${R?'<button class="btn" data-act="pastRehacer">Volver a calcular</button>':''}<button class="btn" data-act="pastTarifas">Tarifas</button></div>
   ${R?'':`<details style="margin-top:10px"><summary class="small muted">Cambiar la categoría de un caballo a mano</summary>${q.act.filter(x=>x.cat.k!=='pie').map(x=>`<div class="row" style="justify-content:space-between;align-items:center;margin:4px 0"><span>${esc(x.c.nombre)}</span>${sel(x)}</div>`).join('')}<p class="note">Lo normal es dejarla en automática: sale de los servicios, los partos y los destetes. El cambio vale desde ${pastMes(q)}.</p></details>`}`:''}`)}

/* ---- Como PDF (una hoja A4, como factura, para WhatsApp; Tomás, 31/12: "Pastoreo diciembre", siempre igual y solo cambia el mes) ---- */
/* ---- Lo que se le manda (Tomás, 15/12): ordenado como el primero (caballo por caballo), pero con poco texto.
   Los 3 cuadros, los caballos con su categoría, el cobro por lote con fechas y días, y lo que se hizo en el período en una línea cada cosa. ---- */
function pastResumen(q){
  const lotes=new Map();for(const g of q.grupos){const k=g.lleg;if(!lotes.has(k))lotes.set(k,{lleg:k,n:g.l.length,desde:g.desde,hasta:g.hasta,dias:0,imp:0});const L=lotes.get(k);L.dias+=g.dias;L.imp+=g.imp;L.n=Math.max(L.n,g.l.length);if(g.desde<L.desde)L.desde=g.desde;if(g.hasta>L.hasta)L.hasta=g.hasta}
  // el cobro, por tipo de caballo dentro de cada lote: "3 madres · U$S 112,50/mes c/u · 34 días"
  const tar=pastTar(q.mes)||{},MAD=['prenada','ultimo','cria','vacia'];
  const tipo=(c,cats)=>cats.some(k=>MAD.includes(k))?['mad','madre','madres']:cats.includes('polo')?['polo','caballo de polo','caballos de polo']:/POTRANC/i.test(c?.nombre||'')?['potr','potranca','potrancas']:cats.includes('destete')?['dest','destete','destetes']:['desc','caballo en descanso','caballos en descanso'];
  const porT=new Map();for(const g of q.grupos)for(const it of g.l){const id=it.c.id;if(!porT.has(id))porT.set(id,{c:it.c,lleg:g.lleg,cats:[],imp:0,desde:g.desde,hasta:g.hasta,dias:0,ult:''});const h=porT.get(id);h.cats.push(it.cat);h.imp+=it.imp;h.dias+=it.dias;h.ult=it.cat;if(g.desde<h.desde)h.desde=g.desde;if(g.hasta>h.hasta)h.hasta=g.hasta}
  const filasC=new Map();for(const h of porT.values()){const t=tipo(h.c,h.cats),k=h.lleg+'|'+t[0];if(!filasC.has(k))filasC.set(k,{lleg:h.lleg,t,n:0,imp:0,dias:h.dias,tars:new Set()});const F=filasC.get(k);F.n++;F.imp+=h.imp;F.dias=Math.max(F.dias,h.dias);F.tars.add(+tar[h.ult]||0)}
  const cobro=[...filasC.values()].sort((a,b)=>(a.lleg||'').localeCompare(b.lleg||'')||b.imp-a.imp).map(F=>({a:F.n+' '+(F.n===1?F.t[1]:F.t[2]),b:(F.tars.size===1&&[...F.tars][0]?pastPlata([...F.tars][0])+'/mes c/u · ':'')+F.dias+' días',bt:(F.tars.size===1&&[...F.tars][0]?pastPlata([...F.tars][0])+'/mes c/u · ':'')+F.dias+' días desde el '+pastDD(F.lleg>q.ini?F.lleg:q.ini),c:pastPlata(F.imp)}));
  // lo que se hizo: un renglón por día y trabajo ("30/11 · Desvase · 5 yeguas · incluido")
  const NOM={Herrada:'Herraje',Desvasada:'Desvase',Desparasitación:'Desparasitación',Vacuna:'Vacuna',Veterinario:'Veterinario',Anemia:'Anemia',Muelas:'Muelas'};
  const ap=(q.dueno.split(' ').pop()||'').toUpperCase(),corto=n=>String(n||'').replace(new RegExp(' \\('+ap+'\\)','i'),'').replace(new RegExp('\\s+(PENSIONAD[OA]S?|'+ap+')\\b','gi'),'').replace(/^CRÍA DE /i,'Cría de ');
  const conDet=e=>/Veterinario|Vacuna|Anemia/.test(e.tipo)&&e.detalle&&e.detalle!==e.tipo;
  const hechos=new Map();for(const [e,inc] of [...q.desv.map(e=>[e,1]),...q.aparte.map(e=>[e,0]),...(q.herr||[]).map(e=>[e,2])]){const ext=e.tipo==='Veterinario'&&(e.externo||/externo|de ellos/i.test(e.obs||'')),k=e.fecha+'|'+e.tipo+'|'+inc+'|'+(conDet(e)?e.detalle:'')+(ext?'|ext':'');if(!hechos.has(k))hechos.set(k,{f:e.fecha,t:ext?'Veterinario externo':NOM[e.tipo]||e.tipo,inc,det:conDet(e)?e.detalle:'',l:[]});hechos.get(k).l.push(byId(e.caballoId))}
  const trabajos=[...[...hechos.values()].map(h=>({f:h.f,a:h.t,b:h.l.length>3?(h.l.every(c=>c?.sexo==='Hembra')?plural(h.l.length,'yegua','yeguas'):plural(h.l.length,'caballo','caballos')):(x=>{const cr=x.length>1&&x.every(n=>/^Cría de /.test(n));if(cr)x=x.map(n=>n.slice(8));const j=x.length>1?x.slice(0,-1).join(', ')+' y '+x[x.length-1]:x[0]||'';return cr?'Crías de '+j:j})(h.l.map(c=>corto(c?.nombre)))+(h.det?' · '+h.det.charAt(0).toLowerCase()+h.det.slice(1):''),c:h.inc===2?'a tu cargo':h.inc?'incluido':'aparte'})),
    ...q.partos.map(e=>{const m=byId(e.caballoId);return {f:e.fecha,a:'Parto',b:corto(m?.nombre)+(/hembra/i.test(e.detalle||'')?' · hembra':/macho/i.test(e.detalle||'')?' · macho':''),c:'bien'}})].sort((a,b)=>a.f.localeCompare(b.f));
  return {cobro,trabajos,periodo:pastDD(q.ini)+' al '+fmt(q.fin)}}

const pastDatos=q=>q.foto||{R:pastResumen(q),F:pastFilas(q)};
const pastFoto=q=>JSON.parse(JSON.stringify({...pastDatos(q),ini:q.ini,total:q.total,caballos:q.caballos,crias:q.crias,fecha:hoy()}));
// al mandarla con el mes ya cerrado (o el último día) queda guardada tal cual se mandó
async function pastCongelar(q){if(!canWrite||q.foto||hoy()<q.fin)return;try{const foto=pastFoto(q);await guardarFactura(q.dueno,q.mes,{foto});if(PAST_Q===q)pantallaPastoreo(q.dueno,q.mes)}catch(e){console.error(e)}}
async function dibujarPastoreo(q){await cargarFuentesFicha();
  const SER='"Playfair Display", Georgia, serif',SAN='Inter, system-ui, sans-serif',M=60,V='#2f4a32',G='#777',CL='#f1f4ee',RH=64;
  const {R,F}=pastDatos(q);
  const me=document.createElement('canvas').getContext('2d');
  const corta=(t,font,w)=>{me.font=font;let s=t;while(me.measureText(s).width>w&&s.length>4)s=s.slice(0,-2);return s===t?s:s.replace(/\s*\S?$/,'')+'…'};
  const ap=(q.dueno.split(' ').pop()||'').toUpperCase(),nombre=n=>n.replace(new RegExp(' \\('+ap+'\\)','i'),'').replace(new RegExp('\\s+(PENSIONAD[OA]S?|'+ap+')\\b','gi'),'').replace(/^CRÍA DE /i,'Cría de ');
  const H0=120+150+170+(64+F.length*RH)+(64+(R.cobro.length+1)*RH+16)+(R.trabajos.length?64+R.trabajos.length*RH:0)+140+70;
  // siempre hoja A4: si hay muchos renglones, el dibujo se hace más ancho y todo entra en la misma hoja
  const A4=842/595,W=Math.max(1080,Math.ceil(H0/A4)),H=Math.round(W*A4),TW=W-2*M,Z=Math.min(2,Math.sqrt(16e6/(W*H)));
  const cv=document.createElement('canvas');cv.width=Math.round(W*Z);cv.height=Math.round(H*Z);const x=cv.getContext('2d');x.scale(Z,Z);
  x.fillStyle='#fff';x.fillRect(0,0,W,H);x.fillStyle='#0E0E0E';x.fillRect(0,0,W,120);await logoFicha(x,M);
  x.textBaseline='middle';x.fillStyle='#fff';x.font='600 30px '+SAN;x.letterSpacing='6px';x.fillText('DOÑA CECILIA',M+110,62);x.textAlign='right';x.font='500 22px '+SAN;x.letterSpacing='3px';x.fillText('PASTOREO',W-M,62);x.letterSpacing='0px';x.textAlign='left';x.textBaseline='alphabetic';
  x.fillStyle='#111';x.font='700 54px '+SER;x.fillText('Pastoreo '+pastMes(q),M,208);x.fillStyle=G;x.font='500 27px '+SAN;x.fillText('Período del '+R.periodo,M,252);
  let y=286;// Tomás, 15/12: sin "por mes" (desde enero es siempre el mismo y este mes confunde): el total grande y cuántos caballos
  const kp=[['TOTAL A PAGAR AL '+fmt(q.fin),pastPlata(q.total),true],['CABALLOS',String(q.caballos)+(q.crias?' + '+q.crias+' crías':'')]],kws=[(TW-16)*0.64,(TW-16)*0.36];
  kp.forEach(([a,b,fuerte],i)=>{const kw=kws[i],bx=M+(i?kws[0]+16:0);x.fillStyle=fuerte?V:CL;x.beginPath();x.roundRect(bx,y,kw,124,14);x.fill();x.fillStyle=fuerte?'#cfdccb':G;x.font='600 19px '+SAN;x.letterSpacing='2px';x.fillText(a,bx+22,y+40);x.letterSpacing='0px';
    x.fillStyle=fuerte?'#fff':'#111';let fs=38;x.font='700 38px '+SAN;while(x.measureText(b).width>kw-40&&fs>22){fs-=2;x.font=`700 ${fs}px ${SAN}`}x.fillText(b,bx+22,y+94)});
  y+=124+46;
  const titulo=(n,t)=>{x.fillStyle='#9aa894';x.font='700 28px '+SAN;x.fillText(n,M,y+20);x.fillStyle=V;x.fillText(t,M+34,y+20);y+=40;x.fillStyle=V;x.fillRect(M,y,TW,2);y+=2};
  const fila=(a,b,c,o={})=>{const yy=y+RH/2+10;x.fillStyle=o.gris?'#888':'#111';x.font=(o.gris?'400 ':'600 ')+'26px '+SAN;x.fillText(corta(a,x.font,o.wa||300),M+(o.ind?28:8),yy);
    x.fillStyle=o.gris?'#999':'#555';x.font='400 24px '+SAN;x.fillText(corta(b,x.font,o.wb||470),o.xb||M+330,yy);
    x.textAlign='right';x.fillStyle=o.gris?'#999':'#111';x.font=(o.gris?'400 ':'600 ')+'26px '+SAN;x.fillText(c,W-M-8,yy);x.textAlign='left';y+=RH;x.fillStyle='#E4E4E0';x.fillRect(M,y-1,TW,1)};
  const total=(a,c)=>{x.fillStyle=CL;x.fillRect(M,y,TW,RH);x.fillStyle='#111';x.font='700 27px '+SAN;x.fillText(a,M+14,y+RH/2+10);x.textAlign='right';x.fillText(c,W-M-14,y+RH/2+10);x.textAlign='left';y+=RH};
  titulo('1','Caballos');
  for(const f of F){const cria=!!f.cria;fila(nombre(f.a.replace('↳ ','')),cria?'al pie · incluida':f.b.replace(/ · \d+ × .*/,'').replace(', hembra','').replace(', macho','').replace('pare aprox. el','pare el'),'',{gris:cria,ind:cria,wa:cria?280:300,wb:600})}
  y+=46;
  titulo('2','Cobro');for(const f of R.cobro)fila(f.a,f.b,f.c,{wa:300,xb:M+320,wb:450});total('Total a pagar',pastPlata(q.total));y+=16;
  if(R.trabajos.length){y+=30;titulo('3','En el período');for(const t of R.trabajos)fila(pastDD(t.f)+' · '+t.a,t.b,'',{wa:390,xb:M+410,wb:TW-410})}
  x.fillStyle=G;x.font='400 22px '+SAN;x.fillText('Incluye pastoreo, desvase de las madres, curaciones y medicamentos básicos.',M,H-70-62);x.fillText('Tratamientos veterinarios, aparte.',M,H-70-30);
  x.fillStyle='#0E0E0E';x.fillRect(0,H-70,W,70);x.fillStyle='#fff';x.font='500 22px '+SAN;x.textBaseline='middle';x.fillText('Doña Cecilia · emitido el '+fmt(q.foto?.fecha||hoy()),M,H-35);
  const jpg=await new Promise((ok,no)=>cv.toBlob(b=>b?ok(b):no(new Error('toBlob')),'image/jpeg',.92));
  return pdfDeImagen(await jpg.arrayBuffer(),cv.width,cv.height,'Pastoreo '+pastMes(q))}
const pastMes=q=>PAST_MESES[+q.fin.slice(5,7)-1]+' '+q.fin.slice(0,4);
// PDF de una hoja A4 con la imagen adentro (sin librerías)
function pdfDeImagen(jpg,w,h,titulo){const enc=new TextEncoder(),partes=[],pos=[];let n=0;
  const pon=d=>{const b=typeof d==='string'?enc.encode(d):new Uint8Array(d);partes.push(b);n+=b.length},obj=(i,...ds)=>{pos[i]=n;pon(i+' 0 obj\n');ds.forEach(pon);pon('\nendobj\n')};
  const dib='q 595 0 0 842 0 0 cm /I Do Q',hex=[...titulo].map(c=>c.charCodeAt(0).toString(16).padStart(4,'0')).join('');
  pon('%PDF-1.4\n');obj(1,'<</Type/Catalog/Pages 2 0 R>>');obj(2,'<</Type/Pages/Kids[3 0 R]/Count 1>>');
  obj(3,'<</Type/Page/Parent 2 0 R/MediaBox[0 0 595 842]/Resources<</XObject<</I 5 0 R>>>>/Contents 4 0 R>>');
  obj(4,`<</Length ${dib.length}>>\nstream\n${dib}\nendstream`);
  obj(5,`<</Type/XObject/Subtype/Image/Width ${w}/Height ${h}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ${jpg.byteLength}>>\nstream\n`,jpg,'\nendstream');
  obj(6,`<</Title<FEFF${hex}>>>`);const xr=n;
  pon('xref\n0 7\n0000000000 65535 f \n'+[1,2,3,4,5,6].map(i=>String(pos[i]).padStart(10,'0')+' 00000 n \n').join('')+`trailer\n<</Size 7/Root 1 0 R/Info 6 0 R>>\nstartxref\n${xr}\n%%EOF`);
  return new Blob(partes,{type:'application/pdf'})}

function textoPastoreo(q){const {R,F}=pastDatos(q),o=[`*Pastoreo ${pastMes(q)}*`,`Período del ${R.periodo}`,'',`*A pagar al ${pastDD(q.fin)}: ${pastPlata(q.total)}*`,'','*Caballos*'];
  for(const f of F)o.push(f.cria?`   ↳ ${f.a.replace('↳ ','')} — al pie, incluida`:`• ${f.a} — ${f.b.replace(/ · \d+ × .*/,'')}`);
  o.push('','*Cobro*');for(const f of R.cobro)o.push(`• ${f.a} (${f.bt||f.b}): ${f.c}`);o.push(`*Total a pagar: ${pastPlata(q.total)}*`);
  if(R.trabajos.length){o.push('','*En el período*');for(const t of R.trabajos)o.push(`• ${pastDD(t.f)} · ${t.a} · ${t.b}`)}
  o.push('','_Incluye pastoreo, desvase de las madres, curaciones y medicamentos básicos. Tratamientos veterinarios, aparte._');return o.join('\n')}

/* ---- Tarifas (una sola vez; se pueden cambiar cuando haga falta) ---- */
let PAST_TMES='';
function pantallaTarifas(mes){PAST_TMES=mes||hoy().slice(0,7);const c=pastCfg(),t=pastRige(PAST_TMES).tarifas||{},ch=c.cobradoHasta||{},du=[...pastDuenos().keys()];
  pantalla('Tarifas de pastoreo',`<p class="small muted">Precio por mes y por animal. La cría al pie va incluida en el de la madre. <b>Valen desde ${PAST_MESES[+PAST_TMES.slice(5)-1]} ${PAST_TMES.slice(0,4)}</b>: los meses anteriores no cambian.</p>
   <div class="form">${PAST_CATS.map(([k,v])=>`<label class="full">${v}<input id="pt-${k}" type="text" inputmode="decimal" autocomplete="off" placeholder="ej: 112,50" value="${(v=>v!=null?String(v).replace('.',','):'')(t[k]??(k==='polo'||k==='descanso'?t.vacia:null))}"></label>`).join('')}
   <label>Moneda<input id="pt-mon" value="${esc(c.moneda||'U$S')}"></label>
   <label class="full">Incluye<textarea id="pt-inc">${esc(c.incluye||PAST_INCLUYE)}</textarea></label>
   <label class="full">Aparte (se cobra al costo)<textarea id="pt-apa">${esc(c.aparte||PAST_APARTE)}</textarea></label>
   ${du.map((d,i)=>`<label class="full">Cobrado antes de tener facturas, hasta · ${esc(d)}<input id="pt-ch-${i}" type="date" value="${ch[d]||''}"></label>`).join('')}</div>
   <p class="note">Normalmente va vacío: la primera factura arranca cuando llegó cada caballo, y cada mes se marca como cobrado en su factura.</p>
   <div class="row" style="justify-content:flex-end"><button class="btn" data-act="close">Cancelar</button><button class="btn pri" data-act="pastGuardar">Guardar</button></div>`)}
async function guardarPastoreo(p,msg){await db.doc('config/app').set({...S.config,pastoreo:{...pastCfg(),...p}});S.config.pastoreo={...pastCfg(),...p};if(msg)toast(msg)}

EXTRA_ACTS.pastoreo=d=>{if(!pastTar()){pantallaTarifas();return}pantallaPastoreo(d.dueno,d.mes||undefined)};
EXTRA_ACTS.pastTarifas=()=>pantallaTarifas(document.querySelector('[data-act=pastCobrado],[data-act=pastNoCobrado],[data-act=pastBajar]')?PAST_Q?.mes:undefined);
EXTRA_ACTS.pastGuardar=async()=>{const t={};for(const [k] of PAST_CATS){const v=pastNum(document.getElementById('pt-'+k).value);if(!(v>0)){toast('Falta la tarifa de “'+PAST_TXT[k]+'”');return}t[k]=v}
  const ch={...(pastCfg().cobradoHasta||{})};[...pastDuenos().keys()].forEach((d,i)=>{const v=document.getElementById('pt-ch-'+i)?.value||'';if(v)ch[d]=v;else delete ch[d]});
  try{await guardarPastoreo({...pastDesde(PAST_TMES,()=>({tarifas:t})),moneda:document.getElementById('pt-mon').value.trim()||'U$S',incluye:document.getElementById('pt-inc').value.trim(),aparte:document.getElementById('pt-apa').value.trim(),cobradoHasta:ch},'Tarifas guardadas')}catch(e){console.error(e);toast('No se pudo guardar.');return}
  const d=[...pastDuenos().entries()].find(([,l])=>l.some(c=>c.estado==='Activo'));if(d)pantallaPastoreo(d[0],PAST_TMES);else navAtras()};
EXTRA_ACTS.pastCobrado=async()=>{const q=PAST_Q;if(!q)return;if(!confirm(`¿Marcar ${pastMes(q)} como cobrada (${pastPlata(q.total)})? La factura queda guardada como está ahora.`))return;
  try{await guardarFactura(q.dueno,q.mes,{cobrada:hoy(),foto:q.foto||pastFoto(q)});toast('Listo: '+pastMes(q)+' cobrada')}catch(e){console.error(e);toast('No se pudo guardar.');return}pantallaPastoreo(q.dueno,q.mes)};
EXTRA_ACTS.pastNoCobrado=async()=>{const q=PAST_Q;if(!q||!confirm(`¿Desmarcar ${pastMes(q)}? Vuelve a figurar como "falta cobrar". Si se anotó el ingreso en Plata, borralo de ahí.`))return;
  try{await guardarFactura(q.dueno,q.mes,{cobrada:null})}catch(e){console.error(e);toast('No se pudo guardar.');return}pantallaPastoreo(q.dueno,q.mes)};
EXTRA_ACTS.pastRehacer=async()=>{const q=PAST_Q;if(!q||!confirm(`¿Volver a calcular ${pastMes(q)} con los datos de ahora? Puede quedar distinta de la que ya mandaste.`))return;
  try{await guardarFactura(q.dueno,q.mes,{foto:null})}catch(e){console.error(e);toast('No se pudo guardar.');return}pantallaPastoreo(q.dueno,q.mes)};
document.addEventListener('change',async e=>{const id=e.target?.dataset?.pastfijo;if(!id||!PAST_Q)return;const v=e.target.value,con=x=>{const f={...(x.fijo||{})};if(v)f[id]=v;else delete f[id];return {fijo:f}};
  try{await guardarPastoreo(pastDesde(PAST_Q.mes,con),'Categoría guardada')}catch(err){console.error(err);toast('No se pudo guardar.');return}pantallaPastoreo(PAST_Q.dueno,PAST_Q.mes)});
let PAST_IMG=null;
const pastArchivo=async()=>{const b=await dibujarPastoreo(PAST_Q);PAST_IMG=new File([b],nomArch('Pastoreo '+pastMes(PAST_Q))+'.pdf',{type:'application/pdf'});return PAST_IMG};
EXTRA_ACTS.pastImg=async()=>{const q=PAST_Q;if(!q)return;toast('Armando el PDF…');try{const f=await pastArchivo();await navigator.share({files:[f]});await pastCongelar(q)}catch(e){if(e?.name!=='AbortError'){console.error(e);toast('No se pudo compartir. Probá “Descargar PDF”.')}}};
EXTRA_ACTS.pastBajar=async()=>{const q=PAST_Q;if(!q)return;let f;try{f=await pastArchivo()}catch(e){console.error(e);toast('No se pudo armar el PDF.');return}
  if(downloads){try{await downloads.save({filename:f.name,data:f});toast('PDF listo');await pastCongelar(q)}catch(e){if(e?.code!=='declined')toast('No se pudo descargar.')}return}
  const a=document.createElement('a');a.href=URL.createObjectURL(f);a.download=f.name;document.body.appendChild(a);a.click();a.remove();await pastCongelar(q)};
EXTRA_ACTS.pastTexto=async()=>{if(!PAST_Q)return;const txt=textoPastoreo(PAST_Q);
  if(navigator.share){try{await navigator.share({text:txt});return}catch(e){if(e?.name==='AbortError')return}}
  pantalla('Texto · Pastoreo',`<textarea id="comp-t" readonly style="width:100%;min-height:50vh;font:15px/1.45 system-ui,sans-serif;padding:10px;border-radius:10px;border:1px solid var(--line)">${esc(txt)}</textarea>
    <div class="row" style="margin-top:10px"><a class="btn pri" href="https://wa.me/?text=${encodeURIComponent(txt)}" target="_blank" rel="noopener">Abrir WhatsApp</a><button class="btn" data-act="compCopiar">Copiar</button></div>`)};
