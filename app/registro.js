/* Registro de polo (AACCP) — lectura del registro oficial y público de caballos de polo
   (Asociación Argentina de Criadores de Caballos de Polo). Pedido de Tomás el 2/1/2027:
   que cada ancestro del pedigree tenga su propia ficha —como en la app Polo Argentino— con su
   árbol genealógico completo, nacimiento, criador, premios y progenie, y que todo sea navegable:
   tocás un caballo y se abre su ficha; tocás un padre, un abuelo o un hijo y se abre la de él.
   Es la misma base pública que usa el buscador oficial (buscador-polo.vercel.app): una base
   Supabase de solo lectura, con la clave pública que ese buscador entrega en el navegador.
   No se escribe nada: solo se consulta. */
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
const regSx=g=>g==='MACHO'?'M':g==='HEMBRA'?'H':'';
const regEmo=g=>g==='HEMBRA'?'♀':g==='MACHO'?'♂':'?';
// nombres del registro vienen con marcas tipo "-T/E-" (transferencia embrionaria): se muestran limpios
const regLimpia=n=>String(n||'').replace(/-?\s*T\/E\s*-?/gi,' ').replace(/\s+/g,' ').trim();
const regFecha=f=>{const m=/^(\d{4})-(\d{2})-(\d{2})/.exec(f||'');return m?`${m[3]}/${m[2]}/${m[1]}`:''};
const regAnio=f=>(f||'').slice(0,4);
const COLF='id,id_original,nombre,genero,fecha_nac,pelaje,criador,id_padre,id_madre';

async function regBuscar(nombre){
  const term=String(nombre||'').trim().replace(/-?\s*T\/E\s*-?/gi,' ').replace(/\s+/g,'*');
  if(!term)return [];
  return regGetC(`/caballos?nombre=ilike.*${encodeURIComponent(term)}*&select=id,nombre,genero,fecha_nac,id_padre,id_madre&order=nombre.asc&limit=30`)}

async function regDatos(id){
  const arr=await regGetC(`/caballos?id=eq.${id}&select=${COLF}`);const c=arr[0];if(!c)return null;
  // árbol: mapa id_original -> fila, hasta 3 generaciones hacia arriba (padres, abuelos, bisabuelos)
  const arb=new Map();let want=[c.id_padre,c.id_madre].filter(Boolean);
  for(let gen=0;gen<3&&want.length;gen++){
    const ids=[...new Set(want)].filter(x=>!arb.has(x));if(!ids.length)break;
    const rows=await regGetC(`/caballos?id_original=in.(${ids.join(',')})&select=${COLF}`);
    want=[];for(const r of rows){arb.set(r.id_original,r);if(r.id_padre)want.push(r.id_padre);if(r.id_madre)want.push(r.id_madre)}}
  // criador (personas por id_original)
  let criador='';if(c.criador){try{const pr=await regGetC(`/personas?id_original=eq.${c.criador}&select=nombre,establecimiento`);if(pr[0])criador=regLimpia((pr[0].nombre||'').replace(/,\s*$/,''))}catch(e){}}
  // premios
  const palmares=await regGetC(`/palmares?caballo_id=eq.${c.id}&select=anio,torneos:torneo_id(nombre),premios:premio_id(nombre)&order=anio.desc`);
  // progenie + nombre del otro progenitor
  let hijos=[],nHijos=0;
  if(c.id_original){const col=c.genero==='HEMBRA'?'id_madre':'id_padre';
    const r=await regGet(`/caballos?${col}=eq.${c.id_original}&select=id,nombre,genero,fecha_nac,id_padre,id_madre&order=fecha_nac.desc.nullslast&limit=60`,true);
    hijos=r.data;nHijos=r.total;
    const otroId=h=>c.genero==='HEMBRA'?h.id_padre:h.id_madre;
    const otros=[...new Set(hijos.map(otroId).filter(Boolean))];
    if(otros.length){const rows=await regGetC(`/caballos?id_original=in.(${otros.join(',')})&select=id_original,nombre`);const m=new Map(rows.map(x=>[x.id_original,x.nombre]));for(const h of hijos)h.otro=m.get(otroId(h))||''}}
  return {c,arb,criador,palmares,hijos,nHijos}}

/* --- navegación entre fichas del registro (volver para atrás, como la app Polo Argentino) --- */
let REG_NAV=[],REG_ACT=null;
function regAbrir(id){if(REG_ACT!=null&&REG_ACT!==id)REG_NAV.push(REG_ACT);pantallaRegistro({id})}
if(window.EXTRA_ACTS)EXTRA_ACTS.regAtras=()=>{const prev=REG_NAV.pop();if(prev!=null)pantallaRegistro({id:prev})};

