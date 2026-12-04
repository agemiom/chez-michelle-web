import { supabase, esc, money, safeImg } from './datos.js';

const $ = (id) => document.getElementById(id);
const token = new URLSearchParams(location.search).get('t') || '';
let settings = {};

const FLOW = {
  delivery: [
    ['esperando_pago', 'Esperando tu pago'],
    ['pagado', 'Pago confirmado'],
    ['cotizando_envio', 'Cotizando tu delivery'],
    ['envio_cotizado', 'Delivery cotizado'],
    ['en_camino', 'En camino'],
    ['entregado', 'Entregado'],
  ],
  pickup: [
    ['esperando_pago', 'Esperando tu pago'],
    ['pagado', 'Pago confirmado · lo estamos preparando'],
    ['listo', 'Listo para retirar'],
    ['retirado', 'Retirado'],
  ],
};
const TITLES = {
  esperando_pago: 'Falta tu pago',
  pagado: '¡Pago recibido!',
  cotizando_envio: 'Estamos cotizando tu delivery',
  envio_cotizado: 'Ya tenemos el costo de tu delivery',
  listo: 'Tu pedido está listo',
  en_camino: 'Tu pedido va en camino',
  entregado: '¡Entregado! Que lo disfrutes',
  retirado: '¡Gracias por elegirnos!',
  cancelado: 'Este pedido fue cancelado',
};

async function load() {
  if (!supabase || !/^[0-9a-f-]{36}$/i.test(token)) { $('oTitle').textContent = 'No encontramos este pedido'; return; }
  const [{ data: o, error }, c] = await Promise.all([
    supabase.rpc('get_order', { p_token: token }),
    supabase.from('settings').select('*').eq('id', 'site').maybeSingle(),
  ]);
  settings = c.data || {};
  if (error || !o) { $('oTitle').textContent = 'No encontramos este pedido'; return; }
  draw(o);
  if (!['entregado', 'retirado', 'cancelado'].includes(o.status)) setTimeout(load, 8000);
}

function draw(o) {
  $('oCode').textContent = `Pedido ${o.code}`;
  $('oTitle').textContent = (o.name ? o.name + ', ' : '') + (TITLES[o.status] || '').replace(/^./, (x) => o.name ? x.toLowerCase() : x);
  const flow = FLOW[o.mode] || FLOW.pickup;
  const idx = flow.findIndex(([k]) => k === o.status);
  $('oSteps').innerHTML = o.status === 'cancelado' ? '' : flow.map(([k, t], i) =>
    `<li class="${i < idx || (i === idx && i === flow.length - 1) ? 'done' : i === idx ? 'now' : ''}">${esc(t)}</li>`).join('');

  const wa = String(settings.wa || '').replace(/\D/g, '');
  // Pago de productos
  const showPay = o.status === 'esperando_pago';
  $('payBox').classList.toggle('hidden', !showPay);
  if (showPay) {
    $('payAmount').textContent = money(o.subtotal);
    $('payCode').textContent = o.code;
    const qr = (o.qr_data && o.qr_data.startsWith('data:image/')) ? o.qr_data : safeImg(settings.qr_img);
    $('payQr').classList.toggle('hidden', !qr);
    if (qr) $('payQr').src = qr;
    $('payBank').textContent = qr ? (settings.qr_bank || '') : 'En un momento te mandamos el QR por WhatsApp.';
    $('payWa').href = wa ? `https://wa.me/${wa}?text=${encodeURIComponent(`Hola Chez Michelle, ya pagué mi pedido ${o.code} (${money(o.subtotal)}). Te mando el comprobante.`)}` : '#';
  }

  // Delivery
  const hasDel = o.mode === 'delivery' && o.delivery_cost != null;
  $('delBox').classList.toggle('hidden', !(o.mode === 'delivery' && ['cotizando_envio', 'envio_cotizado', 'en_camino'].includes(o.status)));
  if (o.status === 'cotizando_envio') {
    $('delTitle').textContent = 'Cotizando tu delivery';
    $('delAmount').textContent = '';
    $('delText').textContent = 'Le pasamos tu ubicación a nuestras motos. En unos minutos te avisamos el costo por WhatsApp y acá.';
    $('delQr').classList.add('hidden');
  } else if (hasDel) {
    $('delTitle').textContent = 'Costo del delivery';
    $('delAmount').textContent = money(o.delivery_cost);
    const byQr = settings.delivery_pay === 'qr' && !o.delivery_paid && o.status === 'envio_cotizado';
    $('delText').textContent = o.delivery_paid ? 'Delivery pagado ✓'
      : byQr ? `Pagá el delivery con este QR (glosa: ${o.code}) y la moto sale.`
      : `Se lo pagás a ${o.rider || 'la moto'} cuando te entregue, en efectivo o QR.`;
    const qr = safeImg(settings.qr_img);
    $('delQr').classList.toggle('hidden', !(byQr && qr));
    if (byQr && qr) $('delQr').src = qr;
  }

  $('oItems').innerHTML = (o.items || []).map((i) => `<div class="li"><div>${esc(i.qty)} × ${esc(i.name)}<br><small>${esc(i.label)}</small></div><div>${money(i.price * i.qty)}</div></div>`).join('');
  $('oSub').textContent = money(o.subtotal);
  $('oDelRow').classList.toggle('hidden', !hasDel);
  $('oDel').textContent = hasDel ? money(o.delivery_cost) : '';
  $('oWhen').textContent = [o.mode === 'delivery' ? 'Delivery' + (o.address ? ' a ' + o.address : '') : 'Pick up' + (settings.pickup_addr ? ' en ' + settings.pickup_addr : ''),
    o.wanted_date ? 'para el ' + o.wanted_date + (o.wanted_time ? ' a las ' + o.wanted_time : '') : ''].filter(Boolean).join(' · ');
}

load();
