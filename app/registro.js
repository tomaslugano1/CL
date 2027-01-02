/* Registro de polo (AACCP) — datos cargados una vez del registro oficial y público de caballos de
   polo. Pedido de Tomás el 2/1/2027: que al entrar a la ficha de un padrillo o un ancestro del
   pedigree se vea su genealogía, qué es, qué dio (sus hijos premiados) y sus premios, SIN tener
   que estar conectado y sin cargar cada vez (la sangre de los ancestros no cambia). Si un caballo
   no tiene datos, no se muestra nada de eso.
   Los datos viven en app/registro-datos.js (window.REG_DATOS), bajados una vez del registro
   oficial con la clave pública de su buscador. Cuando aparezca un caballo nuevo, se vuelven a bajar.
   Nada se inventa: es lo que el registro tiene. */
const REG_DATOS=(window.REG_DATOS||{});
const regLimpia=n=>String(n||'').replace(/-?\s*T\/E\s*-?/gi,' ').replace(/\s+/g,' ').trim();
// clave normalizada (saca acentos por sí misma, igual que cómo se guardó el archivo)
function regClave(nombre){return regLimpia(nombre).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase().replace(/\s+/g,' ').trim()}
function regTiene(nombre){return !!(nombre&&REG_DATOS[regClave(nombre)])}

/* --- navegación entre fichas (volver para atrás) --- */
let REG_NAV=[],REG_ACT=null;
// empujar=true: viene de adentro de una ficha (apila para "volver"). false: entrada desde la app.
function regAbrirNombre(nombre,empujar){
  const k=regClave(nombre);if(!REG_DATOS[k]){toast('No hay datos del registro de '+regLimpia(nombre));return}
  if(empujar){if(REG_ACT&&REG_ACT!==k)REG_NAV.push(REG_ACT)}else{REG_NAV=[];REG_ACT=null}
  pantallaRegistro(k)}
if(window.EXTRA_ACTS)EXTRA_ACTS.regAtras=()=>{const p=REG_NAV.pop();if(p!=null)pantallaRegistro(p)};

const regNodoBox=(cls,rol,o)=>{
  if(!o||!o.n)return `<div class="n ${cls} unk"><span>${rol}</span><b>Sin dato</b></div>`;
  const sub=[o.y,o.s].filter(Boolean).join(' · '),link=REG_DATOS[regClave(o.n)];
  const ab=link?'button type="button"':'div',act=link?`data-reg="${esc(o.n)}"`:'';
  return `<${ab} class="n ${cls} ${o.s||''}" ${act}><span>${rol}</span><b>${esc(o.n)}</b>${(sub||link)?`<i>${sub}${link?(sub?' · ':'')+'ver ›':''}</i>`:''}</${link?'button':'div'}>`};
// decorar un nombre con año/sexo del registro si lo conocemos (sino, el sexo según el lugar)
function regNodoDeco(nombre,slotSexo){
  if(!nombre)return null;
  const r=REG_DATOS[regClave(nombre)];
  return {n:regLimpia(nombre),s:(r&&r.s)||slotSexo||'',y:r?((r.nac.match(/\d{4}$/)||[''])[0]):''}}
// padres de un nombre: PRIMERO la sangre ya cargada en la app (la histórica, incluida la de
// carrera), y sólo si falta, lo que traiga el registro de polo. Así no se pierde nada de lo que teníamos.
function regPadres(nombre){
  let padre='',madre='';
  if(nombre&&typeof padresDeNombre==='function'){const ap=padresDeNombre(nombre)||{};padre=ap.padre||'';madre=ap.madre||''}
  const r=nombre&&REG_DATOS[regClave(nombre)];
  if(r&&r.arbol){if(!padre)padre=(r.arbol.padre&&r.arbol.padre.n)||'';if(!madre)madre=(r.arbol.madre&&r.arbol.madre.n)||''}
  return {padre,madre}}
// árbol de 3 generaciones combinando app + registro
function regArbolMerge(c){
  const R=c.arbol||{},pm=regPadres(c.n);
  const padre=pm.padre||(R.padre&&R.padre.n)||'',madre=pm.madre||(R.madre&&R.madre.n)||'';
  const gp=regPadres(padre),gm=regPadres(madre);
  const a=[gp.padre||(R.a1&&R.a1.n)||'',gp.madre||(R.a2&&R.a2.n)||'',gm.padre||(R.a3&&R.a3.n)||'',gm.madre||(R.a4&&R.a4.n)||''];
  const b=[];a.forEach((nm,i)=>{const pr=regPadres(nm);b.push(pr.padre||(R['b'+(i*2+1)]&&R['b'+(i*2+1)].n)||'');b.push(pr.madre||(R['b'+(i*2+2)]&&R['b'+(i*2+2)].n)||'')});
  const sA=['M','H','M','H'],sB=['M','H','M','H','M','H','M','H'];
  const o={padre:regNodoDeco(padre,'M'),madre:regNodoDeco(madre,'H')};
  a.forEach((nm,i)=>o['a'+(i+1)]=regNodoDeco(nm,sA[i]));
  b.forEach((nm,i)=>o['b'+(i+1)]=regNodoDeco(nm,sB[i]));
  return o}