/* --- armado del árbol genealógico (mismo diseño que el pedigree de la app) --- */
function regNodo(cls,rol,o){
  if(!o)return `<div class="n ${cls} unk"><span>${rol}</span><b>Sin dato</b></div>`;
  const sub=[regAnio(o.fecha_nac),regSx(o.genero)].filter(Boolean).join(' · ');
  return `<button type="button" class="n ${cls} ${regSx(o.genero)}" data-reg="${o.id}"><span>${rol}</span><b>${esc(regLimpia(o.nombre))}</b><i>${sub?sub+' · ':''}ver ›</i></button>`}
function regArbol(c,arb){
  const g=id=>id?arb.get(id):null;
  const p=g(c.id_padre),m=g(c.id_madre);
  const a=[p&&g(p.id_padre),p&&g(p.id_madre),m&&g(m.id_padre),m&&g(m.id_madre)];
  const b=[];a.forEach(x=>{b.push(x&&g(x.id_padre),x&&g(x.id_madre))});
  const rolA=['Abuelo paterno','Abuela paterna','Abuelo materno','Abuela materna'];
  return `<div class="treewrap"><div class="tree4">`
    +`<div class="n me ${regSx(c.genero)?'':''}"><span>Este caballo</span><b>${esc(regLimpia(c.nombre))}</b></div>`
    +regNodo('p1','Padre',p)+regNodo('p2','Madre',m)
    +a.map((x,i)=>regNodo('a'+(i+1),rolA[i],x)).join('')
    +b.map((x,i)=>regNodo('b'+(i+1),i%2?'Bisabuela':'Bisabuelo',x)).join('')
    +`</div></div><p class="note" style="margin:6px 0 0">Deslizá para ver los bisabuelos. Tocá un caballo para abrir su ficha.</p>`}

function regFilaHijo(h){
  const par=[regLimpia(h.nombre)],sub=[h.otro?'de '+regLimpia(h.otro):'',regFecha(h.fecha_nac)].filter(Boolean).join(' · ');
  return `<button class="pgit ${regSexo(h.genero)}" data-reg="${h.id}"><span class="pgav pgini ${regSexo(h.genero)}">${regEmo(h.genero)}</span><span class="grow"><span class="nm">${esc(regLimpia(h.nombre))}</span>${sub?`<span class="meta">${esc(sub)}</span>`:''}</span><span class="go">›</span></button>`}

