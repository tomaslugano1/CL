/* ---------- Plata: gastos, ingresos y cuentas (Tomás, 15/12/2026) ----------
   La ven SOLO Tomás, Francisco y Juan: la base no le manda estos datos a nadie más (supabase/plata.sql).
   Además la app pregunta a la base si este usuario puede (puede_plata); si no puede, o si plata.sql no está instalado, no aparece nada.
   Cada movimiento es un registro en la colección "plata":
   {tipo:'gasto'|'ingreso', fecha, rubro, detalle, monto, moneda:'$'|'U$S', cotiz, estado:'hecho'|'pendiente', cuenta, nota}
   Las ventas en dólares se pasan a pesos con la cotización del día que se cobra cada cuota (Tomás). Mientras no se cobran, con la cotización de referencia. */
S.plata=S.plata||[];
const PLATA={ok:false,tab:'resumen',anio:null,mes:null,ver:null};
const PLATA_GASTOS=['Sueldos','Alquileres','Servicios','Impuestos','Veterinaria','Herrero','Campo','Parque','Otros gastos'];
const PLATA_INGRESOS=['Ventas','Pastoreo','Otros ingresos'];
const PLATA_MESES=['Ene','Feb','Mar','Abr','May','Jun','Jul','Ago','Sep','Oct','Nov','Dic'];
const PLATA_MESES_L=['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];

// ¿este usuario puede? Lo contesta la base; sin respuesta, no se muestra nada.
(async()=>{for(let i=0;i<80&&!db;i++)await new Promise(r=>setTimeout(r,250));
  try{if(typeof DC_PUEDE_PLATA!=='function')return;PLATA.ok=(await DC_PUEDE_PLATA())===true}catch(e){PLATA.ok=false}
  if(!PLATA.ok)return;
  db.collection('plata').onSnapshot(s=>{S.plata=s.docs.map(d=>({id:d.id,...d.data()}));schedule();if(document.querySelector('#modal [data-act=platTab]'))pantallaPlata()},e=>console.error(e));schedule()})();

const platCfg=()=>S.plata.find(x=>x.id==='cfg')||{};
const platCotiz=()=>+platCfg().cotiz||1525;
const platMovs=()=>S.plata.filter(x=>x.tipo==='gasto'||x.tipo==='ingreso');
const platPesos=m=>m.moneda==='U$S'?(+m.monto||0)*(+m.cotiz||platCotiz()):(+m.monto||0);
const platNum=v=>{let s=String(v??'').trim().replace(/[^\d.,-]/g,'');if(!s)return NaN;if(s.includes(','))s=s.replace(/\./g,'').replace(',','.');else if(/\.\d{3}(\.|$)/.test(s))s=s.replace(/\./g,'');return +s};
const platM=(n,mon)=>{const neg=n<0,a=Math.abs(n);const t=mon==='U$S'?a.toLocaleString('es-AR',{maximumFractionDigits:2}):Math.round(a).toLocaleString('es-AR');return (neg?'−':'')+(mon==='U$S'?'U$S ':'$ ')+t};
// corto para los cuadros: $ 22,9 M · $ 850 mil
const platC=n=>{const neg=n<0,a=Math.abs(n),s=neg?'−':'';return a>=1e6?s+'$ '+(a/1e6).toLocaleString('es-AR',{maximumFractionDigits:1})+' M':a>=1e3?s+'$ '+Math.round(a/1e3).toLocaleString('es-AR')+' mil':s+'$ '+Math.round(a)};
const platRubro=m=>m.rubro||(m.tipo==='gasto'?'Otros gastos':'Otros ingresos');

function platAnios(){const s=new Set(platMovs().map(m=>+String(m.fecha||'').slice(0,4)).filter(Boolean));s.add(+hoy().slice(0,4));return [...s].sort()}
function platCuenta(anio){const meses=Array.from({length:12},()=>({in:0,out:0,inP:0,outP:0}));const rub={};let n=0;
  for(const m of platMovs()){if(+String(m.fecha).slice(0,4)!==anio)continue;const k=+m.fecha.slice(5,7)-1,p=platPesos(m),pend=m.estado==='pendiente';n++;
    if(m.tipo==='ingreso'){if(pend)meses[k].inP+=p;else meses[k].in+=p}else{if(pend)meses[k].outP+=p;else meses[k].out+=p;rub[platRubro(m)]=(rub[platRubro(m)]||0)+p}}
  const sum=f=>meses.reduce((a,x)=>a+f(x),0);
  return {meses,rub,n,in:sum(x=>x.in),out:sum(x=>x.out),inP:sum(x=>x.inP),outP:sum(x=>x.outP)}}

/* ---- el botón en el Inicio (solo a quien puede) ---- */
function chipPlata(){return PLATA.ok?'<button class="chip" data-act="plata">Plata</button>':''}

const PLATA_CSS=`<style>.plk{display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px;margin:8px 0 14px}.plk div{background:var(--surface);border:1px solid var(--line);border-radius:12px;padding:10px}.plk span{display:block;font-size:11px;letter-spacing:.05em;text-transform:uppercase;color:var(--muted)}.plk b{font-size:17px}
.plbar{display:flex;align-items:flex-end;gap:4px;height:120px;margin:6px 0 2px}.plbar>div{flex:1;display:flex;gap:1px;align-items:flex-end;height:100%;cursor:pointer;border-radius:4px}.plbar>div.on{background:var(--none-bg)}.plbar i{flex:1;border-radius:3px 3px 0 0;min-height:1px}.plbar .g{background:var(--bad)}.plbar .v{background:var(--ok)}.plbar .p{opacity:.35}
.plm{display:flex;gap:4px;font-size:10px;color:var(--muted)}.plm span{flex:1;text-align:center}
.plr{display:flex;align-items:center;gap:8px;padding:7px 0;border-bottom:1px solid var(--line)}.plr .grow{flex:1;min-width:0}.plr .sub{font-size:12px;color:var(--muted)}.plr .r{text-align:right;white-space:nowrap;font-weight:600}
.plv{color:var(--ok)}.plg{color:var(--bad)}.pltag{font-size:11px;border-radius:8px;padding:1px 6px;background:var(--warn-bg);color:var(--warn);margin-left:4px;white-space:nowrap}
.plrb{height:8px;border-radius:4px;background:var(--bad);opacity:.7;margin-top:3px}.plh{margin:16px 0 4px;font-size:13px;letter-spacing:.06em;text-transform:uppercase;color:var(--muted)}</style>`;

function pantallaPlata(){if(!PLATA.ok){toast('No tenés acceso a esta parte.');return}
  const an=platAnios();if(!PLATA.anio)PLATA.anio=+hoy().slice(0,4);
  const tabs=[['resumen','Resumen'],['movs','Movimientos'],['cuentas','Cuentas']].map(([k,t])=>`<button class="chip ${PLATA.tab===k?'on':''}" data-act="platTab" data-k="${k}">${t}</button>`).join('');
  const anios=an.length>1?an.map(a=>`<button class="chip ${PLATA.anio===a?'on':''}" data-act="platAnio" data-k="${a}">${a}</button>`).join(''):'';
  const cuerpo=PLATA.tab==='movs'?platMovsHtml():PLATA.tab==='cuentas'?platCuentasHtml():platResumenHtml();
  pantalla('Plata',`${PLATA_CSS}<div class="row" style="flex-wrap:wrap;gap:6px">${tabs}</div>${anios?`<div class="row" style="flex-wrap:wrap;gap:6px;margin-top:6px">${anios}</div>`:''}
   ${canWrite?`<div class="row" style="margin-top:10px"><button class="btn sm" data-act="platNuevo" data-k="gasto">− Gasto</button><button class="btn sm" data-act="platNuevo" data-k="ingreso">+ Ingreso</button></div>`:''}${cuerpo}
   <p class="note" style="margin-top:14px">Solo la ven Tomás, Francisco y Juan. Los dólares se pasan a pesos con la cotización del día que se cobra; lo que falta cobrar, a ${platM(platCotiz())} (referencia).</p>`)}

function platResumenHtml(){const a=PLATA.anio,q=platCuenta(a);if(!q.n)return `<div class="empty">Todavía no hay movimientos de ${a}.</div>`;
  const esteAnio=a===+hoy().slice(0,4);if(PLATA.mes==null||PLATA.mes>11)PLATA.mes=esteAnio?+hoy().slice(5,7)-1:11;const mm=q.meses[PLATA.mes];
  const mx=Math.max(1,...q.meses.map(x=>Math.max(x.in+x.inP,x.out+x.outP)));const h=v=>Math.round(v/mx*100)+'%';
  const barras=q.meses.map((x,i)=>`<div class="${i===PLATA.mes?'on':''}" data-act="platMes" data-k="${i}" title="${PLATA_MESES_L[i]}"><i class="v" style="height:${h(x.in)}"></i>${x.inP?`<i class="v p" style="height:${h(x.inP)}"></i>`:''}<i class="g" style="height:${h(x.out)}"></i>${x.outP?`<i class="g p" style="height:${h(x.outP)}"></i>`:''}</div>`).join('');
  const resM=mm.in-mm.out,res=q.in-q.out,resP=res+q.inP-q.outP;
  const rub=Object.entries(q.rub).sort((x,y)=>y[1]-x[1]),tot=rub.reduce((s,[,v])=>s+v,0)||1;
  const prop=activos().filter(c=>c.categoria!=='Pensionadas').length;const mesesCon=q.meses.filter(x=>x.out+x.outP>0).length||1;
  const porCab=prop?(q.out+q.outP)/mesesCon/prop:0;
  const pendM=platMovs().filter(m=>m.estado==='pendiente'&&String(m.fecha).slice(0,7)===a+'-'+String(PLATA.mes+1).padStart(2,'0'));
  return `<h3 class="plh">${PLATA_MESES_L[PLATA.mes]} ${a}</h3>
   <div class="plk"><div><span>Entró</span><b class="plv">${platC(mm.in)}</b></div><div><span>Salió</span><b class="plg">${platC(mm.out)}</b></div><div><span>Resultado</span><b class="${resM<0?'plg':'plv'}">${platC(resM)}</b></div></div>
   ${pendM.length?`<p class="small muted">Falta confirmar en ${PLATA_MESES_L[PLATA.mes]}: ${pendM.map(m=>esc(m.detalle||platRubro(m))+' '+platC(platPesos(m))).join(' · ')}</p>`:''}
   <div class="plbar">${barras}</div><div class="plm">${PLATA_MESES.map(m=>`<span>${m}</span>`).join('')}</div>
   <p class="small muted" style="margin-top:4px"><span class="plv">■</span> entró · <span class="plg">■</span> salió · más claro: lo que falta confirmar o cobrar. Tocá un mes para verlo.</p>
   <h3 class="plh">Año ${a}</h3>
   <div class="plk"><div><span>Entró</span><b class="plv">${platC(q.in)}</b></div><div><span>Salió</span><b class="plg">${platC(q.out)}</b></div><div><span>Resultado</span><b class="${res<0?'plg':'plv'}">${platC(res)}</b></div></div>
   ${q.inP||q.outP?`<p class="small muted">Con lo que falta (${q.inP?'a cobrar '+platC(q.inP):''}${q.inP&&q.outP?', ':''}${q.outP?'a pagar '+platC(q.outP):''}), el año cerraría en <b class="${resP<0?'plg':'plv'}">${platC(resP)}</b>.</p>`:''}
   <h3 class="plh">En qué se gasta</h3>
   ${rub.map(([r,v])=>`<div class="plr" data-act="platRubro" data-k="${esc(r)}" style="cursor:pointer"><div class="grow">${esc(r)} <span class="sub">${v/tot<.01?'menos de 1':Math.round(v/tot*100)}%</span><div class="plrb" style="width:${Math.max(2,v/rub[0][1]*100)}%"></div></div><div class="r">${platC(v)}</div></div>`).join('')}
   ${prop?`<h3 class="plh">Cuánto cuesta un caballo</h3><p>Con ${prop} caballos propios, cada uno cuesta unos <b>${platM(porCab)}</b> por mes (${platM(porCab/platCotiz(),'U$S')}). Para comparar: el pastoreo se cobra ${typeof pastTar==='function'&&pastTar()?pastPlata(+pastTar().vacia):'aparte'} por mes.</p>`:''}`}

function platFila(m){const p=platPesos(m),ing=m.tipo==='ingreso';
  return `<div class="plr" ${canWrite?`data-act="platEditar" data-k="${m.id}" style="cursor:pointer"`:''}><div class="grow"><div>${esc(m.detalle||platRubro(m))}${m.estado==='pendiente'?`<span class="pltag">${ing?'a cobrar':'a confirmar'}</span>`:''}</div>
   <div class="sub">${fmt(m.fecha)} · ${esc(platRubro(m))}${m.cuenta?' · '+esc(m.cuenta):''}${m.moneda==='U$S'?' · '+platM(+m.monto,'U$S')+(m.cotiz?' a '+platM(+m.cotiz):''):''}${m.archivo?' · 📎':''}</div></div>
   <div class="r ${ing?'plv':'plg'}">${ing?'+':'−'} ${platM(p).replace('−','')}</div></div>`}
function platMovsHtml(){const a=PLATA.anio;let l=platMovs().filter(m=>+String(m.fecha).slice(0,4)===a);if(PLATA.ver)l=l.filter(m=>platRubro(m)===PLATA.ver);
  if(!l.length)return `<div class="empty">No hay movimientos${PLATA.ver?' de '+esc(PLATA.ver):''} en ${a}.</div>`;
  l.sort((x,y)=>(y.fecha||'').localeCompare(x.fecha||'')||(x.tipo==='ingreso'?-1:1));
  const g=new Map();for(const m of l){const k=m.fecha.slice(0,7);if(!g.has(k))g.set(k,[]);g.get(k).push(m)}
  return (PLATA.ver?`<p class="small" style="margin-top:8px">Solo ${esc(PLATA.ver)} · <span class="a" data-act="platRubro" data-k="">ver todo</span></p>`:'')+[...g.entries()].map(([k,ms])=>{const e=ms.filter(m=>m.tipo==='ingreso').reduce((s,m)=>s+platPesos(m),0),s=ms.filter(m=>m.tipo==='gasto').reduce((s,m)=>s+platPesos(m),0);
    return `<h3 class="plh">${PLATA_MESES_L[+k.slice(5)-1]} ${k.slice(0,4)} <span style="text-transform:none;letter-spacing:0">· entró ${platC(e)} · salió ${platC(s)}</span></h3>${ms.map(platFila).join('')}`}).join('')}

function platCuentasHtml(){const g=new Map();for(const m of platMovs()){if(!m.cuenta)continue;if(!g.has(m.cuenta))g.set(m.cuenta,[]);g.get(m.cuenta).push(m)}
  // el herrero: lo que está cargado en la app con precio en el mes (herradas y desvases), para controlar contra lo que se le paga
  const mes=hoy().slice(0,7),her=S.eventos.filter(e=>!e.anulado&&(e.fecha||'').startsWith(mes)&&+e.precio>0&&/Herrad|Desvas/i.test(e.tipo||'')),herT=her.reduce((s,e)=>s+(+e.precio),0);
  const tarj=[...g.entries()].sort((x,y)=>x[0].localeCompare(y[0])).map(([c,ms])=>{ms.sort((x,y)=>(x.fecha||'').localeCompare(y.fecha||''));
    const pend=ms.filter(m=>m.estado==='pendiente'),hech=ms.filter(m=>m.estado!=='pendiente'),usd=ms.every(m=>m.moneda==='U$S');
    const sum=l=>usd?platM(l.reduce((s,m)=>s+(+m.monto||0),0),'U$S'):platM(l.reduce((s,m)=>s+platPesos(m),0));
    return `<div class="panel" style="margin-top:10px"><h3>${esc(c)} ${pend.length?`<span class="pltag">${pend.length} pendiente${pend.length>1?'s':''}</span>`:'<span class="pltag" style="background:var(--ok-bg);color:var(--ok)">al día</span>'}</h3>
     <p class="small muted">${hech.length?(ms[0].tipo==='ingreso'?'Cobrado ':'Pagado ')+sum(hech):''}${pend.length?' · falta '+sum(pend):''}</p>${ms.map(platFila).join('')}</div>`}).join('');
  return `${her.length?`<div class="panel" style="margin-top:10px"><h3>Herrero · lo cargado en la app en ${PLATA_MESES_L[+mes.slice(5)-1]}</h3><p>${plural(her.length,'trabajo','trabajos')} con precio: <b>${platM(herT)}</b></p><p class="small muted">Sale de las herradas y desvases cargados con precio. Sirve para controlar contra lo que se le paga.</p></div>`:''}
   ${tarj||'<div class="empty">Las cuentas aparecen cuando un movimiento tiene “con quién” (ej. el herrero, un comprador, un pensionado).</div>'}`}

/* ---- cargar o cambiar un movimiento ---- */
function platForm(m){const nuevo=!m.id,ing=m.tipo==='ingreso',rub=ing?PLATA_INGRESOS:PLATA_GASTOS,cuentas=[...new Set(platMovs().map(x=>x.cuenta).filter(Boolean))];
  pantalla(nuevo?(ing?'Nuevo ingreso':'Nuevo gasto'):'Cambiar movimiento',`<div class="form">
   <label>Tipo<select id="pl-tipo"><option value="gasto" ${!ing?'selected':''}>Gasto</option><option value="ingreso" ${ing?'selected':''}>Ingreso</option></select></label>
   <label>Fecha<input id="pl-fecha" type="date" value="${m.fecha||hoy()}"></label>
   <label class="full">Qué es<input id="pl-det" value="${esc(m.detalle||'')}" placeholder="${ing?'ej: Venta Wanda':'ej: Factura Brumatti'}"></label>
   <label>Rubro<select id="pl-rub">${[...new Set([...rub,...(m.rubro&&!rub.includes(m.rubro)?[m.rubro]:[])])].map(r=>`<option ${platRubro(m)===r?'selected':''}>${r}</option>`).join('')}</select></label>
   <label>Moneda<select id="pl-mon"><option value="$" ${m.moneda!=='U$S'?'selected':''}>$</option><option value="U$S" ${m.moneda==='U$S'?'selected':''}>U$S</option></select></label>
   <label>Monto<input id="pl-monto" type="text" inputmode="decimal" autocomplete="off" value="${m.monto!=null?String(m.monto).replace('.',','):''}" placeholder="ej: 615.500"></label>
   <label>Cotización (si es en U$S)<input id="pl-cot" type="text" inputmode="decimal" autocomplete="off" value="${m.cotiz?String(m.cotiz).replace('.',','):''}" placeholder="la del día que se cobra"></label>
   <label>Estado<select id="pl-est"><option value="hecho" ${m.estado!=='pendiente'?'selected':''}>${ing?'Cobrado':'Pagado'}</option><option value="pendiente" ${m.estado==='pendiente'?'selected':''}>${ing?'A cobrar':'A confirmar / a pagar'}</option></select></label>
   <label>Con quién (opcional)<input id="pl-cta" list="pl-ctas" value="${esc(m.cuenta||'')}" placeholder="ej: Martín (herrero)"><datalist id="pl-ctas">${cuentas.map(c=>`<option value="${esc(c)}">`).join('')}</datalist></label>
   <label class="full">Nota<textarea id="pl-nota">${esc(m.nota||'')}</textarea></label></div>
   <div class="row" style="justify-content:space-between;margin-top:10px">${nuevo?'<span></span>':`<button class="btn danger" data-act="platBorrar" data-k="${m.id}">Borrar</button>`}<span class="row"><button class="btn" data-act="plata">Cancelar</button><button class="btn pri" data-act="platGuardar" data-k="${m.id||''}">Guardar</button></span></div>`)}

if(window.EXTRA_ACTS){
  EXTRA_ACTS.plata=()=>pantallaPlata();
  EXTRA_ACTS.platTab=d=>{PLATA.tab=d.k;PLATA.ver=null;pantallaPlata()};
  EXTRA_ACTS.platAnio=d=>{PLATA.anio=+d.k;PLATA.mes=null;pantallaPlata()};
  EXTRA_ACTS.platMes=d=>{PLATA.mes=+d.k;pantallaPlata()};
  EXTRA_ACTS.platRubro=d=>{PLATA.ver=d.k||null;PLATA.tab='movs';pantallaPlata()};
  EXTRA_ACTS.platNuevo=d=>platForm({tipo:d.k,estado:'hecho'});
  EXTRA_ACTS.platEditar=d=>{const m=S.plata.find(x=>x.id===d.k);if(m)platForm(m)};
  EXTRA_ACTS.platGuardar=async d=>{const v=id=>document.getElementById(id).value.trim();
    const monto=platNum(v('pl-monto')),cot=platNum(v('pl-cot')),mon=v('pl-mon');if(!(monto>0)){toast('Falta el monto');return}
    const m={tipo:v('pl-tipo'),fecha:v('pl-fecha')||hoy(),detalle:v('pl-det'),rubro:v('pl-rub'),moneda:mon,monto,cotiz:mon==='U$S'&&cot>0?cot:null,estado:v('pl-est'),cuenta:v('pl-cta'),nota:v('pl-nota'),por:uid||''};
    if(m.tipo==='gasto'&&PLATA_INGRESOS.includes(m.rubro))m.rubro='Otros gastos';if(m.tipo==='ingreso'&&PLATA_GASTOS.includes(m.rubro))m.rubro='Otros ingresos';
    try{if(d.k)await db.collection('plata').doc(d.k).update(m);else await db.collection('plata').doc(slugId('p')).set(m);toast('Guardado')}catch(e){console.error(e);toast('No se pudo guardar.');return}
    PLATA.anio=+m.fecha.slice(0,4);PLATA.tab='movs';pantallaPlata()};
  EXTRA_ACTS.platBorrar=async d=>{const m=S.plata.find(x=>x.id===d.k);if(!m||!confirm('¿Borrar “'+(m.detalle||platRubro(m))+'”?'))return;
    try{await db.collection('plata').doc(d.k).delete();toast('Borrado')}catch(e){console.error(e);toast('No se pudo borrar.');return}pantallaPlata()};
  // cuando se marca cobrado el pastoreo, se anota el ingreso (en U$S; la cotización se completa cuando se sabe)
  const pastCobradoOrig=EXTRA_ACTS.pastCobrado;
  if(pastCobradoOrig)EXTRA_ACTS.pastCobrado=async(d,t)=>{const q=typeof PAST_Q!=='undefined'?PAST_Q:null;const antes=q&&(pastCfg().cobradoHasta||{})[q.dueno];await pastCobradoOrig(d,t);
    if(!PLATA.ok||!q||(pastCfg().cobradoHasta||{})[q.dueno]===antes)return;
    const id='p-past-'+norm(q.dueno).replace(/\W+/g,'-')+'-'+q.fin;if(S.plata.some(x=>x.id===id))return;
    try{await db.collection('plata').doc(id).set({tipo:'ingreso',fecha:hoy(),rubro:'Pastoreo',detalle:'Pastoreo hasta el '+fmt(q.fin),moneda:(pastCfg().moneda||'U$S')==='U$S'?'U$S':'$',monto:Math.round(q.total*100)/100,cotiz:null,estado:'hecho',cuenta:q.dueno,nota:'Completar la cotización del día que se cobró.',por:uid||''});toast('Anotado también en Plata')}catch(e){console.error(e)}};
}
