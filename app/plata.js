/* ---------- Plata: gastos, ingresos y cuentas (Tomás, 15/12/2026) ----------
   La ven SOLO Tomás, Francisco y Juan: la base no le manda estos datos a nadie más (supabase/plata.sql).
   Además la app pregunta a la base si este usuario puede (puede_plata); si no puede, o si plata.sql no está instalado, no aparece nada.
   Cada movimiento es un registro en la colección "plata":
   {tipo:'gasto'|'ingreso', fecha, rubro, detalle, monto, moneda:'$'|'U$S', cotiz, estado:'hecho'|'pendiente', cuenta, nota}
   Las ventas en dólares se pasan a pesos con la cotización del día que se cobra cada cuota (Tomás). Mientras no se cobran, con la cotización de referencia.
   Diseño (17/12): igual a las fotos que aprobó Tomás — cuadro verde en el Inicio, Resumen con gráficos, Lo que viene y Cuentas. */
S.plata=S.plata||[];
const PLATA={ok:false,tab:'resumen',anio:null,mes:null,ver:null};
const PLATA_GASTOS=['Sueldos','Alquileres','Servicios','Impuestos','Veterinaria','Herrero','Doma','Campo','Parque','Otros gastos'];
const PLATA_INGRESOS=['Ventas','Pastoreo','Otros ingresos'];
const PLATA_MESES=['Ene','Feb','Mar','Abr','May','Jun','Jul','Ago','Sep','Oct','Nov','Dic'];
const PLATA_MESES_L=['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
const PLATA_DIAS=['dom','lun','mar','mié','jue','vie','sáb'];
// cada rubro con su dibujito y su color (los de la foto)
const PLATA_EMO={Sueldos:'👷',Campo:'🌾',Parque:'🌳',Veterinaria:'💉',Servicios:'💡',Alquileres:'🏠',Herrero:'🔨',Doma:'🏇',Impuestos:'🧾','Otros gastos':'📦',Ventas:'🐴',Pastoreo:'🌾','Otros ingresos':'💵'};
const PLATA_COL={Sueldos:'#2f4a32',Campo:'#6f9a6a',Parque:'#9cbf8f',Veterinaria:'#c9a227',Servicios:'#d9b96a',Alquileres:'#a8322a',Herrero:'#d27d6f',Doma:'#8a6d4c',Impuestos:'#bbbbbb','Otros gastos':'#999999'};
const PLATA_FIJOS=['Sueldos','Parque','Servicios','Alquileres','Impuestos'];

// ¿este usuario puede? Lo contesta la base; sin respuesta, no se muestra nada.
(async()=>{for(let i=0;i<80&&!db;i++)await new Promise(r=>setTimeout(r,250));
  try{if(typeof DC_PUEDE_PLATA!=='function')return;PLATA.ok=(await DC_PUEDE_PLATA())===true}catch(e){PLATA.ok=false}
  if(!PLATA.ok)return;
  db.collection('plata').onSnapshot(s=>{S.plata=s.docs.map(d=>({id:d.id,...d.data()}));schedule();if(document.querySelector('#modal .plx'))pantallaPlata()},e=>console.error(e));schedule()})();

const platCfg=()=>S.plata.find(x=>x.id==='cfg')||{};
const PLATA_COTIZ_REF=1655,PLATA_COTIZ_TXT='dólar oficial Banco Nación (venta) del 26/12/2026';   // Tomás 27/12: el del día
// Dólar oficial BNA venta, aproximado por mes (cierre; ene-abr y ago/oct estimados con la compra + $50). Para pasar cada gasto al dólar de su mes.
const PLATA_DOLAR_MES={'2025-12':1465,'2026-01':1465,'2026-02':1420,'2026-03':1405,'2026-04':1415,'2026-05':1430,'2026-06':1500,'2026-07':1510,'2026-08':1530,'2026-09':1540,'2026-10':1560,'2026-11':1630,'2026-12':1655};
const platDolarMes=f=>PLATA_DOLAR_MES[String(f||'').slice(0,7)]||platCotiz();
const platCotiz=()=>+platCfg().cotiz||PLATA_COTIZ_REF;
const platMovs=()=>S.plata.filter(x=>x.tipo==='gasto'||x.tipo==='ingreso');
const platPesos=m=>m.moneda==='U$S'?(+m.monto||0)*(+m.cotiz||platCotiz()):(+m.monto||0);
const platNum=v=>{let s=String(v??'').trim().replace(/[^\d.,-]/g,'');if(!s)return NaN;if(s.includes(','))s=s.replace(/\./g,'').replace(',','.');else if(/\.\d{3}(\.|$)/.test(s))s=s.replace(/\./g,'');return +s};
const platM=(n,mon)=>{const neg=n<0,a=Math.abs(n);const t=mon==='U$S'?a.toLocaleString('es-AR',{maximumFractionDigits:2}):Math.round(a).toLocaleString('es-AR');return (neg?'−':'')+(mon==='U$S'?'U$S ':'$ ')+t};
// corto para los cuadros: $ 22,9 M · $ 850 mil
const platC=n=>{const neg=n<0,a=Math.abs(n),s=neg?'−':'';return a>=1e6?s+'$ '+(a/1e6).toLocaleString('es-AR',{maximumFractionDigits:1})+' M':a>=1e3?s+'$ '+Math.round(a/1e3).toLocaleString('es-AR')+' mil':s+'$ '+Math.round(a)};
const platCs=n=>platC(n).replace('$ ','');
const platU=n=>'U$S '+Math.round(n).toLocaleString('es-AR');
const platRubro=m=>m.rubro||(m.tipo==='gasto'?'Otros gastos':'Otros ingresos');
const platDD=f=>f.slice(8,10)+'/'+f.slice(5,7);
const platDia=f=>PLATA_DIAS[new Date(f+'T12:00:00').getDay()]+' '+platDD(f);
const platMesL=f=>PLATA_MESES_L[+f.slice(5,7)-1];
const platSum=(l,f=platPesos)=>l.reduce((s,m)=>s+f(m),0);
const platMas=(f,n)=>{const d=new Date(f+'T12:00:00');d.setDate(d.getDate()+n);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
const platImporte=m=>m.moneda==='U$S'?platU(+m.monto):platC(platPesos(m));
const platQuien=m=>(m.cuenta||'').replace(/^Alejo /,'').replace(/^Felipe /,'');

/* ---- las cuentas de un mes y del año ----
   "Entró" = lo cobrado. "Salió" = lo pagado más lo que hay que pagar ese mes (los fijos a confirmar). */
// lo que se va a cobrar de pastoreo (Pistone…): cuenta como ingreso a cobrar el día que cierra el período (Tomás, 25/12).
// Al marcarlo "Cobrado", la app crea el ingreso de verdad y este deja de aparecer.
function platEsperados(){const out=[];if(typeof pastDuenos!=='function'||typeof pastTar!=='function'||!pastTar())return out;
  for(const [d] of pastDuenos())try{for(const q of pastSinCobrar(d)){
    out.push({id:'past-'+d+'-'+q.mes,virt:1,tipo:'ingreso',fecha:q.fin,rubro:'Pastoreo',detalle:'Pastoreo '+d.split(' ').pop()+' hasta el '+platDD(q.fin),moneda:pastMon()==='U$S'?'U$S':'$',monto:Math.round(q.total*100)/100,estado:'pendiente',cuenta:d,mes:q.mes})}}catch(e){}
  return out}
const platTodos=()=>platMovs().concat(platEsperados());
function platMes(ym){const l=platTodos().filter(m=>String(m.fecha).slice(0,7)===ym);
  // entra lo cobrado y lo que hay que cobrar ese mes (cuotas de Sagasti, pastoreo), igual que los gastos
  const ent=platSum(l.filter(m=>m.tipo==='ingreso')),sal=platSum(l.filter(m=>m.tipo==='gasto'));return {ent,sal,res:ent-sal,l}}
function platAnio(a){const l=platTodos().filter(m=>+String(m.fecha).slice(0,4)===a),h=l.filter(m=>m.estado!=='pendiente'),p=l.filter(m=>m.estado==='pendiente');
  const meses=Array.from({length:12},(_,i)=>{const x=l.filter(m=>+m.fecha.slice(5,7)===i+1&&m.estado!=='pendiente');return platSum(x.filter(m=>m.tipo==='ingreso'))-platSum(x.filter(m=>m.tipo==='gasto'))});
  const rub={};for(const m of l.filter(m=>m.tipo==='gasto'))rub[platRubro(m)]=(rub[platRubro(m)]||0)+platPesos(m);
  return {l,ent:platSum(h.filter(m=>m.tipo==='ingreso')),sal:platSum(h.filter(m=>m.tipo==='gasto')),aCob:p.filter(m=>m.tipo==='ingreso'),aPag:p.filter(m=>m.tipo==='gasto'),meses,rub}}

// los fijos de cada mes: el último importe de cada gasto fijo (sueldos, parque, luz, alquileres…) de los últimos 2 meses
function platFijos(){const desde=platMas(hoy(),-62).slice(0,7),ult={};
  for(const m of platMovs().filter(m=>m.tipo==='gasto'&&PLATA_FIJOS.includes(platRubro(m))&&String(m.fecha).slice(0,7)>=desde&&m.fecha<=platMas(hoy(),31)).sort((a,b)=>a.fecha.localeCompare(b.fecha)))ult[m.detalle||platRubro(m)]=m;
  const g=[['Sueldos','👷','Sueldos',['Sueldos'],'#2f4a32'],['Parque','🌳','Parque',['Parque'],'#6f9a6a'],['Servicios','💡','Luz y Starlink',['Servicios'],'#c9a227'],['Alquileres','🏠','Alquiler y ARBA',['Alquileres','Impuestos'],'#a8322a']];
  const grupos=g.map(([k,e,t,rs,c])=>{const l=Object.values(ult).filter(m=>rs.includes(platRubro(m)));return {k,e,t,c,l,tot:platSum(l)}}).filter(x=>x.tot>0);
  return {grupos,tot:grupos.reduce((s,x)=>s+x.tot,0)}}

// el herrero: lo cargado con precio en la app desde el último pago (las herradas y desvases)
function platHerrero(){const pagos=platMovs().filter(m=>m.tipo==='gasto'&&platRubro(m)==='Herrero'&&m.estado!=='pendiente').sort((a,b)=>a.fecha.localeCompare(b.fecha));
  const ult=pagos.filter(m=>/herrero/i.test(m.cuenta||'')).pop(),desde=ult?ult.fecha:'';
  const ev=S.eventos.filter(e=>!e.anulado&&+e.precio>0&&/Herrad|Desvas/i.test(e.tipo||'')&&e.fecha>desde&&e.fecha<=hoy()).sort((a,b)=>a.fecha.localeCompare(b.fecha));
  const anio=hoy().slice(0,4),pagado=platSum(pagos.filter(m=>m.fecha.startsWith(anio)));
  let que='';if(ev.length){const tipos=[...new Set(ev.map(e=>/Herrad/i.test(e.tipo)?'herrada':'desvase'))],cats=[...new Set(ev.map(e=>byId(e.caballoId)?.categoria||''))];
    que=tipos.length===1&&cats.length===1&&cats[0]?`${tipos[0]} de los ${ev.length} ${cats[0].toLowerCase()}`:`${ev.length} ${tipos.length===1?(tipos[0]==='herrada'?'herradas':'desvases'):'trabajos'}`;
    que+=' · '+platDD(ev[ev.length-1].fecha)}
  return {ult,ev,debe:ev.reduce((s,e)=>s+(+e.precio),0),que,pagado}}

// lo que entra y sale en los próximos días (para "Lo que viene", el Inicio y el aviso del lunes)
function platViene(dias=30){const h=hoy(),hasta=platMas(h,dias),filas=[];
  const pend=platMovs().filter(m=>m.estado==='pendiente'&&m.fecha<=hasta);
  // los sueldos de un mes van juntos; los otros fijos de un mes, juntos; lo demás, uno por uno
  const grupos=new Map();
  for(const m of pend){const r=platRubro(m),mes=m.fecha.slice(0,7);let k,emo,t,sub;
    if(m.tipo==='gasto'&&r==='Sueldos'){k='S'+mes;emo='👷';t='Sueldos de '+platMesL(m.fecha);sub=null}
    else if(m.tipo==='gasto'&&PLATA_FIJOS.includes(r)){k=mes<=h.slice(0,7)?'F':'F'+mes;emo='💡';t=null;sub=null}
    else{k=m.id;emo=PLATA_EMO[r]||'💵';t=m.detalle||r;sub=null}
    if(!grupos.has(k))grupos.set(k,{emo,t,sub,l:[],ing:m.tipo==='ingreso',f:m.fecha});const g=grupos.get(k);g.l.push(m);if(m.fecha<g.f)g.f=m.fecha}
  for(const g of grupos.values()){const m=g.l[0],tot=platSum(g.l),usd=g.l.every(x=>x.moneda==='U$S');
    let t=g.t,sub=g.sub;
    if(t&&t.startsWith('Sueldos de'))sub=g.l.map(x=>(x.detalle||'').replace(/^Sueldo\s+/,'').replace(/^(\S+)\s+Mansilla$/,'$1 M.').replace(/^(\S+)\s+R[ií]os$/,'$1')).join(' · ');
    else if(!t){t=[...new Set(g.l.map(x=>(x.detalle||platRubro(x)).replace(/^Alquiler\s+.*/,'Alquiler').replace(/\s*\(.*\)$/,'').replace(/^Chico del parque.*/,'Parque').replace(/^ARBA.*/,'ARBA')))].join(' · ');const ms=[...new Set(g.l.map(x=>x.fecha.slice(0,7)))].sort();sub=(ms.length>1?platMesL(ms[0]+'-01')+' a '+platMesL(ms[ms.length-1]+'-01'):platMesL(ms[0]+'-01'))+' · a confirmar'}
    else if(/Cuota/i.test(t)&&m.cuenta){const n=platMovs().filter(x=>x.cuenta===m.cuenta&&/Cuota/i.test(x.detalle||'')).sort((a,b)=>a.fecha.localeCompare(b.fecha)).findIndex(x=>x.id===m.id)+1;t=platQuien(m)+' · '+n+'ª cuota';sub=(m.fecha<h?'atrasada · ':'')+(m.fecha.slice(0,4)!==h.slice(0,4)||+m.fecha.slice(8)===5?platMesL(m.fecha)+' '+m.fecha.slice(0,4):platDia(m.fecha))+' · '+(m.detalle||'').replace(/^Cuota\s+/,'')}
    else sub=(m.cuenta?m.cuenta+' · ':'')+platDia(m.fecha);
    filas.push({l:g.l,f:g.f,emo:g.emo,t,sub,ing:g.ing,txt:(g.ing?'+ ':'− ')+(usd?platU(platSum(g.l,x=>+x.monto)):platCs(tot)==='0'?'$ 0':platC(tot)),pesos:tot,cuenta:m.cuenta,usd:usd?platSum(g.l,x=>+x.monto):0})}
  // el herrero: lo hecho desde el último pago
  const her=platHerrero();if(her.debe>0)filas.push({ev:her.ev,l:her.ult?[her.ult]:[],nota:'Lo que hizo el herrero desde el último pago ('+(her.ult?platDD(her.ult.fecha):'—')+').',f:h,emo:'🔨',t:'Martín (herrero)',sub:her.que,ing:false,txt:'− '+platC(her.debe),pesos:her.debe});
  // el pastoreo de cada pensionado, a fin de mes
  if(typeof pastDuenos==='function'&&typeof pastTar==='function'&&pastTar())for(const [d] of pastDuenos())try{for(const q of pastSinCobrar(d)){if(q.fin>hasta)continue;
    filas.push({dueno:d,mes:q.mes,f:q.fin,emo:'🌾',t:'Pastoreo '+d.split(' ').pop()+' · '+platMesL(q.fin),sub:(q.fin<hoy()?'falta cobrar · ':'')+platDia(q.fin)+' · '+q.caballos+' caballos'+(q.crias?' + '+q.crias+' crías':''),ing:true,txt:'+ '+platU(q.total),pesos:q.total*platCotiz(),usd:q.total,cuenta:d})}}catch(e){}
  // lo del mes que viene que todavía no está cargado: los fijos, estimados
  const prox=platMas(h.slice(0,8)+'01',40).slice(0,7),f5=prox+'-05';
  if(f5<=hasta){const fj=platFijos(),hay=platMovs().filter(m=>m.fecha.slice(0,7)===prox&&m.tipo==='gasto');
    for(const g of fj.grupos.slice().sort((a,b)=>a.k==='Sueldos'?-1:b.k==='Sueldos'?1:0)){const falta=g.l.filter(m=>!hay.some(x=>x.detalle===m.detalle));if(!falta.length)continue;
      if(g.k==='Sueldos')filas.push({l:falta,f:f5,emo:'👷',t:'Sueldos de '+platMesL(f5),sub:platMesL(f5)+' · estimado',ing:false,txt:'− '+platC(platSum(falta)),pesos:platSum(falta),est:1})}
    const otros=fj.grupos.filter(g=>g.k!=='Sueldos').flatMap(g=>g.l).filter(m=>!hay.some(x=>x.detalle===m.detalle));
    if(otros.length)filas.push({l:otros,f:f5,emo:'💡',t:[...new Set(otros.map(x=>(x.detalle||'').replace(/^Alquiler\s+.*/,'Alquiler').replace(/\s*\(.*\)$/,'').replace(/^Chico del parque.*/,'Parque').replace(/^ARBA.*/,'ARBA')))].join(' · '),sub:platMesL(f5)+' · estimado',ing:false,txt:'− '+platC(platSum(otros)),pesos:platSum(otros),est:1})}
  return filas.sort((a,b)=>a.f.localeCompare(b.f)||(a.ing?-1:1))}

// lo de esta semana, en una frase (el aviso del lunes y el cuadro del Inicio)
function platSemana(){const h=hoy(),en7=platMas(h,7),v=platViene(7).filter(x=>!x.est);
  const ent=v.filter(x=>x.ing&&x.f<=en7),sal=v.filter(x=>!x.ing);
  const sue=sal.filter(x=>/^Sueldos/.test(x.t)),salT=sal.reduce((s,x)=>s+x.pesos,0);
  const entTxt=ent.map(x=>(x.usd?platU(x.usd):platC(x.pesos))+' de '+(x.cuenta?platQuien({cuenta:x.cuenta}):x.t)).join(' y ');
  const salTxt=sue.length?platC(sue.reduce((s,x)=>s+x.pesos,0))+' de sueldos'+(salT>sue.reduce((s,x)=>s+x.pesos,0)?' y '+platC(salT-sue.reduce((s,x)=>s+x.pesos,0))+' de otros gastos':''):salT?platC(salT):'';
  const frase=entTxt||salTxt?`Esta semana ${entTxt?'entran '+entTxt:''}${entTxt&&salTxt?' y ':''}${salTxt?'salen '+salTxt:''}.`:'Esta semana no entra ni sale nada cargado.';
  return {ent,sal,sue,salT,frase}}

/* ---- cada cuadro se toca y muestra de qué sale el número (Tomás, 17/12: "que puedas entrar a cada cuadro") ---- */
const PLATA_DET=new Map();let platDetN=0;
function pd(t,l,o={}){const k='d'+(++platDetN);PLATA_DET.set(k,{t,l:l||[],...o});if(PLATA_DET.size>400)PLATA_DET.delete(PLATA_DET.keys().next().value);return `data-act="platDet" data-k="${k}" role="button" tabindex="0"`}
function pantallaDet(x){const l=(x.l||[]).slice().sort((a,b)=>(b.fecha||'').localeCompare(a.fecha||'')),ent=platSum(l.filter(m=>m.tipo==='ingreso')),sal=platSum(l.filter(m=>m.tipo==='gasto'));
  const g=new Map();for(const m of l){const k=String(m.fecha).slice(0,7);if(!g.has(k))g.set(k,[]);g.get(k).push(m)}
  const ev=(x.ev||[]).slice().sort((a,b)=>b.fecha.localeCompare(a.fecha));
  pantalla(x.t,`<div class="plx">${x.nota?`<p class="sub" style="margin:2px 0 0">${esc(x.nota)}</p>`:''}
   ${l.length?`<div class="g2"><div class="card sq" style="background:var(--v2);border:0"><div class="k">Entra / entró</div><div class="mid v">${platC(ent)}</div></div><div class="card sq" style="background:var(--r2);border:0"><div class="k">Sale / salió</div><div class="mid r">${platC(sal)}</div></div></div>`:''}
   ${ev.length?`<div class="mh">Trabajos cargados en la app · ${platM(ev.reduce((s,e)=>s+(+e.precio||0),0))}</div><div class="card" style="margin-top:4px;padding:4px 14px">${ev.map(e=>`<div class="row" data-open="${e.caballoId}" style="cursor:pointer"><div class="av">🔨</div><div class="grow"><b>${esc(byId(e.caballoId)?.nombre||e.caballo||'')}</b><div class="sub">${platDD(e.fecha)} · ${esc(e.detalle||e.tipo)}</div></div><b class="r">${platM(+e.precio||0)}</b></div>`).join('')}</div>`:''}
   ${[...g.entries()].map(([k,ms])=>`<div class="mh">${PLATA_MESES_L[+k.slice(5)-1]} ${k.slice(0,4)}</div><div class="card" style="margin-top:4px;padding:4px 14px">${ms.map(platFila).join('')}</div>`).join('')}
   ${!l.length&&!ev.length?'<div class="card">No hay nada cargado acá.</div>':''}
   ${x.est?'<p class="sub" style="margin-top:10px">Es una estimación con lo del último mes: cuando se cargue el gasto real, se usa ese.</p>':''}
   <p class="sub" style="margin-top:10px">${canWrite&&l.length?'Tocá un movimiento para cambiarlo o marcarlo pagado / cobrado.':''}</p></div>`);
  const sh=document.querySelector('#modal .sheet');if(sh)sh.classList.add('plsheet')}

/* ---- el botón y el cuadro verde en el Inicio (solo a quien puede) ---- */
function chipPlata(){return PLATA.ok?'<button class="chip plchip" data-act="plata">💰 Plata</button>':''}
function tarjetaPlata(){if(!PLATA.ok||!platMovs().length)return '';const h=hoy(),a=+h.slice(0,4),mes=platMes(h.slice(0,7)),an=platAnio(a),sem=platSemana();
  const mm=Array.from({length:12},(_,i)=>platMes(a+'-'+String(i+1).padStart(2,'0')).res),mx=Math.max(1,...mm.map(Math.abs)),w=330/12,cur=+h.slice(5,7)-1;
  const spark=mm.map((v,i)=>{const hh=Math.abs(v)/mx*26;return `<rect ${pd('Plata de '+PLATA_MESES_L[i]+' '+a,platMes(a+'-'+String(i+1).padStart(2,'0')).l)} x="${i*w+4}" y="${v>=0?30-hh:30}" width="${w-8}" height="${Math.max(hh,1)}" rx="3" fill="${v>=0?'#9fd39a':'#ff9c8c'}" opacity="${i===cur?1:.75}"/>`}).join('')+'<line x1="0" x2="330" y1="30" y2="30" stroke="#ffffff40"/>';
  const prox=platViene(60).filter(x=>x.ing&&!x.est),e7=prox.filter(x=>x.f<=platMas(h,7)),pe=e7[0]||prox[0];
  const pend=an.aPag.filter(m=>m.fecha.slice(0,7)<=h.slice(0,7)),sue=pend.filter(m=>platRubro(m)==='Sueldos'),fp=sue.length?sue:pend;
  return `<div class="plhero" data-act="plata" role="button" tabindex="0">
   <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px"><div ${pd('Plata de '+platMesL(h),mes.l)}><div class="plk2">💰 Plata · ${platMesL(h)} ›</div><div class="plbig" style="margin-top:4px">${mes.res>=0?'+':''}${platC(mes.res)}</div><div class="plsub2">entró ${platC(mes.ent)} · salió ${platC(mes.sal)}</div></div><div class="pllock" style="background:#ffffff1a;color:#dfe8dc">🔒 solo ustedes</div></div>
   <svg viewBox="0 0 330 60" style="width:100%;height:60px;margin-top:8px">${spark}</svg>
   <div style="display:flex;gap:8px;margin-top:6px">
    <div class="plmini" ${pd(e7.length?'Entra esta semana':'Lo próximo que entra',(e7.length?e7:prox).flatMap(x=>x.l||[]))}><div class="plk3">${pe?(e7.length?'ESTA SEMANA ENTRA':'LO PRÓXIMO QUE ENTRA'):'A COBRAR'}</div><b>${pe?pe.emo+' '+pe.txt.replace('+ ',''):'—'}</b><div class="plsub2">${pe?esc(pe.cuenta?platQuien({cuenta:pe.cuenta}):pe.t)+(/cuota/.test(pe.t)?' · '+pe.t.split(' · ').pop():''):'nada pendiente'}</div></div>
    <div class="plmini" ${pd('Falta pagar',pend,{nota:'Lo que está a confirmar o a pagar hasta este mes.'})}><div class="plk3">FALTA PAGAR</div><b>${fp.length?(sue.length?'👷 ':'🧾 ')+platC(platSum(fp)):'—'}</b><div class="plsub2">${fp.length?(sue.length?'sueldos de ':'gastos de ')+platMesL(h):'todo pagado'}</div></div></div></div>`}

const PLATA_CSS=`<style>
.plchip{background:linear-gradient(135deg,#2f4a32,#456b49)!important;color:#fff!important;border:0!important;font-weight:600}
.plhero{background:linear-gradient(150deg,#22382a,#2f4a32 60%,#3c5e40);color:#fff;border-radius:18px;padding:14px;margin-top:14px;cursor:pointer;font-family:Inter,system-ui,sans-serif}
.plhero b{font-weight:700}.plk2{font-size:11px;letter-spacing:.08em;text-transform:uppercase;color:#bcd0b8;font-weight:600}.plk3{font-size:11px;color:#bcd0b8}
.plbig{font:700 32px Inter,system-ui,sans-serif;letter-spacing:-.02em}.plsub2{font-size:13px;color:#cfdccb}.plmini{flex:1;background:#ffffff14;border-radius:12px;padding:9px;min-width:0}.plmini .plsub2{font-size:12px}
.pllock{font-size:12px;background:#222;border-radius:14px;padding:5px 10px;color:#ccc;white-space:nowrap}
.plsheet{background:#f4f4f0!important;color:#141414}.plsheet .sheet-h{background:#0e0e0e!important;color:#fff}.plsheet .sheet-h h2{font-family:'Playfair Display',Georgia,serif}
.plx{--v:#2f4a32;--v2:#e3ecdf;--r:#a8322a;--r2:#f7e2de;--am:#946300;--am2:#fbefc9;--g:#77776f;--l:#e6e6e0;--bg:#f4f4f0;font:15px/1.35 Inter,system-ui,sans-serif;color:#141414}
.plx .chips{display:flex;gap:8px;overflow-x:auto;scrollbar-width:none;margin:0 -16px;padding:0 16px}.plx .chips::-webkit-scrollbar{display:none}
.plx .pc{border:1px solid var(--l);background:#fff;color:#141414;border-radius:20px;padding:7px 13px;font:500 14px Inter,system-ui,sans-serif;white-space:nowrap;cursor:pointer}.plx .pc.on{background:#111;color:#fff;border-color:#111}
.plx .card{background:#fff;border:1px solid var(--l);border-radius:18px;padding:14px;margin-top:12px}
.plx .hero{background:linear-gradient(150deg,#22382a,#2f4a32 60%,#3c5e40);color:#fff;border:0}.plx .hero .k{color:#bcd0b8}
.plx .k{font-size:11px;letter-spacing:.08em;text-transform:uppercase;color:var(--g);font-weight:600}
.plx .big{font:700 32px Inter,system-ui,sans-serif;letter-spacing:-.02em}.plx .mid{font:700 20px Inter,system-ui,sans-serif}
.plx .g2{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:12px}.plx .g2 .card{margin:0}
.plx .sq{border-radius:16px;padding:12px}.plx .sq .e{font-size:22px}.plx .v{color:var(--v)}.plx .r{color:var(--r)}
.plx .row{display:flex;align-items:center;gap:10px;padding:9px 0;border-bottom:1px solid var(--l)}.plx .row:last-child{border:0}.plx .row .grow{flex:1;min-width:0}.plx .sub{font-size:12px;color:var(--g)}
.plx .av{width:38px;height:38px;border-radius:12px;background:var(--bg);display:grid;place-items:center;font-size:20px;flex:none}
.plx .tag{font-size:11px;border-radius:8px;padding:2px 7px;background:var(--am2);color:var(--am);font-weight:600;white-space:nowrap}.plx .tag.ok{background:var(--v2);color:var(--v)}
.plx .pb{height:8px;border-radius:4px;background:var(--l);margin-top:8px;overflow:hidden}.plx .pb i{display:block;height:100%;background:var(--v);border-radius:4px}
.plx .lg{display:flex;flex-wrap:wrap;gap:6px 12px;font-size:13px}.plx .lg span{display:flex;align-items:center;gap:5px}
.plx .btn2{flex:1;border:0;border-radius:12px;padding:13px;font:600 16px Inter,system-ui,sans-serif;color:#fff;cursor:pointer}
.plx .cuota{flex:1;height:30px;border-radius:8px;font-size:12px;display:grid;place-items:center;background:var(--l)}.plx .cuota.ok{background:var(--v);color:#fff}.plx .cuota.prox{background:transparent;border:2px dashed var(--v)}
.plx [data-act]{cursor:pointer}.plhero [data-act]{cursor:pointer}
.plx .mh{margin:16px 0 4px;font-size:12px;letter-spacing:.06em;text-transform:uppercase;color:var(--g);font-weight:600}
</style>`;
// el estilo del botón y del cuadro del Inicio tiene que estar siempre
(()=>{const st=document.createElement('div');st.innerHTML=PLATA_CSS;document.head.appendChild(st.firstElementChild)})();

if(typeof NAV!=='undefined')NAV.rehacer['p:Plata']=()=>pantallaPlata();
function pantallaPlata(){if(!PLATA.ok){toast('No tenés acceso a esta parte.');return}
  const tabs=[['resumen','Resumen'],['viene','Lo que viene'],['cuentas','Cuentas'],['movs','Movimientos']].map(([k,t])=>`<button class="pc ${PLATA.tab===k?'on':''}" data-act="platTab" data-k="${k}">${t}</button>`).join('');
  const cuerpo=PLATA.tab==='movs'?platMovsHtml():PLATA.tab==='cuentas'?platCuentasHtml():PLATA.tab==='viene'?platVieneHtml():platResumenHtml();
  pantalla('Plata',`<div class="plx"><div class="chips">${tabs}</div>${cuerpo}</div>`);
  const sh=document.querySelector('#modal .sheet');if(sh){sh.classList.add('plsheet');const hd=sh.querySelector('.sheet-h');if(hd&&!hd.querySelector('.pllock')){const s=document.createElement('span');s.className='pllock';s.style.marginLeft='auto';s.textContent='🔒 Tomás · Pancho · Juanchi';hd.querySelector('h2')?.after(s)}}}

function platResumenHtml(){const a=+hoy().slice(0,4),q=platAnio(a);if(!q.l.length)return `<div class="card">Todavía no hay movimientos de ${a}.</div>`;
  const res=q.ent-q.sal,resP=res+platSum(q.aCob)-platSum(q.aPag);
  // la línea: la plata acumulada en el año, mes a mes
  let ac=0;const pts=[[0,0]];q.meses.forEach((v,i)=>{ac+=v;pts.push([i+1,ac])});const hasta=+hoy().slice(5,7),pv=pts.slice(0,hasta+1);
  const mn=Math.min(0,...pv.map(p=>p[1])),mx=Math.max(0,...pv.map(p=>p[1])),X=i=>i/12*326+2,Y=v=>8+(mx-v)/((mx-mn)||1)*94,d=pv.map((p,i)=>(i?'L':'M')+X(p[0]).toFixed(1)+','+Y(p[1]).toFixed(1)).join(' ');
  const linea=`<line x1="0" x2="330" y1="${Y(0)}" y2="${Y(0)}" stroke="#ffffff55" stroke-dasharray="4 4"/><text x="2" y="${Y(0)-4}" fill="#bcd0b8" font-size="10">$ 0</text><path d="${d} L${X(hasta)},110 L${X(0)},110Z" fill="#ffffff12"/><path d="${d}" fill="none" stroke="#fff" stroke-width="2.5"/><circle cx="${X(hasta)}" cy="${Y(pv[pv.length-1][1])}" r="4.5" fill="#ffb4a8"/>`;
  // las ventas que hacen subir la línea
  const vm=new Map();for(const m of q.l.filter(m=>m.tipo==='ingreso'&&m.estado!=='pendiente'&&/^Venta\s/i.test(m.detalle||''))){const k=+m.fecha.slice(5,7);if(!vm.has(k))vm.set(k,[]);vm.get(k).push(m.detalle.replace(/^Venta\s+/i,''))}
  const y=l=>l.length>1?l.slice(0,-1).join(', ')+' y '+l[l.length-1]:l[0]||'';
  const ventas=[...vm.entries()].map(([k,l])=>y(l)+' en '+PLATA_MESES_L[k-1]);
  const cuentasCob=[...new Set(q.aCob.map(m=>platQuien(m)||m.detalle))].slice(0,2).join(' y ');
  const pagMes=q.aPag.every(m=>m.fecha.slice(0,7)===hoy().slice(0,7));
  // la rueda
  const R=Object.entries(q.rub).sort((x,y)=>y[1]-x[1]),t=R.reduce((s,r)=>s+r[1],0)||1;let ang=-Math.PI/2,dona='';
  for(const [r,v] of R){const b=ang+v/t*Math.PI*2-(R.length===1?1e-4:0),l=b-ang>Math.PI?1:0,c=Math.cos,s=Math.sin;dona+=`<path d="M${60+50*c(ang)},${60+50*s(ang)} A50,50 0 ${l} 1 ${60+50*c(b)},${60+50*s(b)} L${60+30*c(b)},${60+30*s(b)} A30,30 0 ${l} 0 ${60+30*c(ang)},${60+30*s(ang)}Z" fill="${PLATA_COL[r]||'#999'}"/>`;ang=b}
  dona+=`<text x="60" y="58" text-anchor="middle" font-size="9" fill="#777">salió</text><text x="60" y="72" text-anchor="middle" font-size="13" font-weight="700">${platC(t)}</text>`;
  return `<div class="card hero" style="margin-top:14px" ${pd('Todo '+a,q.l)}><div class="k">Resultado ${a} ›</div><div class="big" style="color:${res<0?'#ffb4a8':'#bff0b8'}">${res>=0?'+':''}${platC(res)}</div>${q.aCob.length||q.aPag.length?`<div style="font-size:13px;color:#cfdccb">con lo que falta cobrar y pagar: ${resP>=0?'+':''}${platC(resP)}</div>`:''}
   <svg viewBox="0 0 330 110" style="width:100%;height:110px;margin-top:6px">${linea}</svg>
   <div style="display:flex;justify-content:space-between;font-size:10px;color:#bcd0b8"><span>Ene</span><span>Mar</span><span>May</span><span>Jul</span><span>Sep</span><span>Nov</span></div>
   <div style="font-size:12px;color:#cfdccb;margin-top:4px">La línea es la plata acumulada en el año: ${ventas.length?'sube con las ventas ('+esc(y(ventas))+') y ':''}baja todos los meses con los gastos.</div></div>
   <div class="g2">
    <div class="card sq" style="background:var(--v2);border:0" ${pd('Entró en '+a,q.l.filter(m=>m.tipo==='ingreso'&&m.estado!=='pendiente'))}><div class="e">📥</div><div class="k">Entró</div><div class="mid v">${platC(q.ent)}</div></div>
    <div class="card sq" style="background:var(--r2);border:0" ${pd('Salió en '+a,q.l.filter(m=>m.tipo==='gasto'&&m.estado!=='pendiente'))}><div class="e">📤</div><div class="k">Salió</div><div class="mid r">${platC(q.sal)}</div></div>
    <div class="card sq" ${pd('A cobrar',q.aCob)}><div class="e">⏳</div><div class="k">A cobrar</div><div class="mid">${platC(platSum(q.aCob))}</div><div class="sub">${esc(cuentasCob||'nada')}</div></div>
    <div class="card sq" ${pd('A pagar',q.aPag)}><div class="e">🧾</div><div class="k">A pagar</div><div class="mid">${platC(platSum(q.aPag))}</div><div class="sub">${q.aPag.length?(pagMes?'fijos de '+platMesL(hoy()):'a confirmar'):'nada'}</div></div></div>
   <div class="card" data-act="platCosto" role="button" tabindex="0" style="margin-top:10px;display:flex;align-items:center;gap:12px"><div class="av" style="font-size:22px">🐴</div><div class="grow"><b>Cuánto sale un caballo ›</b><div class="sub">Un caballo en la quinta: ${platC(platCosto().base)} por mes · hasta venderlo a los 7 años: ${platU(platCosto().totalU)}</div></div></div>
   <div class="card"><div class="k">En qué se va</div><div style="display:flex;gap:14px;align-items:center;margin-top:8px"><svg viewBox="0 0 120 120" style="width:130px;flex:none">${dona}</svg>
    <div class="lg" style="flex-direction:column;flex:1">${R.slice(0,7).map(([r,v])=>`<span ${pd((PLATA_EMO[r]||'')+' '+r+' · '+a,q.l.filter(m=>m.tipo==='gasto'&&platRubro(m)===r))}><i style="width:9px;height:9px;border-radius:3px;background:${PLATA_COL[r]||'#999'}"></i>${PLATA_EMO[r]||''} ${esc(r)} <b style="margin-left:auto">${Math.round(v/t*100)}%</b></span>`).join('')}</div></div></div>`}

function platVieneHtml(){const fj=platFijos(),v=platViene(30),sem=platSemana();
  return `<div class="card" style="margin-top:14px"><div class="k">Cada mes se van fijos</div><div class="big">${platC(fj.tot)}</div>
   <div class="pb" style="height:14px;display:flex">${fj.grupos.map(g=>`<i style="width:${(g.tot/(fj.tot||1)*100).toFixed(1)}%;background:${g.c};border-radius:0"></i>`).join('')}</div>
   <div class="lg" style="margin-top:8px">${fj.grupos.map(g=>`<span ${pd(g.e+' '+g.t+' · por mes',g.l,{nota:'El último importe de cada uno.'})}>${g.e} ${g.t} ${platCs(g.tot)} ›</span>`).join('')}</div></div>
   <div class="card"><div class="k">Próximos 30 días</div>${v.length?v.map(x=>`<div class="row" ${x.dueno?`data-act="pastoreo" data-dueno="${esc(x.dueno)}" data-mes="${x.mes||''}" style="cursor:pointer"`:pd(x.t,x.l,{ev:x.ev,nota:x.nota,est:x.est})}><div class="av" ${x.ing?'style="background:var(--v2)"':''}>${x.emo}</div><div class="grow"><b>${esc(x.t)}</b><div class="sub">${esc(x.sub||'')}</div></div><b class="${x.ing?'v':'r'}" style="white-space:nowrap">${x.txt}</b></div>`).join(''):'<div class="sub" style="margin-top:6px">No hay nada cargado para los próximos 30 días.</div>'}</div>
   <div class="card" style="background:var(--am2);border:0"><b>💬 Aviso del lunes</b><div class="sub" style="color:#6b5200">“${esc(sem.frase)}” Les llega a los 3 en el celular.</div></div>`}

function platCuentasHtml(){const g=new Map();for(const m of platMovs()){if(!m.cuenta)continue;if(!g.has(m.cuenta))g.set(m.cuenta,[]);g.get(m.cuenta).push(m)}
  const out=[],unaVez=[];
  // las ventas en cuotas y las ventas de una vez
  for(const [c,ms] of [...g.entries()].filter(([c,ms])=>ms.every(m=>m.tipo==='ingreso'&&platRubro(m)==='Ventas'))){ms.sort((a,b)=>a.fecha.localeCompare(b.fecha));
    const usd=ms.every(m=>m.moneda==='U$S'),tot=usd?platSum(ms,m=>+m.monto):platSum(ms),pend=ms.filter(m=>m.estado==='pendiente'),falta=usd?platSum(pend,m=>+m.monto):platSum(pend),$=n=>usd?platU(n):platC(n);
    const que=(ms[0].detalle||'').replace(/^(Cuota|Venta)\s+/i,'');
    if(ms.length>1){let prox=false;out.push(`<div class="card" ${pd(c,ms)}><div style="display:flex;justify-content:space-between;gap:8px"><b>🐴 ${esc(c)}</b><span class="tag ${falta?'':'ok'}">${falta?'falta '+$(falta):'cobrado'}</span></div><div class="sub">${esc(que)} · ${$(tot)} en ${ms.length} cuotas</div>
      <div style="display:flex;gap:6px;margin-top:10px">${ms.map(m=>{const mes=PLATA_MESES[+m.fecha.slice(5,7)-1],dud=/a confirmar|¿/i.test(m.nota||'');if(m.estado!=='pendiente')return `<div class="cuota ok">✓ ${mes}</div>`;const cl=prox?'':'prox';prox=true;return `<div class="cuota ${cl}">${dud?'¿'+mes+'?':mes}</div>`}).join('')}</div></div>`)}
    else unaVez.push(`<div class="card" ${pd(c,ms)}><div style="display:flex;justify-content:space-between;gap:8px"><b>🏇 ${esc(c)}</b><span class="tag ${falta?'':'ok'}">${falta?'a cobrar':'cobrado'}</span></div><div class="sub">${esc(que)} · ${$(tot)}</div></div>`)}
  // el herrero
  const h=platHerrero();if(h.ult||h.ev.length){const pt=h.pagado+h.debe;out.push(`<div class="card" ${pd('🔨 Martín (herrero)',platMovs().filter(m=>/herrero/i.test(m.cuenta||'')),{ev:h.ev,nota:'Los pagos y lo cargado en la app desde el último pago.'})}><div style="display:flex;justify-content:space-between;gap:8px"><b>🔨 Martín (herrero)</b><span class="tag ok">${h.ult?'al día al '+platDD(h.ult.fecha):'sin pagos'}</span></div>
    <div class="sub">${h.ev.length?'Desde el último pago: '+esc(h.que.replace(/ · \d\d\/\d\d$/,''))+' · '+platM(h.debe):'No hay trabajos nuevos desde el último pago.'}</div><div class="pb"><i style="width:${pt?(h.pagado/pt*100).toFixed(0):100}%"></i></div>
    <div class="sub" style="margin-top:4px">Pagado en ${hoy().slice(0,4)}: ${platC(h.pagado)} en plata${platCfg().herreroCredito?' + '+esc(platCfg().herreroCredito):''}</div></div>`)}
  // el pastoreo de cada pensionado
  if(typeof pastDuenos==='function'&&typeof pastTar==='function'&&pastTar())for(const [d,l] of pastDuenos()){if(!l.some(c=>c.estado==='Activo'))continue;try{const q=pastCuenta(d);
    out.push(`<div class="card" data-act="pastoreo" data-dueno="${esc(d)}" style="cursor:pointer"><div style="display:flex;justify-content:space-between;gap:8px"><b>🌾 ${esc(d)}</b><b class="v">${pastPlata(q.total)}</b></div><div class="sub">${(v=>v.length?'<b>Falta cobrar: '+v.map(pastMes).join(', ')+'</b> · ':'')(pastSinCobrar(d).filter(x=>x.fin<hoy()))}Pastoreo al ${platDD(q.fin)} · ${q.caballos} caballos${q.crias?' + '+q.crias+' crías':''} · después ≈ ${pastMon()} ${Math.round(q.mensual).toLocaleString('es-AR')} por mes</div></div>`)}catch(e){}}
  out.push(...unaVez);
  // otras cuentas con algo pendiente
  for(const [c,ms] of g.entries()){if(ms.every(m=>m.tipo==='ingreso'&&platRubro(m)==='Ventas')||/herrero/i.test(c))continue;const pend=ms.filter(m=>m.estado==='pendiente');if(!pend.length)continue;
    const ing=pend[0].tipo==='ingreso';out.push(`<div class="card" ${pd(c,ms)}><div style="display:flex;justify-content:space-between;gap:8px"><b>${PLATA_EMO[platRubro(pend[0])]||'💵'} ${esc(c)}</b><span class="tag">${ing?'a cobrar':'a pagar'} ${platC(platSum(pend))}</span></div><div class="sub">${pend.map(m=>esc(m.detalle||platRubro(m))+' · '+platDD(m.fecha)).join(' · ')}</div></div>`)}
  // cuánto cuesta un caballo
  const a=+hoy().slice(0,4),q=platAnio(a),meses=q.meses.filter((v,i)=>q.l.some(m=>m.tipo==='gasto'&&+m.fecha.slice(5,7)===i+1)).length||1,prop=activos().filter(c=>c.categoria!=='Pensionadas').length;
  if(prop){const gas=Object.values(q.rub).reduce((s,v)=>s+v,0),usd=gas/meses/prop/platCotiz(),past=typeof pastTar==='function'&&pastTar()?+pastTar().vacia:0;
    out.push(`<div class="card" style="background:#141414;color:#fff;border:0" ${pd('Gastos de '+a,q.l.filter(m=>m.tipo==='gasto'),{nota:'Con esto se calcula cuánto cuesta un caballo: gastos del año ÷ meses ÷ caballos propios.'})}><div class="k" style="color:#aaa">🐴 Cuánto cuesta un caballo</div>
     <div style="display:flex;align-items:flex-end;gap:16px;margin-top:8px"><div><div class="big">${platU(usd)}</div><div style="font-size:12px;color:#aaa">por mes cada uno (${prop} propios)</div></div>${past?`<div style="flex:1"><div style="font-size:12px;color:#aaa">el pastoreo se cobra</div><div class="pb" style="background:#333"><i style="width:${Math.min(100,usd/past*100).toFixed(0)}%;background:#c9a227"></i></div><div style="font-size:12px;color:#ddd;margin-top:3px">${pastPlata(past)} → ${past>=usd?'cubre el costo':'no cubre el costo'}</div></div>`:''}</div></div>`)}
  return out.join('')||'<div class="card">Las cuentas aparecen cuando un movimiento tiene “con quién” (ej. el herrero, un comprador, un pensionado).</div>'}

function platFila(m){const p=platPesos(m),ing=m.tipo==='ingreso';
  return `<div class="row" ${m.virt?`data-act="pastoreo" data-dueno="${esc(m.cuenta)}" data-mes="${m.mes||''}" style="cursor:pointer"`:canWrite?`data-act="platEditar" data-k="${m.id}" style="cursor:pointer"`:''}><div class="av" ${ing?'style="background:var(--v2)"':''}>${PLATA_EMO[platRubro(m)]||'💵'}</div><div class="grow"><b>${esc(m.detalle||platRubro(m))}</b>${m.estado==='pendiente'?` <span class="tag">${ing?'a cobrar':'a confirmar'}</span>`:''}
   <div class="sub">${platDD(m.fecha)} · ${esc(platRubro(m))}${m.cuenta?' · '+esc(m.cuenta):''}${m.moneda==='U$S'?' · '+platM(+m.monto,'U$S')+(m.cotiz?' × '+Math.round(+m.cotiz).toLocaleString('es-AR'):''):''}${m.archivo?' 📎':''}</div></div>
   <b class="${ing?'v':'r'}" style="white-space:nowrap">${ing?'+':'−'}${platM(p).replace('−','').replace('$ ','')}</b></div>`}
function platMovsHtml(){let l=platMovs();if(PLATA.ver)l=l.filter(m=>platRubro(m)===PLATA.ver);
  const bot=canWrite?`<div style="display:flex;gap:10px;margin-top:14px"><button class="btn2" style="background:#111" data-act="platNuevo" data-k="gasto">− Gasto</button><button class="btn2" style="background:var(--v)" data-act="platNuevo" data-k="ingreso">+ Ingreso</button></div>`:'';
  if(!l.length)return bot+`<div class="card">No hay movimientos${PLATA.ver?' de '+esc(PLATA.ver):''}.</div>`;
  l.sort((x,y)=>(y.fecha||'').localeCompare(x.fecha||'')||(x.tipo==='ingreso'?-1:1));
  const g=new Map();for(const m of l){const k=m.fecha.slice(0,7);if(!g.has(k))g.set(k,[]);g.get(k).push(m)}
  return bot+(PLATA.ver?`<p class="sub" style="margin-top:10px">Solo ${esc(PLATA.ver)} · <span class="a" data-act="platRubro" data-k="" style="text-decoration:underline;cursor:pointer">ver todo</span></p>`:'')+[...g.entries()].map(([k,ms])=>{const e=platSum(ms.filter(m=>m.tipo==='ingreso')),s=platSum(ms.filter(m=>m.tipo==='gasto'));
    return `<div class="mh">${PLATA_MESES_L[+k.slice(5)-1]} ${k.slice(0,4)} · entró ${platC(e)} · salió ${platC(s)}</div><div class="card" style="margin-top:4px;padding:4px 14px">${ms.map(platFila).join('')}</div>`}).join('')}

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
  EXTRA_ACTS.platDet=d=>{const x=PLATA_DET.get(d.k);if(x)pantallaDet(x)};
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
  if(pastCobradoOrig)EXTRA_ACTS.pastCobrado=async(d,t)=>{const q=typeof PAST_Q!=='undefined'?PAST_Q:null;const antes=q&&q.cobrada;await pastCobradoOrig(d,t);
    if(!PLATA.ok||!q||antes||!pastGuardada(q.dueno,q.mes).cobrada)return;
    const id='p-past-'+norm(q.dueno).replace(/\W+/g,'-')+'-'+q.fin;if(S.plata.some(x=>x.id===id))return;
    try{await db.collection('plata').doc(id).set({tipo:'ingreso',fecha:hoy(),rubro:'Pastoreo',detalle:'Pastoreo '+pastMes(q),moneda:(pastCfg().moneda||'U$S')==='U$S'?'U$S':'$',monto:Math.round(q.total*100)/100,cotiz:null,estado:'hecho',cuenta:q.dueno,nota:'Completar la cotización del día que se cobró.',por:uid||''});toast('Anotado también en Plata')}catch(e){console.error(e)}};
}

/* ================= Cuánto sale un caballo (Tomás, 25/12/2026) =================
   Con los gastos de los últimos 12 meses: sueldos, campo (pasturas, siembras, rollos) y veterinaria los comparten
   todos los caballos propios que están en la quinta: se dividen por cabeza. El herrero va por etapa, con lo cargado en la app.
   La vida de un caballo hasta venderlo jugando (≈7 años): la madre que lo gesta, potrillo hasta los 2, doma con Piri,
   hechura y jugando. Doma: U$S 1.500 (cfg.domaUSD). Inseminación: U$S 700 (semen 500 + 150-250 al confirmar la preñez, a confirmar; cfg.inseminacion lo cambia). */
const PLATA_COMUN=['Sueldos','Campo','Veterinaria'];
const PLATA_COMUN_TXT={Sueldos:'👷 Sueldos',Campo:'🌾 Campo: pasturas, siembras y rollos',Veterinaria:'💉 Veterinaria'};
// Cuánto come cada uno contra un caballo adulto de ~450 kg (2 a 2,5 kg de pasto seco cada 100 kg de peso por día)
const PLATA_COME={pie:0,destete:0.5,anio:0.7,potro:0.85,madre:1,cria:1.3,trabaja:1.2};
// Sueldos y veterinaria se reparten por porcentaje entre los grupos (Tomás, 27/12: potrillos y madres juntos no más de 15-20%
// del trabajo de los chicos; lo fuerte es la hechura y los jugadores. Medicamentos: madres y potrillos ~40%). Ajustables.
const PLATA_GRUPOS=[['pot','🐣','Potrillos'],['mad','🤰','Madres'],['hec','🐎','Hechura'],['jug','🏑','Jugando']];
const PLATA_PCT={sueldos:{pot:7,mad:8,hec:45,jug:40},medic:{pot:15,mad:25,hec:25,jug:35},vet:{pot:15,mad:25,hec:25,jug:35}};
const PLATA_PCT_TXT={sueldos:['👷','Sueldos de los chicos'],medic:['💊','Medicamentos'],vet:['🩺','Veterinario: honorarios y viáticos']};
const platCap=t=>String(t||'').toLowerCase().replace(/(^|\s)\S/g,x=>x.toUpperCase());
const PLATA_DOBLES=['BLUSERA','PSICODELICA','PARANOICA'];   // Tomás 27/12: son hechura que pasaron a madres
const platGrupo=c=>({pie:'pot',joven:'pot',madre:'mad',hechura:'hec',jugador:'jug'})[platEtapa(c)];
function platEtapa(c){const m=platMeses(c.nac);if(m!=null&&m<6)return 'pie';if(c.categoria==='Potrillos'||(m!=null&&m<24))return 'joven';
  if(c.categoria==='Hechura')return 'hechura';if(c.categoria==='Jugadores')return 'jugador';return 'madre'}
const PLATA_COME_TXT=[['🐣','Potrillo al pie (0 a 6 meses)','pie','toma leche: va en la madre'],['🐴','Destetado (6 meses a 1 año)','destete','pesa 200 a 250 kg'],['🐎','De 1 a 2 años','anio','pesa 300 a 350 kg'],['🤰','Madre preñada o vacía','madre',''],['🍼','Madre con cría al pie','cria','dar leche la hace comer más'],['🏑','Hechura y jugando','trabaja','trabaja y gasta más']];
function platMeses(nac){if(!nac)return null;const a=new Date(nac),b=new Date(hoy());return (b-a)/2629800000}
function platCome(c,todos){const k=PLATA_COME,m=platMeses(c.nac),nom=String(c.nombre||'').toUpperCase();
  if(m!=null&&m<24)return m<6?k.pie:m<12?k.destete:k.anio;
  if(c.categoria==='Potrillos'||/POTRANCA/.test(nom))return k.potro;
  const conCria=(todos||[]).some(x=>{const mx=platMeses(x.nac);return mx!=null&&mx<6&&(String(x.madre||'').toUpperCase()===nom||String(x.nombre||'').toUpperCase().startsWith('CRÍA DE '+nom))});
  if(c.categoria==='Madres'||conCria||(c.categoria==='Pensionadas'&&!/PENSIONADO/.test(nom)))return conCria?k.cria:k.madre;
  return k.trabaja}
function platCosto(){const h=hoy(),desde=platMas(h,-365),cfg=platCfg(),cot=platCotiz();
  // cada gasto en pesos se pasa a dólares del mes en que se pagó, y de ahí a pesos de hoy
  const aHoy=m=>m.moneda==='U$S'?(+m.monto||0)*cot:(+m.monto||0)/platDolarMes(m.fecha)*cot;
  const todos=platMovs().filter(m=>m.tipo==='gasto'&&m.fecha<=h).map(m=>({...m,moneda:'$',monto:aHoy(m)}));
  // las siembras de pastura (PPI, alfalfa, verdeos) duran 2-3 años: se reparten en 3 años
  const esSiembra=m=>platRubro(m)==='Campo'&&/siembra|ppi|pastura|alfalfa|verdeo/i.test(m.detalle||'');
  const siembra3=platSum(todos.filter(m=>esSiembra(m)&&m.fecha>platMas(h,-365*3)))/3,siembra12=platSum(todos.filter(m=>esSiembra(m)&&m.fecha>desde));
  const g=todos.filter(m=>m.fecha>desde&&!esSiembra(m)).concat(siembra3?[{tipo:'gasto',rubro:'Campo',detalle:'Siembras (un tercio)',moneda:'$',monto:siembra3,fecha:h}]:[]);
  // inseminación: la parte de las madres de la última temporada que se inseminó (la monta natural no paga)
  const temp=+h.slice(0,4),sv=(S.servicios||[]).filter(x=>+x.temporada===temp),insPart=sv.length?sv.filter(x=>x.tipo!=='Monta natural').length/sv.length:1;
  const quinta=activos().filter(c=>c.categoria!=='Pensionadas'&&c.categoria!=='Doma'),n=Math.max(1,quinta.length);
  const rub={};for(const r of PLATA_COMUN)rub[r]=platSum(g.filter(m=>platRubro(m)===r))/12/n;   // por caballo, por mes
  // Campo (la comida: pastura tipo alfalfa + algo de rollo) se reparte según cuánto come cada uno, contra un adulto = 1.
  // Lo comen todos los que están en la quinta, también los pensionados de Pistone.
  const enQuinta=activos().filter(c=>c.categoria!=='Doma');
  const comen=enQuinta.map(c=>[c,platCome(c,enQuinta)]),uds=comen.reduce((a,x)=>a+x[1],0)||1;
  const campo12=rub.Campo*12*n,campoUd=campo12/12/uds;   // por adulto, por mes
  const udsProp=comen.filter(x=>x[0].categoria!=='Pensionadas').reduce((a,x)=>a+x[1],0),udsPen=uds-udsProp;
  const cuenta={};for(const c of quinta){const k=platGrupo(c);cuenta[k]=(cuenta[k]||0)+1}
  // las madres que en realidad son hechura (se preñaron en la doma y vuelven): cuentan en los dos grupos
  const dobles=quinta.filter(c=>c.categoria==='Madres'&&PLATA_DOBLES.includes(String(c.nombre||'').toUpperCase()));cuenta.hec=(cuenta.hec||0)+dobles.length;
  const vetG=g.filter(m=>platRubro(m)==='Veterinaria'),honor=platSum(vetG.filter(m=>/veterinario|honorar|vi[aá]tic/i.test(m.detalle||'')&&!/producto|medicament|insumo/i.test(m.detalle||''))),medic=platSum(vetG)-honor;
  const tot12={sueldos:rub.Sueldos*12*n,medic,vet:honor};
  // por caballo, por mes, en cada grupo y rubro
  const xg={};for(const [k] of PLATA_GRUPOS){xg[k]={};for(const r in PLATA_PCT)xg[k][r]=tot12[r]*PLATA_PCT[r][k]/100/12/Math.max(1,cuenta[k]||0)}
  const suUd=xg.jug.sueldos,veUd=xg.jug.medic+xg.jug.vet;
  const base=suUd+veUd+campoUd*PLATA_COME.trabaja,comun=(rub.Sueldos+rub.Veterinaria)*12*n+campo12;
  const afuera=platSum(g.filter(m=>['Parque','Servicios','Alquileres','Impuestos'].includes(platRubro(m))));
  const herr=S.eventos.filter(e=>!e.anulado&&+e.precio>0&&/Herrad|Desvas/i.test(e.tipo||'')&&e.fecha>desde&&e.fecha<=h);
  const herrMes=cats=>{const l=quinta.filter(c=>cats.includes(c.categoria)),ids=new Set(l.map(c=>c.id));return {n:l.length,v:herr.filter(e=>ids.has(e.caballoId)).reduce((s,e)=>s+(+e.precio),0)/12/Math.max(1,l.length)}};
  const hz={mad:herrMes(['Madres']),pot:herrMes(['Potrillos']),hec:herrMes(['Hechura','Descanso']),jug:herrMes(['Jugadores'])};
  const domaU=+cfg.domaUSD||1500,insU=+cfg.inseminacion||700;
  // las etapas: meses que la quinta mantiene al caballo y lo propio de cada una
  // m = meses en la quinta; cu = meses × lo que come (contra un adulto)
  const vivir=(m,h,cu,cuTxt,gr)=>[['👷 Sueldos de los chicos ('+PLATA_PCT.sueldos[gr]+'% entre '+(cuenta[gr]||0)+')',xg[gr].sueldos*m],['🌾 Comida: pastura y rollo'+(cuTxt?' · '+cuTxt:''),campoUd*cu],['💊 Medicamentos',xg[gr].medic*m],['🩺 Veterinario',xg[gr].vet*m],...(h?[[h[0],h[1]*m]]:[])];
  const E=[
    {k:'mad',emo:'🤰',t:'La madre',edad:'11 meses de preñez',txt:'Lo que cuesta la yegua por cada potrillo: la preñez y el tiempo que queda vacía (no todas quedan preñadas): 1,4 años.',m:16.8,
     l:[...vivir(16.8,['🔨 Desvases',hz.mad.v],6*PLATA_COME.cria+10.8*PLATA_COME.madre,'6 meses con cría al pie','mad'),['🧪 Porrón: semen U$S 500 + U$S 200 al confirmar · se insemina '+Math.round(insPart*100)+'%'+(sv.length?' ('+sv.filter(x=>x.tipo!=='Monta natural').length+' de '+sv.length+')':''),insU*cot*insPart,!insU]]},
    {k:'pot',emo:'🐣',t:'Potrillo',edad:'de 0 a 2 años',txt:'Al pie de la madre hasta el destete y después en el campo, hasta que se va a domar (a los 2, 2 y medio).',m:24,l:vivir(24,['🔨 Desvases',hz.pot.v],6*PLATA_COME.destete+12*PLATA_COME.anio,'al pie no cuenta, toma leche','pot')},
    {k:'per',emo:'🕊️',t:'Los que no llegan',edad:'',txt:'',m:0,l:[]},
    {k:'dom',emo:'🏇',t:'Potro en doma',edad:'de 2 a 3 años',txt:'Con Piri en 9 de Julio: la quinta paga la doma.',m:0,l:[['🏇 Doma',domaU*cot]]},
    {k:'hec',emo:'🐴',t:'Hechura',edad:'de 3 a casi 5 años',txt:'Vuelve a la quinta: trabajo, taqueo y las primeras prácticas.',m:24,l:vivir(24,['🔨 Herrero',Math.max(hz.hec.v,hz.jug.v)],24*PLATA_COME.trabaja,'','hec')},
    {k:'jug',emo:'🏑',t:'Jugando',edad:'de 5 a 7 años',txt:'Jugando al polo bien, ya se puede vender.',m:24,l:vivir(24,['🔨 Herrero',hz.jug.v],24*PLATA_COME.trabaja,'','jug')}];
  const tot=e=>e.l.reduce((s,x)=>s+(x[1]||0),0);
  const per=E.find(e=>e.k==='per'),uno=tot(E[0])+tot(E[1]),u=v=>platU(v/cot);
  per.edad='de cada 5, llega 1 menos';
  per.txt='Este año murieron 2 de 10 potrillos: 1 de cada 5. Lo que se gastó en el que se muere no se pierde: lo pagan los 4 que siguen.';
  per.l=[['Cada potrillo, hasta los 2 años (madre + potrillo)',uno],['Nacen 5: 5 × '+u(uno),uno*5],['Llegan 4: '+u(uno*5)+' ÷ 4',uno*1.25],['Lo que suma a cada uno: '+u(uno*1.25)+' − '+u(uno),uno*0.25]];
  E.forEach(e=>e.tot=e.k==='per'?uno*0.25:tot(e));
  const total=E.reduce((s,e)=>s+e.tot,0);
  return {E,rub,base,suUd,veUd,cuenta,xg,tot12,dobles,siembra3,siembra12,insPart,comun,afuera,n,hz,campoUd,campo12,uds,udsProp,udsPen,nQuinta:enQuinta.length,domaU,insU,total,totalU:total/cot,cot,desde,
    criarU:total/cot}}
function pantallaCosto(){const q=platCosto(),U=v=>platU(v/q.cot);let ac=0;
  const etapa=e=>{ac+=e.tot;return `<div class="card" style="margin-top:8px;padding:12px 14px">
    <div style="display:flex;align-items:center;gap:10px"><div class="av" style="font-size:20px">${e.emo}</div><div class="grow" style="flex:1;min-width:0"><b>${e.t}</b><div class="sub">${e.edad}${e.m?(e.edad?' · ':'')+(e.m>=12?(x=>x.toLocaleString('es-AR')+(x===1?' año':' años'))(Math.round(e.m/1.2)/10)+' en la quinta':e.m+' meses'):''}</div></div>
     <div style="text-align:right;white-space:nowrap"><b>${U(e.tot)}</b><div class="sub">${platC(e.tot)}</div></div></div>
    <div class="sub" style="margin:6px 0 4px">${e.txt}</div>
    ${e.l.map(([t,v,falta])=>`<div style="display:flex;justify-content:space-between;gap:8px;font-size:13px;padding:3px 0;border-top:1px solid #0000000d"><span>${t}</span><span style="white-space:nowrap">${falta?'<i class="sub">falta el dato</i>':e.k==='per'?U(v):platC(v)}</span></div>`).join('')}
    <div class="sub" style="text-align:right;margin-top:4px">acumulado: <b>${U(ac)}</b></div></div>`};
  const ventas=S.caballos.filter(c=>c.estado==='Vendido'&&c.bajaFecha&&c.bajaFecha>q.desde).map(c=>{const t=String(c.bajaPrecio||''),u=platNum(t);return {c,u:/US|U\$S|USD/i.test(t)||u<1e5?u:u/q.cot}}).filter(x=>x.u>0).sort((a,b)=>b.u-a.u);
  pantalla('Cuánto sale un caballo',`<div class="plx">
   <div class="card hero" style="margin-top:6px"><div class="k">Un caballo, desde que se preña la madre hasta venderlo jugando (≈7 años)</div><div class="big">${U(q.total)}</div><div style="font-size:13px;color:#cfdccb">${platC(q.total)}${q.insU?'':' · sin la inseminación'}</div></div>
   <div class="mh">Cada uno, por mes</div>
   <div class="card" style="margin-top:4px;padding:8px 14px">
    <div style="display:grid;grid-template-columns:1fr auto auto auto auto;gap:4px 10px;font-size:13px;align-items:center">
     <span></span><span class="sub">👷</span><span class="sub">🌾</span><span class="sub">💊🩺</span><b class="sub">Total</b>
     ${PLATA_GRUPOS.map(([k,emo,t])=>{const c={pot:PLATA_COME.anio,mad:PLATA_COME.madre,hec:PLATA_COME.trabaja,jug:PLATA_COME.trabaja}[k],x=[q.xg[k].sueldos,q.campoUd*c,q.xg[k].medic+q.xg[k].vet];return `<span>${emo} ${t}</span>${x.map(v=>`<span style="text-align:right">${platC(v).replace('$ ','')}</span>`).join('')}<b style="text-align:right">${platC(x[0]+x[1]+x[2])}</b>`}).join('')}
    </div>
    <div class="sub" style="margin-top:6px">👷 sueldos · 🌾 comida · 💊🩺 medicamentos y veterinario. El herrero va aparte, en cada etapa.</div></div>
   <div class="mh">Sueldos y veterinaria: qué parte va a cada grupo</div>
   <div class="card" style="margin-top:4px;padding:8px 14px">
    <div class="sub" style="margin-bottom:6px">El total de los últimos 12 meses se reparte por porcentaje entre los grupos. Lo de cada grupo se divide entre los caballos que tiene hoy. El trabajo fuerte de los chicos está en la hechura y los jugadores (vareo, taqueo, prácticas, lavado); potrillos y madres juntos no llevan más de 15-20%.</div>
    <div style="display:grid;grid-template-columns:1fr auto auto auto;gap:3px 12px;font-size:13px;align-items:center">
     <span></span>${Object.keys(PLATA_PCT).map(r=>`<span class="sub" style="text-align:right">${PLATA_PCT_TXT[r][0]}</span>`).join('')}
     ${PLATA_GRUPOS.map(([k,emo,t])=>`<span style="border-top:1px solid #0000000d;padding-top:3px">${emo} ${t} <span class="sub">· ${q.cuenta[k]||0}${k==='hec'&&q.dobles.length?' ('+(q.cuenta[k]-q.dobles.length)+' + '+q.dobles.length+' madres)':''}</span></span>${Object.keys(PLATA_PCT).map(r=>`<b style="text-align:right;border-top:1px solid #0000000d;padding-top:3px">${PLATA_PCT[r][k]}%</b>`).join('')}`).join('')}
     <span style="border-top:1px solid #0000001a;padding-top:3px" class="sub">En 12 meses</span>${Object.keys(PLATA_PCT).map(r=>`<span class="sub" style="text-align:right;border-top:1px solid #0000001a;padding-top:3px">${platC(q.tot12[r])}</span>`).join('')}
    </div>
    <div class="sub" style="margin-top:6px">${Object.keys(PLATA_PCT).map(r=>PLATA_PCT_TXT[r][0]+' '+PLATA_PCT_TXT[r][1]).join(' · ')}. Potrillos incluye los que están al pie. ${q.dobles.length?'Hechura cuenta también a '+q.dobles.map(c=>platCap(c.nombre)).join(', ')+': se preñaron en la doma y pasaron a madres, pero son hechura (cuentan en los dos grupos). ':''}Todo el sueldo de los chicos va a los caballos: del parque se ocupan los parqueros. Los de Pistone comen del mismo campo pero no llevan este trabajo.</div></div>
   <div class="mh">La comida: cuánto come cada uno</div>
   <div class="card" style="margin-top:4px;padding:8px 14px">
    <div class="sub" style="margin-bottom:6px">La dieta es pastura (tipo alfalfa, más húmeda) y algo de fibra seca de rollo. Todo lo del rubro Campo (fertilización, insumos, rollos y desmalezada de los últimos 12 meses, más un tercio de las siembras de pastura de los últimos 3 años, porque una pastura dura 2 o 3 años: ${platC(q.campo12)}) se reparte según lo que come cada uno, contra un caballo adulto:</div>
    ${PLATA_COME_TXT.map(([emo,t,k,por])=>`<div style="display:flex;justify-content:space-between;gap:8px;font-size:13px;padding:4px 0;border-top:1px solid #0000000d"><span>${emo} ${t}${por?`<span class="sub"> · ${por}</span>`:''}</span><b style="white-space:nowrap">${PLATA_COME[k]?(PLATA_COME[k]===1?'1 adulto':String(PLATA_COME[k]).replace('.',',')):'—'}</b></div>`).join('')}
    <div class="sub" style="margin-top:6px">Hoy comen en la quinta ${q.nQuinta} caballos, como ${String(Math.round(q.uds)).replace('.',',')} adultos: ${Math.round(q.udsProp)} de los nuestros y ${Math.round(q.uds)-Math.round(q.udsProp)} de los pensionados de Pistone. ${platC(q.campo12)} ÷ 12 meses ÷ ${Math.round(q.uds)} = <b>${platC(q.campoUd)}</b> por adulto por mes. Un caballo come 2 a 2,5 kg de pasto seco por cada 100 kg de peso por día.</div></div>
   <div class="mh">Etapa por etapa</div>
   ${q.E.map(etapa).join('')}
   <div class="card" style="margin-top:8px;padding:10px 14px;font-size:13px"><b>No entra:</b> parque, luz y Starlink, alquileres y ARBA (${platC(q.afuera)} en el año), ni lo que pagan los pensionados. ${q.insU?'':'Falta el costo de la inseminación.'}</div>
   ${ventas.length?`<div class="mh">Las ventas del año contra este costo</div><div class="card" style="margin-top:4px;padding:4px 14px">${ventas.map(x=>{const d=x.u-q.totalU;return `<div class="row" data-open="${x.c.id}" style="cursor:pointer"><div class="av">🐴</div><div class="grow"><b>${esc(x.c.nombre)}</b><div class="sub">${platDD(x.c.bajaFecha)}/${x.c.bajaFecha.slice(2,4)}</div></div><div style="text-align:right;white-space:nowrap"><b>U$S ${Math.round(x.u).toLocaleString('es-AR')}</b><div class="sub" style="color:${d>=0?'#2f7a34':'#b3392f'}">${d>=0?'deja +':'pierde −'}${platU(Math.abs(d)).replace('U$S ','U$S ')}</div></div></div>`}).join('')}</div>`:''}
   <p class="sub" style="margin-top:10px">Es para tener una idea: no todas las crías vienen de inseminación ni todas hacen el mismo camino. Se actualiza sola con lo que se carga en Plata. Cada gasto en pesos se pasa al dólar del mes en que se pagó; los totales en pesos están a dólar de hoy, $ ${Math.round(q.cot).toLocaleString('es-AR')} (${PLATA_COTIZ_TXT}).</p></div>`);
  const sh=document.querySelector('#modal .sheet');if(sh)sh.classList.add('plsheet')}
EXTRA_ACTS.platCosto=()=>pantallaCosto();