async function pantallaRegistro(ref){
  pantalla('Registro de polo','<p class="note" style="margin:0">Buscando en el registro oficial…</p>');
  try{
    let id=ref&&ref.id;
    if(!id&&ref&&ref.nombre){
      REG_NAV=[];REG_ACT=null;
      const res=await regBuscar(ref.nombre);
      if(!res.length){pantalla('Registro de polo',`<p class="note" style="margin:0 0 6px">No encontré <b>${esc(regLimpia(ref.nombre))}</b> en el registro oficial de polo.</p><p class="small muted">Puede estar escrito distinto, o no estar registrado en la Asociación de Criadores.</p>`);return}
      const exacto=res.filter(x=>norm(regLimpia(x.nombre))===norm(regLimpia(ref.nombre)));
      if(res.length>1&&exacto.length!==1){pantalla('Registro de polo',`<p class="note" style="margin:0 0 10px">Hay varios con ese nombre. Tocá el que buscás:</p><div class="pgl chico">${res.map(regFilaHijo).join('')}</div>`);return}
      id=(exacto[0]||res[0]).id}
    const d=await regDatos(id);
    if(!d){pantalla('Registro de polo','<p class="note">No pude abrir esa ficha.</p>');return}
    REG_ACT=id;
    const {c,arb,criador,palmares,hijos,nHijos}=d;
    const volver=REG_NAV.length?`<button class="btn sm" data-act="regAtras" style="margin-bottom:10px">‹ Volver</button>`:'';
    const datos=[['Nacimiento',regFecha(c.fecha_nac)],['Sexo',regSexo(c.genero)],['Pelaje',c.pelaje?regLimpia(c.pelaje):''],['Criador',criador]].filter(x=>x[1]);
    const prem=palmares.length?`<div class="pgl" style="gap:6px">${palmares.map(p=>`<div class="rpre"><span class="rpre-a">${p.anio||''}</span><div class="grow"><b>${esc(p.premios?.nombre||'Premio')}</b><span>${esc(p.torneos?.nombre||'')}</span></div></div>`).join('')}</div>`:'<p class="small muted" style="margin:2px 0">Sin premios registrados.</p>';
    const hijosB=nHijos?`<p class="small muted" style="margin:0 0 8px">${nHijos} ${nHijos===1?'hijo registrado':'hijos registrados'}${nHijos>hijos.length?' · se muestran los '+hijos.length+' más nuevos':''}. Tocá uno para ver su ficha.</p><div class="pgl chico">${hijos.map(regFilaHijo).join('')}</div>`:'<p class="small muted" style="margin:2px 0">Sin hijos registrados en la Asociación.</p>';
    pantalla(regLimpia(c.nombre),
      `${volver}
       <div class="fpills" style="margin:-2px 0 12px"><span class="pill p-none">${regSexo(c.genero)||'—'}</span>${regAnio(c.fecha_nac)?`<span class="pill p-none">${regAnio(c.fecha_nac)}</span>`:''}<span class="pill p-ok">Registro de polo</span></div>
       ${datos.length?`<section class="fsec"><div class="kvl">${datos.map(([k,v])=>`<div><span>${k}</span><b>${esc(v)}</b></div>`).join('')}</div></section>`:''}
       <section class="fsec"><div class="fsec-h"><h3>Árbol genealógico</h3></div>${regArbol(c,arb)}</section>
       <section class="fsec"><div class="fsec-h"><h3>Premios</h3></div>${prem}</section>
       <section class="fsec"><div class="fsec-h"><h3>Progenie</h3></div>${hijosB}</section>
       <p class="note" style="margin:10px 0 0">Datos del registro oficial de la Asociación Argentina de Criadores de Caballos de Polo.</p>`);
  }catch(e){pantalla('Registro de polo',`<p class="note" style="margin:0 0 6px">No pude conectar con el registro ahora.</p><p class="small muted">Probá de nuevo en un rato. (${esc(String(e.message||e))})</p>`)}}

/* Buscador directo: tipear cualquier caballo del registro (ej. "Irenita Mañoso") y ver su ficha. */
function regResultados(res,q){
  if(!q||q.trim().length<2)return '<p class="small muted" style="margin:6px 2px">Escribí al menos 2 letras.</p>';
  if(!res.length)return `<p class="small muted" style="margin:6px 2px">No encontré <b>${esc(regLimpia(q))}</b> en el registro de polo.</p>`;
  return `<div class="pgl chico">${res.map(regFilaHijo).join('')}</div>`}
function pantallaRegistroBuscar(q){
  REG_NAV=[];REG_ACT=null;
  pantalla('Registro de polo',
    `<p class="note" style="margin:0 0 10px">Buscá cualquier caballo del registro oficial de polo para ver su árbol genealógico, sus premios y sus hijos.</p>
     <input id="reg-q" type="search" inputmode="search" autocomplete="off" placeholder="Nombre del caballo (ej. Irenita Mañoso)" value="${esc(q||'')}" style="width:100%;padding:12px 14px;border:1.5px solid var(--line);border-radius:12px;font:inherit;background:var(--surface);color:inherit">
     <div id="reg-res" style="margin-top:12px">${q?'<p class="note" style="margin:6px 2px">Buscando…</p>':''}</div>`);
  const i=document.getElementById('reg-q');if(i){i.focus();if(q)regBuscarEnPantalla(q)}}
let _regT=null;
async function regBuscarEnPantalla(q){
  try{const res=await regBuscar(q);const c=document.getElementById('reg-res');if(c)c.innerHTML=regResultados(res,q)}
  catch(e){const c=document.getElementById('reg-res');if(c)c.innerHTML='<p class="small muted" style="margin:6px 2px">No pude conectar con el registro ahora. Probá de nuevo en un rato.</p>'}}
document.addEventListener('input',e=>{if(e.target.id!=='reg-q')return;const q=e.target.value;
  const caja=document.getElementById('reg-res');if(caja&&q.trim().length>=2)caja.innerHTML='<p class="note" style="margin:6px 2px">Buscando…</p>';else if(caja)caja.innerHTML=regResultados([],q);
  clearTimeout(_regT);_regT=setTimeout(()=>regBuscarEnPantalla(q),350)});

if(window.EXTRA_ACTS){
  EXTRA_ACTS.regBuscarNombre=d=>pantallaRegistro({nombre:d.n});
  EXTRA_ACTS.registro=()=>pantallaRegistroBuscar('');
}
