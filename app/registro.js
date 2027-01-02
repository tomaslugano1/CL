/* Registro de polo (AACCP) — lectura del registro oficial y público de caballos de polo
   (Asociación Argentina de Criadores de Caballos de Polo). Pedido de Tomás el 2/1/2027:
   que cada ancestro del pedigree tenga su ficha, con su genealogía, sus premios y sus hijos
   registrados, y que se pueda navegar de una a otra.
   Es la misma base pública que usa el buscador oficial (buscador-polo.vercel.app): una base
   Supabase de solo lectura, con la clave pública que ese buscador le entrega a cualquiera que
   lo abra en el navegador. No se escribe nada: solo se consulta. */
const REG_BASE='https://fexpwnlpbxvkrbuauwnm.supabase.co/rest/v1';
const REG_KEY='sb_publishable_2qhNjwuw4yoQNefjh4yHog_83Jfp6n0';
const REG_CACHE=new Map();

async function regGet(path,count){
  const h={apikey:REG_KEY};if(count)h.Prefer='count=exact';
  const r=await fetch(REG_BASE+path,{headers:h});
  if(!r.ok)throw new Error('registro '+r.status);
  const data=await r.json();
  if(count){const cr=r.headers.get('content-range')||'';return {data,total:+(cr.split('/')[1])||data.length}}
  return data}
async function regGetC(path){if(REG_CACHE.has(path))return REG_CACHE.get(path);const v=await regGet(path);REG_CACHE.set(path,v);return v}

const regSexo=g=>g==='MACHO'?'Macho':g==='HEMBRA'?'Hembra':'';
// nombres del registro vienen con marcas tipo "-T/E-" (transferencia embrionaria): se muestran limpios
const regLimpia=n=>String(n||'').replace(/-?\s*T\/E\s*-?/gi,' ').replace(/\s+/g,' ').trim();

async function regBuscar(nombre){
  const term=String(nombre||'').trim().replace(/-?\s*T\/E\s*-?/gi,' ').replace(/\s+/g,'*');
  if(!term)return [];
  return regGetC(`/caballos?nombre=ilike.*${encodeURIComponent(term)}*&select=id,nombre,genero,sba,fecha_nac,id_padre,id_madre&order=nombre.asc&limit=30`)}

async function regDatos(id){
  const arr=await regGetC(`/caballos?id=eq.${id}&select=*`);const c=arr[0];if(!c)return null;
  const ids=[c.id_padre,c.id_madre].filter(Boolean);
  const padres=ids.length?await regGetC(`/caballos?id_original=in.(${ids.join(',')})&select=id,nombre,genero,id_original`):[];
  const padre=padres.find(x=>x.id_original===c.id_padre)||null;
  const madre=padres.find(x=>x.id_original===c.id_madre)||null;
  const palmares=await regGetC(`/palmares?caballo_id=eq.${c.id}&select=anio,torneos:torneo_id(nombre),premios:premio_id(nombre)&order=anio.desc`);
  let hijos=[],nHijos=0;
  if(c.id_original){const col=c.genero==='HEMBRA'?'id_madre':'id_padre';
    const r=await regGet(`/caballos?${col}=eq.${c.id_original}&select=id,nombre,genero&order=nombre.asc&limit=60`,true);
    hijos=r.data;nHijos=r.total}
  return {c,padre,madre,palmares,hijos,nHijos}}

/* Ficha del registro: se abre con data-reg="id" (por id) o data-reg-name="NOMBRE" (busca por nombre). */
function regChip(rol,o){
  if(!o)return `<div class="pgit"><span class="pgy">${rol}</span><span class="pgav pgini">·</span><span class="grow"><span class="nm muted">Sin cargar</span></span></div>`;
  return `<button class="pgit ${regSexo(o.genero)}" data-reg="${o.id}"><span class="pgy">${rol}</span><span class="pgav pgini ${regSexo(o.genero)}">${o.genero==='HEMBRA'?'♀':o.genero==='MACHO'?'♂':'?'}</span><span class="grow"><span class="nm">${esc(regLimpia(o.nombre))}</span></span><span class="go">›</span></button>`}
function regFilaHijo(h){return `<button class="pgit ${regSexo(h.genero)}" data-reg="${h.id}"><span class="pgav pgini ${regSexo(h.genero)}">${h.genero==='HEMBRA'?'♀':h.genero==='MACHO'?'♂':'?'}</span><span class="grow"><span class="nm">${esc(regLimpia(h.nombre))}</span></span><span class="go">›</span></button>`}

