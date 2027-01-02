/* ---------- Un poco más de onda (Tomás, 17/12/2026) ----------
   Color y algún dibujito donde ayudan a ver rápido; nada animado y sin llenar todo de emojis.
   - Camadas como álbum: cada potrillo con su foto (o el color del pelaje si no tiene), ♂/♀, madre × padre y la edad.
   - Sanidad con semáforo: tres circulitos por caballo (desparasitación, desvase, herrada) y los contadores arriba.
   - Inicio: "Hoy en la quinta" arriba y los partos con su barrita. */

const ONDA_CSS=`<style>
.oalb{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:10px;margin-top:4px}
.ofo{background:var(--surface);border:1px solid var(--line);border-radius:16px;overflow:hidden;cursor:pointer;position:relative;color:inherit}
.ofo .oimg{height:120px;display:grid;place-items:center;position:relative;color:#fff;font:700 15px var(--body,Inter,sans-serif);letter-spacing:.04em}
.ofo .oimg .encw{position:absolute;inset:0;height:100%}
.ofo .oin{padding:8px 10px 10px}.ofo .oin b{display:block;font-size:14px;line-height:1.2}.ofo .oin .small{margin-top:2px}
.osx{position:absolute;top:7px;right:7px;background:#fff;border-radius:10px;font-size:13px;font-weight:700;padding:1px 8px;z-index:2;line-height:1.4}
.ofo.muerto{opacity:.55}.ofo.muerto .oimg{filter:grayscale(1)}
.ofo.nacer .oimg{background:repeating-linear-gradient(135deg,var(--none-bg),var(--none-bg) 10px,var(--surface) 10px,var(--surface) 20px);color:var(--muted)}
.onew{position:absolute;left:7px;top:7px;background:var(--ok);color:#fff;border-radius:10px;font-size:11px;font-weight:700;padding:2px 8px;z-index:2}
.ocnt{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin-bottom:14px}.ocnt div{background:var(--surface);border:1px solid var(--line);border-radius:14px;padding:10px 6px;text-align:center}
.ocnt b{display:block;font:700 26px var(--display,'Playfair Display',serif);line-height:1.1}.ocnt span{font-size:12px;color:var(--muted)}
.osem{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-bottom:12px}.osem div{background:var(--surface);border:1px solid var(--line);border-radius:14px;padding:10px;text-align:center;cursor:pointer}
.osem div.on{outline:2px solid var(--fg)}.osem b{display:block;font-size:22px}.osem span{font-size:12px;color:var(--muted)}
.olist{background:var(--surface);border:1px solid var(--line);border-radius:16px;padding:2px 14px}
.orow{display:flex;align-items:center;gap:10px;padding:10px 0;border-bottom:1px solid var(--line);cursor:pointer}.orow:last-child{border:0}.orow .grow{flex:1;min-width:0}
.odots{display:flex;gap:0}.odots i{width:15px;height:15px;border-radius:50%;margin:0 15px;display:block}
.o-ok{background:#4c9a4f}.o-warn{background:#e0b23a}.o-bad{background:#c4453a}.o-none{background:var(--line)}
.ohd{display:flex;justify-content:flex-end;font-size:9px;letter-spacing:-.01em;color:var(--muted);text-align:center;padding:8px 0 0}.ohd span{width:45px}
.ogrp{font-size:11px;letter-spacing:.08em;text-transform:uppercase;color:var(--muted);font-weight:600;padding:12px 0 2px}
.ohoy{background:linear-gradient(150deg,#2b2118,#3d2f22 60%,#4a3a2a);color:#fff;border-radius:18px;padding:14px;margin-top:14px}
.ohoy .ok2{font-size:11px;letter-spacing:.08em;text-transform:uppercase;color:#d9c7ad;font-weight:600}
.ohoy .orow{border-color:#ffffff1f}.ohoy .small{color:#d9c7ad}.ohoy .oav{width:36px;height:36px;border-radius:11px;background:#ffffff14;display:grid;place-items:center;font-size:18px;flex:none}
.ohoy .obtn{font:600 12px var(--body,Inter,sans-serif);color:#fff;background:transparent;border:1px solid #ffffff55;border-radius:10px;padding:6px 9px;white-space:nowrap;cursor:pointer}
.opar{background:var(--surface);border:1px solid var(--line);border-radius:18px;padding:14px;margin-top:12px}
.opar .it{margin-top:10px;cursor:pointer}.opar .bar{height:7px;border-radius:4px;background:var(--line);overflow:hidden;margin-top:5px}.opar .bar i{display:block;height:100%;border-radius:4px}
.otag{font-size:11px;border-radius:8px;padding:2px 7px;font-weight:600;white-space:nowrap}
</style>`;
(()=>{const d=document.createElement('div');d.innerHTML=ONDA_CSS;document.head.appendChild(d.firstElementChild)})();

