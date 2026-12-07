// Chez Michelle · Panel de administración
import { supabase, ACCENTS, esc, money, safeImg, photos } from './datos.js';

const $ = (id) => document.getElementById(id);
const S = { recipes: [], rcontent: {}, courses: [], lessons: [], enr: [], seasons: [], products: [], notes: {}, settings: {}, orders: [], riders: [], quotes: [], msgs: [], res: [], slots: [], auto: null, outbox: {}, user: null };
const V = { page: 'inicio', oFilter: 'curso', rFilter: 'prox', pSearch: '', pSeason: '', pState: '' };

// ───────── Íconos ─────────
const P = {
  home: '<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z"/>',
  bag: '<path d="M5 8h14l-1 12H6z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/>',
  cal: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  cake: '<path d="M4 21v-8h16v8"/><path d="M4 17c2.7 1.3 5.3 1.3 8 0s5.3-1.3 8 0"/><path d="M12 13V9"/><path d="M12 6.5a1.2 1.2 0 0 0 1.2-1.2C13.2 4.5 12 3 12 3s-1.2 1.5-1.2 2.3A1.2 1.2 0 0 0 12 6.5z"/><path d="M2 21h20"/>',
  layers: '<path d="m12 3 9 5-9 5-9-5z"/><path d="m3 13 9 5 9-5"/>',
  bike: '<circle cx="5.5" cy="17" r="3.5"/><circle cx="18.5" cy="17" r="3.5"/><path d="M5.5 17 9 9h5l4.5 8"/><path d="M14 9l-2-4H9"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M2 12h3M19 12h3M4.9 19.1 7 17M17 7l2.1-2.1"/>',
  more: '<circle cx="5" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="19" cy="12" r="1.3"/>',
  ext: '<path d="M14 4h6v6M20 4l-9 9"/><path d="M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>',
  out: '<path d="M15 4h4a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-4"/><path d="M10 17l-5-5 5-5M5 12h11"/>',
  book: '<path d="M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3z"/><path d="M5 17a3 3 0 0 1 3-3h11"/><path d="M9 8h6"/>',
  play: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m10 9 5 3-5 3z"/>',
  ticket: '<path d="M3 8a2 2 0 0 0 2-2h14a2 2 0 0 0 2 2v2a2 2 0 0 0 0 4v2a2 2 0 0 0-2 2H5a2 2 0 0 0-2-2v-2a2 2 0 0 0 0-4z"/><path d="M14 7v10" stroke-dasharray="2 2.5"/>',
};
const ic = (n) => `<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[n] || ''}</svg>`;
document.querySelectorAll('[data-ic]').forEach((el) => { el.outerHTML = ic(el.dataset.ic); });

const PAGES = [
  { id: 'inicio', t: 'Inicio', ic: 'home' },
  { id: 'pedidos', t: 'Pedidos', ic: 'bag' },
  { id: 'reservas', t: 'Reservas', ic: 'cal' },
  { id: 'productos', t: 'Productos', ic: 'cake' },
  { id: 'recetas', t: 'Recetas', ic: 'book' },
  { id: 'cursos', t: 'Cursos y talleres', ic: 'play' },
  { id: 'inscripciones', t: 'Inscripciones', ic: 'ticket' },
  { id: 'colecciones', t: 'Colecciones', ic: 'layers' },
  { id: 'repartidores', t: 'Repartidores', ic: 'bike' },
  { id: 'ajustes', t: 'Ajustes', ic: 'gear' },
];

// ───────── Utilidades ─────────
const todayStr = () => { const d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10); };
const dayKey = (d) => { const x = new Date(d); x.setMinutes(x.getMinutes() - x.getTimezoneOffset()); return x.toISOString().slice(0, 10); };
const fmtTime = (d) => new Date(d).toLocaleTimeString('es-BO', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
const fmtWhen = (d) => { const k = dayKey(d); const t = todayStr(); return (k === t ? 'Hoy' : k === dayKey(Date.now() - 864e5) ? 'Ayer' : new Date(d).toLocaleDateString('es-BO', { day: 'numeric', month: 'short' })) + ', ' + fmtTime(d); };
const fmtDay = (s) => { const d = new Date(s + 'T12:00:00'); const t = todayStr(); if (s === t) return 'Hoy'; if (s === dayKey(Date.now() + 864e5)) return 'Mañana'; const x = d.toLocaleDateString('es-BO', { weekday: 'long', day: 'numeric', month: 'long' }); return x.charAt(0).toUpperCase() + x.slice(1); };
const waLink = (phone, text = '') => `https://wa.me/${String(phone).replace(/\D/g, '')}${text ? '?text=' + encodeURIComponent(text) : ''}`;
const first = (n) => String(n || '').trim().split(/\s+/)[0];
const slugify = (s) => s.normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 50);
const blank = 'data:image/gif;base64,R0lGODlhAQABAAAAACw=';

let toastT;
function toast(t, bad = false) {
  $('toast').textContent = t;
  $('toast').style.background = bad ? 'var(--wine)' : '';
  $('toast').classList.add('on');
  clearTimeout(toastT); toastT = setTimeout(() => $('toast').classList.remove('on'), 3200);
}
// Botón de dos toques para acciones que no se deshacen
function armed(btn, label = '¿Seguro? Toca otra vez') {
  if (btn.dataset.armed) return true;
  btn.dataset.armed = '1'; const old = btn.textContent; btn.textContent = label;
  setTimeout(() => { if (btn.isConnected) { delete btn.dataset.armed; btn.textContent = old; } }, 4000);
  return false;
}

// ───────── Estados de pedido ─────────
const ST = {
  esperando_pago: ['Por cobrar', 'warn'], pagado: ['Pagado', 'info'], cotizando_envio: ['Cotizando delivery', 'warn'],
  envio_cotizado: ['Listo para despachar', 'info'], listo: ['Listo para recoger', 'info'], en_camino: ['En camino', 'info'],
  entregado: ['Entregado', 'ok'], retirado: ['Recogido', 'ok'], cancelado: ['Cancelado', 'mute'],
};
const pill = (s) => `<span class="st ${(ST[s] || [])[1] || ''}">${esc((ST[s] || [s])[0])}</span>`;
const FLOW = { delivery: ['esperando_pago', 'pagado', 'cotizando_envio', 'envio_cotizado', 'en_camino', 'entregado'], pickup: ['esperando_pago', 'pagado', 'listo', 'retirado'] };
const DONE = ['entregado', 'retirado', 'cancelado'];
const OF = {
  curso: ['En curso', (o) => !DONE.includes(o.status)],
  cobrar: ['Por cobrar', (o) => o.status === 'esperando_pago'],
  preparar: ['Por despachar', (o) => ['pagado', 'cotizando_envio', 'envio_cotizado', 'listo'].includes(o.status)],
  camino: ['En camino', (o) => o.status === 'en_camino'],
  hechos: ['Terminados', (o) => ['entregado', 'retirado'].includes(o.status)],
  cancel: ['Cancelados', (o) => o.status === 'cancelado'],
};
function nextAction(o) {
  const del = o.mode === 'delivery';
  switch (o.status) {
    case 'esperando_pago': return { label: 'Confirmar pago recibido', act: { action: 'confirmar_pago' }, ok: del ? 'Pago confirmado. Se avisó al cliente y se pidió cotización a los repartidores.' : 'Pago confirmado. Se avisó al cliente.' };
    case 'pagado': return del ? { label: 'Pedir cotización a repartidores', act: { action: 'despachar' }, ok: 'Se envió la ubicación a los repartidores.' } : { label: 'Marcar listo para recoger', act: { action: 'estado', status: 'listo' }, ok: 'Se avisó al cliente que puede recogerlo.' };
    case 'envio_cotizado':
      if (S.settings.delivery_pay === 'qr' && !o.delivery_paid) return { label: 'Confirmar pago del delivery', act: { action: 'pago_delivery' }, ok: 'Pago del delivery confirmado.' };
      return { label: 'Marcar en camino', act: { action: 'estado', status: 'en_camino' }, ok: 'Se avisó al cliente que va en camino.' };
    case 'listo': return { label: 'Marcar recogido', act: { action: 'estado', status: 'retirado' }, ok: 'Pedido terminado.' };
    case 'en_camino': return { label: 'Marcar entregado', act: { action: 'estado', status: 'entregado' }, ok: 'Pedido entregado.' };
  }
  return null;
}

// ───────── Acceso ─────────
async function start() {
  if (!supabase) { $('gate').classList.remove('hidden'); $('noDb').classList.remove('hidden'); return; }
  supabase.auth.onAuthStateChange((ev, session) => { if (ev === 'SIGNED_IN' && session && $('app').classList.contains('hidden')) enter(session); });
  const { data } = await supabase.auth.getSession();
  if (data.session) enter(data.session); else showGate();
}
function showGate(t = '') {
  $('gate').classList.remove('hidden'); $('loginForm').classList.remove('hidden'); $('app').classList.add('hidden');
  $('lMsg').textContent = t;
}
async function enter(session) {
  const { data: adm } = await supabase.from('admins').select('email').maybeSingle();
  if (!adm) { await supabase.auth.signOut(); showGate('Este correo no tiene acceso al panel. Pide que lo agreguen como administrador.'); return; }
  S.user = session.user;
  $('gate').classList.add('hidden'); $('app').classList.remove('hidden');
  if (location.hash.includes('access_token')) history.replaceState(null, '', location.pathname + '#inicio');
  await loadAll();
  route();
  fn({ action: 'ping' });
  setInterval(refreshLive, 20000);
}
$('lLink').addEventListener('click', async () => {
  const email = $('lEmail').value.trim();
  if (!email) { $('lMsg').textContent = 'Escribe tu correo.'; $('lEmail').focus(); return; }
  $('lLink').disabled = true; $('lMsg').textContent = 'Enviando…';
  const { error } = await supabase.auth.signInWithOtp({ email, options: { shouldCreateUser: false, emailRedirectTo: location.origin + location.pathname } });
  $('lLink').disabled = false;
  $('lMsg').textContent = error ? 'No pudimos enviar el enlace. Revisa que el correo tenga acceso al panel.' : 'Listo. Abre el enlace que te enviamos al correo desde este mismo dispositivo.';
});
$('loginForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  if (!$('lPass').value) { $('lMsg').textContent = 'Escribe tu contraseña.'; return; }
  $('lMsg').textContent = 'Entrando…';
  const { data, error } = await supabase.auth.signInWithPassword({ email: $('lEmail').value.trim(), password: $('lPass').value });
  if (error) { $('lMsg').textContent = 'El correo o la contraseña no son correctos.'; return; }
  enter(data.session);
});
document.addEventListener('click', async (e) => { if (e.target.closest('[data-logout]')) { await supabase.auth.signOut(); location.replace(location.pathname); } });

// ───────── Datos ─────────
async function loadAll() {
  const since = new Date(Date.now() - 60 * 864e5).toISOString().slice(0, 10);
  const [s, p, n, c, r, sl] = await Promise.all([
    supabase.from('seasons').select('*'),
    supabase.from('products').select('*'),
    supabase.from('product_notes').select('*'),
    supabase.from('settings').select('*').eq('id', 'site').maybeSingle(),
    supabase.from('riders').select('*').order('name'),
    supabase.from('brunch_slots').select('*').order('weekday').order('time'),
  ]);
  S.seasons = s.data || []; S.products = p.data || []; S.settings = c.data || {}; S.riders = r.data || []; S.slots = sl.data || [];
  S.notes = Object.fromEntries((n.data || []).map((x) => [x.product_id, x.notes]));
  await Promise.all([loadOrders(), loadRes(since), loadLearn()]);
}
async function loadLearn() {
  const [r, rc, c, l, e] = await Promise.all([
    supabase.from('recipes').select('*').order('created_at', { ascending: false }),
    supabase.from('recipe_content').select('*'),
    supabase.from('courses').select('*').order('created_at', { ascending: false }),
    supabase.from('course_lessons').select('*').order('sort'),
    supabase.from('enrollments').select('*').order('created_at', { ascending: false }).limit(500),
  ]);
  S.recipes = r.data || []; S.courses = c.data || []; S.lessons = l.data || []; S.enr = e.data || [];
  S.rcontent = Object.fromEntries((rc.data || []).map((x) => [x.recipe_id, x]));
}
async function loadOrders() {
  const since = new Date(Date.now() - 45 * 864e5).toISOString();
  const { data } = await supabase.from('orders').select('*').or(`created_at.gte.${since},status.not.in.(entregado,retirado,cancelado)`).order('created_at', { ascending: false }).limit(400);
  S.orders = data || [];
  const ids = S.orders.filter((o) => !DONE.includes(o.status) || Date.now() - new Date(o.created_at) < 3 * 864e5).map((o) => o.id);
  if (ids.length) {
    const [q, m] = await Promise.all([
      supabase.from('rider_quotes').select('*').in('order_id', ids),
      supabase.from('wa_messages').select('*').in('order_id', ids).order('created_at'),
    ]);
    S.quotes = q.data || []; S.msgs = m.data || [];
  } else { S.quotes = []; S.msgs = []; }
}
async function loadRes(since) {
  const { data } = await supabase.from('reservations').select('*').gte('date', since || new Date(Date.now() - 60 * 864e5).toISOString().slice(0, 10)).order('date').order('time').limit(500);
  S.res = data || [];
}
async function refreshLive() {
  if (document.hidden) return;
  const busy = $('panel').classList.contains('open') && $('panel').contains(document.activeElement) && /INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName);
  await Promise.all([loadOrders(), loadRes(), supabase.from('enrollments').select('*').order('created_at', { ascending: false }).limit(500).then(({ data }) => { if (data) S.enr = data; })]);
  drawNav();
  if (['inicio', 'pedidos', 'reservas', 'inscripciones'].includes(V.page) && !$('panel').classList.contains('open')) render();
  if (!busy && panelState.kind === 'order') openOrder(panelState.id, true);
}
async function fn(body) {
  const { data, error } = await supabase.functions.invoke('pedidos', { body });
  if (data && 'auto' in data) S.auto = data.auto;
  if (body.action === 'ping') { if (V.page === 'inicio' || V.page === 'ajustes') render(); return data; }
  if (error || data?.error) { toast(data?.error || 'No se pudo completar. Inténtalo de nuevo.', true); return null; }
  const manual = (data?.sent || []).filter((m) => m.status !== 'enviado');
  if (body.order_id && manual.length) S.outbox[body.order_id] = manual.map((m) => ({ ...m, opened: false }));
  return data;
}