async function pantallaRegistro(ref){
  pantalla('Registro de polo','<p class="note" style="margin:0">Buscando en el registro oficial…</p>');
  try{
    let id=ref&&ref.id;
    if(!id&&ref&&ref.nombre){
      const res=await regBuscar(ref.nombre);
      if(!res.length){pantalla('Registro de polo',`<p class="note" style="margin:0 0 6px">No encontré <b>${esc(regLimpia(ref.nombre))}</b> en el registro oficial de polo.</p><p class="small muted">Puede estar escrito distinto, o no estar registrado en la Asociación de Criadores.</p>`);return}
      if(res.length>1&&!res.some(x=>norm(regLimpia(x.nombre))===norm(regLimpia(ref.nombre)))){
        pantalla('Registro de polo',`<p class="note" style="margin:0 0 10px">Hay varios con ese nombre. Tocá el que buscás:</p><div class="pgl chico">${res.map(regFilaHijo).join('')}</div>`);return}
      id=(res.find(x=>norm(regLimpia(x.nombre))===norm(regLimpia(ref.nombre)))||res[0]).id}
    const d=await regDatos(id);
    if(!d){pantalla('Registro de polo','<p class="note">No pude abrir esa ficha.</p>');return}
    const {c,padre,madre,palmares,hijos,nHijos}=d;
    const prem=palmares.length?`<div class="pgl" style="gap:6px">${palmares.map(p=>`<div class="rpre"><span class="rpre-a">${p.anio||''}</span><div class="grow"><b>${esc(p.premios?.nombre||'Premio')}</b><span>${esc(p.torneos?.nombre||'')}</span></div></div>`).join('')}</div>`:'<p class="small muted" style="margin:2px 0">Sin premios registrados.</p>';
    const hijosB=nHijos?`<p class="small muted" style="margin:0 0 8px">${nHijos} ${nHijos===1?'hijo registrado':'hijos registrados'}${nHijos>hijos.length?' · se muestran los primeros '+hijos.length:''}. Tocá uno para ver qué hizo.</p><div class="pgl chico">${hijos.map(regFilaHijo).join('')}</div>`:'<p class="small muted" style="margin:2px 0">Sin hijos registrados en la Asociación.</p>';
    pantalla(regLimpia(c.nombre),
      `<div class="fpills" style="margin:-4px 0 12px"><span class="pill p-none">${regSexo(c.genero)||'—'}</span>${c.sba?`<span class="pill p-none">SBA ${c.sba}</span>`:''}<span class="pill p-ok">Registro de polo</span></div>
       <section class="fsec"><div class="fsec-h"><h3>Padres</h3></div><div class="pgl">${regChip('Padre',padre)}${regChip('Madre',madre)}</div></section>
       <section class="fsec"><div class="fsec-h"><h3>Premios</h3></div>${prem}</section>
       <section class="fsec"><div class="fsec-h"><h3>Hijos registrados</h3></div>${hijosB}</section>
       <p class="note" style="margin:10px 0 0">Datos del registro oficial de la Asociación Argentina de Criadores de Caballos de Polo.</p>`);
  }catch(e){pantalla('Registro de polo',`<p class="note" style="margin:0 0 6px">No pude conectar con el registro ahora.</p><p class="small muted">Probá de nuevo en un rato. (${esc(String(e.message||e))})</p>`)}}

/* Buscador directo: tipear cualquier caballo del registro (ej. "Irenita Mañoso") y ver qué dio,
   sin tener que estar en un pedigree. Pedido de Tomás el 2/1/2027. */
function regResultados(res,q){
  if(!q||q.trim().length<2)return '<p class="small muted" style="margin:6px 2px">Escribí al menos 2 letras.</p>';
  if(!res.length)return `<p class="small muted" style="margin:6px 2px">No encontré <b>${esc(regLimpia(q))}</b> en el registro de polo.</p>`;
  return `<div class="pgl chico">${res.map(regFilaHijo).join('')}</div>`}
function pantallaRegistroBuscar(q){
  pantalla('Registro de polo',
    `<p class="note" style="margin:0 0 10px">Buscá cualquier caballo del registro oficial de polo para ver su genealogía, sus premios y qué dieron sus hijos.</p>
     <input id="reg-q" type="search" inputmode="search" autocomplete="off" placeholder="Nombre del caballo (ej. Irenita Mañoso)" value="${esc(q||'')}" style="width:100%;padding:12px 14px;border:1.5px solid var(--line);border-radius:12px;font:inherit;background:var(--surface);color:inherit">
     <div id="reg-res" style="margin-top:12px">${q?'<p class="note" style="margin:6px 2px">Buscando…</p>':''}</div>`);
  const i=document.getElementById('reg-q');if(i){i.focus();if(q)regBuscarEnPantalla(q)}}
let _regT=null;
async function regBuscarEnPantalla(q){
  const caja=document.getElementById('reg-res');if(!caja)return;
  try{const res=await regBuscar(q);const c=document.getElementById('reg-res');if(c)c.innerHTML=regResultados(res,q)}
  catch(e){const c=document.getElementById('reg-res');if(c)c.innerHTML='<p class="small muted" style="margin:6px 2px">No pude conectar con el registro ahora. Probá de nuevo en un rato.</p>'}}
document.addEventListener('input',e=>{if(e.target.id!=='reg-q')return;const q=e.target.value;
  const caja=document.getElementById('reg-res');if(caja&&q.trim().length>=2)caja.innerHTML='<p class="note" style="margin:6px 2px">Buscando…</p>';else if(caja)caja.innerHTML=regResultados([],q);
  clearTimeout(_regT);_regT=setTimeout(()=>regBuscarEnPantalla(q),350)});

if(window.EXTRA_ACTS){
  EXTRA_ACTS.regBuscarNombre=d=>pantallaRegistro({nombre:d.n});
  EXTRA_ACTS.registro=()=>pantallaRegistroBuscar('');
}