// color del pelaje, para la tarjeta sin foto
function ondaPelaje(p){const t=norm(p||'');
  if(/TORD/.test(t))return ['#c9c9c4','#8f8f8a'];if(/BAY/.test(t))return ['#e8d3a3','#c9a76a'];if(/COLOR/.test(t))return ['#d08c5a','#a5582e'];
  if(/ALAZ/.test(t))return ['#d9a06a','#a8693a'];if(/ZAIN|OSCUR/.test(t))return ['#6b5546','#3a2c22'];if(/NEGR|MORO/.test(t))return ['#4a4a4a','#1f1f1f'];
  if(/RUAN/.test(t))return ['#a99a8a','#6e5f52'];if(/OVER|PINT/.test(t))return ['#d8c4a2','#8c6d4c'];return ['#bdb3a3','#8a7f70']}
const ondaSexo=s=>s==='Macho'?'<span class="osx" style="color:#1565c0">♂</span>':s==='Hembra'?'<span class="osx" style="color:#c2185b">♀</span>':'';
const ondaCorto=n=>String(n||'').replace(/^DC\s+/,'').replace(/\s+/g,' ').trim();

/* ================= Camadas como álbum ================= */
function vCamadas(){
  const t=+S.config.temporada||2026;
  const years=[...new Set([...S.caballos.map(c=>c.camada).filter(Boolean),t])].sort((a,b)=>b-a);
  const y=UI.camada??t;
  const l=S.caballos.filter(c=>c.camada===y&&c.categoria!=='Pensionadas').sort((a,b)=>(a.nac||'9').localeCompare(b.nac||'9'));
  const por=y===t?S.servicios.filter(s=>+s.temporada===y&&s.estado==='Preñada'&&findByName(s.madre)?.categoria!=='Pensionadas').sort((a,b)=>(a.fpp||'9').localeCompare(b.fpp||'9')):[];
  const viv=l.filter(c=>c.estado==='Activo'),muertos=l.filter(c=>c.estado!=='Activo');
  const tarjeta=c=>{const f=c.fotos?.[0],[c1,c2]=ondaPelaje(c.pelaje),vivo=c.estado==='Activo',nuevo=vivo&&c.nac&&diff(hoy(),c.nac)<=15;
    return `<div class="ofo ${vivo?'':'muerto'}" data-open="${c.id}" role="button" tabindex="0"><div class="oimg" style="background:linear-gradient(150deg,${c1},${c2})">${f?imgEnc(c,f,'',c.nombre):`<span>${esc((c.pelaje||'sin foto').toUpperCase())}</span>`}${ondaSexo(c.sexo)}${nuevo?'<span class="onew">Nuevo</span>':''}</div>
     <div class="oin"><b>${esc(ondaCorto(c.nombre))}</b><div class="small muted">${esc(c.madre||'—')}${c.padre?' × '+esc(c.padre):''}</div><div class="small muted">${vivo?(c.nac?fmt(c.nac).slice(0,5):'')+(c.nac?' · '+edadTxtPot(c.nac):''):'✝ '+esc(String(c.estado).toLowerCase())+(c.nac?' · '+fmt(c.nac).slice(0,5):'')}</div></div></div>`};
  return `<div class="head"><h2>Camada ${y}</h2>${typeof botonComp==='function'?botonComp('camada'):''}</div>
  <div class="row" style="margin-bottom:14px">${years.map(x=>`<button class="chip ${x===y?'on':''}" data-camada="${x}">${x}</button>`).join('')}</div>
  <div class="ocnt"><div><b>${viv.length}</b><span>vivos</span></div><div><b>${viv.filter(c=>c.sexo==='Macho').length} <small style="font-size:16px;color:#1565c0">♂</small></b><span>machos</span></div><div><b>${viv.filter(c=>c.sexo==='Hembra').length} <small style="font-size:16px;color:#c2185b">♀</small></b><span>hembras</span></div>${por.length?`<div><b>${por.length}</b><span>por nacer</span></div>`:`<div><b style="color:var(--muted)">${muertos.length}</b><span>murieron</span></div>`}</div>
  <div class="oalb">${viv.map(tarjeta).join('')}
   ${por.map(s=>`<div class="ofo nacer" data-open-name="${esc(s.madre)}" role="button" tabindex="0"><div class="oimg"><span>POR NACER</span></div><div class="oin"><b>${esc(s.madre)}</b><div class="small muted">× ${esc(s.padrillo||'—')}</div><div class="small muted">pare aprox. ${fmt(s.fpp)}</div></div></div>`).join('')}
   ${muertos.map(tarjeta).join('')}</div>
  ${!l.length&&!por.length?'<div class="empty">No hay crías cargadas para este año.</div>':''}
  <p class="note">Los que murieron quedan en la camada como historia, pero no se cuentan entre los vivos. Tocá una tarjeta para ver la ficha.</p>`}