// ───────── Navegación ─────────
const counts = () => ({
  pedidos: S.orders.filter((o) => ['esperando_pago', 'pagado', 'cotizando_envio', 'envio_cotizado', 'listo'].includes(o.status)).length,
  reservas: S.res.filter((r) => r.status === 'solicitud').length,
  inscripciones: S.enr.filter((e) => e.status === 'esperando_pago').length,
});
const MORE = ['recetas', 'cursos', 'inscripciones', 'colecciones', 'repartidores', 'ajustes'];
function drawNav() {
  const n = counts();
  const b = (k) => n[k] ? `<span class="badge-n">${n[k]}</span>` : '';
  $('sideNav').innerHTML = PAGES.map((p) => `<a href="#${p.id}" ${V.page === p.id ? 'aria-current="page"' : ''}>${ic(p.ic)}${esc(p.t)}${b(p.id)}</a>`).join('');
  const bottom = ['inicio', 'pedidos', 'reservas', 'productos'];
  $('bottomNav').innerHTML = bottom.map((id) => { const p = PAGES.find((x) => x.id === id); return `<a href="#${id}" ${V.page === id ? 'aria-current="page"' : ''}>${ic(p.ic)}${esc(p.t)}${b(id)}</a>`; }).join('')
    + `<button type="button" id="moreBtn" ${MORE.includes(V.page) ? 'aria-current="page"' : ''}>${ic('more')}Más${n.inscripciones ? `<span class="badge-n">${n.inscripciones}</span>` : ''}</button>`;
  $('moreList').innerHTML = MORE.map((id) => { const p = PAGES.find((x) => x.id === id); return `<a href="#${id}">${ic(p.ic)}${esc(p.t)}${b(id)}</a>`; }).join('')
    + `<a href="./" target="_blank" rel="noopener">${ic('ext')}Ver catálogo</a><button type="button" data-logout>${ic('out')}Cerrar sesión</button>`;
  $('moreBtn').onclick = () => $('moreMenu').showModal();
}
$('moreMenu').addEventListener('click', (e) => { if (e.target === $('moreMenu') || e.target.closest('a')) $('moreMenu').close(); });

function route() {
  const id = (location.hash.slice(1).split('?')[0]) || 'inicio';
  V.page = PAGES.find((p) => p.id === id) ? id : 'inicio';
  closePanel();
  render();
  window.scrollTo(0, 0);
}
window.addEventListener('hashchange', () => { if (!location.hash.includes('access_token')) route(); });

function head(title, sub = '', act = '') {
  $('pageTitle').textContent = title; $('pageSub').textContent = sub; $('pageAct').innerHTML = act;
  $('mTitle').textContent = PAGES.find((p) => p.id === V.page)?.t || '';
  document.title = `${title} · Panel Chez Michelle`;
}
function render() {
  drawNav();
  $('banner').classList.add('hidden');
  ({ inicio: pInicio, pedidos: pPedidos, reservas: pReservas, productos: pProductos, recetas: pRecetas, cursos: pCursos, inscripciones: pInscripciones, colecciones: pColecciones, repartidores: pRepartidores, ajustes: pAjustes })[V.page]();
}

// ───────── Inicio ─────────
function pInicio() {
  const h = new Date().getHours();
  head(h < 12 ? 'Buenos días' : h < 19 ? 'Buenas tardes' : 'Buenas noches', new Date().toLocaleDateString('es-BO', { weekday: 'long', day: 'numeric', month: 'long' }),
    `<a class="btn ghost only-desk" href="./" target="_blank" rel="noopener">Ver catálogo</a><button class="btn" type="button" id="dNew">+ Nuevo producto</button>`);
  const t = todayStr();
  const valid = S.orders.filter((o) => o.status !== 'cancelado');
  const paid = valid.filter((o) => o.paid_at);
  const salesDay = (k) => paid.filter((o) => dayKey(o.paid_at) === k).reduce((a, o) => a + Number(o.subtotal), 0) + S.enr.filter((e) => e.status === 'pagado' && e.paid_at && dayKey(e.paid_at) === k).reduce((a, e) => a + Number(e.amount), 0);
  const todayOrders = valid.filter((o) => dayKey(o.created_at) === t);
  const toCollect = valid.filter((o) => o.status === 'esperando_pago');
  const week = t; const in7 = dayKey(Date.now() + 7 * 864e5);
  const upRes = S.res.filter((r) => r.date >= week && r.date <= in7 && ['confirmada', 'aprobada'].includes(r.status));
  const days = [...Array(7)].map((_, i) => dayKey(Date.now() - (6 - i) * 864e5));
  const vals = days.map(salesDay); const max = Math.max(...vals, 1);

  const todo = [];
  valid.filter((o) => o.status === 'esperando_pago').forEach((o) => todo.push({ dot: 'warn', t: `Confirmar pago · ${o.code}`, s: `${o.customer_name} · ${money(o.subtotal)} · ${fmtWhen(o.created_at)}`, go: `o:${o.id}` }));
  valid.filter((o) => o.status === 'pagado').forEach((o) => todo.push({ dot: 'warn', t: o.mode === 'delivery' ? `Pedir delivery · ${o.code}` : `Preparar pedido · ${o.code}`, s: `${o.customer_name} · ${o.wanted_date ? 'para ' + fmtDay(o.wanted_date).toLowerCase() : fmtWhen(o.created_at)}`, go: `o:${o.id}` }));
  valid.filter((o) => o.status === 'cotizando_envio').forEach((o) => todo.push({ dot: Date.now() - new Date(o.updated_at) > 10 * 6e4 ? 'red' : 'warn', t: `Esperando cotización del delivery · ${o.code}`, s: 'Si ningún repartidor responde, asígnalo a mano', go: `o:${o.id}` }));
  valid.filter((o) => o.status === 'envio_cotizado').forEach((o) => todo.push({ dot: 'green', t: `Despachar · ${o.code}`, s: `${o.customer_name} · delivery ${money(o.delivery_cost)}`, go: `o:${o.id}` }));
  S.enr.filter((e) => e.status === 'esperando_pago').forEach((e) => todo.push({ dot: 'warn', t: `Confirmar pago · ${e.title}`, s: `${e.name} · ${money(e.amount)} · ${fmtWhen(e.created_at)}`, go: `e:${e.id}` }));
  S.res.filter((r) => r.status === 'solicitud').forEach((r) => todo.push({ dot: 'warn', t: `Responder solicitud · ${r.occasion || 'Celebración'}`, s: `${r.name} · ${fmtDay(r.date)} · ${r.people} personas`, go: `r:${r.id}` }));

  const setup = [
    [!!S.settings.qr_img, 'Sube el QR de cobro del banco', '#ajustes'],
    [!!S.settings.pickup_addr, 'Escribe la dirección para recoger pedidos', '#ajustes'],
    [S.riders.some((r) => r.active), 'Agrega al menos un repartidor', '#repartidores'],
    [!!S.settings.wa, 'Escribe el WhatsApp de pedidos', '#ajustes'],
  ];
  const pending = setup.filter((x) => !x[0]);
  const out = S.products.filter((p) => p.available === false).length;
  const nextRes = S.res.filter((r) => r.date >= t && ['confirmada', 'aprobada'].includes(r.status)).slice(0, 5);

  $('view').innerHTML = `
    <div class="kpis">
      <a class="kpi" href="#pedidos"><span class="k">Ventas de hoy</span><span class="v">${money(salesDay(t))}</span><span class="s">Pedidos, recetas y cursos pagados</span></a>
      <a class="kpi" href="#pedidos"><span class="k">Pedidos de hoy</span><span class="v">${todayOrders.length}</span><span class="s">${todayOrders.filter((o) => o.mode === 'delivery').length} con delivery</span></a>
      <a class="kpi" href="#pedidos" data-filter="cobrar"><span class="k">Por cobrar</span><span class="v">${toCollect.length}</span><span class="s">${money(toCollect.reduce((a, o) => a + Number(o.subtotal), 0))} pendientes</span></a>
      <a class="kpi" href="#reservas"><span class="k">Reservas · 7 días</span><span class="v">${upRes.length}</span><span class="s">${upRes.reduce((a, r) => a + r.people, 0)} personas</span></a>
    </div>
    <div class="dash">
      <div>
        <section class="cardx"><h2>Requiere tu atención</h2>
          ${todo.length ? `<div class="todo">${todo.slice(0, 12).map((x) => `<button type="button" data-go="${x.go}"><span class="dot ${x.dot === 'red' ? 'red' : x.dot === 'green' ? 'green' : ''}"></span><span>${esc(x.t)}<small>${esc(x.s)}</small></span><span class="go">Ver ›</span></button>`).join('')}</div>`
            : '<p class="hint">Todo al día. Aquí aparecerán los pedidos y reservas que necesiten algo de ti.</p>'}
        </section>
        <section class="cardx"><h2>Ventas de los últimos 7 días</h2>
          <div class="bars">${days.map((d, i) => `<div class="${d === t ? 'today' : ''}" title="${money(vals[i])}"><b>${vals[i] ? money(vals[i]).replace('Bs ', '') : ''}</b><i style="height:${Math.round(vals[i] / max * 100)}%"></i>${new Date(d + 'T12:00').toLocaleDateString('es-BO', { weekday: 'short' }).replace('.', '')}</div>`).join('')}</div>
          <p class="hint" style="margin-top:10px">Total de la semana: <b>${money(vals.reduce((a, b) => a + b, 0))}</b></p>
        </section>
      </div>
      <div>
        ${pending.length ? `<section class="cardx setup"><h2>Completa tu configuración</h2><ul>${setup.map(([ok, t, h]) => `<li><span class="${ok ? 'ok' : ''}">${ok ? '✓' : '○'}</span>${ok ? esc(t) : `<a href="${h}">${esc(t)}</a>`}</li>`).join('')}</ul></section>` : ''}
        <section class="cardx"><h2>Próximas reservas</h2>
          ${nextRes.length ? `<div class="todo">${nextRes.map((r) => `<button type="button" data-go="r:${r.id}"><span class="dot green"></span><span>${esc(fmtDay(r.date))}${r.time ? ' · ' + esc(r.time) : ''}<small>${esc(r.name)} · ${r.people} personas · ${r.kind === 'brunch' ? 'Brunch' : esc(r.occasion || 'Celebración')}</small></span><span class="go">Ver ›</span></button>`).join('')}</div>` : '<p class="hint">No hay reservas próximas.</p>'}
        </section>
        <section class="cardx"><h2>Catálogo</h2>
          <p style="margin:0">${S.products.length} productos en ${S.seasons.filter((s) => s.active).length} colecciones visibles.</p>
          ${out ? `<p style="margin:8px 0 0"><a href="#productos" data-pstate="off">${out} ${out === 1 ? 'producto agotado' : 'productos agotados'}</a></p>` : ''}
          ${S.auto === false ? '<p class="hint" style="margin-top:8px">WhatsApp en modo manual: los mensajes se envían con un toque desde cada pedido.</p>' : ''}
        </section>
      </div>
    </div>`;
  $('dNew').onclick = () => openProduct(null);
}
$('view').addEventListener('click', (e) => {
  const g = e.target.closest('[data-go]');
  if (g) { const [k, id] = g.dataset.go.split(':'); if (k === 'o') openOrder(id); else if (k === 'e') openEnr(id); else openRes(id); return; }
  const f = e.target.closest('[data-filter]'); if (f) V.oFilter = f.dataset.filter;
  const ps = e.target.closest('[data-pstate]'); if (ps) V.pState = ps.dataset.pstate;
});

