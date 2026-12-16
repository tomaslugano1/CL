// Doña Cecilia — lógica compartida de las notificaciones (aviso diario y prueba).
// Las claves de notificaciones las genera la app y viven en Supabase (tabla push_config);
// esta función las recibe de Supabase en cada pedido. Netlify no guarda ningún secreto.
import webpush from 'web-push';

export const SB_URL = process.env.SUPABASE_URL || 'https://rqmibapllqfvxgsawyox.supabase.co';
export const SB_ANON = process.env.SUPABASE_ANON_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InJxbWliYXBsbHFmdnhnc2F3eW94Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTA3MTc2NTMsImV4cCI6MjEwNjI5MzY1M30.QH3vsZUmp2MXFq-2rPLgDmvoTGsRz4NojyGeGxvSRH0';

// Mismas reglas que la app (index.html: INTERV_DEF, grupoInt, intervalo). Si se cambian allá, cambiarlas acá.
const INTERV_DEF = { Potrillos: { desv: 45, herr: 0 }, Madres: { desv: 80, herr: 0 }, Hechura: { desv: 60, herr: 45 }, descanso: { desv: 80, herr: 0 }, normal: { desv: 60, herr: 50 }, apretar: { desv: 60, herr: 50 } };
export function reglas(config = {}) {
  const k = { despMadres: 180, despResto: 90, muelas: 365, desvasar: 60, herrar: 45, ...config };
  const tabla = {}; for (const g in INTERV_DEF) tabla[g] = { ...INTERV_DEF[g], ...((k.intervalos || {})[g] || {}) };
  const grupo = (c) => { if (c.categoria === 'Descanso') return 'descanso'; if (c.categoria === 'Receptoras' || c.categoria === 'Pensionadas') return 'Madres'; const rt = c.ritmo === 'fuerte' ? 'normal' : c.ritmo; return (rt && ['Hechura', 'Jugadores'].includes(c.categoria)) ? rt : (c.categoria === 'Jugadores' ? 'normal' : c.categoria); };
  return (c, t) => {
    if (t === 'Muelas') return +k.muelas || 365;
    if (t === 'Desparasitación') return +(['Madres', 'Receptoras', 'Pensionadas'].includes(c.categoria) ? k.despMadres : k.despResto) || 0;
    const g = tabla[grupo(c)];
    if (!g) return +(t === 'Desvasada' ? k.desvasar : k.herrar) || 0;
    return +(t === 'Desvasada' ? g.desv : g.herr) || 0;
  };
}