/* ================= Sanidad con semáforo ================= */
const ONDA_SAN=[['Desparasitación','Desparas.','desparasitar'],['Desvasada','Desvase','desvase'],['Herrada','Herrada','herrar']];
const ONDA_ORDEN={bad:0,warn:1,ok:2,none:3};
function vSanidad(){
  const base=activos().filter(c=>c.categoria!=='Doma'&&!afuera(c)&&(!UI.sanCat||c.categoria===UI.sanCat)).sort(sortCab);
  const est=c=>ONDA_SAN.map(([t])=>estadoSan(c,t)),peor=e=>e.reduce((m,s)=>ONDA_ORDEN[s.st]<ONDA_ORDEN[m]?s.st:m,'none');
  const todos=base.map(c=>{const e=est(c);return {c,e,p:peor(e)}});
  const n={bad:todos.filter(x=>x.p==='bad').length,warn:todos.filter(x=>x.p==='warn').length,ok:todos.filter(x=>x.p==='ok').length};
  const fil=UI.sanSem?todos.filter(x=>x.p===UI.sanSem):todos;
  const grupos=new Map();for(const x of fil){const k=x.c.categoria;if(!grupos.has(k))grupos.set(k,[]);grupos.get(k).push(x)}
  const linea=x=>{const i=x.e.findIndex(s=>s.st===x.p);if(x.p==='none'||i<0)return 'sin datos';const s=x.e[i],q=ONDA_SAN[i][2];
    return x.p==='ok'?'todo al día':q+': '+s.n+' días'+(s.d<0?' (cada '+s.cada+')':s.d===0?' · vence hoy':' · vence en '+s.d+(s.d===1?' día':' días'))};
  const k=S.config;
  return `<div class="head"><h2>Sanidad</h2><div class="row">${typeof botonComp==='function'?botonComp('sanidad'):''}${canWrite?'<button class="btn pri" data-act="gosel">+ Cargar a varios</button>':''}</div></div>
  <div class="osem"><div class="${UI.sanSem==='ok'?'on':''}" data-act="sanSem" data-k="ok"><b style="color:#4c9a4f">${n.ok}</b><span>al día</span></div><div class="${UI.sanSem==='warn'?'on':''}" data-act="sanSem" data-k="warn"><b style="color:#b58a12">${n.warn}</b><span>por vencer</span></div><div class="${UI.sanSem==='bad'?'on':''}" data-act="sanSem" data-k="bad"><b style="color:#c4453a">${n.bad}</b><span>vencidos</span></div></div>
  <div class="row" style="margin-bottom:12px;flex-wrap:wrap">${['',...CATS.filter(c=>c!=='Doma')].map(c=>`<button class="chip ${UI.sanCat===c?'on':''}" data-sancat="${c}">${c||'Todas'}</button>`).join('')}</div>
  <div class="olist"><div class="ohd">${ONDA_SAN.map(([,t])=>`<span>${t}</span>`).join('')}</div>
   ${[...grupos.entries()].map(([g,xs])=>`<div class="ogrp">${esc(g)} · ${xs.length}</div>${xs.sort((a,b)=>ONDA_ORDEN[a.p]-ONDA_ORDEN[b.p]||sortCab(a.c,b.c)).map(x=>`<div class="orow" data-open="${x.c.id}"><div class="grow"><b>${esc(x.c.nombre)}</b><div class="small muted">${esc(linea(x))}</div></div><div class="odots">${x.e.map((s,i)=>`<i class="o-${s.no?'none':s.st}" title="${ONDA_SAN[i][1]}: ${esc(s.txt||'')}"></i>`).join('')}</div></div>`).join('')}`).join('')||'<div class="empty">No hay caballos con ese estado.</div>'}
  </div>
  <p class="note">🟢 al día · 🟡 vence en 15 días o menos · 🔴 vencido · ⚪ no se hace o sin dato. Tocá los números de arriba para ver solo esos.</p>
  <details class="panel" style="margin-top:8px"><summary><b>Ver la tabla completa (con muelas y fechas)</b></summary>
   <div class="tablewrap" style="margin-top:10px"><table><thead><tr><th>Caballo</th><th>Categoría</th><th>Desparasitación</th><th>Desvasada</th><th>Herrada</th><th>Muelas</th></tr></thead><tbody>
   ${base.map(c=>`<tr><td class="link" data-open="${c.id}">${esc(c.nombre)}</td><td>${esc(c.categoria)}</td>${sanCell(c,'Desparasitación')}${sanCell(c,'Desvasada')}${sanCell(c,'Herrada')}${sanCell(c,'Muelas')}</tr>`).join('')}
   </tbody></table></div></details>
  <div class="panel" style="margin-top:12px"><h3>Cada cuántos días</h3>${panelDias()}</div>`}
