// Panel · pedidos, motos y reservas
import { supabase, esc, money } from './datos.js';

const $ = (id) => document.getElementById(id);
const msg = (t) => { $('admMsg').textContent = t || ''; };
const st = { orders: [], riders: [], quotes: [], msgs: [], res: [], slots: [], settings: {}, open: new Set(), outbox: {} };
const DAYS = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
const LABEL = {
  esperando_pago: 'Esperando pago', pagado: 'Pagado', cotizando_envio: 'Cotizando delivery', envio_cotizado: 'Delivery cotizado',
  listo: 'Listo para retirar', en_camino: 'En camino', entregado: 'Entregado', retirado: 'Retirado', cancelado: 'Cancelado',
};
const DONE = ['entregado', 'retirado', 'cancelado'];
const waLink = (phone, text = '') => `https://wa.me/${String(phone).replace(/\D/g, '')}${text ? '?text=' + encodeURIComponent(text) : ''}`;
const time = (d) => new Date(d).toLocaleString('es-BO', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });

async function fn(body) {
  const { data, error } = await supabase.functions.invoke('pedidos', { body });
  if (error) { msg('No se pudo completar la acción. Probá de nuevo.'); return null; }
  $('oAuto').textContent = data?.auto ? 'WhatsApp automático activo' : 'WhatsApp en modo manual: tocá cada mensaje para enviarlo';
  if (body.action === 'ping') return data;
  if (data?.error) { msg(data.error); return null; }
  if (body.order_id) {
    const manual = (data?.sent || []).filter((m) => m.status !== 'enviado');
    if (manual.length) st.outbox[body.order_id] = manual;
  }
  return data;
}

// ───────── Pedidos ─────────
async function loadOrders() {
  const f = $('oFilter').value;
  let q = supabase.from('orders').select('*').order('created_at', { ascending: false }).limit(100);
  if (f === 'activos') q = q.not('status', 'in', `(${DONE.join(',')})`);
  if (f === 'hoy') { const d = new Date(); d.setHours(0, 0, 0, 0); q = q.gte('created_at', d.toISOString()); }
  const [o, r, s] = await Promise.all([q, supabase.from('riders').select('*').order('name'), supabase.from('settings').select('*').eq('id', 'site').maybeSingle()]);
  if (o.error) return;
  st.orders = o.data; st.riders = r.data || []; st.settings = s.data || {};
  const ids = st.orders.map((x) => x.id);
  if (ids.length) {
    const [qq, mm] = await Promise.all([
      supabase.from('rider_quotes').select('*').in('order_id', ids),
      supabase.from('wa_messages').select('*').in('order_id', ids).order('created_at'),
    ]);
    st.quotes = qq.data || []; st.msgs = mm.data || [];
  } else { st.quotes = []; st.msgs = []; }
  const active = st.orders.filter((x) => !DONE.includes(x.status)).length;
  $('pedCount').textContent = active ? `· ${active}` : '';
  drawOrders(); drawRiders();
}