// ───────── Pedidos ─────────
function pPedidos() {
  head('Pedidos', 'Toca un pedido para ver el detalle y avanzar al siguiente paso.', `<button class="btn ghost" type="button" id="oRef">Actualizar</button>`);
  $('oRef').onclick = async () => { await loadOrders(); render(); toast('Pedidos actualizados'); };
  if (S.auto === false) { $('banner').innerHTML = 'WhatsApp está en <b>modo manual</b>: cuando confirmes un paso, aparecerán los mensajes listos para enviar con un toque.'; $('banner').classList.remove('hidden'); }
  const list = S.orders.filter(OF[V.oFilter][1]);
  $('view').innerHTML = `<div class="chips" role="group" aria-label="Filtrar pedidos">${Object.entries(OF).map(([k, [t, f]]) => `<button type="button" data-of="${k}" aria-pressed="${V.oFilter === k}">${esc(t)} <span class="n">${S.orders.filter(f).length}</span></button>`).join('')}</div>
    ${list.length ? `<div class="list">${list.map(orderItem).join('')}</div>` : `<div class="empty-state">No hay pedidos ${esc(OF[V.oFilter][0].toLowerCase())}.</div>`}`;
  $('view').querySelectorAll('[data-of]').forEach((b) => b.onclick = () => { V.oFilter = b.dataset.of; render(); });
  $('view').querySelectorAll('[data-order]').forEach((b) => b.onclick = () => openOrder(b.dataset.order));
}
function orderItem(o) {
  const n = (o.items || []).reduce((a, i) => a + i.qty, 0);
  return `<button class="item" type="button" data-order="${o.id}">
    <div><div class="t">${esc(o.code)} · ${esc(o.customer_name)}</div>
      <div class="m">${esc(fmtWhen(o.created_at))} · ${o.mode === 'delivery' ? 'Delivery' : 'Pick up'} · ${n} ${n === 1 ? 'producto' : 'productos'}${o.wanted_date ? ' · para ' + esc(fmtDay(o.wanted_date).toLowerCase()) + (o.wanted_time ? ' ' + esc(o.wanted_time) : '') : ''}</div></div>
    <div class="r"><b>${money(Number(o.subtotal) + Number(o.delivery_cost || 0))}</b>${pill(o.status)}</div>
  </button>`;
}

// ───────── Panel lateral ─────────
const panelState = { kind: null, id: null };
function openPanel(title, body, foot = '', kind = null, id = null) {
  $('panelTitle').textContent = title; $('panelBody').innerHTML = body; $('panelFoot').innerHTML = foot;
  Object.assign(panelState, { kind, id });
  $('panel').classList.add('open'); $('panel').setAttribute('aria-hidden', 'false'); $('scrim').classList.add('on'); document.body.classList.add('lock');
}
function closePanel() {
  $('panel').classList.remove('open'); $('panel').setAttribute('aria-hidden', 'true'); $('scrim').classList.remove('on'); document.body.classList.remove('lock');
  Object.assign(panelState, { kind: null, id: null });
}
$('panelX').onclick = closePanel; $('scrim').onclick = closePanel;
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && $('panel').classList.contains('open')) closePanel(); });

function openOrder(id, keepScroll = false) {
  const o = S.orders.find((x) => x.id === id);
  if (!o) return;
  const scroll = $('panelBody').scrollTop;
  const flow = FLOW[o.mode] || FLOW.pickup;
  const idx = flow.indexOf(o.status);
  const rider = S.riders.find((r) => r.id === o.rider_id);
  const quotes = S.quotes.filter((q) => q.order_id === o.id).sort((a, b) => a.amount - b.amount);
  const msgs = S.msgs.filter((m) => m.order_id === o.id);
  const out = S.outbox[o.id] || [];
  const map = o.lat != null ? `https://maps.google.com/?q=${o.lat},${o.lng}` : '';
  const nameFor = (phone) => S.riders.find((r) => r.phone === String(phone).replace(/\D/g, ''))?.name || (String(phone) === String(o.phone) ? first(o.customer_name) : '+' + phone);
  const canAssign = o.mode === 'delivery' && ['pagado', 'cotizando_envio'].includes(o.status);
  const next = nextAction(o);
  const body = `
    <div class="sec">${pill(o.status)}${o.status !== 'cancelado' ? `<ol class="tl" aria-label="Avance del pedido">${flow.map((s, i) => `<li class="${i < idx || (i === idx && i === flow.length - 1) ? 'done' : i === idx ? 'now' : ''}" title="${esc(ST[s][0])}"></li>`).join('')}</ol>` : ''}</div>
    ${out.length ? `<div class="outbox"><b>Envía estos mensajes por WhatsApp</b><span class="hint">Cada botón abre WhatsApp con el mensaje ya escrito.</span>${out.map((m, i) => `<a href="${esc(m.url)}" target="_blank" rel="noopener" data-out="${i}" class="${m.opened ? 'sent' : ''}">Para ${esc(nameFor(m.phone))}</a>`).join('')}</div>` : ''}
    <section class="sec"><h3>Cliente</h3>
      <dl class="kv"><dt>Nombre</dt><dd>${esc(o.customer_name)}</dd><dt>WhatsApp</dt><dd><a href="${waLink(o.phone)}" target="_blank" rel="noopener">+${esc(o.phone)}</a></dd>
      <dt>Pedido</dt><dd>${esc(fmtWhen(o.created_at))}</dd>${o.wanted_date ? `<dt>Para</dt><dd>${esc(fmtDay(o.wanted_date))}${o.wanted_time ? ' · ' + esc(o.wanted_time) : ''}</dd>` : ''}
      <dt>Entrega</dt><dd>${o.mode === 'delivery' ? `Delivery · ${esc(o.address || 'sin dirección escrita')}${o.ref ? ` (${esc(o.ref)})` : ''}${map ? ` · <a href="${map}" target="_blank" rel="noopener">Ver mapa</a>` : ''}` : 'Pick up'}</dd>
      ${o.note ? `<dt>Comentarios</dt><dd>${esc(o.note)}</dd>` : ''}</dl></section>
    <section class="sec"><h3>Productos</h3><div class="lines">
      ${(o.items || []).map((i) => `<div><span>${esc(i.qty)} × ${esc(i.name)}${i.label ? ` <span class="hint">(${esc(i.label)})</span>` : ''}</span><span>${money(i.price * i.qty)}</span></div>`).join('')}
      ${o.delivery_cost != null ? `<div><span>Delivery${rider ? ' · ' + esc(rider.name) : ''}${o.delivery_paid ? ' (pagado)' : ''}</span><span>${money(o.delivery_cost)}</span></div>` : ''}
      <div class="total"><span>Total</span><span>${money(Number(o.subtotal) + Number(o.delivery_cost || 0))}</span></div></div>
      ${o.paid_at ? `<p class="hint">Pagado ${esc(fmtWhen(o.paid_at).toLowerCase())}${o.payment_ref && o.payment_ref !== 'manual' ? ' · comprobante ' + esc(o.payment_ref) : ''}</p>` : ''}</section>
    ${o.status === 'esperando_pago' ? `<section class="sec"><h3>Pago</h3><label class="fld">Número de comprobante (opcional)<input id="oRefIn" placeholder="Ej.: 4839201"></label><p class="hint">Revisa en tu banco que llegó ${money(o.subtotal)} con el código ${esc(o.code)} en la glosa.</p></section>` : ''}
    ${canAssign ? `<section class="sec"><h3>Repartidor</h3>
      ${quotes.length ? `<div class="lines">${quotes.map((q) => `<div><span>${esc(S.riders.find((r) => r.id === q.rider_id)?.name || 'Repartidor')} · ${money(q.amount)}</span><button class="sm" type="button" data-pick="${q.rider_id}|${q.amount}">Elegir</button></div>`).join('')}</div>` : '<p class="hint">Cuando un repartidor responda con su precio, aparece aquí. También puedes asignarlo a mano:</p>'}
      ${S.riders.filter((r) => r.active).length ? `<div class="inline"><label class="fld">Repartidor<select id="aRider">${S.riders.filter((r) => r.active).map((r) => `<option value="${r.id}">${esc(r.name)}</option>`).join('')}</select></label><label class="fld" style="max-width:120px">Precio (Bs)<input id="aAmt" type="number" min="1" inputmode="numeric"></label><button class="sm primary" type="button" id="aGo" style="min-height:46px">Asignar</button></div>` : '<p class="hint"><a href="#repartidores">Agrega repartidores</a> para poder cotizar.</p>'}
    </section>` : ''}
    ${msgs.length ? `<details class="sec"><summary class="caps" style="cursor:pointer">Conversación por WhatsApp (${msgs.length})</summary><div class="chat" style="margin-top:10px">${msgs.map((m) => `<div class="${m.direction}">${esc(m.body)}<small>${m.direction === 'in' ? esc(nameFor(m.phone)) + ' · ' : 'Para ' + esc(nameFor(m.phone)) + ' · '}${esc(fmtWhen(m.created_at))}${m.status === 'manual' ? ' · manual' : ''}</small></div>`).join('')}</div></details>` : ''}
    ${!DONE.includes(o.status) ? '<button type="button" class="danger" id="oCancel">Cancelar pedido</button>' : ''}`;
  const foot = `<a class="btn ghost" href="${waLink(o.phone, `Hola ${first(o.customer_name)}, te escribimos de Chez Michelle por tu pedido ${o.code}. `)}" target="_blank" rel="noopener">Escribir al cliente</a>${next ? `<button class="btn" type="button" id="oNext">${esc(next.label)}</button>` : ''}`;
  openPanel(`Pedido ${o.code}`, body, foot, 'order', o.id);
  if (keepScroll) $('panelBody').scrollTop = scroll;

  const run = async (btn, body2, okMsg) => {
    btn.disabled = true;
    const r = await fn({ ...body2, order_id: o.id });
    btn.disabled = false;
    if (!r) return;
    if (r.taken) toast('Ese pedido ya tenía repartidor asignado.', true); else toast(okMsg);
    await loadOrders(); drawNav(); if (V.page !== 'productos') render(); openOrder(o.id);
  };
  if (next) $('oNext').onclick = () => run($('oNext'), { ...next.act, ref: $('oRefIn')?.value.trim() || 'manual' }, next.ok);
  $('panelBody').querySelectorAll('[data-out]').forEach((a) => a.addEventListener('click', () => { const m = S.outbox[o.id]?.[a.dataset.out]; if (m) m.opened = true; setTimeout(() => a.classList.add('sent'), 300); }));
  $('panelBody').querySelectorAll('[data-pick]').forEach((b) => b.onclick = () => { const [rid, amt] = b.dataset.pick.split('|'); run(b, { action: 'elegir_moto', rider_id: rid, amount: Number(amt) }, 'Repartidor asignado. Se avisó el costo al cliente.'); });
  if ($('aGo')) $('aGo').onclick = () => { const amt = Number($('aAmt').value); if (!(amt > 0)) { toast('Escribe el precio del delivery.', true); $('aAmt').focus(); return; } run($('aGo'), { action: 'elegir_moto', rider_id: $('aRider').value, amount: amt }, 'Repartidor asignado. Se avisó el costo al cliente.'); };
  if ($('oCancel')) $('oCancel').onclick = (e) => { if (armed(e.target, '¿Cancelar este pedido? Toca otra vez')) run(e.target, { action: 'estado', status: 'cancelado' }, 'Pedido cancelado. Se avisó al cliente.'); };
}