if(window.EXTRA_ACTS)EXTRA_ACTS.sanSem=d=>{UI.sanSem=UI.sanSem===d.k?null:d.k;render()};

/* ================= Inicio: "Hoy en la quinta" y los partos con su barrita ================= */
const ONDA_EMO={'Desparasitación':'💊','Desvasada':'🔨','Herrada':'🔨','Muelas':'🦷','Agarrar':'🐴'};
function tarjetaHoy(){if(typeof tareasSemana!=='function')return '';
  const {grupos}=tareasSemana(7),por=new Map();
  for(const g of grupos){const k=g.etiqueta||g.t;if(!por.has(k))por.set(k,{t:g.t,k,items:[]});por.get(k).items.push(...g.items)}
  const filas=[];
  // partos pasados de fecha o en los próximos 3 días
  for(const s of S.servicios.filter(s=>s.estado==='Preñada'&&s.fpp&&diff(s.fpp,hoy())<=3).sort((a,b)=>a.fpp.localeCompare(b.fpp))){const d=diff(s.fpp,hoy());
    filas.push({o:d<0?-1000+d:d,emo:'⏳',t:'Mirar a '+ondaCorto(s.madre),sub:d<0?'parto atrasado '+(-d)+(d===-1?' día':' días'):d===0?'pare hoy (fecha probable)':'pare en '+d+(d===1?' día':' días'),btn:`<button class="obtn" data-open-name="${esc(s.madre)}">Ver</button>`})}
  for(const x of por.values()){const it=x.items,venc=it.filter(i=>i.s.d<0),max=Math.min(...it.map(i=>i.s.d));
    const cats=new Map();for(const i of it){const c=i.c.categoria||'';cats.set(c,(cats.get(c)||0)+1)}
    const quien=it.length<=3?it.map(i=>ondaCorto(i.c.nombre)).join(', '):[...cats.entries()].sort((a,b)=>b[1]-a[1]).map(([c,n])=>n+' '+c.toLowerCase()).join(' · ');
    const verbo=(typeof VERBO!=='undefined'&&VERBO[x.k])||x.k;
    filas.push({o:max,emo:ONDA_EMO[x.t]||'💉',t:verbo+' '+(it.length>1?it.length:ondaCorto(it[0].c.nombre)),sub:(it.length>1?quien+' · ':'')+(max<0?(-max)+' días tarde':max===0?'vence hoy':'vence en '+max+(max===1?' día':' días'))+(venc.length&&venc.length<it.length?' ('+venc.length+' vencidos)':''),btn:'<button class="obtn" data-act="iniHacer">Ver</button>'})}
  if(!filas.length)return `<div class="ohoy"><div class="ok2">☀️ Hoy en la quinta · ${PLATA_DIAS?.[new Date().getDay()]||''} ${fmt(hoy()).slice(0,5)}</div><div style="margin-top:8px">Todo al día. No hay nada vencido ni para esta semana.</div></div>`;
  filas.sort((a,b)=>a.o-b.o);const top=filas.slice(0,3);
  return `<div class="ohoy"><div style="display:flex;justify-content:space-between"><div class="ok2">☀️ Hoy en la quinta · ${['dom','lun','mar','mié','jue','vie','sáb'][new Date().getDay()]} ${fmt(hoy()).slice(0,5)}</div><span class="small" data-act="iniHacer" style="cursor:pointer">${filas.length>3?'y '+(filas.length-3)+' más ›':''}</span></div>
   ${top.map(f=>`<div class="orow" style="cursor:default"><div class="oav">${f.emo}</div><div class="grow"><b>${esc(f.t)}</b><div class="small">${esc(f.sub)}</div></div>${f.btn}</div>`).join('')}</div>`}