function drawOrders() {
  $('oRows').innerHTML = st.orders.length ? st.orders.map((o) => {
    const rider = st.riders.find((r) => r.id === o.rider_id);
    const quotes = st.quotes.filter((q) => q.order_id === o.id).sort((a, b) => a.amount - b.amount);
    const msgs = st.msgs.filter((m) => m.order_id === o.id);
    const out = st.outbox[o.id] || [];
    const map = o.lat != null ? `https://maps.google.com/?q=${o.lat},${o.lng}` : '';
    const acts = [];
    if (o.status === 'esperando_pago') acts.push(`<input class="sm" id="ref-${o.id}" placeholder="N° de comprobante" style="width:170px">`, btn('pago', o, 'Confirmar pago'));
    if (o.status === 'pagado' && o.mode === 'delivery') acts.push(btn('despachar', o, 'Mandar a las motos'));
    if (o.status === 'cotizando_envio') acts.push(btn('despachar', o, 'Reenviar a las motos'));
    if (o.status === 'pagado' && o.mode === 'pickup') acts.push(btn('estado', o, 'Listo para retirar', 'listo'));
    if (o.status === 'envio_cotizado' && st.settings.delivery_pay === 'qr' && !o.delivery_paid) acts.push(btn('pagodel', o, 'Confirmar pago del delivery'));
    if (o.status === 'envio_cotizado') acts.push(btn('estado', o, 'Salió en camino', 'en_camino'));
    if (o.status === 'en_camino') acts.push(btn('estado', o, 'Entregado', 'entregado'));
    if (o.status === 'listo') acts.push(btn('estado', o, 'Retirado', 'retirado'));
    if (!DONE.includes(o.status)) acts.push(btn('estado', o, 'Cancelar', 'cancelado'));
    const assign = (o.mode === 'delivery' && ['pagado', 'cotizando_envio'].includes(o.status) && st.riders.length) ? `
      <div class="bar" style="margin:8px 0 0">
        <select id="ar-${o.id}" aria-label="Moto">${st.riders.filter((r) => r.active).map((r) => `<option value="${r.id}">${esc(r.name)}</option>`).join('')}</select>
        <input id="aa-${o.id}" type="number" min="1" step="1" placeholder="Bs" aria-label="Precio del delivery" style="width:90px">
        <button class="sm" type="button" data-assign="${o.id}">Asignar a esta moto</button>
      </div>` : '';
    return `<div class="row" style="grid-template-columns:minmax(0,1fr) auto">
      <div>
        <strong>${esc(o.code)} · ${esc(o.customer_name)}</strong> <span class="badge">${esc(LABEL[o.status] || o.status)}</span> <span class="badge">${o.mode === 'delivery' ? 'Delivery' : 'Pick up'}</span>
        <div class="meta">${time(o.created_at)} · <a href="${waLink(o.phone)}" target="_blank" rel="noopener">+${esc(o.phone)}</a>${o.wanted_date ? ` · para el ${esc(o.wanted_date)} ${esc(o.wanted_time || '')}` : ''}</div>
        <div class="meta">${(o.items || []).map((i) => `${esc(i.qty)}× ${esc(i.name)}${i.label ? ' (' + esc(i.label) + ')' : ''}`).join(' · ')}</div>
        <div class="meta"><b>${money(o.subtotal)}</b>${o.delivery_cost != null ? ` + delivery ${money(o.delivery_cost)}${o.delivery_paid ? ' (pagado)' : ''}` : ''}${rider ? ' · Moto: ' + esc(rider.name) : ''}${o.payment_ref ? ' · Comprobante: ' + esc(o.payment_ref) : ''}</div>
        ${o.mode === 'delivery' ? `<div class="meta">📍 ${esc(o.address || '')}${o.ref ? ' (' + esc(o.ref) + ')' : ''} ${map ? `<a href="${map}" target="_blank" rel="noopener">mapa</a>` : ''}</div>` : ''}
        ${o.note ? `<div class="meta">Nota: ${esc(o.note)}</div>` : ''}
        ${quotes.length ? `<div class="meta">Cotizaciones: ${quotes.map((q) => `${esc(st.riders.find((r) => r.id === q.rider_id)?.name || 'Moto')} ${money(q.amount)}${q.chosen ? ' ✓' : ''}`).join(' · ')}</div>` : ''}
        ${out.length ? `<div class="box" style="margin-top:10px;padding:12px;background:var(--bg)"><div class="caps">Mensajes para enviar</div>
          ${out.map((m, i) => `<a class="sm" style="display:inline-flex;align-items:center;text-decoration:none;margin:4px 6px 0 0" target="_blank" rel="noopener" href="${esc(m.url)}" data-sentmsg="${o.id}|${i}">Enviar a +${esc(m.phone)}${nameFor(m.phone)}</a>`).join('')}</div>` : ''}
        ${assign}
        ${msgs.length ? `<details style="margin-top:8px"><summary class="meta">WhatsApp (${msgs.length})</summary>${msgs.map((m) => `<div class="meta">${m.direction === 'in' ? '⬅︎' : '➡︎'} +${esc(m.phone)}${nameFor(m.phone)} · ${time(m.created_at)}: ${esc(m.body).replace(/\n/g, ' / ')}</div>`).join('')}</details>` : ''}
      </div>
      <div class="acts" style="flex-direction:column;align-items:flex-end">${acts.join('')}</div>
    </div>`;
  }).join('') : '<p class="hint">No hay pedidos con este filtro.</p>';
}
const nameFor = (phone) => { const r = st.riders.find((x) => x.phone === String(phone).replace(/\D/g, '')); return r ? ` (${esc(r.name)})` : ''; };
const btn = (kind, o, text, val = '') => `<button class="sm" type="button" data-op="${kind}" data-id="${o.id}" data-val="${val}">${esc(text)}</button>`;