// ───────── Reservas ─────────
const RF = {
  prox: ['Próximas', (r) => r.date >= todayStr() && ['confirmada', 'aprobada', 'solicitud'].includes(r.status)],
  sol: ['Solicitudes', (r) => r.status === 'solicitud'],
  pas: ['Pasadas', (r) => r.date < todayStr() && ['confirmada', 'aprobada'].includes(r.status)],
  can: ['Canceladas', (r) => ['cancelada', 'rechazada'].includes(r.status)],
};
const RST = { confirmada: ['Confirmada', 'ok'], aprobada: ['Aprobada', 'ok'], solicitud: ['Por responder', 'warn'], rechazada: ['Rechazada', 'mute'], cancelada: ['Cancelada', 'mute'] };
const rpill = (s) => `<span class="st ${RST[s]?.[1] || ''}">${esc(RST[s]?.[0] || s)}</span>`;
function pReservas() {
  head('Reservas', 'Brunch y celebraciones.', `<button class="btn ghost" type="button" id="slBtn">Horarios de brunch</button>`);
  $('slBtn').onclick = openSlots;
  const list = S.res.filter(RF[V.rFilter][1]);
  if (V.rFilter === 'pas' || V.rFilter === 'can') list.reverse();
  let last = '';
  $('view').innerHTML = `<div class="chips" role="group" aria-label="Filtrar reservas">${Object.entries(RF).map(([k, [t, f]]) => `<button type="button" data-rf="${k}" aria-pressed="${V.rFilter === k}">${esc(t)} <span class="n">${S.res.filter(f).length}</span></button>`).join('')}</div>
    ${list.length ? `<div class="list">${list.map((r) => {
      const ppl = S.res.filter((x) => x.date === r.date && ['confirmada', 'aprobada'].includes(x.status)).reduce((a, x) => a + x.people, 0);
      const g = r.date !== last ? `<div class="daygroup">${esc(fmtDay(r.date))}${ppl ? ` · ${ppl} ${ppl === 1 ? 'persona confirmada' : 'personas confirmadas'}` : ''}</div>` : '';
      last = r.date;
      return g + `<button class="item" type="button" data-res="${r.id}"><div><div class="t">${r.time ? esc(r.time) + ' · ' : ''}${esc(r.name)}</div><div class="m">${r.kind === 'brunch' ? 'Brunch' : esc(r.occasion || 'Celebración')} · ${r.people} personas · ${esc(r.code)}</div></div><div class="r">${rpill(r.status)}</div></button>`;
    }).join('')}</div>` : `<div class="empty-state">No hay reservas ${esc(RF[V.rFilter][0].toLowerCase())}.</div>`}`;
  $('view').querySelectorAll('[data-rf]').forEach((b) => b.onclick = () => { V.rFilter = b.dataset.rf; render(); });
  $('view').querySelectorAll('[data-res]').forEach((b) => b.onclick = () => openRes(b.dataset.res));
}
function openRes(id) {
  const r = S.res.find((x) => x.id === id);
  if (!r) return;
  const txt = r.status === 'solicitud'
    ? `Hola ${first(r.name)}, soy Michelle de Chez Michelle. Recibí tu solicitud ${r.code} para ${(r.occasion || 'tu celebración').toLowerCase()} el ${fmtDay(r.date).toLowerCase()}. `
    : `Hola ${first(r.name)}, te escribimos de Chez Michelle por tu reserva ${r.code} del ${fmtDay(r.date).toLowerCase()}${r.time ? ' a las ' + r.time : ''}. `;
  const body = `<div>${rpill(r.status)}</div>
    <section class="sec"><h3>Detalle</h3><dl class="kv">
      <dt>Tipo</dt><dd>${r.kind === 'brunch' ? 'Brunch' : esc(r.occasion || 'Celebración')}</dd>
      <dt>Fecha</dt><dd>${esc(fmtDay(r.date))}${r.time ? ' · ' + esc(r.time) : ''}</dd>
      <dt>Personas</dt><dd>${r.people}</dd>
      <dt>Nombre</dt><dd>${esc(r.name)}</dd>
      <dt>WhatsApp</dt><dd><a href="${waLink(r.phone)}" target="_blank" rel="noopener">+${esc(r.phone)}</a></dd>
      <dt>Código</dt><dd>${esc(r.code)}</dd>
      ${r.quote != null ? `<dt>Propuesta</dt><dd>${money(r.quote)}</dd>` : ''}
      ${r.note ? `<dt>Comentarios</dt><dd>${esc(r.note)}</dd>` : ''}</dl></section>
    ${r.status === 'solicitud' ? `<section class="sec"><h3>Responder</h3><label class="fld">Precio de la propuesta en Bs (opcional)<input id="rQ" type="number" min="0" inputmode="numeric"></label><p class="hint">Al aprobar, escríbele al cliente por WhatsApp para coordinar los detalles.</p></section>` : ''}
    ${['confirmada', 'aprobada', 'solicitud'].includes(r.status) ? `<button type="button" class="danger" id="rCancel">${r.status === 'solicitud' ? 'Rechazar solicitud' : 'Cancelar reserva'}</button>` : ''}`;
  const foot = `<a class="btn ghost" href="${waLink(r.phone, txt)}" target="_blank" rel="noopener">Escribir por WhatsApp</a>${r.status === 'solicitud' ? '<button class="btn" type="button" id="rOk">Aprobar</button>' : ''}`;
  openPanel(r.kind === 'brunch' ? 'Reserva de brunch' : 'Celebración', body, foot, 'res', r.id);
  const upd = async (patch, msg) => {
    const { error } = await supabase.from('reservations').update(patch).eq('id', r.id);
    if (error) return toast('No se pudo actualizar.', true);
    toast(msg); await loadRes(); render(); openRes(r.id);
  };
  if ($('rOk')) $('rOk').onclick = () => upd({ status: 'aprobada', ...($('rQ').value ? { quote: Number($('rQ').value) } : {}) }, 'Solicitud aprobada. Avísale al cliente por WhatsApp.');
  if ($('rCancel')) $('rCancel').onclick = (e) => { if (armed(e.target)) upd({ status: r.status === 'solicitud' ? 'rechazada' : 'cancelada' }, 'Reserva actualizada.'); };
}
const DAYS = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
function openSlots() {
  const body = `<p class="hint">Estos son los horarios que los clientes ven para reservar brunch. La capacidad es la cantidad de personas por horario.</p>
    <div class="list">${S.slots.length ? S.slots.map((s) => `<div class="cardx rowx" style="padding:12px 14px"><div><b>${DAYS[s.weekday]} · ${esc(s.time)}</b><div class="hint">${s.capacity} personas</div></div>
      <label class="sw"><input type="checkbox" data-slact="${s.id}" ${s.active ? 'checked' : ''}>${s.active ? 'Abierto' : 'Cerrado'}</label><button class="sm" type="button" data-sldel="${s.id}">Quitar</button></div>`).join('') : '<p class="hint">No hay horarios.</p>'}</div>
    <section class="sec"><h3>Agregar horario</h3><div class="inline">
      <label class="fld">Día<select id="slDay">${[6, 0, 1, 2, 3, 4, 5].map((d) => `<option value="${d}">${DAYS[d]}</option>`).join('')}</select></label>
      <label class="fld">Hora<input id="slTime" type="time"></label>
      <label class="fld" style="max-width:120px">Personas<input id="slCap" type="number" min="1" value="20"></label>
      <button class="sm primary" type="button" id="slAdd" style="min-height:46px">Agregar</button></div></section>`;
  openPanel('Horarios de brunch', body, '', 'slots');
  const reload = async () => { const { data } = await supabase.from('brunch_slots').select('*').order('weekday').order('time'); S.slots = data || []; openSlots(); };
  $('slAdd').onclick = async () => {
    if (!$('slTime').value) return toast('Elige la hora.', true);
    const { error } = await supabase.from('brunch_slots').insert({ weekday: Number($('slDay').value), time: $('slTime').value, capacity: Number($('slCap').value) || 20 });
    if (error) return toast(error.code === '23505' ? 'Ese horario ya existe.' : 'No se pudo agregar.', true);
    toast('Horario agregado.'); reload();
  };
  $('panelBody').querySelectorAll('[data-slact]').forEach((i) => i.onchange = async () => { await supabase.from('brunch_slots').update({ active: i.checked }).eq('id', i.dataset.slact); reload(); });
  $('panelBody').querySelectorAll('[data-sldel]').forEach((b) => b.onclick = async () => { if (!armed(b, '¿Quitar?')) return; await supabase.from('brunch_slots').delete().eq('id', b.dataset.sldel); toast('Horario quitado.'); reload(); });
}