function tarjetaPartos(){const l=S.servicios.filter(s=>s.estado==='Preñada'&&s.fpp&&diff(s.fpp,hoy())<=120).sort((a,b)=>a.fpp.localeCompare(b.fpp)).slice(0,5);if(!l.length)return '';
  const tot=S.servicios.filter(s=>s.estado==='Preñada').length;
  return `<div class="opar"><div style="display:flex;justify-content:space-between;align-items:center"><span class="small muted" style="letter-spacing:.08em;text-transform:uppercase;font-weight:600">Partos que vienen</span><span class="small muted" data-tab="madres" style="cursor:pointer">${tot} preñadas ›</span></div>
   ${l.map(s=>{const d=diff(s.fpp,hoy()),pct=d<0?100:Math.max(4,Math.min(99,100-d/340*100)),col=d<0?'#c4453a':d<=14?'#e0b23a':'#4c9a4f',tag=d<0?['var(--bad-bg)','var(--bad)','pasó '+(-d)+(d===-1?' día':' días')]:d<=14?['var(--warn-bg)','var(--warn)',(d===0?'hoy':'en '+d+(d===1?' día':' días'))+' · '+fmt(s.fpp).slice(0,5)]:['var(--ok-bg)','var(--ok)','en '+d+' días · '+fmt(s.fpp).slice(0,5)];
     return `<div class="it" data-open-name="${esc(s.madre)}"><div style="display:flex;justify-content:space-between;gap:8px"><b>${esc(ondaCorto(s.madre))}</b><span class="otag" style="background:${tag[0]};color:${tag[1]}">${tag[2]}</span></div><div class="bar"><i style="width:${pct.toFixed(0)}%;background:${col}"></i></div></div>`}).join('')}</div>`}