const pendingCancel = new Set();
$('oRows').addEventListener('click', async (e) => {
  const sent = e.target.closest('[data-sentmsg]');
  if (sent) {
    const [id, i] = sent.dataset.sentmsg.split('|');
    setTimeout(() => { st.outbox[id] = (st.outbox[id] || []).filter((_, k) => k !== Number(i)); drawOrders(); }, 400);
    return;
  }
  const a = e.target.closest('[data-assign]');
  if (a) {
    const id = a.dataset.assign, amount = Number($('aa-' + id).value);
    if (!(amount > 0)) { msg('Escribí el precio del delivery.'); return; }
    a.disabled = true;
    const r = await fn({ action: 'elegir_moto', order_id: id, rider_id: $('ar-' + id).value, amount });
    if (r?.taken) msg('Ese pedido ya tenía moto asignada.'); else if (r) msg('Moto asignada y costo enviado al cliente.');
    return loadOrders();
  }
  const b = e.target.closest('[data-op]');
  if (!b) return;
  const id = b.dataset.id, op = b.dataset.op;
  if (op === 'estado' && b.dataset.val === 'cancelado' && !pendingCancel.has(id)) { pendingCancel.add(id); b.textContent = '¿Seguro? Tocá de nuevo'; return; }
  b.disabled = true;
  let r;
  if (op === 'pago') r = await fn({ action: 'confirmar_pago', order_id: id, ref: $('ref-' + id)?.value.trim() || 'manual' });
  if (op === 'despachar') r = await fn({ action: 'despachar', order_id: id });
  if (op === 'pagodel') r = await fn({ action: 'pago_delivery', order_id: id });
  if (op === 'estado') r = await fn({ action: 'estado', order_id: id, status: b.dataset.val });
  if (r) msg(op === 'pago' ? 'Pago confirmado. ' + (st.orders.find((o) => o.id === id)?.mode === 'delivery' ? 'Se avisó al cliente y se mandó la ubicación a las motos.' : 'Se avisó al cliente.') : 'Listo.');
  loadOrders();
});
$('oFilter').addEventListener('change', loadOrders);
$('oReload').addEventListener('click', loadOrders);

// ───────── Motos ─────────
function drawRiders() {
  $('mRows').innerHTML = st.riders.length ? st.riders.map((r) => `<div class="row" style="grid-template-columns:minmax(0,1fr) auto">
    <div><strong>${esc(r.name)}</strong><div class="meta"><a href="${waLink(r.phone)}" target="_blank" rel="noopener">+${esc(r.phone)}</a>${r.zone ? ' · ' + esc(r.zone) : ''}</div></div>
    <div class="acts"><button class="sm ${r.active ? 'on' : ''}" type="button" data-ract="${r.id}">${r.active ? 'Activa' : 'Pausada'}</button><button class="sm" type="button" data-rdel="${r.id}">Quitar</button></div></div>`).join('')
    : '<p class="hint">Todavía no hay motos. Agregá al menos una para poder cotizar deliverys.</p>';
}
$('mForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  let phone = $('mPhone').value.replace(/\D/g, '');
  if (phone.length === 8) phone = '591' + phone;
  if (phone.length < 10) { msg('Revisá el número de WhatsApp de la moto.'); return; }
  const { error } = await supabase.from('riders').insert({ name: $('mName').value.trim(), phone, zone: $('mZone').value.trim() });
  if (error) { msg(error.code === '23505' ? 'Ese número ya está cargado.' : 'No se pudo guardar.'); return; }
  $('mForm').reset(); msg('Moto agregada.'); loadOrders();
});
let pendingR = null;
$('mRows').addEventListener('click', async (e) => {
  const t = e.target.closest('button');
  if (!t) return;
  if (t.dataset.ract) {
    const r = st.riders.find((x) => x.id === t.dataset.ract);
    await supabase.from('riders').update({ active: !r.active }).eq('id', r.id);
  }
  if (t.dataset.rdel) {
    if (pendingR !== t.dataset.rdel) { pendingR = t.dataset.rdel; t.textContent = '¿Seguro? Tocá de nuevo'; return; }
    pendingR = null;
    await supabase.from('riders').delete().eq('id', t.dataset.rdel);
  }
  loadOrders();
});