const VERBO = { 'Desparasitación': 'Desparasitar', 'Desvasada': 'Desvasar', 'Herrada': 'Herrar', 'Muelas': 'Hacer muelas', 'Agarrar': 'Agarrar del descanso' };
const addDays = (s, n) => { const d = new Date(s + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const diff = (a, b) => Math.round((new Date(a + 'T12:00:00Z') - new Date(b + 'T12:00:00Z')) / 864e5);
const diasEntre = (a, b) => Math.round((new Date(a + 'T12:00:00Z') - new Date(b + 'T12:00:00Z')) / 864e5);
// Ventana de parto (igual que la app, tablero.js): del día 320 al 360 desde el servicio
const VENTANA = [320, 360];
export const hoyAR = () => new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 10);

// Llama una función de Supabase. Con token de usuario actúa como ese usuario; sin token, como anónimo.
export async function rpc(nombre, body = {}, token = SB_ANON) {
  const r = await fetch(`${SB_URL}/rest/v1/rpc/${nombre}`, {
    method: 'POST',
    headers: { apikey: SB_ANON, Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!r.ok) throw new Error(`${nombre}: ${r.status} ${await r.text()}`);
  const t = await r.text();
  return t ? JSON.parse(t) : null;
}

// Prepara lo que hace falta para armar los avisos: cuándo vence cada cosa y las preñadas.
function preparar(filas) {
  const D = { caballos: [], eventos: [], servicios: [], config: {} };
  for (const r of filas || []) {
    if (r.coleccion === 'config') { if (r.id === 'app') D.config = r.data || {}; }
    else if (D[r.coleccion]) D[r.coleccion].push({ id: r.id, ...r.data });
  }
  const intervalo = reglas(D.config);
  const ultimo = {};
  for (const e of D.eventos) {
    // cuando se hierra también se desvasa: la herrada cuenta como desvase
    for (const t of e.tipo === 'Herrada' ? ['Herrada', 'Desvasada'] : [e.tipo]) { const key = e.caballoId + '|' + t; if (e.fecha && (!ultimo[key] || e.fecha > ultimo[key])) ultimo[key] = e.fecha; }
  }
  const vence = [];   // { t, c, p }
  const ctrls = controles(D.config);
  for (const c of D.caballos) {
    if (c.estado !== 'Activo' || c.categoria === 'Doma' || /^afuera/i.test(c.lugar || '')) continue; // las pensionadas sí: su sanidad es parte del servicio // "Afuera" (ej: Cala, a la venta en otro lado): igual que en la app
    if (c.categoria === 'Descanso' && c.descansoHasta) vence.push({ t: 'Agarrar', c, p: c.descansoHasta });
    for (const t of Object.keys(VERBO_BASE)) {
      if (t === 'Agarrar') continue;
      const u = ultimo[c.id + '|' + t]; const n = intervalo(c, t); if (!u || !n) continue;
      if (t === 'Herrada' && (ultimo[c.id + '|Desherrada'] || '') >= u) continue; // desherrado
      vence.push({ t, c, p: addDays(u, n), u, n });
    }
    // Controles por días (Anemia, Influenza…): solo si ya se cargó alguna vez
    for (const ct of ctrls.filter(x => x.dias && x.activo && aplica(x, c))) {
      const u = ultimo[c.id + '|' + ct.k]; if (u) vence.push({ t: ct.k, c, p: addDays(u, +ct.dias) });
    }
    // Vacunas de preñez: según el mes de gestación, contado desde el servicio
    if (['Madres', 'Receptoras'].includes(c.categoria)) {
      const s = D.servicios.filter(x => x.madre && x.madre.toUpperCase() === String(c.nombre).toUpperCase() && x.estado === 'Preñada' && x.fecha).sort((a, b) => b.fecha.localeCompare(a.fecha))[0];
      if (s) for (const ct of ctrls.filter(x => x.meses && x.activo && aplica(x, c))) for (const m of ct.meses) {
        const due = addDays(s.fecha, Math.round(m * 30.4)), base = ct.base || ct.k;
        if (due < PRENEZ_DESDE) continue;
        const hecha = D.eventos.some(e => e.caballoId === c.id && e.tipo === base && e.fecha >= addDays(due, -20) && e.fecha <= addDays(due, 40));
        if (!hecha) vence.push({ t: ct.k, c, p: due, sinRepetir: true });
      }
    }
  }
  const vivas = new Set(D.caballos.filter(c => c.estado === 'Activo').map(c => String(c.nombre).toUpperCase()));
  const vuelven = D.caballos.filter(c => c.estado === 'Activo' && c.categoria === 'Descanso' && c.descansoHasta);
  return { vence, prenadas: D.servicios.filter(s => s.estado === 'Preñada' && s.fpp && vivas.has(String(s.madre || '').toUpperCase())), vuelven };
}
// Controles de sanidad (mismos que app/pb.js: CONTROLES_DEF). Si se cambian allá, cambiarlos acá.
const PRENEZ_DESDE = '2026-10-29';
const CONTROLES_DEF = [
  { k: 'Anemia', dias: 60, cats: 'todas', activo: false }, { k: 'Influenza', dias: 90, cats: 'todas' }, { k: 'Encéfalo', dias: 365, cats: 'todas' },
  { k: 'Adenitis', dias: 180, cats: ['Potrillos'] }, { k: 'Tétano', dias: 365, cats: ['Potrillos'] },
  { k: 'Rinoneumonitis', meses: [5, 7, 9], cats: ['Madres', 'Receptoras'] }, { k: 'Salmonela', meses: [4, 6], cats: ['Madres', 'Receptoras'] },
  { k: 'Encéfalo (preñez)', base: 'Encéfalo', meses: [11], cats: ['Madres', 'Receptoras'] }, { k: 'Desparasitación (preñez)', base: 'Desparasitación', meses: [11], cats: ['Madres', 'Receptoras'] },
  { k: 'Adenitis (preñez)', base: 'Adenitis', meses: [11], cats: ['Madres', 'Receptoras'] }];
function controles(config = {}) { const g = config.controles || {}; return CONTROLES_DEF.map(c => ({ ...c, ...(g[c.k] || {}), activo: g[c.k]?.activo ?? c.activo ?? true })); }
const aplica = (ct, c) => ct.cats === 'todas' || (ct.cats || []).includes(c.categoria);
const VERBO_BASE = { ...VERBO };
for (const ct of CONTROLES_DEF) VERBO[ct.k] = 'Dar ' + ct.k;
const fmtCorta = (s) => { const [, m, d] = s.split('-'); return `${+d}/${+m}`; };
const porTipo = (xs) => Object.keys(VERBO).map(t => [t, xs.filter(x => x.t === t)]).filter(([, l]) => l.length);
// con días totales: "Falucho (45 d, cada 40)" — Tomás, 11/12: que se vea cuánto se viene pateando
const conDias = (x, hoy) => x.u && x.n ? `${x.c.nombre} (${diasEntre(hoy, x.u)} d, cada ${x.n})` : x.c.nombre;
const quien = (xs, hoy) => xs.length <= 4 ? ': ' + xs.map(x => hoy ? conDias(x, hoy) : x.c.nombre).join(', ') : ` ${xs.length} caballos` + (hoy && xs.some(x => x.u) ? ` (el más atrasado: ${conDias(xs.filter(x => x.u).sort((a, b) => a.p.localeCompare(b.p))[0], hoy)})` : '');

// Aviso diario: lo ATRASADO, lo que vence HOY y lo que vence en los PRÓXIMOS 7 DÍAS, más los partos
// (los que pasaron la fecha y los que vienen). Se repite todos los días mientras haya algo pendiente. null si no hay nada.
export function avisoDiario(filas, hoy = hoyAR()) {
  const p0 = preparar(filas), prenadas = p0.prenadas, en7 = addDays(hoy, 7), lineas = [];
  const vence = p0.vence.filter(x => !(x.sinRepetir && x.p < addDays(hoy, -30))); // una dosis de preñez vieja no se avisa para siempre
  const linea = (xs, conD) => porTipo(xs).map(([t, l]) => VERBO[t] + quien(l, conD ? hoy : null)).join(' · ');
  const atr = vence.filter(x => x.p < hoy), hoyL = vence.filter(x => x.p === hoy), prox = vence.filter(x => x.p > hoy && x.p <= en7);
  const pAtr = prenadas.filter(s => s.fpp < hoy), pHoy = prenadas.filter(s => s.fpp === hoy), pProx = prenadas.filter(s => s.fpp > hoy && s.fpp <= en7);
  if (pAtr.length) lineas.push('Parto atrasado: ' + pAtr.map(s => `${s.madre} (FPP ${fmtCorta(s.fpp)})`).join(', '));
  if (pHoy.length) lineas.push('Parto probable HOY: ' + pHoy.map(s => s.madre).join(', '));
  // el día que una yegua entra en la ventana de parto (día 320 desde el servicio), para empezar a vigilarla
  const entran = prenadas.filter(s => s.fecha && diasEntre(hoy, s.fecha) === VENTANA[0]);
  if (entran.length) lineas.push('Entra hoy en la ventana de parto: ' + entran.map(s => `${s.madre} (más probable ${fmtCorta(s.fpp)})`).join(', '));
  if (atr.length) lineas.push('Atrasado → ' + linea(atr, true));
  if (hoyL.length) lineas.push('Vence HOY → ' + linea(hoyL));
  if (pProx.length) lineas.push('Partos en 7 días: ' + pProx.map(s => `${s.madre} ${fmtCorta(s.fpp)}`).join(', '));
  if (prox.length) lineas.push('Próximos 7 días → ' + linea(prox));
  return lineas.length ? { title: 'Doña Cecilia · Para hacer esta semana', body: lineas.join('\n'), url: '/', tag: 'dc-diario' } : null;
}

// Resumen de la semana (se manda los lunes): lo atrasado + lo que vence en los próximos 7 días + partos.
export function avisoSemanal(filas, hoy = hoyAR()) {
  const p0 = preparar(filas), { vence, prenadas } = p0, en7 = addDays(hoy, 7);
  const ls = porTipo(vence.filter(x => x.p <= en7)).map(([t, l]) => {
    const atr = l.filter(x => x.p < hoy).length;
    return `${VERBO[t]} ${l.length}${atr ? ` (${atr} atrasado${atr > 1 ? 's' : ''})` : ''}`;
  });
  const partos = prenadas.filter(s => s.fpp >= addDays(hoy, -7) && s.fpp <= en7).sort((a, b) => a.fpp.localeCompare(b.fpp)).map(s => `${s.madre} ${fmtCorta(s.fpp)}`);
  if (partos.length) ls.push('Partos: ' + partos.join(', '));
  const enVentana = prenadas.filter(s => s.fecha && diasEntre(hoy, s.fecha) >= VENTANA[0] && diasEntre(hoy, s.fecha) <= VENTANA[1]);
  if (enVentana.length) ls.push('En ventana de parto: ' + enVentana.map(s => `${s.madre} (día ${diasEntre(hoy, s.fecha)})`).join(', '));
  const entran = prenadas.filter(s => s.fecha && diasEntre(hoy, s.fecha) > VENTANA[0] - 8 && diasEntre(hoy, s.fecha) < VENTANA[0]);
  if (entran.length) ls.push('Entran en ventana esta semana: ' + entran.map(s => `${s.madre} (${fmtCorta(addDays(s.fecha, VENTANA[0]))})`).join(', '));
  const vuelven = (p0.vuelven || []).filter(c => c.descansoHasta <= en7).map(c => `${c.nombre} ${fmtCorta(c.descansoHasta)}`);
  if (vuelven.length) ls.push('Vuelven del descanso: ' + vuelven.join(', '));
  return ls.length ? { title: 'Doña Cecilia · Resumen de la semana', body: 'Hasta el ' + fmtCorta(en7) + ':\n' + ls.join('\n'), url: '/', tag: 'dc-semana' } : null;
}

// Los avisos de un día: el diario, y los lunes además el resumen de la semana.
export function avisosDelDia(filas, hoy = hoyAR()) {
  const lunes = new Date(hoy + 'T12:00:00Z').getUTCDay() === 1;
  return [avisoDiario(filas, hoy), lunes ? avisoSemanal(filas, hoy) : null].filter(Boolean);
}

// Plata (lunes, solo a Tomás, Francisco y Juan): lo que entra y sale en la semana. Misma frase que la app (plata.js, platSemana).
const PESOS = (n) => { const a = Math.abs(n); return a >= 1e6 ? '$ ' + (a / 1e6).toLocaleString('es-AR', { maximumFractionDigits: 1 }) + ' M' : a >= 1e3 ? '$ ' + Math.round(a / 1e3).toLocaleString('es-AR') + ' mil' : '$ ' + Math.round(a); };
export function avisoPlata(filas, hoy = hoyAR()) {
  const cfg = (filas.find(f => f.id === 'cfg') || {}).data || {}, cot = +cfg.cotiz || 1525, en7 = addDays(hoy, 7);
  const movs = filas.map(f => f.data).filter(m => (m.tipo === 'gasto' || m.tipo === 'ingreso') && m.estado === 'pendiente' && m.fecha <= en7);
  const pesos = m => m.moneda === 'U$S' ? (+m.monto || 0) * (+m.cotiz || cot) : (+m.monto || 0);
  const ent = movs.filter(m => m.tipo === 'ingreso').map(m => (m.moneda === 'U$S' ? 'U$S ' + Math.round(+m.monto).toLocaleString('es-AR') : PESOS(pesos(m))) + ' de ' + (m.cuenta || m.detalle || 'cobros').replace(/^(Alejo|Felipe) /, ''));
  const gas = movs.filter(m => m.tipo === 'gasto'), sue = gas.filter(m => m.rubro === 'Sueldos').reduce((s, m) => s + pesos(m), 0), tot = gas.reduce((s, m) => s + pesos(m), 0);
  const sal = sue ? PESOS(sue) + ' de sueldos' + (tot > sue ? ' y ' + PESOS(tot - sue) + ' de otros gastos' : '') : tot ? PESOS(tot) : '';
  if (!ent.length && !sal) return null;
  return { title: 'Doña Cecilia · Plata de la semana', body: 'Esta semana ' + (ent.length ? 'entran ' + ent.join(' y ') : '') + (ent.length && sal ? ' y ' : '') + (sal ? 'salen ' + sal : '') + '.', url: '/', tag: 'dc-plata' };
}

// Manda un aviso a una lista de celulares. Devuelve los que ya no existen para borrarlos.
export async function enviar({ publica, privada, subs }, aviso) {
  if (!publica || !privada) throw new Error('Todavía no hay claves de notificaciones: activalas desde la app.');
  webpush.setVapidDetails('mailto:avisos@donacecilia.app', publica, privada);
  const payload = JSON.stringify(aviso);
  let ok = 0, fallos = 0; const muertos = [];
  await Promise.all((subs || []).map(async (s) => {
    try {
      await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload, { TTL: 12 * 3600 });
      ok++;
    } catch (e) {
      fallos++;
      // 404/410: el celular ya no existe · 403: quedó anotado con claves viejas (al abrir la app se vuelve a anotar bien)
      if (e.statusCode === 404 || e.statusCode === 410 || e.statusCode === 403) muertos.push(s.endpoint);
      else console.error('push', e.statusCode, e.body || e.message);
    }
  }));
  return { ok, fallos, muertos };
}

export const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'Content-Type': 'application/json' } });