/* ================= Ficha: tarjeta de arriba (ejemplo de la Susana) ================= */
(()=>{const s=document.createElement('style');s.textContent=`
.ofi{background:var(--surface);border:1px solid var(--line);border-radius:18px;overflow:hidden;margin-bottom:12px}
.ofi .ohero{height:150px;display:grid;place-items:center;color:#fff;font:700 15px var(--body,Inter,sans-serif);letter-spacing:.04em}
.ofi .pcar-w{border-radius:0;margin:0}
.ofi .obody{padding:12px 14px 14px}.ofi .onom{font:700 22px var(--display,'Playfair Display',serif);line-height:1.15}
.ofi .ochips{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}.ofi .ochips span{background:var(--none-bg);border-radius:10px;font-size:12px;padding:3px 9px;font-weight:600}
.ofi .ochips .fem{background:#fce4ec;color:#c2185b}.ofi .ochips .mas{background:#e3f2fd;color:#1565c0}
.ofi .ost{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-top:12px}.ofi .ost div{border-radius:14px;padding:9px 6px;text-align:center;background:var(--none-bg)}
.ofi .ost b{display:block;font-size:15px;line-height:1.2}.ofi .ost span{font-size:11px;color:var(--muted)}
.ofi .ost .ok{background:#e8f3e8}.ofi .ost .warn{background:#fdf3dc}.ofi .ost .bad{background:#fbe5e2}
.ofi .oult{margin-top:12px}.ofi .oult .ogrp{padding-top:0}.ofi .oult div.l{display:flex;gap:10px;align-items:center;padding:5px 0;font-size:14px}.ofi .oult div.l i{font-style:normal;width:22px;text-align:center}
`;document.head.appendChild(s)})();
const ONDA_EV={'Herrada':'🔨','Desvasada':'🔨','Desherrada':'🔨','Desparasitación':'💊','Vacuna':'💉','Anemia':'🩸','Veterinario':'🩺','Muelas':'🦷','Torneo':'🏆','Práctica':'🏇','Movimiento':'🚚','Parto':'🐣','Servicio':'❤️'};
const ondaPortadaOrig=typeof portadaFicha==='function'?portadaFicha:null;
function ondaPortada(c){
  const fs=c.fotos||[],[a,b]=ondaPelaje(c.pelaje);
  const foto=fs.length&&ondaPortadaOrig?ondaPortadaOrig(c):`<div class="ohero" style="background:linear-gradient(150deg,${a},${b})">${esc((c.pelaje||'Sin foto').toUpperCase())}</div>`;
  const pad=[c.padre,c.madre].filter(Boolean).map(ondaCorto).join(' × ');
  const ed=c.nac&&typeof edadTxtPot==='function'?edadTxtPot(c.nac):(c.camada?'camada '+c.camada:'');
  const sx=c.sexo==='Hembra'?'<span class="fem">♀ Yegua</span>':c.sexo==='Macho'?'<span class="mas">♂ Macho</span>':'';
  const chips=[sx,c.categoria?`<span>${esc(c.categoria)}</span>`:'',c.pelaje?`<span>${esc(c.pelaje)}</span>`:'',c.ritmo?`<span>${esc(c.ritmo)}</span>`:''].join('');
  let st='';
  if(c.estado==='Activo'&&typeof estadoSan==='function'){
    const cu=(t,l)=>{const s=estadoSan(c,t);if(s.no||s.st==='none')return `<div><b>—</b><span>${l}</span></div>`;
      const v=s.p?(diff(s.p,hoy())<0?'hace '+(-diff(s.p,hoy()))+' d':'en '+diff(s.p,hoy())+' d'):(s.u?fmt(s.u).slice(0,5):'—');
      return `<div class="${s.st}"><b>${v}</b><span>${l}</span></div>`};
    // si no se hierra (madres, potrillos, descanso) el primer cuadro es el desvase
    const hno=estadoSan(c,'Herrada').no,ti=hno?['Desvasada','Herrada']:['Herrada'];
    const uh=S.eventos.filter(x=>x.caballoId===c.id&&ti.includes(x.tipo)).sort((x,y)=>y.fecha.localeCompare(x.fecha))[0];
    st=`<div class="ost"><div class="${estadoSan(c,hno?'Desvasada':'Herrada').st}"><b>${uh?fmt(uh.fecha).slice(0,5):'—'}</b><span>${hno?'Último desvase':'Última herrada'}</span></div>${cu('Desparasitación','Próx. desparasit.')}${cu('Muelas','Muelas')}</div>`}
  const ult=S.eventos.filter(x=>x.caballoId===c.id&&x.tipo!=='Movimiento').sort((x,y)=>y.fecha.localeCompare(x.fecha)).slice(0,3);
  const lu=ult.length?`<div class="oult"><div class="ogrp">Lo último</div>${ult.map(x=>`<div class="l"><i>${ONDA_EV[x.tipo]||'•'}</i><div class="grow">${esc(typeof tituloEv==='function'?tituloEv(x):x.tipo)}</div><span class="muted small">${fmt(x.fecha).slice(0,5)}</span></div>`).join('')}</div>`:'';
  return `<div class="ofi">${foto}<div class="obody"><div class="onom">${esc(ondaCorto(c.nombre))}</div>${pad||ed?`<div class="muted small">${esc([pad,ed].filter(Boolean).join(' · '))}</div>`:''}<div class="ochips">${chips}</div>${st}${lu}</div></div>`}
// se reemplaza asignando (si fuera otra declaración, pisaría a la original antes de guardarla)
if(ondaPortadaOrig)portadaFicha=ondaPortada;