// ───────── Reservas ─────────
async function loadRes() {
  const f = $('rvFilter').value;
  const today = new Date(); today.setMinutes(today.getMinutes() - today.getTimezoneOffset());
  let q = supabase.from('reservations').select('*').order('date').order('time').limit(200);
  if (f === 'prox') q = q.gte('date', today.toISOString().slice(0, 10)).in('status', ['confirmada', 'aprobada', 'solicitud']);
  if (f === 'sol') q = q.eq('status', 'solicitud');
  const [r, s] = await Promise.all([q, supabase.from('brunch_slots').select('*').order('weekday').order('time')]);
  st.res = r.data || []; st.slots = s.data || [];
  drawRes();
}
function drawRes() {
  $('rvRows').innerHTML = st.res.length ? st.res.map((r) => {
    const d = new Date(r.date + 'T12:00:00');
    const acts = [];
    if (r.status === 'solicitud') acts.push(`<input class="sm" id="rq-${r.id}" type="number" min="0" placeholder="Bs (opcional)" style="width:130px">`, `<button class="sm" type="button" data-rv="aprobada" data-id="${r.id}">Aprobar</button>`, `<button class="sm" type="button" data-rv="rechazada" data-id="${r.id}">Rechazar</button>`);
    if (['confirmada', 'aprobada'].includes(r.status)) acts.push(`<button class="sm" type="button" data-rv="cancelada" data-id="${r.id}">Cancelar</button>`);
    const txt = r.status === 'solicitud' ? `Hola ${r.name.split(' ')[0]}, soy Michelle de Chez Michelle. Recibí tu solicitud ${r.code} para ${r.occasion || 'tu celebración'} el ${r.date}. ` : `Hola ${r.name.split(' ')[0]}, te escribimos de Chez Michelle por tu reserva ${r.code} del ${r.date}${r.time ? ' a las ' + r.time : ''}. `;
    return `<div class="row" style="grid-template-columns:minmax(0,1fr) auto">
      <div><strong>${esc(DAYS[d.getDay()])} ${esc(r.date)}${r.time ? ' · ' + esc(r.time) : ''} · ${esc(r.name)}</strong>
        <span class="badge">${r.kind === 'brunch' ? 'Brunch' : esc(r.occasion || 'Celebración')}</span> <span class="badge">${esc(r.status)}</span>
        <div class="meta">${esc(r.people)} personas · ${esc(r.code)} · <a href="${waLink(r.phone, txt)}" target="_blank" rel="noopener">+${esc(r.phone)}</a>${r.quote != null ? ' · Propuesta ' + money(r.quote) : ''}</div>
        ${r.note ? `<div class="meta">${esc(r.note)}</div>` : ''}</div>
      <div class="acts">${acts.join('')}</div></div>`;
  }).join('') : '<p class="hint">No hay reservas con este filtro.</p>';
  $('slRows').innerHTML = st.slots.map((s) => `<div class="row" style="grid-template-columns:minmax(0,1fr) auto">
    <div><strong>${esc(DAYS[s.weekday])} · ${esc(s.time)}</strong><div class="meta">${esc(s.capacity)} personas por turno</div></div>
    <div class="acts"><button class="sm ${s.active ? 'on' : ''}" type="button" data-slact="${s.id}">${s.active ? 'Abierto' : 'Cerrado'}</button><button class="sm" type="button" data-sldel="${s.id}">Quitar</button></div></div>`).join('') || '<p class="hint">No hay turnos de brunch.</p>';
}
$('rvFilter').addEventListener('change', loadRes);
const pendingRv = new Set();
$('rvRows').addEventListener('click', async (e) => {
  const b = e.target.closest('[data-rv]');
  if (!b) return;
  const id = b.dataset.id, status = b.dataset.rv;
  if (status !== 'aprobada' && !pendingRv.has(id + status)) { pendingRv.add(id + status); b.textContent = '¿Seguro? Tocá de nuevo'; return; }
  const patch = { status };
  const qv = $('rq-' + id)?.value;
  if (status === 'aprobada' && qv) patch.quote = Number(qv);
  const { error } = await supabase.from('reservations').update(patch).eq('id', id);
  msg(error ? 'No se pudo actualizar.' : 'Reserva actualizada. Tocá el número del cliente para avisarle por WhatsApp.');
  loadRes();
});
$('slForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const { error } = await supabase.from('brunch_slots').insert({ weekday: Number($('slDay').value), time: $('slTime').value, capacity: Number($('slCap').value) });
  msg(error ? (error.code === '23505' ? 'Ese turno ya existe.' : 'No se pudo agregar el turno.') : 'Turno agregado.');
  loadRes();
});
let pendingSl = null;
$('slRows').addEventListener('click', async (e) => {
  const t = e.target.closest('button');
  if (!t) return;
  if (t.dataset.slact) { const s = st.slots.find((x) => x.id === t.dataset.slact); await supabase.from('brunch_slots').update({ active: !s.active }).eq('id', s.id); }
  if (t.dataset.sldel) {
    if (pendingSl !== t.dataset.sldel) { pendingSl = t.dataset.sldel; t.textContent = '¿Seguro? Tocá de nuevo'; return; }
    pendingSl = null; await supabase.from('brunch_slots').delete().eq('id', t.dataset.sldel);
  }
  loadRes();
});

// ───────── Arranque ─────────
window.addEventListener('cm-panel', () => {
  loadOrders(); loadRes();
  fn({ action: 'ping' });
  setInterval(() => { if (!document.hidden && !document.querySelector('#oRows input:focus, #oRows select:focus')) loadOrders(); }, 15000);
});