function regArbolHTML(a,selfNombre,selfSexo){
  if(!a)return '';
  const rolA=['Abuelo paterno','Abuela paterna','Abuelo materno','Abuela materna'];
  return `<div class="treewrap"><div class="tree4">`
    +`<div class="n me"><span>Este caballo</span><b>${esc(regLimpia(selfNombre))}</b></div>`
    +regNodoBox('p1','Padre',a.padre)+regNodoBox('p2','Madre',a.madre)
    +[1,2,3,4].map(i=>regNodoBox('a'+i,rolA[i-1],a['a'+i])).join('')
    +[1,2,3,4,5,6,7,8].map(i=>regNodoBox('b'+i,i%2?'Bisabuelo':'Bisabuela',a['b'+i])).join('')
    +`</div></div><p class="note" style="margin:6px 0 0">Deslizá para ver los bisabuelos. Tocá un caballo para abrir su ficha.</p>`}

function regFilaHijo(h){
  const link=REG_DATOS[regClave(h.n)],sub=[h.y].filter(Boolean).join(' · ');
  const prem=(h.p||[]).slice(0,4).map(x=>`${x[1]}${x[2]?' · '+x[2]:''}${x[0]?' ('+x[0]+')':''}`);
  return `<${link?'button':'div'} class="pgit ${h.s==='M'?'Macho':h.s==='H'?'Hembra':''}" ${link?`data-reg="${esc(h.n)}"`:''}><span class="pgav pgini ${h.s==='M'?'Macho':h.s==='H'?'Hembra':''}">${h.s==='H'?'♀':h.s==='M'?'♂':'?'}</span><span class="grow"><span class="nm">${esc(h.n)}</span>${prem.length?`<span class="meta">${esc(prem.join(' · '))}</span>`:sub?`<span class="meta">${esc(sub)}</span>`:''}</span>${link?'<span class="go">›</span>':''}</${link?'button':'div'}>`}

function pantallaRegistro(clave){
  const c=REG_DATOS[clave];if(!c){toast('No hay datos del registro de ese caballo');return}
  REG_ACT=clave;
  const volver=REG_NAV.length?`<button class="btn sm" data-act="regAtras" style="margin-bottom:10px">‹ Volver</button>`:'';
  const datos=[['Nacimiento',c.nac],['Sexo',c.s==='M'?'Macho':c.s==='H'?'Hembra':''],['Pelaje',c.pel],['Criador',c.cria]].filter(x=>x[1]);
  const secs=[];
  // Árbol: combina la sangre de la app (histórica) con la del registro. Solo si hay padre o madre.
  const arb=regArbolMerge(c);
  if(arb.padre||arb.madre)secs.push(`<section class="fsec"><div class="fsec-h"><h3>Árbol genealógico</h3></div>${regArbolHTML(arb,c.n,c.s)}</section>`);
  // Premios propios: solo si tiene
  if(c.premios&&c.premios.length)secs.push(`<section class="fsec"><div class="fsec-h"><h3>Premios</h3></div><div style="display:flex;flex-direction:column;gap:8px;margin-top:4px">${c.premios.map(p=>`<div class="rpre"><span class="rpre-a">${p[0]||''}</span><div class="grow"><b>${esc(p[1]||'Premio')}</b><span>${esc(p[2]||'')}</span></div></div>`).join('')}</div></section>`);
  // Progenie: solo si tiene hijos registrados
  if(c.nh){
    const lista=(c.prem&&c.prem.length)?`<p class="small muted" style="margin:8px 0 8px">${c.prem.length===1?'Ganó premios':'Ganaron premios'}:</p><div class="pgl chico">${c.prem.map(regFilaHijo).join('')}</div>`:'<p class="small muted" style="margin:6px 0">Ninguno con premios registrados.</p>';
    secs.push(`<section class="fsec"><div class="fsec-h"><h3>Qué dio</h3></div><p class="small muted" style="margin:0">${c.nh} ${c.nh===1?'hijo registrado':'hijos registrados'} en la Asociación.</p>${lista}</section>`)}
  pantalla(regLimpia(c.n),
    `${volver}
     <div class="fpills" style="margin:-2px 0 12px"><span class="pill p-none">${c.s==='M'?'Macho':c.s==='H'?'Hembra':'—'}</span>${c.nac?`<span class="pill p-none">${esc((c.nac.match(/\d{4}$/)||[''])[0])}</span>`:''}<span class="pill p-ok">Registro de polo</span></div>
     ${datos.length?`<section class="fsec"><div class="kvl">${datos.map(([k,v])=>`<div><span>${k}</span><b>${esc(v)}</b></div>`).join('')}</div></section>`:''}
     ${secs.join('')||'<p class="note">Sin más datos en el registro.</p>'}
     <p class="note" style="margin:10px 0 0">Datos del registro oficial de la Asociación Argentina de Criadores de Caballos de Polo.</p>`)}
