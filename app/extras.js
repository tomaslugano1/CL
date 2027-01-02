/* Doña Cecilia — funciones agregadas después de la versión inicial:
   1) Descargar todo a Excel  2) Para hacer esta semana  3) Nombres parecidos
   4) Genealogía de 3 generaciones  7) Compartir ficha de venta  8) Recordatorios en el calendario.
   Usa las funciones y el estado (S, UI, db…) del script principal de index.html. */

window.EXTRA_ACTS={};

/* ================= 1) Excel ================= */
function cargarXLSX(){if(window.XLSX)return Promise.resolve();return new Promise((ok,no)=>{const s=document.createElement('script');s.src='xlsx.mini.min.js';s.onload=ok;s.onerror=no;document.head.appendChild(s)})}
const fx=d=>d?fmt(d):'';
function hoja(filas){const ws=XLSX.utils.json_to_sheet(filas.length?filas:[{'(vacío)':''}]);
  const cols=Object.keys(filas[0]||{'(vacío)':''});ws['!cols']=cols.map(k=>({wch:Math.min(50,Math.max(k.length,...filas.map(f=>String(f[k]??'').length))+2)}));return ws}
async function exportarExcel(){
  try{await cargarXLSX()}catch(e){toast('No se pudo preparar el Excel. Probá de nuevo con señal.');return}
  const porIds=[...new Set(S.eventos.map(e=>e.por).filter(Boolean))];let quien={};
  try{quien=await user?.profiles?.(porIds)||{}}catch(e){}
  const wb=XLSX.utils.book_new();
  const cab=[...S.caballos].sort((a,b)=>(a.estado==='Activo'?0:1)-(b.estado==='Activo'?0:1)||sortCab(a,b)).map(c=>({
    'Nombre':c.nombre,'Apodo':c.apodo||'','Estado':c.estado,'Categoría':c.categoria,'Lugar':c.lugar,'Sexo':c.sexo,'Pelaje':c.pelaje,
    'Nacimiento':fx(c.nac),'Camada':c.camada??'','RP':c.rp,'N° chip':c.chip,'Padre':c.padre,'Madre':c.madre,
    'Abuelo paterno':c.abueloP,'Abuela paterna':c.abuelaP,'Abuelo materno':c.abueloM,'Abuela materna':c.abuelaM,
    'Bisabuelos lado padre':(()=>{const ap=c.abueloP||padresDeNombre(c.padre).padre,bp=c.abuelaP||padresDeNombre(c.padre).madre;return [ap,bp].map(n=>{const x=padresDeNombre(n);return x.padre||x.madre?(x.padre||'?')+' × '+(x.madre||'?'):''}).filter(Boolean).join(' / ')})(),
    'Domador':c.domador,'Ritmo':['Hechura','Jugadores'].includes(c.categoria)?(RITMOS.find(r=>r[0]===((c.ritmo==='fuerte'?'normal':c.ritmo)||(c.categoria==='Jugadores'?'normal':'')))?.[1]||''):'','Entrada a doma':fx(c.ingresoDoma),'Alzada':c.alzada,'Prácticas':practicas(c),'Torneos':torneos(c),
    'Última desparasitación':fx(ultimo(c.id,'Desparasitación')),'Último desvase o herraje':fx(ultimo(c.id,'Desvasada')),'Última herrada':fx(ultimo(c.id,'Herrada')),'Últimas muelas':fx(ultimo(c.id,'Muelas')),
    'A la venta':c.venta?'Sí':'','Precio':c.precio||'','Fecha de baja':fx(c.bajaFecha),'Detalle de baja':c.bajaObs||'','Precio de venta':c.bajaPrecio||'','Comprador':c.bajaComprador||'','En descanso desde':fx(c.descansoDesde),'Volver a agarrar':fx(c.descansoHasta),'Embocadura':c.embocadura||'','Observaciones':c.obs}));
  XLSX.utils.book_append_sheet(wb,hoja(cab),'Caballos');
  const ev=[...S.eventos].sort((a,b)=>b.fecha.localeCompare(a.fecha)).map(e=>({'Fecha':fx(e.fecha),'Caballo':byId(e.caballoId)?.nombre||e.caballo,'Tipo':e.tipo,'Detalle':e.detalle,'Observación':e.obs,'Precio':+e.precio||'','Cargó':e.por?(quien[e.por]?.name||''):''}));
  XLSX.utils.book_append_sheet(wb,hoja(ev),'Eventos');
  const sv=[...S.servicios].sort((a,b)=>b.temporada-a.temporada||String(a.madre).localeCompare(b.madre)).map(s=>({'Temporada':s.temporada,'Madre':s.madre,'Padrillo':s.padrillo,'Fecha de servicio':fx(s.fecha),'Parto probable (FPP)':fx(s.fpp),'Estado':s.estado,'Observación':s.obs}));
  XLSX.utils.book_append_sheet(wb,hoja(sv),'Servicios');
  XLSX.utils.book_append_sheet(wb,hoja(S.padrillos.map(p=>({'Nombre':p.nombre,'Tipo':p.tipo,'Padre':p.padre,'Madre':p.madre,'Observación':p.obs}))),'Padrillos');
  XLSX.utils.book_append_sheet(wb,hoja([...S.notas].sort((a,b)=>b.fecha.localeCompare(a.fecha)).map(n=>({'Fecha':fx(n.fecha),'Tema':n.titulo,'Qué pasa':n.texto,'Estado':n.estado}))),'Notas');
  const blob=new Blob([XLSX.write(wb,{bookType:'xlsx',type:'array'})],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
  try{await downloads.save({filename:'Doña Cecilia '+hoy()+'.xlsx',data:blob});try{localStorage.setItem('dc-ultima-copia',hoy())}catch(e){}toast('Excel descargado');render()}
  catch(e){toast('No se pudo descargar el Excel.')}}
EXTRA_ACTS.excel=exportarExcel;
function diasSinCopia(){let u=null;try{u=localStorage.getItem('dc-ultima-copia')}catch(e){}return u?diff(hoy(),u):null}

/* ================= 2) Para hacer esta semana ================= */
const VERBO={'Desparasitación':'Desparasitar','Desvasada':'Desvasar','Herrada':'Herrar','Muelas':'Hacer muelas','Agarrar':'Agarrar del descanso'};
let TAREAS=[];
/* Mismas reglas que Sanidad: caballos activos que no están en Doma. Herrar solo a los que ya se herraron alguna vez.
   Suma los controles nuevos con registro y las dosis de preñez (pb.js). */
function tareasSemana(dias=7){const lim=addDays(hoy(),dias),g={},extra={};let sinDato=0;
  for(const c of activos().filter(enCampo))for(const t of ['Desparasitación','Desvasada','Herrada','Muelas','Agarrar']){
    if((t==='Herrada'||t==='Muelas')&&!ultimo(c.id,t))continue;
    if(t==='Agarrar'){if(c.categoria!=='Descanso'||!c.descansoHasta||c.descansoHasta>lim)continue;const lugar=c.lugar||'Sin lugar',k=lugar+'|'+t;(g[k]=g[k]||{lugar,t,items:[]}).items.push({c,s:{p:c.descansoHasta,d:diff(c.descansoHasta,hoy())}});continue}
    const s=estadoSan(c,t);if(!s.p){if(t==='Desparasitación')sinDato++;continue}
    if(s.p>lim)continue;const lugar=c.lugar||'Sin lugar';const k=lugar+'|'+t;(g[k]=g[k]||{lugar,t,items:[]}).items.push({c,s})}
  for(const c of activos().filter(enCampo)){const lugar=c.lugar||'Sin lugar';
    for(const ct of ctrlDiasActivos(c)){if(!ultimo(c.id,ct.k))continue;const s=estadoSan(c,ct.k);if(!s.p||s.p>lim)continue;
      const k=lugar+'|'+ct.k;(extra[k]=extra[k]||{lugar,t:ct.k,items:[]}).items.push({c,s})}
    for(const x of dosisPrenez(c)){if(x.hecha||x.due<PRENEZ_DESDE||x.due>lim||x.d<-30)continue;
      const k=lugar+'|'+x.ct.k;(extra[k]=extra[k]||{lugar,t:x.ct.base||x.ct.k,etiqueta:x.ct.k,items:[]}).items.push({c,s:{p:x.due,d:x.d}})}}
  for(const x of Object.values(extra))VERBO[x.etiqueta||x.t]=VERBO[x.etiqueta||x.t]||('Dar '+(x.etiqueta||x.t));
  const grupos=[...Object.values(g),...Object.values(extra)].sort((a,b)=>a.lugar.localeCompare(b.lugar)||a.t.localeCompare(b.t));
  grupos.forEach(x=>x.items.sort((a,b)=>a.s.d-b.s.d));return{grupos,sinDato}}
function partosCerca(dias=14){const lim=addDays(hoy(),dias);return S.servicios.filter(s=>s.estado==='Preñada'&&s.fpp&&s.fpp<=lim).sort((a,b)=>a.fpp.localeCompare(b.fpp))}
// Para hacer esta semana, por PRIORIDAD (Tomás, 11/12: "si está todo en rojo parece que nada es importante").
// Arriba 4 números; después partos y tres niveles: muy atrasado (más de 15 días pasado), vencido (hasta 15), toca esta semana.
const NIVELES=[['muy','Muy atrasado','+15 días pasado'],['venc','Vencido','hasta 15 días'],['sem','Esta semana','en fecha']];
const nivelDe=s=>s.d< -15?'muy':s.d<0?'venc':'sem';
function panelTareas(){const {grupos,sinDato}=tareasSemana();const partos=partosCerca();const notas=S.notas.filter(n=>n.estado!=='Listo').length;
  const nom=gruposNombres().length;const sc=diasSinCopia(),varios=new Set(grupos.map(x=>x.lugar)).size>1;
  // cada tarea partida por nivel (los "✓ Hecho" usan TAREAS[k])
  TAREAS=[];for(const [k] of NIVELES)for(const g of grupos){const l=g.items.filter(y=>nivelDe(y.s)===k);if(l.length)TAREAS.push({...g,items:l,nivel:k})}
  const cnt=k=>TAREAS.filter(x=>x.nivel===k).reduce((a,x)=>a+x.items.length,0);
  const fila=(x,i,y)=>`<div class="li"><span class="a" data-open="${y.c.id}">${esc(y.c.nombre)}</span><span class="grow"></span>${y.s.n!=null?`<span class="tdias ${y.s.d<0?'venc':''}"><b>${y.s.n} ${y.s.n===1?'día':'días'}</b><span>${y.s.d<0?'venció':y.s.d===0?'vence hoy,':'vence'} a los ${y.s.cada}</span></span>`:`<span class="small ${y.s.d<0?'':'muted'}">${x.t==='Agarrar'?'vuelve el '+fmt(y.s.p):y.s.d<0?'vencida hace '+(-y.s.d)+' d':y.s.d===0?'vence hoy':'vence el '+fmt(y.s.p)}</span>`}${canWrite&&x.t!=='Agarrar'?`<button class="btn sm hecho" data-act="hecho" data-k="${i}" data-id="${y.c.id}" aria-label="Hecho hoy: ${esc(y.c.nombre)}">✓ Hecho</button>`:''}</div>`;
  const tarea=(x,i)=>`<details class="tarea"><summary><span class="grow"><b>${varios?esc(x.lugar)+' · ':''}${VERBO[x.etiqueta||x.t]||x.t}</b> · ${x.items.length} caballo${x.items.length>1?'s':''}</span>${x.items[0].s.n!=null&&x.nivel!=='sem'?`<span class="small muted">hasta ${Math.max(...x.items.map(y=>y.s.n||0))} d</span>`:''}<span class="go">›</span></summary>
      <div class="list">${x.items.map(y=>fila(x,i,y)).join('')}</div>
      ${canWrite&&x.t!=='Agarrar'?`<div class="row"><button class="btn pri" data-act="hecho" data-k="${i}">✓ Hecho hoy, ${x.items.length>1?'los '+x.items.length:'este'}</button><button class="btn" data-act="tarea" data-k="${i}">Con fecha o detalle…</button></div>`:''}</details>`;
  const niveles=NIVELES.map(([k,t,sub])=>{const xs=TAREAS.map((x,i)=>[x,i]).filter(([x])=>x.nivel===k).sort((a,b)=>Math.min(...a[0].items.map(y=>y.s.d))-Math.min(...b[0].items.map(y=>y.s.d)));if(!xs.length)return '';
    return `<div class="t-niv ${k}"><div class="t-nivh"><b>${t}</b><span>${sub}</span><em>${cnt(k)}</em></div>${xs.map(([x,i])=>tarea(x,i)).join('')}</div>`}).join('');
  const resumen=`<div class="t-res">${[['muy','Muy atrasado',cnt('muy')],['venc','Vencido',cnt('venc')],['sem','Esta semana',cnt('sem')],['parto','Partos',partos.length]].map(([k,t,n])=>`<div class="${k} ${n?'':'cero'}"><b>${n}</b><span>${t}</span></div>`).join('')}</div>`;
  const pBloque=partos.length?`<div class="t-niv parto"><div class="t-nivh"><b>Partos</b><span>14 días y atrasados</span><em>${partos.length}</em></div><div class="list">${partos.map(s=>{const d=diff(s.fpp,hoy());return `<div class="li"><div><span class="a" data-open-name="${esc(s.madre)}">${esc(s.madre)}</span><div class="sub">${esc(s.padrillo||'—')} · FPP ${fmt(s.fpp)}</div></div><span class="pill ${d<0?'p-bad':'p-warn'}">${d<0?'pasó hace '+(-d)+' d':d===0?'hoy':'faltan '+d+' d'}</span></div>`}).join('')}</div></div>`:'';
  const extras=[
    notas?`<div class="li"><span>${notas} nota${notas>1?'s':''} para revisar</span><button class="btn sm" data-tab="notas">Ver</button></div>`:'',
    nom?`<div class="li"><span>${nom} nombre${nom>1?'s':''} escrito${nom>1?'s':''} de distinta forma</span><button class="btn sm" data-act="nombres">Revisar</button></div>`:'',
    sinDato?`<div class="li"><span class="muted">${sinDato} caballo${sinDato>1?'s':''} sin dato de desparasitación</span><button class="btn sm" data-tab="sanidad">Ver</button></div>`:'',
    sc===null||sc>=30?`<div class="li"><span>${sc===null?'Nunca bajaste una copia de los datos en este aparato':'Hace '+sc+' días que no bajás una copia de los datos'}</span><button class="btn sm" data-act="excel">Bajar Excel</button></div>`:''].filter(Boolean).join('');
  try{navigator.setAppBadge&&(grupos.length?navigator.setAppBadge(grupos.reduce((n,x)=>n+x.items.length,0)):navigator.clearAppBadge())}catch(e){}
  return `<div class="panel tareas"><div class="head" style="margin-bottom:8px"><h3 style="margin:0">Para hacer esta semana</h3><div class="row" style="align-items:center"><span class="small muted">hasta el ${fmt(addDays(hoy(),7))}</span>${typeof botonComp==='function'?botonComp('semana'):''}</div></div>
    ${TAREAS.length||partos.length?resumen:''}${pBloque}${niveles||'<div class="muted small" style="padding:6px 0 10px">Nada de sanidad para esta semana.</div>'}${extras?`<div class="list" style="margin-top:6px">${extras}</div>`:''}</div>`}
{const st=document.createElement('style');st.textContent=`
.t-res{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin:4px 0 12px}
.t-res>div{border-radius:12px;padding:10px 4px;text-align:center;display:flex;flex-direction:column;gap:2px}
.t-res b{font-size:24px;line-height:1}.t-res span{font-size:11px;font-weight:600}
.t-res .muy,.t-niv.muy .t-nivh{background:rgba(178,58,58,.12);color:#B23A3A}
.t-res .venc,.t-niv.venc .t-nivh{background:rgba(194,106,0,.13);color:#B05F00}
.t-res .sem,.t-niv.sem .t-nivh{background:rgba(160,135,0,.13);color:#7E6A00}
.t-res .parto,.t-niv.parto .t-nivh{background:rgba(45,90,140,.12);color:#2D5A8C}
.t-res .cero{background:rgba(128,128,128,.10)!important;color:var(--muted,#888)!important}
.t-niv{margin:12px 0 4px}.t-nivh{display:flex;align-items:baseline;gap:8px;border-radius:10px;padding:9px 12px;border-left:5px solid currentColor;margin-bottom:6px}
.t-nivh b{font-size:13px;letter-spacing:1px;text-transform:uppercase}.t-nivh span{font-size:12px;opacity:.85;flex:1}.t-nivh em{font-style:normal;font-weight:800;font-size:16px}
@media (prefers-color-scheme: dark){:root:not([data-theme="light"]) .t-res .muy,:root:not([data-theme="light"]) .t-niv.muy .t-nivh{color:#F08A8A}:root:not([data-theme="light"]) .t-res .venc,:root:not([data-theme="light"]) .t-niv.venc .t-nivh{color:#F0A848}:root:not([data-theme="light"]) .t-res .sem,:root:not([data-theme="light"]) .t-niv.sem .t-nivh{color:#E0C44A}:root:not([data-theme="light"]) .t-res .parto,:root:not([data-theme="light"]) .t-niv.parto .t-nivh{color:#8DB5E8}}
:root[data-theme="dark"] .t-res .muy,:root[data-theme="dark"] .t-niv.muy .t-nivh{color:#F08A8A}:root[data-theme="dark"] .t-res .venc,:root[data-theme="dark"] .t-niv.venc .t-nivh{color:#F0A848}:root[data-theme="dark"] .t-res .sem,:root[data-theme="dark"] .t-niv.sem .t-nivh{color:#E0C44A}:root[data-theme="dark"] .t-res .parto,:root[data-theme="dark"] .t-niv.parto .t-nivh{color:#8DB5E8}`;document.head.appendChild(st)}
EXTRA_ACTS.tarea=d=>{const g=TAREAS[+d.k];if(g)eventoForm(g.items.map(x=>x.c.id),g.t)};
/* "✓ Hecho": carga el evento con la fecha de hoy, sin formulario (pedido de Tomás el 3/11). El herrero va con el precio de la lista.
   Si fue por error, se borra desde la ficha, en Eventos. */
EXTRA_ACTS.hecho=async(d,t)=>{const g=TAREAS[+d.k];if(!g||g.t==='Agarrar')return;const items=d.id?g.items.filter(x=>x.c.id===d.id):g.items;if(!items.length)return;
  t.disabled=true;const p=precios(),det=g.etiqueta||g.t;
  for(const {c} of items){const e={fecha:hoy(),caballoId:c.id,caballo:c.nombre,tipo:g.t,detalle:det,obs:'',por:uid||''};if(p[g.t])e.precio=p[g.t];await db.collection('eventos').doc(slugId('e')).set(e)}
  toast(`${VERBO[g.etiqueta||g.t]||det}: ${items.length>1?items.length+' caballos':items[0].c.nombre} ✓ cargado`)};
function contarTareas(){const {grupos}=tareasSemana();let n=0,v=0;for(const g of grupos)for(const i of g.items){n++;if(i.s.d<0)v++}return{n,v}}

/* ================= 3) Nombres parecidos ================= */
const ABREV={STA:'SANTA',STO:'SANTO',SN:'SAN',STGO:'SANTIAGO'};
function canon(n){return norm(n).replace(/[.,'"()\-_/]/g,' ').split(/\s+/).filter(Boolean).map(w=>ABREV[w]||w).join(' ')}
function lev(a,b){if(a===b)return 0;const m=a.length,n=b.length;if(Math.abs(m-n)>2)return 9;let p=Array.from({length:n+1},(_,j)=>j);
  for(let i=1;i<=m;i++){const q=[i];for(let j=1;j<=n;j++)q[j]=Math.min(p[j]+1,q[j-1]+1,p[j-1]+(a[i-1]===b[j-1]?0:1));p=q}return p[n]}
const CAMPOS_NOMBRE=['padre','madre','abueloP','abuelaP','abueloM','abuelaM'];
function nombresConocidos(){const m=new Map();const add=(n,peso)=>{n=String(n||'').trim();if(!n)return;const k=norm(n);const e=m.get(k)||{n,usos:0};e.usos+=peso;m.set(k,e)};
  for(const c of S.caballos){add(c.nombre,1);CAMPOS_NOMBRE.forEach(f=>add(c[f],1))}
  for(const p of S.padrillos){add(p.nombre,1);add(p.padre,1);add(p.madre,1)}
  for(const s of S.servicios){add(s.padrillo,1);add(s.madre,1)}
  return [...m.values()]}
/* Dos nombres parecen el mismo caballo: iguales salvo puntos/abreviaturas, una o dos letras de diferencia,
   o uno es el final del otro con el prefijo del haras (HULK / DOLFINA HULK). */
/* Un nombre de la biblioteca de genealogías, escrito como ya está en la app: si en la app dice HULK, no se mete DOLFINA HULK
   (lo mismo con LOSMACHITOS LIBANO / LOS MACHITOS LIBANO). Así al autocompletar no aparecen dos formas del mismo caballo. */
function comoEnLaApp(n,ks=nombresConocidos()){n=String(n||'').trim();if(!n)return n;const k=norm(n);if(ks.some(x=>norm(x.n)===k))return n;
  const ali=norm(ALIAS_PEDIGRI[k]||''),rev=Object.keys(ALIAS_PEDIGRI).filter(a=>norm(ALIAS_PEDIGRI[a])===k).map(norm);
  const m=ks.filter(x=>parecidos(n,x.n)||(ali&&norm(x.n)===ali)||rev.includes(norm(x.n))).sort((a,b)=>b.usos-a.usos)[0];return m?m.n:n}
function parecidos(a,b){const x=canon(a),y=canon(b);if(!x||!y||norm(a)===norm(b))return false;if(x===y)return true;
  // números distintos = caballos distintos (Cría 2021 / Cría 2023, DC 28 / DC 35)
  if((x.match(/\d+/g)||[]).join(' ')!==(y.match(/\d+/g)||[]).join(' '))return false;
  // macho / hembra del mismo nombre (PULPERO / PULPERA) son caballos distintos
  const sx=w=>w.replace(/[AO]\b/g,'*');if(sx(x)===sx(y))return false;
  const L=Math.max(x.length,y.length);if(L>=6&&lev(x,y)<=(L>=12?2:1))return true;
  // uno es el otro con el prefijo del haras adelante (HULK / DOLFINA HULK)
  const [corto,largo]=x.length<y.length?[x,y]:[y,x];const lo=x.length<y.length?b:a;
  if(/[()]/.test(lo)||/\d/.test(largo)||corto.length<4||!largo.endsWith(' '+corto))return false;
  return largo.slice(0,-corto.length-1).split(' ').length===1}
function nombresOk(){return new Set(S.config.nombresOk||[])}
function gruposNombres(){const ks=nombresConocidos();const n=ks.length,par=ks.map((_,i)=>i);const f=i=>par[i]===i?i:(par[i]=f(par[i]));
  for(let i=0;i<n;i++)for(let j=i+1;j<n;j++)if(parecidos(ks[i].n,ks[j].n))par[f(i)]=f(j);
  const g={};ks.forEach((k,i)=>{(g[f(i)]=g[f(i)]||[]).push(k)});const ok=nombresOk();
  return Object.values(g).filter(x=>x.length>1).map(x=>x.sort((a,b)=>b.usos-a.usos)).filter(x=>!ok.has(firma(x)))}
const firma=g=>g.map(x=>norm(x.n)).sort().join('|');
/* Aviso "¿Es …?" debajo de Padre, Madre y abuelos al escribir */
function conectarSugerencias(){for(const k of CAMPOS_NOMBRE){const el=document.getElementById('f-'+k);if(!el)continue;
  const lab=el.closest('label');const hint=document.createElement('div');hint.className='sug';hint.hidden=true;lab.after(hint);
  const ver=()=>{const v=el.value.trim();hint.hidden=true;if(!v)return;const ks=nombresConocidos();const mio=ks.find(x=>norm(x.n)===norm(v));
    const c=ks.filter(x=>parecidos(v,x.n)&&x.usos>=(mio?.usos||0)).sort((a,b)=>b.usos-a.usos)[0];if(!c)return;
    hint.innerHTML=`¿Es <b>${esc(c.n)}</b>? <span class="muted">(aparece ${c.usos} ${c.usos>1?'veces':'vez'})</span> <button type="button" class="btn sm">Usar ese</button>`;hint.hidden=false;
    hint.querySelector('button').onclick=()=>{el.value=c.n;hint.hidden=true;el.dispatchEvent(new Event('change'))}};
  el.addEventListener('change',ver);el.addEventListener('blur',ver);ver()}}
function revisarNombres(){const gs=gruposNombres();UI.ficha=null;
  $('#modal').innerHTML=`<div class="ov" data-close-ov><div class="sheet narrow"><div class="sheet-h"><h2>Nombres parecidos</h2><button class="x" data-act="close" aria-label="Cerrar">×</button></div>
   <div class="sheet-b">${gs.length?`<p class="note" style="margin:0">Estos nombres parecen ser el mismo caballo escrito de distinta forma. Elegí cómo queda y tocá “Unificar”: se corrige en padres, madres, abuelos, servicios y padrillos. El nombre propio de cada ficha no se toca. Si son caballos distintos, tocá “Son distintos” y no vuelve a aparecer.</p>
   ${gs.map((g,i)=>`<div class="panel ngrupo">${g.map((x,j)=>`<label class="nopt"><input type="radio" name="ng${i}" value="${j}" ${j?'':'checked'}><span class="grow">${esc(x.n)}</span><span class="small muted">${x.usos} ${x.usos>1?'veces':'vez'}</span></label>`).join('')}
     <div class="row" style="margin-top:10px"><button class="btn" data-act="nombresDistintos" data-k="${i}">Son distintos</button><button class="btn pri" data-act="unificar" data-k="${i}">Unificar</button></div></div>`).join('')}`
   :'<div class="empty">No hay nombres parecidos para revisar. 👌</div>'}</div></div></div>`;
  revisarNombres.gs=gs}
EXTRA_ACTS.nombres=revisarNombres;
EXTRA_ACTS.nombresDistintos=async d=>{const g=revisarNombres.gs[+d.k];await db.doc('config/app').set({...S.config,nombresOk:[...(S.config.nombresOk||[]),firma(g)]});S.config.nombresOk=[...(S.config.nombresOk||[]),firma(g)];toast('Listo, quedan como distintos');revisarNombres()};
EXTRA_ACTS.unificar=async d=>{const g=revisarNombres.gs[+d.k];const j=+(document.querySelector(`input[name=ng${d.k}]:checked`)?.value||0);const bueno=g[j].n;
  const malos=new Set(g.filter((_,i)=>i!==j).map(x=>norm(x.n)));const fix=v=>v&&malos.has(norm(v));let n=0;
  for(const c of S.caballos){const u={};for(const f of CAMPOS_NOMBRE)if(fix(c[f]))u[f]=bueno;if(Object.keys(u).length){await db.collection('caballos').doc(c.id).update(u);n++}}
  for(const s of S.servicios){const u={};if(fix(s.padrillo))u.padrillo=bueno;if(fix(s.madre))u.madre=bueno;if(Object.keys(u).length){await db.collection('servicios').doc(s.id).update(u);n++}}
  for(const p of S.padrillos){const u={};for(const f of ['nombre','padre','madre'])if(fix(p[f]))u[f]=bueno;if(Object.keys(u).length){await db.collection('padrillos').doc(p.id).update(u);n++}}
  toast(`Unificado como ${bueno} (${n} registro${n===1?'':'s'})`);setTimeout(revisarNombres,300)};

/* Cambiar el nombre de un caballo, padrillo o ancestro en todas las fichas, servicios y padrillos que lo mencionan
   (al renombrar una madre, sus servicios y sus hijos siguen siendo suyos) */
async function renombrarEnTodos(viejo,nuevo){const k=norm(viejo);let n=0;if(!k||!nuevo)return 0;
  for(const c of S.caballos){const u={};for(const f of CAMPOS_NOMBRE)if(norm(c[f])===k)u[f]=nuevo;if(Object.keys(u).length){await db.collection('caballos').doc(c.id).update(u);n++}}
  for(const s of S.servicios){const u={};if(norm(s.padrillo)===k)u.padrillo=nuevo;if(norm(s.madre)===k)u.madre=nuevo;if(Object.keys(u).length){await db.collection('servicios').doc(s.id).update(u);n++}}
  for(const p of S.padrillos){const u={};for(const f of ['padre','madre',...PAD_GEN.map(x=>x[0])])if(norm(p[f])===k)u[f]=nuevo;if(Object.keys(u).length){await db.collection('padrillos').doc(p.id).update(u);n++}}
  return n}

/* ================= 4) Genealogía de 3 generaciones ================= */
function arbol4(c,padre,madre){
  const gp=padre||padresDeNombre(c.padre),gm=madre||padresDeNombre(c.madre);
  const a=[c.abueloP||gp.padre||'',c.abuelaP||gp.madre||'',c.abueloM||gm.padre||'',c.abuelaM||gm.madre||''];
  const b=a.flatMap(n=>{const x=padresDeNombre(n);return[x.padre||'',x.madre||'']});
  const box=(cls,rol,n,sx,ext)=>{const o=n&&findByName(n),reg=!o&&n&&typeof regTiene==='function'&&regTiene(n);
    const act=o?`data-open="${o.id}"`:reg?`data-rega="${esc(n)}"`:'';
    const pie=o?'ver ficha →':reg?'ver en registro →':'';
    return `<${act?'button type="button"':'div'} class="n ${cls} ${n?sx:'unk'}" ${act}><span>${rol}</span><b>${n?esc(n):'Desconocido'}</b>${pie?`<i>${pie}</i>`:''}</${act?'button':'div'}>`};
  const rolA=['Abuelo paterno','Abuela paterna','Abuelo materno','Abuela materna'];
  return `<div class="tree4"><div class="n me ${c.sexo==='Macho'?'M':c.sexo==='Hembra'?'H':''}"><span>Este caballo</span><b>${esc(c.nombre)}</b></div>`
   +box('p1','Padre',c.padre,'M')+box('p2','Madre',c.madre,'H')
   +a.map((n,i)=>box('a'+(i+1),rolA[i],n,i%2?'H':'M')).join('')
   +b.map((n,i)=>box('b'+(i+1),i%2?'Bisabuela':'Bisabuelo',n,i%2?'H':'M')).join('')+'</div>'}

/* ================= Genealogía completa de padrillos ================= */
/* Cada padrillo guarda padres, 4 abuelos y 8 bisabuelos. Con eso se arma un índice nombre → padres
   que usan los árboles de sus hijos (y de cualquier caballo que tenga esos ancestros). */
const PAD_GEN=[['abueloP','Abuelo paterno'],['abuelaP','Abuela paterna'],['abueloM','Abuelo materno'],['abuelaM','Abuela materna'],
  ['bis1','Bisabuelo (padre del abuelo paterno)'],['bis2','Bisabuela (madre del abuelo paterno)'],['bis3','Bisabuelo (padre de la abuela paterna)'],['bis4','Bisabuela (madre de la abuela paterna)'],
  ['bis5','Bisabuelo (padre del abuelo materno)'],['bis6','Bisabuela (madre del abuelo materno)'],['bis7','Bisabuelo (padre de la abuela materna)'],['bis8','Bisabuela (madre de la abuela materna)']];
function camposGenPadrillo(p){return PAD_GEN.map(([k,l])=>({k,l,v:p?.[k]}))}
let _idx=null,_idxKey='';
function indiceGenealogia(){const key=JSON.stringify(S.padrillos);if(_idx&&key===_idxKey)return _idx;const m=new Map();
  const put=(n,pa,ma)=>{n=String(n||'').trim();if(!n||!(pa||ma))return;const k=norm(n);if(!m.has(k))m.set(k,{padre:pa||'',madre:ma||''})};
  // de la generación más cercana a la más lejana: si dos planillas no coinciden, gana la más directa
  for(const p of S.padrillos)put(p.nombre,p.padre,p.madre);
  for(const p of S.padrillos){put(p.padre,p.abueloP,p.abuelaP);put(p.madre,p.abueloM,p.abuelaM)}
  for(const p of S.padrillos){put(p.abueloP,p.bis1,p.bis2);put(p.abuelaP,p.bis3,p.bis4);put(p.abueloM,p.bis5,p.bis6);put(p.abuelaM,p.bis7,p.bis8)}
  // después, la biblioteca de genealogías (genealogias.js), con sus otras formas de escribir el nombre
  for(const [k,v] of PED_LIB)if(!m.has(k))m.set(k,{padre:v.padre,madre:v.madre});
  for(const [a,n] of Object.entries(ALIAS_PEDIGRI)){const v=PED_LIB.get(norm(n));if(v&&!m.has(norm(a)))m.set(norm(a),{padre:v.padre,madre:v.madre})}
  _idx=m;_idxKey=key;return m}
function padresDeNombre(n){if(!n)return{};const c=findByName(n);if(c&&(c.padre||c.madre))return{padre:c.padre||'',madre:c.madre||''};
  return indiceGenealogia().get(norm(n))||padresDe(n)||{}}
function arbolPadrillo(p){const c={nombre:p.nombre,sexo:'Macho',padre:p.padre,madre:p.madre,abueloP:p.abueloP,abuelaP:p.abuelaP,abueloM:p.abueloM,abuelaM:p.abuelaM};return arbol4(c,null,null)}

/* ================= 7) Ficha de venta: compartir directo ================= */
function puedeCompartirArchivos(){try{return !!navigator.canShare&&navigator.canShare({files:[new File([''],'x.png',{type:'image/png'})]})}catch(e){return false}}
EXTRA_ACTS.vshare=async d=>{const c=byId(d.id);toast('Preparando la imagen…');
  try{const b=await dibujarVenta(c);const f=new File([b],'Ficha de venta '+c.nombre.replace(/[\\/:*?"<>|]/g,'')+'.png',{type:'image/png'});
    await navigator.share({files:[f],text:ventaTexto(c)})}catch(e){if(e?.name!=='AbortError')toast('No se pudo compartir. Probá “Descargar imagen”.')}};

/* ================= 8) Recordatorios en el calendario ================= */
async function panelRecordatorios(){UI.ficha=null;
  $('#modal').innerHTML=`<div class="ov" data-close-ov><div class="sheet narrow"><div class="sheet-h"><h2>Recordatorios</h2><button class="x" data-act="close" aria-label="Cerrar">×</button></div><div class="sheet-b" id="rec-b"><div class="empty">Buscando tu link…</div></div></div></div>`;
  let k=null,err='';try{k=await window.DC_CLAVE_CAL()}catch(e){err=e?.message||String(e)}
  const b=$('#rec-b');if(!b)return;
  if(!k){b.innerHTML=`<div class="empty">${navigator.onLine?'Falta activar los recordatorios en la base de datos (un paso único en Supabase: correr <b>supabase/recordatorios.sql</b>, ver la guía).':'Necesitás señal para esto.'}</div>${err?`<p class="note">${esc(err)}</p>`:''}`;return}
  const url=location.origin+'/calendario.ics?k='+k,web=url.replace(/^https?:/,'webcal:');
  b.innerHTML=`<p style="margin:0">Suscribite una vez y tu calendario muestra solo, y se actualiza solo: <b>qué hay que desparasitar, desvasar y herrar cada día</b> (por lugar) y <b>los partos probables</b>. El calendario te avisa como cualquier otro evento.</p>
   <div class="panel"><h3>Android / Google Calendar</h3><p class="small" style="margin:0 0 10px">Hacelo <b>desde la compu</b>: se abre Google Calendar y tocás “Agregar”. Después aparece solo en el celular.</p>
    <a class="btn pri" style="width:100%" href="https://calendar.google.com/calendar/r?cid=${encodeURIComponent(web)}" target="_blank" rel="noopener">Agregar a Google Calendar</a></div>
   <div class="panel"><h3>iPhone</h3><a class="btn pri" style="width:100%" href="${web}">Agregar al Calendario del iPhone</a></div>
   <div class="panel"><h3>Link para copiar</h3><input readonly value="${esc(url)}" onclick="this.select()"><div class="row" style="margin-top:8px"><button class="btn sm" data-act="copiarCal" data-u="${esc(url)}">Copiar link</button></div>
    <p class="note">No lo compartas fuera del equipo: con este link se ven los nombres de los caballos y las fechas.</p></div>
   <p class="note">Tip: en Google Calendar, en la configuración de este calendario, poné una notificación “1 día antes a las 8:00” para que te avise al celular.</p>`}
EXTRA_ACTS.recordatorios=panelRecordatorios;
EXTRA_ACTS.copiarCal=async d=>{try{await navigator.clipboard.writeText(d.u);toast('Link copiado')}catch(e){toast('Seleccioná el link y copialo')}};

/* ================= Notificaciones en el celular ================= */
async function panelNotificaciones(){UI.ficha=null;const P=window.DC_PUSH;
  $('#modal').innerHTML=`<div class="ov" data-close-ov><div class="sheet narrow"><div class="sheet-h"><h2>Notificaciones</h2><button class="x" data-act="close" aria-label="Cerrar">×</button></div><div class="sheet-b" id="not-b"><div class="empty">Revisando…</div></div></div></div>`;
  const b=$('#not-b');const que='<p style="margin:0">A las <b>8:00</b> te llega un aviso al celular, como uno de WhatsApp: <b>el día que vence</b> algo y <b>7 días antes</b> (también los partos), y <b>los lunes</b> un resumen de todo lo de la semana. Llega aunque la app esté cerrada. Se activa <b>en cada celular</b> por separado.</p>';
  if(!P||!P.soportado()){b.innerHTML=que+(P&&P.esIOS()&&!P.instalada()?`<div class="panel"><h3>En iPhone, primero instalá la app</h3><ol style="margin:0;padding-left:18px"><li>Abrí la app en <b>Safari</b>.</li><li>Botón compartir ⬆ → <b>Agregar a inicio</b>.</li><li>Abrí la app <b>desde ese ícono</b> y volvé acá.</li></ol><p class="note">Apple solo permite notificaciones en apps agregadas a la pantalla de inicio (iOS 16.4 o más nuevo).</p></div>`:'<div class="empty">Este navegador no permite notificaciones. En Android usá Chrome.</div>');return}
  let st='apagada';try{st=await P.estado()}catch(e){}
  if(st==='bloqueada'){b.innerHTML=que+`<div class="panel"><h3>Están bloqueadas</h3><p class="small" style="margin:0">Alguna vez se tocó "Bloquear". Para destrabarlo: en Android, mantené apretado el ícono de la app → <b>Info de la app → Notificaciones → Permitir</b>. En la compu: el candadito al lado de la dirección → <b>Notificaciones → Permitir</b>. Después volvé acá.</p></div>`;return}
  b.innerHTML=que+(st==='activa'
    ?`<div class="panel"><h3>✅ Activadas en este aparato</h3><div class="row" style="margin-top:8px"><button class="btn pri" data-act="pushProbar">Mandarme una de prueba</button><button class="btn" data-act="pushOff">Desactivar</button></div><p class="note" id="not-msg"></p></div>`
    :`<button class="btn pri" style="width:100%;min-height:48px" data-act="pushOn">Activar notificaciones en este celular</button><p class="note" id="not-msg">El celular te va a preguntar si permitís notificaciones: tocá <b>Permitir</b>.</p>`)}
EXTRA_ACTS.notificaciones=panelNotificaciones;
EXTRA_ACTS.pushOn=async()=>{const m=$('#not-msg');if(m)m.textContent='Activando…';try{await DC_PUSH.activar();toast('Notificaciones activadas');panelNotificaciones()}catch(e){if(e.message==='bloqueada')return panelNotificaciones();if(m)m.textContent='No se pudo activar: '+(e.message||e)+(navigator.onLine?'':' (necesitás señal)')}};
EXTRA_ACTS.pushOff=async()=>{try{await DC_PUSH.desactivar();toast('Notificaciones desactivadas en este aparato')}catch(e){toast('No se pudo desactivar')}panelNotificaciones()};
EXTRA_ACTS.pushProbar=async()=>{const m=$('#not-msg');if(m)m.textContent='Mandando…';try{const r=await DC_PUSH.probar();if(m)m.textContent=r.ok?'Enviada. Te tiene que llegar en unos segundos.':'No se pudo mandar a este aparato. Probá desactivar y volver a activar.'}catch(e){if(m)m.textContent=e.message||String(e)}};

/* ================= Ajustes de datos que se hacen una sola vez =================
   Corren solos al abrir la app (con datos cargados y permiso de escritura) y quedan anotados en
   config.ajustes para no repetirse. Así se corrigen datos sin tocar la base a mano. */
const AJUSTES={
  // 31/12: el antibiótico que se les dio a los dos potrillos con pus es Atoncilina L.V. (foto de la caja que mandó Tomás).
  'dic-atoncilina-3112':async()=>{
    for(const e of S.eventos.filter(e=>e.fecha==='2026-12-31'&&/^pus: antibi[oó]tico$/i.test((e.detalle||'').trim())))
      await db.collection('eventos').doc(e.id).update({detalle:'Pus: antibiótico Atoncilina L.V.'})},
  // Los ajustes ya aplicados en los datos reales se sacan del código (quedan anotados en config.ajustes y no vuelven a correr).
  // 15/12: la 25 es "la 25" nada más (Tomás). "Avispa" es como le dice Martín, el herrero: se le saca el apodo.
  'dic-25-sin-apodo':async()=>{const c=S.caballos.find(x=>x.id==='c-25');if(c&&c.apodo)await db.collection('caballos').doc(c.id).update({apodo:''})},
  // 11/11: herrero del 26/10/2026 que contó Tomás. Herrada = desvase + herraduras (un 2x1), con el precio de la herrada.
  // Lote apretar: China, Moria, Wanda, Susana, Vedette y Graciela. Y Marimorena, Contienda y Alegra (las tres desvasadas el 10/10).
  // La China tenía un desvase cargado por error con fecha de hoy (11/11): se borra, porque va la herrada del 26/10.
  'nov-herrada-2610':async()=>{
    const mal=S.eventos.find(e=>e.id==='e-mwc3e14h9zky'&&e.tipo==='Desvasada'&&e.fecha==='2026-11-11');
    if(mal)await db.collection('eventos').doc(mal.id).delete();
    const precio=precios()['Herrada'];
    for(const n of ['CHINA','MORIA','WANDA','SUSANA','VEDETTE','GRACIELA','MARIMORENA','CONTIENDA','ALEGRA']){
      const c=S.caballos.find(x=>norm(x.nombre)===n&&x.estado==='Activo');if(!c)continue;
      if(S.eventos.some(e=>e.caballoId===c.id&&e.tipo==='Herrada'&&e.fecha==='2026-10-26'))continue; // ya está
      await db.collection('eventos').doc(slugId('e')).set({fecha:'2026-10-26',caballoId:c.id,caballo:c.nombre,tipo:'Herrada',detalle:'Herrada (desvase + herraduras)',obs:'',...(precio?{precio}:{}),por:uid||''})}},
  // 11/11: Tomás: a Paranoica, Blusera y Psicodélica (preñadas en la doma) no se les dio el plan de vacunas de preñez
  // (se enteraron sobre la hora y ya están pariendo). Se saca el plan: no se avisa Encéfalo, Adenitis ni Desparasitación de preñez.
  'nov-sin-plan-prenez-doma':async()=>{
    for(const s of S.servicios.filter(x=>['PARANOICA','BLUSERA','PSICODELICA'].includes(norm(x.madre))&&+x.temporada===2026&&!x.sinPlanPrenez))
      await db.collection('servicios').doc(s.id).update({sinPlanPrenez:true,obs:[s.obs,'Sin plan de vacunas de preñez (nos enteramos sobre la hora)'].filter(Boolean).join(' · ')})},
};
let _ajustando=false;
async function ajustesUnicos(){if(_ajustando||!canWrite||!db||!window.DC_NUBE_LISTA||!S.loaded.caballos||!S.loaded.eventos||!S.loaded.config||!S.loaded.servicios||!S.caballos.length)return;
  const hechos=new Set(S.config.ajustes||[]),pend=Object.keys(AJUSTES).filter(k=>!hechos.has(k));if(!pend.length)return;
  // Se anota cada ajuste apenas termina: si la app se cierra a la mitad, la próxima vez sigue desde ahí y no repite
  _ajustando=true;try{for(const k of pend){await AJUSTES[k]();hechos.add(k);S.config.ajustes=[...hechos];await db.doc('config/app').set({...S.config,ajustes:[...hechos]})}}
  catch(e){console.error('ajustes',e)}finally{_ajustando=false}}

/* ================= Ritmo de trabajo, días y precios del herrero ================= */
function bloqueRitmo(c){if(!['Hechura','Jugadores'].includes(c.categoria)||c.estado!=='Activo')return '';
  const actual=(c.ritmo==='fuerte'?'normal':c.ritmo)||(c.categoria==='Jugadores'?'normal':'');const dv=intervalo(c,'Desvasada'),hr=intervalo(c,'Herrada');
  return `<div class="ritmo"><div><b style="font-size:15px">Ritmo de trabajo</b><div class="small muted">Desvasar cada ${dv} días · ${+hr?'herrar cada '+hr+' días':'no se hierra'}</div></div>
   <div class="row">${c.categoria==='Hechura'?`<button class="chip ${!c.ritmo?'on':''}" data-act="ritmo" data-id="${c.id}" data-r="">Hechura</button>`:''}${RITMOS.map(([k,l])=>`<button class="chip ${actual===k?'on':''}" data-act="ritmo" data-id="${c.id}" data-r="${k}" ${canWrite?'':'disabled'}>${l}</button>`).join('')}</div></div>`}
EXTRA_ACTS.desherrar=async d=>{const c=byId(d.id);if(!confirm(`¿Le sacaron las herraduras a ${c.nombre}? La app deja de avisar el herraje hasta que se vuelva a herrar.`))return;
  await db.collection('eventos').doc(slugId('e')).set({fecha:hoy(),caballoId:c.id,caballo:c.nombre,tipo:'Desherrada',detalle:'Desherrado',obs:'',por:uid||''});toast(c.nombre+': desherrado');UI.ficha=c.id;renderFicha()};
EXTRA_ACTS.ritmo=async d=>{if(d.r==='descanso')return EXTRA_ACTS.aDescanso({id:d.id}); // ritmo Descanso = mandar a descanso (pantallas.js)
  if(!canWrite)return;const c=byId(d.id);await db.collection('caballos').doc(c.id).update({ritmo:d.r});toast(c.nombre+': ritmo '+(RITMOS.find(r=>r[0]===d.r)?.[1]||'de hechura').toLowerCase());UI.ficha=c.id;renderFicha()};
function panelDias(){const t=tablaInt(),k=S.config,p=precios(),dis=canWrite?'':'disabled';
  const filas=[['Potrillos','Potrillos'],['Madres','Madres'],['Hechura','Hechura'],['descanso','Descanso'],['normal','Normal'],['apretar','Apretar']];
  return `<div class="tablewrap"><table class="dias"><thead><tr><th></th><th>Desvasar cada</th><th>Herrar cada</th></tr></thead><tbody>
   ${filas.map(([g,l])=>`<tr><td><b>${l}</b></td><td><input id="i-${g}-desv" type="number" min="1" value="${t[g].desv}" ${dis}> días</td><td>${g==='Potrillos'||g==='Madres'?'<span class="muted small">no se hierran</span>':`<input id="i-${g}-herr" type="number" min="0" value="${t[g].herr||''}" placeholder="no" ${dis}> días`}</td></tr>`).join('')}
  </tbody></table></div>
  <p class="note">El ritmo (Descanso, Normal, Apretar) se elige en la ficha de cada caballo de hechura o jugador. Jugadores sin ritmo elegido = Normal. Vacío en "Herrar" = no se hierra. Solo se avisa el herraje de los caballos que ya se herraron alguna vez.</p>
  <div class="form" style="margin-top:10px"><label>Desparasitar madres (días)<input id="k-despMadres" type="number" min="1" value="${k.despMadres}" ${dis}></label>
   <label>Desparasitar resto (días)<input id="k-despResto" type="number" min="1" value="${k.despResto}" ${dis}></label>
   <label>Muelas (días)<input id="k-muelas" type="number" min="1" value="${k.muelas||365}" ${dis}></label>
   <label>Precio desvase ($)<input id="p-Desvasada" type="number" min="0" value="${p['Desvasada']}" ${dis}></label>
   <label>Precio herrada ($)<input id="p-Herrada" type="number" min="0" value="${p['Herrada']}" ${dis}></label></div>
  ${canWrite?'<div class="row" style="margin-top:10px"><button class="btn sm pri" data-act="savecfg">Guardar días y precios</button></div>':''}`}
/* En "Nuevo evento": completa el precio del herrero según el tipo (se puede cambiar) */
function conectarPrecio(){const t=document.getElementById('f-tipo'),p=document.getElementById('f-precio');if(!t||!p)return;
  const lab=p.closest('label');const poner=()=>{const v=precios()[t.value];if(p.dataset.tocado)return;p.value=v??'';lab.hidden=v===undefined&&!p.value};
  p.addEventListener('input',()=>{p.dataset.tocado=1});t.addEventListener('change',poner);poner()}
const $$=n=>'$'+Math.round(n||0).toLocaleString('es-AR');
/* Herrero en el Inicio: solo los precios (pedido de Tomás el 29/10: lo van a ver los empleados, sin cuentas de gasto) */
function panelHerrero(){const p=precios();
  return `<div class="panel" style="margin-bottom:18px"><h3>Herrero</h3><div class="list">
   <div class="li"><div><b>Desvasada</b></div><b style="font-size:17px">${$$(p['Desvasada'])}</b></div>
   <div class="li"><div><b>Herrada</b></div><b style="font-size:17px">${$$(p['Herrada'])}</b></div>
  </div></div>`}

/* ================= Panel de herramientas en Inicio ================= */
function panelHerramientas(){const sc=diasSinCopia();
  return `<div class="panel"><h3>Herramientas</h3><div class="list">
   <div class="li"><div>Descargar todo a Excel<div class="sub">Copia de seguridad con caballos, eventos, servicios, padrillos y notas.${sc!==null?' Última copia en este aparato: '+(sc===0?'hoy':'hace '+sc+' días')+'.':''}</div></div><button class="btn sm pri" data-act="excel">Excel</button></div>
   <div class="li"><div>Notificaciones en el celular<div class="sub">El día que vence, 7 días antes y resumen de los lunes.</div></div><button class="btn sm pri" data-act="notificaciones">Activar</button></div>
   <div class="li"><div>Recordatorios en el calendario<div class="sub">Sanidad y partos en tu Google Calendar o iPhone, con aviso.</div></div><button class="btn sm" data-act="recordatorios">Activar</button></div>
   <div class="li"><div>Nombres parecidos<div class="sub">Unificar padres y madres escritos de distinta forma.</div></div><button class="btn sm" data-act="nombres">Revisar</button></div>
  </div></div>`}

/* ================= Madres: ecografía y servicio rápido ================= */
EXTRA_ACTS.servMadre=d=>{UI.fichaVolver=UI.ficha;servicioForm(null,{madre:d.m})};
EXTRA_ACTS.eco=d=>{const s=S.servicios.find(x=>x.id===d.id);if(!s)return;const volver=UI.ficha;
  form('Ecografía · '+s.madre,[{k:'fecha',l:'Fecha del tacto o eco',type:'date',v:hoy(),req:1},{k:'resultado',l:'Resultado',type:'select',opts:['Preñada','Vacía','Perdió la preñez'],v:d.r||'Preñada'},
    {k:'sexo',l:'Sexo del potrillo (si se sabe)',type:'select',opts:['Indefinido','Macho','Hembra'],v:'Indefinido'},{k:'obs',l:'Observaciones (ej: 15 días, una vesícula · 2da eco ok)',full:1}],
   async e=>{const ecos=[...(s.ecos||[]),{fecha:e.fecha,resultado:e.resultado,sexo:e.resultado==='Preñada'&&e.sexo!=='Indefinido'?e.sexo:'',obs:e.obs||''}];const up={ecos};
     if(e.resultado==='Preñada'){up.estado='Preñada';if(!s.fpp&&s.fecha)up.fpp=addDays(s.fecha,GEST)}else{up.estado='Vacía';up.fpp=''}
     await db.collection('servicios').doc(s.id).update(up);
     const m=findByName(s.madre);if(m)await db.collection('eventos').doc(slugId('e')).set({fecha:e.fecha,caballoId:m.id,caballo:m.nombre,tipo:'Tacto / Eco',detalle:(e.resultado==='Preñada'?'Confirmación de preñez':'Eco: '+e.resultado.toUpperCase())+(s.padrillo?' · '+s.padrillo:''),obs:e.obs||'',por:uid||''});
     toast(s.madre+': '+e.resultado.toLowerCase());if(volver){UI.ficha=volver;renderFicha()}else closeModal()},
   `<p class="note">Servida el ${fmt(s.fecha)}${s.padrillo?' con '+esc(s.padrillo):''}${s.fecha?' · hoy van '+diff(hoy(),s.fecha)+' días':''}. Si da preñada, la FPP queda en ${fmt(s.fpp||(s.fecha?addDays(s.fecha,GEST):''))}.</p>`)};

/* ================= Asistente por audio (pedido de Tomás el 11/11/2026) =================
   Abre una "puerta" (supabase/asistente.sql) para que Claude cargue lo que Tomás le cuenta por audio, sin publicar la app.
   Solo puede crear eventos, servicios, partos, notas y padrillos, cambiar datos (sin dejarlos vacíos) y anular eventos
   (quedan en la papelera). No puede borrar caballos ni tocar usuarios, configuración, fotos ni premios.
   Todo queda a nombre de quien activó la puerta (Toto) y en un registro para deshacer. */
const ACC_TXT={crear:'Cargó',cambiar:'Cambió',anular:'Anuló'};
async function panelPuerta(){UI.ficha=null;const A=window.DC_ASISTENTE;
  $('#modal').innerHTML=`<div class="ov" data-close-ov><div class="sheet narrow"><div class="sheet-h"><h2>Asistente por audio</h2><button class="x" data-act="close" aria-label="Cerrar">×</button></div><div class="sheet-b" id="pta-b"><div class="empty">Revisando…</div></div></div></div>`;
  const b=$('#pta-b');let st=null,err='';try{st=await A.estado()}catch(e){err=e?.message||String(e)}
  const que=`<p style="margin:0 0 10px">Le contás a Claude lo que pasó (por audio o escrito) y lo carga en la app: herradas, desparasitaciones, vacunas, partos, servicios, movimientos, señas.</p>
    <ul class="small" style="margin:0 0 12px;padding-left:18px"><li>Queda cargado <b>a tu nombre</b>.</li><li><b>No puede borrar</b> caballos, servicios ni datos; un evento mal cargado lo anula y queda en la papelera.</li><li>No toca usuarios, configuración, fotos ni premios.</li><li>Todo queda en un registro y se puede deshacer.</li></ul>`;
  if(!b)return;
  if(err||!st){b.innerHTML=que+`<div class="panel"><h3>Falta un paso único</h3><p class="small" style="margin:0">Hay que correr <b>supabase/asistente.sql</b> en Supabase (te lo pasa Claude, con la guía).</p>${err?`<p class="note">${esc(err)}</p>`:''}</div>`;return}
  let reg=[];try{reg=await A.registro()}catch(e){}
  const lista=reg.length?`<div class="list">${reg.map(r=>{const d=r.despues||r.antes||{};return `<div class="li"><div>${ACC_TXT[r.accion]||esc(r.accion)} · ${esc(d.caballo||d.madre||d.nombre||d.titulo||r.id)}<div class="sub">${esc([d.detalle||d.tipo||d.estado||'',r.nota].filter(Boolean).join(' · '))}</div></div><span class="small muted">${fmt((r.cuando||'').slice(0,10))}</span></div>`}).join('')}</div>`:'<p class="muted small">Todavía no cargó nada.</p>';
  b.innerHTML=que+(st.activa?`<div class="panel"><h3>✓ Activado</h3><p class="small" style="margin:0 0 10px">Desde el ${fmt(String(st.desde||'').slice(0,10))}.</p>
      ${canWrite?`<div class="row"><button class="btn danger" data-act="puertaApagar">Apagar</button><button class="btn" data-act="puertaActivar">Clave nueva</button></div>`:''}</div>
      <div class="panel"><h3>Lo último que cargó</h3>${lista}</div>`
    :`<div class="panel"><h3>Apagado</h3>${canWrite?'<button class="btn pri ancho" data-act="puertaActivar">Activar</button>':'<p class="small muted">Lo activa un usuario que pueda cargar datos.</p>'}</div>${reg.length?`<div class="panel"><h3>Lo último que cargó</h3>${lista}</div>`:''}`)}
EXTRA_ACTS.puerta=panelPuerta;
EXTRA_ACTS.puertaActivar=async()=>{if(!confirm('¿Crear la clave del asistente? Si ya había una, la vieja deja de andar.'))return;
  let k;try{k=await window.DC_ASISTENTE.activar()}catch(e){toast('No se pudo: '+(e?.message||e));return}
  const b=$('#pta-b');if(!b)return;
  b.innerHTML=`<div class="panel"><h3>Tu clave del asistente</h3><p class="small" style="margin:0 0 8px">Se muestra <b>una sola vez</b>. Copiala y pegala en el <b>formulario seguro</b> que te abre Claude. <b>No la mandes por chat ni por WhatsApp.</b></p>
    <input id="pta-k" readonly value="${esc(k)}" onclick="this.select()" style="font-family:monospace;font-size:13px">
    <div class="row" style="margin-top:10px"><button class="btn pri" data-act="puertaCopiar">Copiar clave</button><button class="btn" data-act="puerta">Listo</button></div></div>`};
EXTRA_ACTS.puertaCopiar=async()=>{const i=$('#pta-k');if(!i)return;try{await navigator.clipboard.writeText(i.value);toast('Clave copiada')}catch(e){i.select();toast('Seleccioná la clave y copiala')}};
EXTRA_ACTS.puertaApagar=async()=>{if(!confirm('¿Apagar el asistente? Deja de poder cargar hasta que lo actives de nuevo.'))return;
  try{await window.DC_ASISTENTE.apagar();toast('Asistente apagado')}catch(e){toast('No se pudo: '+(e?.message||e));return}panelPuerta()};

{const st=document.createElement('style');st.textContent='.tdias{display:flex;flex-direction:column;align-items:flex-end;text-align:right;line-height:1.2;margin-right:10px;flex:none}.tdias b{font-size:15px}.tdias span{font-size:12px;color:var(--muted,#777)}.tdias.venc b{color:var(--bad,#B23A3A)}';document.head.appendChild(st)}