// ───────── Productos ─────────
const priceRange = (p) => { const v = (p.prices || []).map((x) => Number(x.price) || 0); if (!v.length) return 'Sin precio'; const a = Math.min(...v), b = Math.max(...v); return a === b ? money(a) : `${money(a)} a ${money(b)}`; };
function pProductos() {
  head('Productos', `${S.products.length} productos. Toca uno para editarlo.`, `<button class="btn" type="button" id="pNew">+ Nuevo producto</button>`);
  $('pNew').onclick = () => openProduct(null);
  const seas = [...S.seasons].sort((a, b) => (a.sort ?? 99) - (b.sort ?? 99));
  $('view').innerHTML = `<div class="toolbar">
      <input type="search" id="pQ" placeholder="Buscar producto" aria-label="Buscar producto" value="${esc(V.pSearch)}">
      <select id="pS" aria-label="Colección"><option value="">Todas las colecciones</option>${seas.map((s) => `<option value="${esc(s.id)}" ${V.pSeason === s.id ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}<option value="__none" ${V.pSeason === '__none' ? 'selected' : ''}>Sin colección</option></select>
      <select id="pA" aria-label="Disponibilidad"><option value="">Disponibles y agotados</option><option value="on" ${V.pState === 'on' ? 'selected' : ''}>Solo disponibles</option><option value="off" ${V.pState === 'off' ? 'selected' : ''}>Solo agotados</option></select>
    </div><div id="pList"></div>`;
  const draw = () => {
    const q = V.pSearch.trim().toLowerCase();
    const list = S.products.filter((p) => (!q || `${p.name} ${p.category}`.toLowerCase().includes(q))
      && (!V.pSeason || (V.pSeason === '__none' ? !(p.seasons || []).length : (p.seasons || []).includes(V.pSeason)))
      && (!V.pState || (V.pState === 'off' ? p.available === false : p.available !== false)))
      .sort((a, b) => String(a.category).localeCompare(b.category) || (a.sort ?? 999) - (b.sort ?? 999) || String(a.name).localeCompare(b.name));
    $('pList').innerHTML = list.length ? `<div class="pgrid">${list.map((p) => { const ph = photos(p); return `<article class="pcard ${p.available === false ? 'off' : ''}">
      <button class="pimg" type="button" data-edit="${esc(p.id)}" aria-label="Editar ${esc(p.name)}">${ph[0] ? `<img src="${esc(ph[0])}" alt="" loading="lazy">` : ''}${ph.length > 1 ? `<span class="nph">${ph.length} fotos</span>` : ph.length ? '' : '<span class="nph">Sin foto</span>'}</button>
      <div class="pb"><div class="pn">${esc(p.name)}</div><div class="pm">${esc(p.category || '')} · ${esc(priceRange(p))}</div>
        <div class="pm">${(p.seasons || []).map((id) => esc(S.seasons.find((s) => s.id === id)?.name || id)).join(' · ') || 'Sin colección'}</div>
        <div class="prow2"><label class="sw"><input type="checkbox" data-av="${esc(p.id)}" ${p.available !== false ? 'checked' : ''}>${p.available !== false ? 'Disponible' : 'Agotado'}</label><button class="sm" type="button" data-edit="${esc(p.id)}">Editar</button></div></div></article>`; }).join('')}</div>`
      : '<div class="empty-state">No hay productos con estos filtros.</div>';
    $('pList').querySelectorAll('[data-edit]').forEach((b) => b.onclick = () => openProduct(S.products.find((p) => p.id === b.dataset.edit)));
    $('pList').querySelectorAll('[data-av]').forEach((i) => i.onchange = async () => {
      const { error } = await supabase.from('products').update({ available: i.checked }).eq('id', i.dataset.av);
      if (error) { i.checked = !i.checked; return toast('No se pudo cambiar.', true); }
      S.products.find((p) => p.id === i.dataset.av).available = i.checked;
      toast(i.checked ? 'Producto disponible.' : 'Producto marcado como agotado.'); draw();
    });
  };
  $('pQ').oninput = () => { V.pSearch = $('pQ').value; draw(); };
  $('pS').onchange = () => { V.pSeason = $('pS').value; draw(); };
  $('pA').onchange = () => { V.pState = $('pA').value; draw(); };
  draw();
}

async function compress(file) {
  try {
    const bmp = await createImageBitmap(file);
    const k = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
    const c = document.createElement('canvas'); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
    c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
    return await new Promise((r) => c.toBlob((b) => r(b || file), 'image/jpeg', 0.86));
  } catch { return file; }
}
function openProduct(p) {
  const isNew = !p;
  const ed = { images: p ? photos(p) : [], uploading: 0 };
  const seas = [...S.seasons].sort((a, b) => (a.sort ?? 99) - (b.sort ?? 99));
  const cats = [...new Set(S.products.map((x) => x.category).filter(Boolean))];
  const body = `
    <section class="sec"><h3>Fotos</h3><div class="photos" id="eP"></div><p class="hint">La primera foto es la portada. Usa las flechas para cambiar el orden.</p></section>
    <section class="sec"><h3>Información</h3>
      <label class="fld">Nombre<input id="eName" value="${esc(p?.name || '')}" required></label>
      <label class="fld">Categoría<input id="eCat" list="eCats" value="${esc(p?.category || '')}" placeholder="Ej.: Para tu mesa"></label><datalist id="eCats">${cats.map((c) => `<option value="${esc(c)}">`).join('')}</datalist>
      <label class="fld">Descripción<textarea id="eDesc" rows="3">${esc(p?.description || '')}</textarea></label></section>
    <section class="sec"><h3>Presentaciones y precios</h3><div id="ePr" class="stack" style="gap:8px"></div><button class="sm" type="button" id="ePrAdd" style="align-self:flex-start">+ Agregar presentación</button></section>
    <section class="sec"><h3>Colecciones donde aparece</h3><div class="togs">${seas.map((s) => `<label><input type="checkbox" value="${esc(s.id)}" ${(p?.seasons || []).includes(s.id) ? 'checked' : ''}>${esc(s.name)}</label>`).join('')}</div></section>
    <section class="sec"><h3>Disponibilidad</h3>
      <label class="sw"><input type="checkbox" id="eAv" ${p?.available === false ? '' : 'checked'}>Disponible para pedir</label>
      <label class="fld" style="max-width:220px">Orden en el catálogo<input id="eOrd" type="number" step="1" value="${p?.sort != null && p.sort !== 999 ? p.sort : ''}" placeholder="Menor número, más arriba"></label></section>
    <section class="sec"><h3>Notas internas</h3><label class="fld">Solo las ve el equipo<textarea id="eNotes" rows="2">${esc((p && S.notes[p.id]) || '')}</textarea></label></section>
    ${isNew ? '' : '<button type="button" class="danger" id="eDel">Eliminar producto</button>'}`;
  openPanel(isNew ? 'Nuevo producto' : p.name, body, `<button class="btn ghost" type="button" id="eCancel">Cancelar</button><button class="btn" type="button" id="eSave">Guardar</button>`, 'product', p?.id);

  const drawPhotos = () => {
    $('eP').innerHTML = ed.images.map((u, i) => `<div class="photo"><img src="${esc(u)}" alt="Foto ${i + 1}">${i === 0 ? '<span class="cvr">Portada</span>' : ''}
      <div class="tools"><button type="button" data-mv="${i}|-1" aria-label="Mover a la izquierda" ${i === 0 ? 'disabled' : ''}>‹</button><button type="button" data-rm="${i}" aria-label="Quitar foto">×</button><button type="button" data-mv="${i}|1" aria-label="Mover a la derecha" ${i === ed.images.length - 1 ? 'disabled' : ''}>›</button></div></div>`).join('')
      + [...Array(ed.uploading)].map(() => '<div class="photo" style="display:grid;place-items:center"><span class="hint">Subiendo…</span></div>').join('')
      + `<label class="addphoto" id="eDrop"><b>+</b>Agregar fotos<input type="file" id="eFile" accept="image/*" multiple></label>`;
    $('eFile').onchange = () => upload([...$('eFile').files]);
    const dz = $('eDrop');
    dz.ondragover = (e) => { e.preventDefault(); dz.classList.add('drag'); };
    dz.ondragleave = () => dz.classList.remove('drag');
    dz.ondrop = (e) => { e.preventDefault(); dz.classList.remove('drag'); upload([...e.dataTransfer.files].filter((f) => f.type.startsWith('image/'))); };
  };
  const upload = async (files) => {
    if (!files.length) return;
    ed.uploading += files.length; drawPhotos();
    const base = p?.id || slugify($('eName').value) || 'producto';
    for (const f of files) {
      const blob = await compress(f);
      const path = `p/${base}/${Date.now()}-${Math.random().toString(36).slice(2, 6)}.jpg`;
      const { error } = await supabase.storage.from('productos').upload(path, blob, { contentType: 'image/jpeg' });
      ed.uploading--;
      if (error) toast('No se pudo subir una foto.', true);
      else ed.images.push(supabase.storage.from('productos').getPublicUrl(path).data.publicUrl);
      drawPhotos();
    }
  };
  $('eP').addEventListener('click', (e) => {
    const m = e.target.closest('[data-mv]'), r = e.target.closest('[data-rm]');
    if (m) { const [i, d] = m.dataset.mv.split('|').map(Number); [ed.images[i], ed.images[i + d]] = [ed.images[i + d], ed.images[i]]; drawPhotos(); }
    if (r) { ed.images.splice(Number(r.dataset.rm), 1); drawPhotos(); }
  });
  const priceRow = (l = '', v = '') => {
    const d = document.createElement('div'); d.className = 'prow';
    d.innerHTML = '<input placeholder="Presentación (ej.: 8 a 10 personas)" aria-label="Presentación"><input type="number" min="0" step="1" inputmode="numeric" placeholder="Bs" aria-label="Precio en Bs"><button type="button" aria-label="Quitar presentación">×</button>';
    d.children[0].value = l; d.children[1].value = v; d.children[2].onclick = () => d.remove();
    $('ePr').appendChild(d);
  };
  (p?.prices?.length ? p.prices : [{}]).forEach((x) => priceRow(x.label || '', x.price ?? ''));
  $('ePrAdd').onclick = () => priceRow();
  drawPhotos();
  $('eCancel').onclick = closePanel;
  if ($('eDel')) $('eDel').onclick = async (e) => {
    if (!armed(e.target, '¿Eliminar este producto? Toca otra vez')) return;
    const { error } = await supabase.from('products').delete().eq('id', p.id);
    if (error) return toast('No se pudo eliminar.', true);
    S.products = S.products.filter((x) => x.id !== p.id); closePanel(); render(); toast('Producto eliminado.');
  };
  $('eSave').onclick = async () => {
    const name = $('eName').value.trim();
    if (!name) { toast('Escribe el nombre del producto.', true); $('eName').focus(); return; }
    if (ed.uploading) return toast('Espera a que terminen de subir las fotos.', true);
    const prices = [...$('ePr').children].map((r) => ({ label: r.children[0].value.trim(), price: Number(r.children[1].value) || 0 })).filter((x) => x.label || x.price);
    if (!prices.length) return toast('Agrega al menos una presentación con precio.', true);
    const id = p?.id || `${slugify(name) || 'producto'}-${Math.random().toString(36).slice(2, 6)}`;
    const row = {
      id, name, category: $('eCat').value.trim(), description: $('eDesc').value.trim(), prices,
      seasons: [...$('panelBody').querySelectorAll('.togs input:checked')].map((i) => i.value),
      available: $('eAv').checked, sort: $('eOrd').value === '' ? 999 : Number($('eOrd').value),
      images: ed.images, img: ed.images[0] || '', updated_at: new Date().toISOString(),
    };
    $('eSave').disabled = true;
    const { error } = await supabase.from('products').upsert(row);
    $('eSave').disabled = false;
    if (error) return toast('No se pudo guardar. Inténtalo de nuevo.', true);
    const notes = $('eNotes').value.trim();
    if (notes || S.notes[id]) { await supabase.from('product_notes').upsert({ product_id: id, notes }); S.notes[id] = notes; }
    const i = S.products.findIndex((x) => x.id === id);
    if (i >= 0) S.products[i] = { ...S.products[i], ...row }; else S.products.push(row);
    closePanel(); render(); toast(isNew ? 'Producto creado.' : 'Cambios guardados.');
  };
}

// ───────── Colecciones ─────────
function pColecciones() {
  head('Colecciones', 'Son las pestañas del catálogo: Navidad, tortas, galletas… Puedes ocultarlas sin borrar sus productos.', `<button class="btn" type="button" id="sNew">+ Nueva colección</button>`);
  $('sNew').onclick = () => openSeason(null);
  const seas = [...S.seasons].sort((a, b) => (a.sort ?? 99) - (b.sort ?? 99));
  $('view').innerHTML = seas.length ? `<div class="list">${seas.map((s) => `<div class="cardx rowx"><span class="swatch" style="background:${(ACCENTS[s.accent] || ACCENTS.navy)[0]}"></span>
      <div><b>${esc(s.name)}</b><div class="hint">${S.products.filter((p) => (p.seasons || []).includes(s.id)).length} productos${s.note ? ' · ' + esc(s.note) : ''}</div></div>
      <label class="sw"><input type="checkbox" data-sact="${esc(s.id)}" ${s.active ? 'checked' : ''}>${s.active ? 'Visible' : 'Oculta'}</label>
      <button class="sm" type="button" data-sed="${esc(s.id)}">Editar</button></div>`).join('')}</div>` : '<div class="empty-state">Todavía no hay colecciones.</div>';
  $('view').querySelectorAll('[data-sed]').forEach((b) => b.onclick = () => openSeason(S.seasons.find((s) => s.id === b.dataset.sed)));
  $('view').querySelectorAll('[data-sact]').forEach((i) => i.onchange = async () => {
    const { error } = await supabase.from('seasons').update({ active: i.checked }).eq('id', i.dataset.sact);
    if (error) return toast('No se pudo cambiar.', true);
    S.seasons.find((s) => s.id === i.dataset.sact).active = i.checked; render(); toast(i.checked ? 'La colección ya se ve en el catálogo.' : 'Colección oculta.');
  });
}
function openSeason(s) {
  const body = `<label class="fld">Nombre<input id="zName" value="${esc(s?.name || '')}"></label>
    <label class="fld">Frase debajo del título<input id="zSub" value="${esc(s?.sub || '')}" placeholder="Ej.: Una colección creada para celebrar"></label>
    <label class="fld">Condiciones (fecha límite, anticipación, mínimos)<input id="zNote" value="${esc(s?.note || '')}" placeholder="Ej.: Pedidos hasta el 20 de diciembre"></label>
    <div class="sec"><h3>Color</h3><div class="togs">${Object.entries(ACCENTS).map(([k, v]) => `<label><input type="radio" name="zAcc" value="${k}" ${(s?.accent || 'navy') === k ? 'checked' : ''}><span class="swatch" style="width:18px;height:18px;border-radius:50%;background:${v[0]}"></span>${esc(v[2])}</label>`).join('')}</div></div>
    <label class="fld" style="max-width:220px">Orden<input id="zOrd" type="number" value="${s?.sort ?? ''}" placeholder="Menor número, primero"></label>
    <label class="sw"><input type="checkbox" id="zAct" ${s ? (s.active ? 'checked' : '') : 'checked'}>Visible en el catálogo</label>
    ${s ? '<button type="button" class="danger" id="zDel">Eliminar colección</button>' : ''}`;
  openPanel(s ? s.name : 'Nueva colección', body, `<button class="btn ghost" type="button" id="zCancel">Cancelar</button><button class="btn" type="button" id="zSave">Guardar</button>`, 'season', s?.id);
  $('zCancel').onclick = closePanel;
  if ($('zDel')) $('zDel').onclick = async (e) => {
    if (!armed(e.target, '¿Eliminar? Los productos no se borran. Toca otra vez')) return;
    const { error } = await supabase.from('seasons').delete().eq('id', s.id);
    if (error) return toast('No se pudo eliminar.', true);
    S.seasons = S.seasons.filter((x) => x.id !== s.id); closePanel(); render(); toast('Colección eliminada.');
  };
  $('zSave').onclick = async () => {
    const name = $('zName').value.trim();
    if (!name) return toast('Escribe el nombre.', true);
    const row = { id: s?.id || slugify(name) || 'coleccion-' + Date.now(), name, sub: $('zSub').value.trim(), note: $('zNote').value.trim(),
      accent: document.querySelector('input[name=zAcc]:checked')?.value || 'navy', sort: $('zOrd').value === '' ? 99 : Number($('zOrd').value), active: $('zAct').checked };
    const { error } = await supabase.from('seasons').upsert(row);
    if (error) return toast('No se pudo guardar.', true);
    const i = S.seasons.findIndex((x) => x.id === row.id); if (i >= 0) S.seasons[i] = row; else S.seasons.push(row);
    closePanel(); render(); toast('Colección guardada.');
  };
}

// ───────── Repartidores ─────────
function pRepartidores() {
  head('Repartidores', 'Cuando se confirma el pago de un pedido con delivery, a todos los repartidores activos les llega la ubicación por WhatsApp. El primero que responde con su precio se queda con el pedido.', `<button class="btn" type="button" id="mNew">+ Agregar repartidor</button>`);
  $('mNew').onclick = () => openRider(null);
  $('view').innerHTML = S.riders.length ? `<div class="list">${S.riders.map((r) => `<div class="cardx rowx"><div><b>${esc(r.name)}</b><div class="hint"><a href="${waLink(r.phone)}" target="_blank" rel="noopener">+${esc(r.phone)}</a>${r.zone ? ' · ' + esc(r.zone) : ''} · ${S.orders.filter((o) => o.rider_id === r.id && o.status === 'entregado').length} entregas</div></div>
      <label class="sw"><input type="checkbox" data-ract="${r.id}" ${r.active ? 'checked' : ''}>${r.active ? 'Activo' : 'En pausa'}</label><button class="sm" type="button" data-red="${r.id}">Editar</button></div>`).join('')}</div>`
    : '<div class="empty-state">Todavía no hay repartidores. Agrega al menos uno para cotizar deliverys.</div>';
  $('view').querySelectorAll('[data-red]').forEach((b) => b.onclick = () => openRider(S.riders.find((r) => r.id === b.dataset.red)));
  $('view').querySelectorAll('[data-ract]').forEach((i) => i.onchange = async () => {
    await supabase.from('riders').update({ active: i.checked }).eq('id', i.dataset.ract);
    S.riders.find((r) => r.id === i.dataset.ract).active = i.checked; render();
  });
}
function openRider(r) {
  const body = `<label class="fld">Nombre<input id="mName" value="${esc(r?.name || '')}"></label>
    <label class="fld">WhatsApp<input id="mPhone" inputmode="tel" value="${esc(r?.phone || '')}" placeholder="7xxxxxxx"></label>
    <label class="fld">Zona (opcional)<input id="mZone" value="${esc(r?.zone || '')}" placeholder="Ej.: Equipetrol, zona norte"></label>
    ${r ? '<button type="button" class="danger" id="mDel">Quitar repartidor</button>' : ''}`;
  openPanel(r ? r.name : 'Nuevo repartidor', body, `<button class="btn ghost" type="button" id="mCancel">Cancelar</button><button class="btn" type="button" id="mSave">Guardar</button>`, 'rider', r?.id);
  $('mCancel').onclick = closePanel;
  if ($('mDel')) $('mDel').onclick = async (e) => {
    if (!armed(e.target)) return;
    await supabase.from('riders').delete().eq('id', r.id);
    S.riders = S.riders.filter((x) => x.id !== r.id); closePanel(); render(); toast('Repartidor quitado.');
  };
  $('mSave').onclick = async () => {
    let phone = $('mPhone').value.replace(/\D/g, '');
    if (phone.length === 8) phone = '591' + phone;
    if (!$('mName').value.trim()) return toast('Escribe el nombre.', true);
    if (phone.length < 10) return toast('Revisa el número de WhatsApp.', true);
    const row = { name: $('mName').value.trim(), phone, zone: $('mZone').value.trim() };
    const q = r ? supabase.from('riders').update(row).eq('id', r.id) : supabase.from('riders').insert(row);
    const { error } = await q;
    if (error) return toast(error.code === '23505' ? 'Ese número ya está registrado.' : 'No se pudo guardar.', true);
    const { data } = await supabase.from('riders').select('*').order('name'); S.riders = data || [];
    closePanel(); render(); toast('Repartidor guardado.');
  };
}

// ───────── Ajustes ─────────
function pAjustes() {
  head('Ajustes', 'Datos de contacto, cobros y entregas.');
  const c = S.settings;
  $('view').innerHTML = `<div class="dash">
    <div>
      <form class="cardx stack" id="fContact"><h2>Contacto</h2>
        <label class="fld">WhatsApp de pedidos<input id="cfWa" inputmode="tel" value="${esc(c.wa || '')}" placeholder="59176673762"></label>
        <label class="fld">Horario de atención<input id="cfHours" value="${esc(c.hours || '')}" placeholder="Ej.: Lunes a sábado de 9:00 a 19:00"></label>
        <label class="fld">Dirección del local<input id="cfAddr" value="${esc(c.addr || '')}"></label>
        <button class="btn" type="submit" style="align-self:flex-start">Guardar</button></form>
      <form class="cardx stack" id="fDel"><h2>Pick up y delivery</h2>
        <label class="fld">¿Dónde recogen los pedidos?<input id="cfPick" value="${esc(c.pickup_addr || '')}" placeholder="Dirección y referencia"></label>
        <label class="fld">El delivery se paga…<select id="cfDelPay"><option value="moto" ${c.delivery_pay !== 'qr' ? 'selected' : ''}>Al repartidor, al recibir el pedido</option><option value="qr" ${c.delivery_pay === 'qr' ? 'selected' : ''}>Con un segundo QR, antes de que salga</option></select></label>
        <button class="btn" type="submit" style="align-self:flex-start">Guardar</button></form>
    </div>
    <div>
      <form class="cardx stack" id="fQr"><h2>Cobro con QR</h2>
        <div class="rowx"><img id="cfQrPrev" src="${esc(safeImg(c.qr_img) || blank)}" alt="QR de cobro" style="width:120px;height:120px;object-fit:contain;background:#fff;border:1px solid var(--line);border-radius:8px">
          <label class="btn ghost" style="cursor:pointer">${c.qr_img ? 'Cambiar QR' : 'Subir QR'}<input id="cfQr" type="file" accept="image/*" class="hidden"></label></div>
        <label class="fld">Texto debajo del QR<input id="cfBank" value="${esc(c.qr_bank || '')}" placeholder="Ej.: BNB · Michelle Levy"></label>
        <p class="hint">Es la imagen del QR de tu banco. Los clientes la ven al pagar su pedido.</p>
        <button class="btn" type="submit" style="align-self:flex-start">Guardar</button></form>
      <form class="cardx stack" id="fPass"><h2>Tu contraseña</h2>
        <p class="hint">Entraste como ${esc(S.user?.email || '')}. Elige una contraseña para entrar sin esperar el enlace del correo.</p>
        <label class="fld">Nueva contraseña<input id="np1" type="password" autocomplete="new-password" minlength="8"></label>
        <label class="fld">Repítela<input id="np2" type="password" autocomplete="new-password" minlength="8"></label>
        <button class="btn" type="submit" style="align-self:flex-start">Guardar contraseña</button></form>
      <section class="cardx stack"><h2>WhatsApp automático</h2>
        <p style="margin:0">${S.auto ? '✓ Activo: los mensajes salen solos.' : S.auto === false ? 'En <b>modo manual</b>: los mensajes se envían con un toque desde cada pedido.' : 'Revisando…'}</p>
        <p class="hint">Para que salgan solos hay que conectar la API de WhatsApp Business del número de Chez Michelle. Los pasos están en el README del proyecto.</p></section>
    </div></div>`;
  let qr = c.qr_img || '';
  const save = async (patch) => {
    const { error } = await supabase.from('settings').upsert({ id: 'site', ...S.settings, ...patch });
    if (error) return toast('No se pudo guardar.', true);
    Object.assign(S.settings, patch); toast('Guardado.');
  };
  $('fPass').onsubmit = async (e) => {
    e.preventDefault();
    const p1 = $('np1').value, p2 = $('np2').value;
    if (p1.length < 8) return toast('Usa al menos 8 caracteres.', true);
    if (p1 !== p2) return toast('Las dos contraseñas no coinciden.', true);
    const { error } = await supabase.auth.updateUser({ password: p1 });
    if (error) return toast('No se pudo guardar la contraseña. Inténtalo de nuevo.', true);
    $('fPass').reset(); toast('Contraseña guardada. Ya puedes entrar con tu correo y esta contraseña.');
  };
  $('fContact').onsubmit = (e) => { e.preventDefault(); save({ wa: $('cfWa').value.replace(/\D/g, ''), hours: $('cfHours').value.trim(), addr: $('cfAddr').value.trim() }); };
  $('fDel').onsubmit = (e) => { e.preventDefault(); save({ pickup_addr: $('cfPick').value.trim(), delivery_pay: $('cfDelPay').value }); };
  $('fQr').onsubmit = (e) => { e.preventDefault(); save({ qr_img: qr, qr_bank: $('cfBank').value.trim() }); };
  $('cfQr').onchange = async () => {
    const f = $('cfQr').files[0]; if (!f) return;
    toast('Subiendo QR…');
    const path = `qr/${Date.now()}.${(f.name.split('.').pop() || 'png').toLowerCase()}`;
    const { error } = await supabase.storage.from('productos').upload(path, f, { contentType: f.type });
    if (error) return toast('No se pudo subir el QR.', true);
    qr = supabase.storage.from('productos').getPublicUrl(path).data.publicUrl;
    $('cfQrPrev').src = qr;
    save({ qr_img: qr, qr_bank: $('cfBank').value.trim() });
  };
}

// ───────── Fotos (editor reutilizable) ─────────
function photoEditor(box, images, folder) {
  const ed = { images: [...images], uploading: 0 };
  const draw = () => {
    box.innerHTML = ed.images.map((u, i) => `<div class="photo"><img src="${esc(u)}" alt="Foto ${i + 1}">${i === 0 ? '<span class="cvr">Portada</span>' : ''}
      <div class="tools"><button type="button" data-mv="${i}|-1" aria-label="Mover a la izquierda" ${i === 0 ? 'disabled' : ''}>‹</button><button type="button" data-rm="${i}" aria-label="Quitar foto">×</button><button type="button" data-mv="${i}|1" aria-label="Mover a la derecha" ${i === ed.images.length - 1 ? 'disabled' : ''}>›</button></div></div>`).join('')
      + [...Array(ed.uploading)].map(() => '<div class="photo" style="display:grid;place-items:center"><span class="hint">Subiendo…</span></div>').join('')
      + `<label class="addphoto"><b>+</b>Agregar fotos<input type="file" accept="image/*" multiple></label>`;
    const inp = box.querySelector('input[type=file]'); const dz = box.querySelector('.addphoto');
    inp.onchange = () => up([...inp.files]);
    dz.ondragover = (e) => { e.preventDefault(); dz.classList.add('drag'); };
    dz.ondragleave = () => dz.classList.remove('drag');
    dz.ondrop = (e) => { e.preventDefault(); up([...e.dataTransfer.files].filter((f) => f.type.startsWith('image/'))); };
  };
  const up = async (files) => {
    if (!files.length) return;
    ed.uploading += files.length; draw();
    for (const f of files) {
      const blob = await compress(f);
      const path = `${folder}/${Date.now()}-${Math.random().toString(36).slice(2, 6)}.jpg`;
      const { error } = await supabase.storage.from('productos').upload(path, blob, { contentType: 'image/jpeg' });
      ed.uploading--;
      if (error) toast('No se pudo subir una foto.', true); else ed.images.push(supabase.storage.from('productos').getPublicUrl(path).data.publicUrl);
      draw();
    }
  };
  box.addEventListener('click', (e) => {
    const m = e.target.closest('[data-mv]'), r = e.target.closest('[data-rm]');
    if (m) { const [i, d] = m.dataset.mv.split('|').map(Number); [ed.images[i], ed.images[i + d]] = [ed.images[i + d], ed.images[i]]; draw(); }
    if (r) { ed.images.splice(Number(r.dataset.rm), 1); draw(); }
  });
  draw();
  return ed;
}
const uniqueSlug = (title, list, selfId) => {
  const base = slugify(title) || 'item'; let s = base, n = 2;
  while (list.some((x) => x.slug === s && x.id !== selfId)) s = `${base}-${n++}`;
  return s;
};
const pubSwitch = (id, on, a = 'Publicada', b = 'Borrador') => `<label class="sw"><input type="checkbox" data-pub="${id}" ${on ? 'checked' : ''}>${on ? a : b}</label>`;

// ───────── Recetas ─────────
function pRecetas() {
  head('Recetas', 'Tu recetario tipo blog. Las recetas gratis se leen completas; las premium se desbloquean al pagar.', `<a class="btn ghost only-desk" href="recetas.html" target="_blank" rel="noopener">Ver recetario</a><button class="btn" type="button" id="rNew">+ Nueva receta</button>`);
  $('rNew').onclick = () => openRecipe(null);
  $('view').innerHTML = S.recipes.length ? `<div class="pgrid">${S.recipes.map((r) => { const im = (r.images || [])[0]; const sold = S.enr.filter((e) => e.recipe_id === r.id && e.status === 'pagado').length; return `<article class="pcard ${r.published ? '' : 'off'}">
      <button class="pimg" type="button" data-edit="${r.id}" aria-label="Editar ${esc(r.title)}" style="aspect-ratio:4/3">${im ? `<img src="${esc(safeImg(im))}" alt="" loading="lazy">` : '<span class="nph">Sin foto</span>'}</button>
      <div class="pb"><div class="pn">${esc(r.title)}</div><div class="pm">${r.access === 'paid' ? `Premium · ${money(r.price)} · ${sold} ${sold === 1 ? 'venta' : 'ventas'}` : 'Gratis'}</div>
        <div class="prow2">${pubSwitch(r.id, r.published)}<button class="sm" type="button" data-edit="${r.id}">Editar</button></div></div></article>`; }).join('')}</div>`
    : '<div class="empty-state">Todavía no hay recetas. Crea la primera con “Nueva receta”.</div>';
  $('view').querySelectorAll('[data-edit]').forEach((b) => b.onclick = () => openRecipe(S.recipes.find((r) => r.id === b.dataset.edit)));
  $('view').querySelectorAll('[data-pub]').forEach((i) => i.onchange = async () => {
    const r = S.recipes.find((x) => x.id === i.dataset.pub);
    const patch = { published: i.checked, ...(i.checked && !r.published_at ? { published_at: new Date().toISOString() } : {}) };
    const { error } = await supabase.from('recipes').update(patch).eq('id', r.id);
    if (error) { i.checked = !i.checked; return toast('No se pudo cambiar.', true); }
    Object.assign(r, patch); render(); toast(i.checked ? 'Receta publicada.' : 'Receta guardada como borrador.');
  });
}
function openRecipe(r) {
  const c = (r && S.rcontent[r.id]) || {};
  const groups = (c.ingredients || []).length ? c.ingredients : [{ group: '', items: [] }];
  const body = `
    <section class="sec"><h3>Fotos</h3><div class="photos" id="rcP"></div></section>
    <section class="sec"><h3>Presentación</h3>
      <label class="fld">Título<input id="rcT" value="${esc(r?.title || '')}" placeholder="Ej.: Bûche de Noël de chocolate"></label>
      <label class="fld">Resumen (aparece en la tarjeta del recetario)<textarea id="rcE" rows="2">${esc(r?.excerpt || '')}</textarea></label>
      <div class="two"><label class="fld">Tiempo total (min)<input id="rcM" type="number" min="0" value="${r?.time_min ?? ''}"></label><label class="fld">Rinde<input id="rcS" value="${esc(r?.servings || '')}" placeholder="Ej.: 8 porciones"></label></div>
      <div class="two"><label class="fld">Dificultad<select id="rcD">${['', 'Fácil', 'Media', 'Avanzada'].map((d) => `<option ${r?.difficulty === d ? 'selected' : ''} value="${d}">${d || 'Sin indicar'}</option>`).join('')}</select></label>
        <label class="fld">Etiquetas (separadas por coma)<input id="rcG" value="${esc((r?.tags || []).join(', '))}" placeholder="Navidad, chocolate"></label></div></section>
    <section class="sec"><h3>Acceso</h3><div class="togs"><label><input type="radio" name="rcA" value="free" ${r?.access !== 'paid' ? 'checked' : ''}>Gratis</label><label><input type="radio" name="rcA" value="paid" ${r?.access === 'paid' ? 'checked' : ''}>Premium (de pago)</label></div>
      <label class="fld ${r?.access === 'paid' ? '' : 'hidden'}" id="rcPW" style="max-width:200px">Precio (Bs)<input id="rcPr" type="number" min="1" value="${r?.price ?? ''}"></label>
      <p class="hint">En las premium, el público ve la foto, el título y el resumen. Ingredientes y pasos se abren al pagar.</p></section>
    <section class="sec"><h3>Introducción</h3><label class="fld">Cuéntale al lector la historia o el porqué de la receta<textarea id="rcI" rows="4">${esc(c.intro || '')}</textarea></label></section>
    <section class="sec"><h3>Ingredientes</h3><div id="rcIg" class="stack" style="gap:12px"></div><button class="sm" type="button" id="rcIgAdd" style="align-self:flex-start">+ Agregar grupo (ej.: Masa, Relleno)</button></section>
    <section class="sec"><h3>Preparación</h3><label class="fld">Un paso por línea<textarea id="rcSt" rows="8">${esc((c.steps || []).join('\n'))}</textarea></label></section>
    <section class="sec"><h3>El secreto de Michelle</h3><label class="fld">Un consejo final (opcional)<textarea id="rcTp" rows="2">${esc(c.tips || '')}</textarea></label></section>
    <label class="sw"><input type="checkbox" id="rcPub" ${r?.published ? 'checked' : ''}>Publicada en el recetario</label>
    ${r ? '<button type="button" class="danger" id="rcDel">Eliminar receta</button>' : ''}`;
  openPanel(r ? r.title : 'Nueva receta', body, `<button class="btn ghost" type="button" id="rcX">Cancelar</button><button class="btn" type="button" id="rcOk">Guardar</button>`, 'recipe', r?.id);
  const ph = photoEditor($('rcP'), (r?.images || []).map(safeImg).filter(Boolean), `recetas/${r?.id || 'nueva'}`);
  const addGroup = (g = { group: '', items: [] }) => {
    const d = document.createElement('div'); d.className = 'cardx stack'; d.style.padding = '12px'; d.style.gap = '8px';
    d.innerHTML = `<div class="inline"><label class="fld">Grupo (opcional)<input placeholder="Ej.: Masa" value="${esc(g.group || '')}"></label><button type="button" class="sm" aria-label="Quitar grupo" style="min-height:46px">×</button></div><label class="fld">Un ingrediente por línea<textarea rows="5" placeholder="250 g de harina&#10;3 huevos">${esc((g.items || []).join('\n'))}</textarea></label>`;
    d.querySelector('button').onclick = () => d.remove();
    $('rcIg').appendChild(d);
  };
  groups.forEach(addGroup);
  $('rcIgAdd').onclick = () => addGroup();
  $('panelBody').querySelectorAll('input[name=rcA]').forEach((i) => i.onchange = () => $('rcPW').classList.toggle('hidden', i.value !== 'paid' || !i.checked));
  $('rcX').onclick = closePanel;
  if ($('rcDel')) $('rcDel').onclick = async (e) => {
    if (!armed(e.target, '¿Eliminar esta receta? Toca otra vez')) return;
    const { error } = await supabase.from('recipes').delete().eq('id', r.id);
    if (error) return toast('No se pudo eliminar.', true);
    S.recipes = S.recipes.filter((x) => x.id !== r.id); closePanel(); render(); toast('Receta eliminada.');
  };
  $('rcOk').onclick = async () => {
    const title = $('rcT').value.trim();
    if (!title) { $('rcT').focus(); return toast('Escribe el título.', true); }
    if (ph.uploading) return toast('Espera a que terminen de subir las fotos.', true);
    const access = document.querySelector('input[name=rcA]:checked').value;
    const price = Number($('rcPr').value) || 0;
    if (access === 'paid' && price <= 0) { $('rcPr').focus(); return toast('Escribe el precio de la receta premium.', true); }
    const pub = $('rcPub').checked;
    const row = { title, slug: r?.slug || uniqueSlug(title, S.recipes, r?.id), excerpt: $('rcE').value.trim(), images: ph.images,
      time_min: $('rcM').value === '' ? null : Number($('rcM').value), servings: $('rcS').value.trim(), difficulty: $('rcD').value,
      tags: $('rcG').value.split(',').map((t) => t.trim()).filter(Boolean), access, price: access === 'paid' ? price : 0,
      published: pub, published_at: r?.published_at || (pub ? new Date().toISOString() : null) };
    $('rcOk').disabled = true;
    const q = r ? supabase.from('recipes').update(row).eq('id', r.id).select().single() : supabase.from('recipes').insert(row).select().single();
    const { data, error } = await q;
    if (error) { $('rcOk').disabled = false; return toast('No se pudo guardar la receta.', true); }
    const content = { recipe_id: data.id, intro: $('rcI').value.trim(), tips: $('rcTp').value.trim(),
      steps: $('rcSt').value.split('\n').map((x) => x.trim()).filter(Boolean),
      ingredients: [...$('rcIg').children].map((d) => ({ group: d.querySelector('input').value.trim(), items: d.querySelector('textarea').value.split('\n').map((x) => x.trim()).filter(Boolean) })).filter((g) => g.items.length) };
    const { error: e2 } = await supabase.from('recipe_content').upsert(content);
    $('rcOk').disabled = false;
    if (e2) return toast('Se guardó la receta, pero no los ingredientes y pasos. Inténtalo de nuevo.', true);
    S.rcontent[data.id] = content;
    const i = S.recipes.findIndex((x) => x.id === data.id); if (i >= 0) S.recipes[i] = data; else S.recipes.unshift(data);
    closePanel(); render(); toast(r ? 'Receta actualizada.' : pub ? 'Receta publicada.' : 'Receta guardada como borrador.');
  };
}

// ───────── Cursos y talleres ─────────
const toLocalParts = (iso) => { if (!iso) return ['', '']; const d = new Date(iso); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); const s = d.toISOString(); return [s.slice(0, 10), s.slice(11, 16)]; };
const seatsTaken = (c) => S.enr.filter((e) => e.course_id === c.id && e.status !== 'cancelado').length;
function pCursos() {
  head('Cursos y talleres', 'Talleres presenciales con cupos y cursos grabados en video.', `<a class="btn ghost only-desk" href="cursos.html" target="_blank" rel="noopener">Ver página</a><button class="btn" type="button" id="cNew">+ Nuevo curso o taller</button>`);
  $('cNew').onclick = () => openCourse(null);
  const fmt = (iso) => new Date(iso).toLocaleString('es-BO', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  $('view').innerHTML = S.courses.length ? `<div class="list">${S.courses.map((c) => { const im = (c.images || [])[0]; const n = seatsTaken(c); const past = c.kind === 'presencial' && c.starts_at && new Date(c.starts_at) < new Date(); return `<div class="cardx rowx">
      <span class="swatch" style="width:64px;height:64px;background:#E6DCCB ${im ? `url('${esc(safeImg(im))}') center/cover` : ''}"></span>
      <div><b>${esc(c.title)}</b><div class="hint">${c.kind === 'presencial' ? `Taller presencial${c.starts_at ? ' · ' + esc(fmt(c.starts_at)) : ''}${past ? ' · ya pasó' : ''}` : `Curso grabado · ${S.lessons.filter((l) => l.course_id === c.id).length} clases`} · ${Number(c.price) ? money(c.price) : 'Gratis'}</div>
        <div class="hint">${n} ${n === 1 ? 'inscrito' : 'inscritos'}${c.kind === 'presencial' && c.capacity ? ` de ${c.capacity} cupos` : ''}</div></div>
      ${pubSwitch(c.id, c.published, 'Publicado', 'Borrador')}<button class="sm" type="button" data-edit="${c.id}">Editar</button></div>`; }).join('')}</div>`
    : '<div class="empty-state">Todavía no hay cursos ni talleres. Crea el primero.</div>';
  $('view').querySelectorAll('[data-edit]').forEach((b) => b.onclick = () => openCourse(S.courses.find((c) => c.id === b.dataset.edit)));
  $('view').querySelectorAll('[data-pub]').forEach((i) => i.onchange = async () => {
    const { error } = await supabase.from('courses').update({ published: i.checked }).eq('id', i.dataset.pub);
    if (error) { i.checked = !i.checked; return toast('No se pudo cambiar.', true); }
    S.courses.find((c) => c.id === i.dataset.pub).published = i.checked; render(); toast(i.checked ? 'Publicado.' : 'Guardado como borrador.');
  });
}
function openCourse(c) {
  const kind = c?.kind || 'presencial';
  const [d, t] = toLocalParts(c?.starts_at);
  const lessons = c ? S.lessons.filter((l) => l.course_id === c.id).sort((a, b) => a.sort - b.sort) : [];
  const enrolled = c ? S.enr.filter((e) => e.course_id === c.id) : [];
  const body = `
    <section class="sec"><h3>Tipo</h3><div class="togs"><label><input type="radio" name="cK" value="presencial" ${kind === 'presencial' ? 'checked' : ''}>Taller presencial</label><label><input type="radio" name="cK" value="grabado" ${kind === 'grabado' ? 'checked' : ''}>Curso grabado</label></div></section>
    <section class="sec"><h3>Fotos</h3><div class="photos" id="cP"></div></section>
    <section class="sec"><h3>Información</h3>
      <label class="fld">Título<input id="cT" value="${esc(c?.title || '')}" placeholder="Ej.: Taller de macarons"></label>
      <label class="fld">Resumen (una o dos líneas)<textarea id="cE" rows="2">${esc(c?.excerpt || '')}</textarea></label>
      <label class="fld">Descripción completa<textarea id="cD" rows="5" placeholder="Qué van a aprender, para quién es, qué necesitan traer…">${esc(c?.description || '')}</textarea></label>
      <div class="two"><label class="fld">Precio (Bs, 0 = gratis)<input id="cPr" type="number" min="0" value="${c?.price ?? ''}"></label><label class="fld">Nivel<input id="cL" value="${esc(c?.level || '')}" placeholder="Ej.: Principiante"></label></div>
      <div class="two"><label class="fld">Duración<input id="cDu" value="${esc(c?.duration || '')}" placeholder="Ej.: 3 horas"></label><label class="fld">Incluye<input id="cIn" value="${esc(c?.includes || '')}" placeholder="Ej.: Materiales y caja para llevar"></label></div></section>
    <section class="sec ${kind === 'presencial' ? '' : 'hidden'}" id="cPres"><h3>Fecha y lugar</h3>
      <div class="two"><label class="fld">Día<input id="cDay" type="date" value="${d}"></label><label class="fld">Hora<input id="cHour" type="time" value="${t}"></label></div>
      <label class="fld">Lugar<input id="cPl" value="${esc(c?.place || '')}" placeholder="Ej.: Chez Michelle, Av. …"></label>
      <label class="fld" style="max-width:200px">Cupos<input id="cCap" type="number" min="1" value="${c?.capacity ?? ''}"></label></section>
    <section class="sec ${kind === 'grabado' ? '' : 'hidden'}" id="cRec"><h3>Clases en video</h3>
      <p class="hint">Sube cada video a YouTube como <b>no listado</b> o a Vimeo y pega aquí el enlace. Marca “Muestra gratis” en las clases que cualquiera puede ver.</p>
      <div id="cLs" class="stack" style="gap:10px"></div><button class="sm" type="button" id="cLAdd" style="align-self:flex-start">+ Agregar clase</button></section>
    ${enrolled.length ? `<section class="sec"><h3>Inscritos (${enrolled.filter((e) => e.status !== 'cancelado').length})</h3><div class="lines">${enrolled.map((e) => `<div><span>${esc(e.name)} · <a href="${waLink(e.phone)}" target="_blank" rel="noopener">+${esc(e.phone)}</a></span><button class="sm" type="button" data-enr="${e.id}">${esc(ENR[e.status]?.[0] || e.status)}</button></div>`).join('')}</div></section>` : ''}
    <label class="sw"><input type="checkbox" id="cPub" ${c?.published ? 'checked' : ''}>Publicado en la página de cursos</label>
    ${c ? '<button type="button" class="danger" id="cDel">Eliminar</button>' : ''}`;
  openPanel(c ? c.title : 'Nuevo curso o taller', body, `<button class="btn ghost" type="button" id="cX">Cancelar</button><button class="btn" type="button" id="cOk">Guardar</button>`, 'course', c?.id);
  const ph = photoEditor($('cP'), (c?.images || []).map(safeImg).filter(Boolean), `cursos/${c?.id || 'nuevo'}`);
  const addLesson = (l = {}) => {
    const d = document.createElement('div'); d.className = 'cardx stack'; d.style.padding = '12px'; d.style.gap = '8px';
    d.innerHTML = `<div class="inline"><label class="fld">Título de la clase<input data-k="title" value="${esc(l.title || '')}"></label><label class="fld" style="max-width:110px">Duración<input data-k="duration" value="${esc(l.duration || '')}" placeholder="12 min"></label></div>
      <label class="fld">Enlace del video<input data-k="video_url" value="${esc(l.video_url || '')}" placeholder="https://youtu.be/…"></label>
      <label class="fld">Descripción (opcional)<input data-k="description" value="${esc(l.description || '')}"></label>
      <div class="inline" style="justify-content:space-between"><label class="sw"><input type="checkbox" data-k="free_preview" ${l.free_preview ? 'checked' : ''}>Muestra gratis</label>
        <span><button type="button" class="sm" data-up aria-label="Subir">↑</button> <button type="button" class="sm" data-down aria-label="Bajar">↓</button> <button type="button" class="sm" data-del aria-label="Quitar clase">×</button></span></div>`;
    d.querySelector('[data-up]').onclick = () => d.previousElementSibling && d.parentNode.insertBefore(d, d.previousElementSibling);
    d.querySelector('[data-down]').onclick = () => d.nextElementSibling && d.parentNode.insertBefore(d.nextElementSibling, d);
    d.querySelector('[data-del]').onclick = () => d.remove();
    $('cLs').appendChild(d);
  };
  (lessons.length ? lessons : (kind === 'grabado' ? [{}] : [])).forEach(addLesson);
  $('cLAdd').onclick = () => addLesson();
  $('panelBody').querySelectorAll('input[name=cK]').forEach((i) => i.onchange = () => {
    const k = document.querySelector('input[name=cK]:checked').value;
    $('cPres').classList.toggle('hidden', k !== 'presencial'); $('cRec').classList.toggle('hidden', k !== 'grabado');
    if (k === 'grabado' && !$('cLs').children.length) addLesson();
  });
  $('panelBody').querySelectorAll('[data-enr]').forEach((b) => b.onclick = () => openEnr(b.dataset.enr));
  $('cX').onclick = closePanel;
  if ($('cDel')) $('cDel').onclick = async (e) => {
    if (!armed(e.target, '¿Eliminar? Toca otra vez')) return;
    const { error } = await supabase.from('courses').delete().eq('id', c.id);
    if (error) return toast('No se pudo eliminar.', true);
    S.courses = S.courses.filter((x) => x.id !== c.id); closePanel(); render(); toast('Eliminado.');
  };
  $('cOk').onclick = async () => {
    const title = $('cT').value.trim();
    if (!title) { $('cT').focus(); return toast('Escribe el título.', true); }
    if (ph.uploading) return toast('Espera a que terminen de subir las fotos.', true);
    const k = document.querySelector('input[name=cK]:checked').value;
    let starts = null;
    if (k === 'presencial') {
      if (!$('cDay').value || !$('cHour').value) return toast('Elige el día y la hora del taller.', true);
      starts = new Date(`${$('cDay').value}T${$('cHour').value}:00`).toISOString();
    }
    const ls = k === 'grabado' ? [...$('cLs').children].map((d, i) => { const g = (key) => d.querySelector(`[data-k=${key}]`); return { sort: i + 1, title: g('title').value.trim(), duration: g('duration').value.trim(), video_url: g('video_url').value.trim(), description: g('description').value.trim(), free_preview: g('free_preview').checked }; }).filter((l) => l.title) : [];
    if (k === 'grabado' && ls.some((l) => l.video_url && !/^https:\/\//.test(l.video_url))) return toast('Revisa los enlaces de video: deben empezar con https://', true);
    const row = { kind: k, title, slug: c?.slug || uniqueSlug(title, S.courses, c?.id), excerpt: $('cE').value.trim(), description: $('cD').value.trim(),
      images: ph.images, price: Number($('cPr').value) || 0, level: $('cL').value.trim(), duration: $('cDu').value.trim(), includes: $('cIn').value.trim(),
      starts_at: starts, place: k === 'presencial' ? $('cPl').value.trim() : '', capacity: k === 'presencial' && $('cCap').value ? Number($('cCap').value) : null, published: $('cPub').checked };
    $('cOk').disabled = true;
    const { data, error } = await (c ? supabase.from('courses').update(row).eq('id', c.id).select().single() : supabase.from('courses').insert(row).select().single());
    if (error) { $('cOk').disabled = false; return toast('No se pudo guardar.', true); }
    await supabase.from('course_lessons').delete().eq('course_id', data.id);
    if (ls.length) {
      const { error: e2 } = await supabase.from('course_lessons').insert(ls.map((l) => ({ ...l, course_id: data.id })));
      if (e2) { $('cOk').disabled = false; return toast('Se guardó el curso, pero no las clases. Inténtalo de nuevo.', true); }
    }
    $('cOk').disabled = false;
    await loadLearn(); closePanel(); render(); toast(c ? 'Cambios guardados.' : 'Creado.');
  };
}

// ───────── Inscripciones (cursos y recetas premium) ─────────
const ENR = { esperando_pago: ['Por cobrar', 'warn'], pagado: ['Pagado', 'ok'], cancelado: ['Cancelado', 'mute'] };
const EF = { cobrar: ['Por cobrar', (e) => e.status === 'esperando_pago'], pagado: ['Pagadas', (e) => e.status === 'pagado'], cancel: ['Canceladas', (e) => e.status === 'cancelado'], todas: ['Todas', () => true] };
V.eFilter = 'cobrar';
const accessLink = (e) => new URL(`acceso.html?t=${e.token}`, location.href).href;
function pInscripciones() {
  head('Inscripciones', 'Compras de recetas premium e inscripciones a cursos y talleres.');
  const list = S.enr.filter(EF[V.eFilter][1]);
  $('view').innerHTML = `<div class="chips" role="group" aria-label="Filtrar inscripciones">${Object.entries(EF).map(([k, [t, f]]) => `<button type="button" data-ef="${k}" aria-pressed="${V.eFilter === k}">${esc(t)} <span class="n">${S.enr.filter(f).length}</span></button>`).join('')}</div>
    ${list.length ? `<div class="list">${list.map((e) => `<button class="item" type="button" data-enr="${e.id}"><div><div class="t">${esc(e.name)} · ${esc(e.title)}</div><div class="m">${e.item_type === 'recipe' ? 'Receta premium' : 'Curso'} · ${esc(fmtWhen(e.created_at))} · ${esc(e.code)}</div></div><div class="r"><b>${Number(e.amount) ? money(e.amount) : 'Gratis'}</b><span class="st ${ENR[e.status][1]}">${ENR[e.status][0]}</span></div></button>`).join('')}</div>` : `<div class="empty-state">No hay inscripciones ${esc(EF[V.eFilter][0].toLowerCase())}.</div>`}`;
  $('view').querySelectorAll('[data-ef]').forEach((b) => b.onclick = () => { V.eFilter = b.dataset.ef; render(); });
  $('view').querySelectorAll('[data-enr]').forEach((b) => b.onclick = () => openEnr(b.dataset.enr));
}
function openEnr(id) {
  const e = S.enr.find((x) => x.id === id); if (!e) return;
  const out = S.outbox['e:' + e.id] || [];
  const body = `<span class="st ${ENR[e.status][1]}">${ENR[e.status][0]}</span>
    ${out.length ? `<div class="outbox"><b>Envía este mensaje por WhatsApp</b>${out.map((m) => `<a href="${esc(m.url)}" target="_blank" rel="noopener">Para ${esc(first(e.name))}</a>`).join('')}</div>` : ''}
    <section class="sec"><h3>Detalle</h3><dl class="kv">
      <dt>${e.item_type === 'recipe' ? 'Receta' : 'Curso'}</dt><dd>${esc(e.title)}</dd>
      <dt>Nombre</dt><dd>${esc(e.name)}</dd><dt>WhatsApp</dt><dd><a href="${waLink(e.phone)}" target="_blank" rel="noopener">+${esc(e.phone)}</a></dd>
      ${e.email ? `<dt>Correo</dt><dd>${esc(e.email)}</dd>` : ''}
      <dt>Monto</dt><dd>${Number(e.amount) ? money(e.amount) : 'Gratis'}</dd><dt>Código</dt><dd>${esc(e.code)}</dd>
      <dt>Fecha</dt><dd>${esc(fmtWhen(e.created_at))}</dd>${e.paid_at ? `<dt>Pagado</dt><dd>${esc(fmtWhen(e.paid_at))}</dd>` : ''}</dl></section>
    <section class="sec"><h3>Enlace de acceso</h3><p class="hint">Es el enlace personal del cliente. Ahí ve el QR para pagar y, cuando está pagado, el contenido.</p><button class="sm" type="button" id="eCopy" style="align-self:flex-start">Copiar enlace</button></section>
    ${e.status !== 'cancelado' ? '<button type="button" class="danger" id="eCancel">Cancelar inscripción</button>' : ''}`;
  const foot = `<a class="btn ghost" href="${waLink(e.phone, `Hola ${first(e.name)}, te escribimos de Chez Michelle por ${e.title}. `)}" target="_blank" rel="noopener">Escribir</a>${e.status === 'esperando_pago' ? '<button class="btn" type="button" id="eOk">Confirmar pago recibido</button>' : ''}`;
  openPanel('Inscripción ' + e.code, body, foot, 'enr', e.id);
  $('eCopy').onclick = async () => { try { await navigator.clipboard.writeText(accessLink(e)); toast('Enlace copiado.'); } catch { prompt('Copia el enlace:', accessLink(e)); } };
  const reload = async () => { const { data } = await supabase.from('enrollments').select('*').order('created_at', { ascending: false }).limit(500); S.enr = data || []; drawNav(); render(); openEnr(e.id); };
  if ($('eOk')) $('eOk').onclick = async () => {
    $('eOk').disabled = true;
    const r = await fn({ action: 'confirmar_inscripcion', enrollment_id: e.id });
    if (!r) { $('eOk').disabled = false; return; }
    const manual = (r.sent || []).filter((m) => m.status !== 'enviado');
    if (manual.length) S.outbox['e:' + e.id] = manual;
    toast('Pago confirmado. El cliente ya tiene acceso.'); reload();
  };
  if ($('eCancel')) $('eCancel').onclick = async (ev) => {
    if (!armed(ev.target)) return;
    const { error } = await supabase.from('enrollments').update({ status: 'cancelado' }).eq('id', e.id);
    if (error) return toast('No se pudo cancelar.', true);
    toast('Inscripción cancelada.'); reload();
  };
}


start();
