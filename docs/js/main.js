import { loadCatalog, supabase, ACCENTS, esc, money, safeImg } from './datos.js';

const $ = (id) => document.getElementById(id);
const geo = { lat: null, lng: null };
const mode = () => document.querySelector('input[name=mode]:checked')?.value || 'pickup';
const st = { seasons: [], products: [], settings: {}, loaded: false };
const ui = { season: location.hash.slice(1) || null, cat: null };
let cart = [];
try { cart = JSON.parse(localStorage.getItem('cm-cart') || '[]'); } catch { cart = []; }

function render() {
  const seasons = st.seasons.filter((s) => s.active).sort((a, b) => (a.sort ?? 99) - (b.sort ?? 99));
  if (!seasons.find((s) => s.id === ui.season)) ui.season = seasons[0]?.id || null;
  $('seasonTabs').innerHTML = seasons.map((s) => `<button type="button" role="tab" data-s="${esc(s.id)}" aria-selected="${s.id === ui.season}">${esc(s.name)}</button>`).join('');

  const s = seasons.find((x) => x.id === ui.season);
  const [bg, ink] = ACCENTS[s?.accent] || ACCENTS.navy;
  $('hero').style.setProperty('--accent', bg);
  $('hero').style.setProperty('--accent-ink', ink);
  $('heroTitle').textContent = s ? s.name : (st.loaded ? 'Pronto vas a ver nuestro catálogo aquí' : 'Cargando el catálogo…');
  $('heroSub').textContent = s?.sub || '';
  $('heroNote').textContent = s?.note || '';
  $('heroNote').classList.toggle('hidden', !s?.note);

  const prods = st.products
    .filter((p) => s && (p.seasons || []).includes(s.id))
    .sort((a, b) => (a.sort ?? 999) - (b.sort ?? 999) || String(a.name).localeCompare(b.name));
  const cats = [...new Set(prods.map((p) => p.category || 'Otros'))];
  if (ui.cat && !cats.includes(ui.cat)) ui.cat = null;
  $('cats').innerHTML = cats.length > 1
    ? [`<button type="button" data-c="" aria-pressed="${!ui.cat}">Todo</button>`, ...cats.map((c) => `<button type="button" data-c="${esc(c)}" aria-pressed="${ui.cat === c}">${esc(c)}</button>`)].join('')
    : '';

  const list = prods.filter((p) => !ui.cat || (p.category || 'Otros') === ui.cat);
  $('grid').innerHTML = list.map((p) => {
    const img = safeImg(p.img);
    const prices = (p.prices || []).map((pr, i) => `<div class="pr"><span>${esc(pr.label || 'Unidad')}</span><b>${money(pr.price)}</b>${p.available === false ? '' : `<button class="add" type="button" data-add="${esc(p.id)}|${i}" aria-label="Agregar ${esc(p.name)} ${esc(pr.label || '')}">+</button>`}</div>`).join('');
    return `<article class="card">
      <div class="ph">${img ? `<img src="${esc(img)}" alt="${esc(p.name)}" loading="lazy">` : '<div class="ini" aria-hidden="true"><img src="img/logo-azul.png" alt=""></div>'}${p.available === false ? '<span class="out">Agotado por ahora</span>' : ''}</div>
      <div class="cb"><div class="cat caps">${esc(p.category || '')}</div><h3>${esc(p.name)}</h3>${p.description ? `<p>${esc(p.description)}</p>` : ''}<div class="prices">${prices}</div></div>
    </article>`;
  }).join('');
  $('empty').classList.toggle('hidden', !!list.length || !st.loaded || !s);
  $('empty').textContent = 'Todavía no hay productos en esta temporada.';

  $('footAddr').textContent = st.settings.addr || '';
  $('footHours').textContent = st.settings.hours || '';
  $('footWa').textContent = st.settings.wa ? '+' + String(st.settings.wa).replace(/\D/g, '') : '';
  drawCart();
}

function drawCart() {
  try { localStorage.setItem('cm-cart', JSON.stringify(cart)); } catch {}
  $('cartCount').textContent = cart.reduce((a, c) => a + c.qty, 0);
  $('cartList').innerHTML = cart.length
    ? cart.map((c, i) => `<div class="li"><div>${esc(c.name)}<br><small>${esc(c.label)} · ${money(c.price)}</small></div><div class="qty"><button type="button" data-q="${i}|-1" aria-label="Quitar uno">−</button><span>${c.qty}</span><button type="button" data-q="${i}|1" aria-label="Agregar uno">+</button></div></div>`).join('')
    : '<p class="hint">Tocá + en una presentación para sumarla a tu pedido.</p>';
  const total = cart.reduce((a, c) => a + c.price * c.qty, 0);
  $('cartTotal').textContent = money(total);
  const wa = String(st.settings.wa || '').replace(/\D/g, '');
  const m = mode();
  $('delBox').classList.toggle('hidden', m !== 'delivery');
  const lines = ['Hola Chez Michelle, quiero hacer este pedido:', ...cart.map((c) => `• ${c.qty} × ${c.name}${c.label ? ' (' + c.label + ')' : ''} · ${money(c.price * c.qty)}`), `Subtotal: ${money(total)}`, m === 'delivery' ? 'Lo quiero con delivery' : 'Lo paso a retirar'];
  if ($('cName').value) lines.push('Nombre: ' + $('cName').value);
  if ($('cDate').value) lines.push('Para el: ' + $('cDate').value + ($('cTime').value ? ' ' + $('cTime').value : ''));
  if (m === 'delivery' && $('cAddr').value) lines.push('Dirección: ' + $('cAddr').value + ($('cRef').value ? ' (' + $('cRef').value + ')' : ''));
  if (m === 'delivery' && geo.lat != null) lines.push(`Ubicación: https://maps.google.com/?q=${geo.lat},${geo.lng}`);
  if ($('cNote').value) lines.push('Nota: ' + $('cNote').value);
  const ok = !!(wa && cart.length);
  $('sendWa').href = ok ? `https://wa.me/${wa}?text=${encodeURIComponent(lines.join('\n'))}` : '#';
  $('sendWa').setAttribute('aria-disabled', String(!ok));
  $('payBtn').classList.toggle('hidden', !supabase);
  $('payHint').classList.toggle('hidden', !supabase);
  $('payBtn').setAttribute('aria-disabled', String(!cart.length));
}

async function checkout() {
  const m = mode();
  const err = (t) => { $('cMsg').textContent = t; };
  if (!cart.length) return err('Tu pedido está vacío.');
  if ($('cName').value.trim().length < 2) return err('Escribí tu nombre.');
  const phone = $('cPhone').value.replace(/\D/g, '');
  if (phone.length < 7) return err('Escribí tu número de WhatsApp.');
  if (m === 'delivery' && $('cAddr').value.trim().length < 4 && geo.lat == null) return err('Escribí la dirección o tocá “Usar mi ubicación actual”.');
  err('');
  $('payBtn').setAttribute('aria-disabled', 'true');
  $('payBtn').textContent = 'Creando tu pedido…';
  const { data, error } = await supabase.rpc('create_order', { p: {
    name: $('cName').value.trim(), phone: phone.length === 8 ? '591' + phone : phone, mode: m,
    address: $('cAddr').value.trim(), ref: $('cRef').value.trim(), lat: geo.lat, lng: geo.lng,
    date: $('cDate').value || null, time: $('cTime').value, note: $('cNote').value.trim(),
    items: cart.map((c) => { const [id, i] = c.key.split('|'); return { id, i: Number(i), qty: c.qty }; }),
  } });
  $('payBtn').textContent = 'Confirmar y pagar con QR';
  $('payBtn').setAttribute('aria-disabled', 'false');
  if (error || !data?.token) return err(error?.message?.includes('disponible') ? 'Uno de los productos ya no está disponible. Revisá tu pedido.' : 'No pudimos crear el pedido. Probá de nuevo o pedí por WhatsApp.');
  cart = []; drawCart();
  location.href = 'pedido.html?t=' + data.token;
}

$('seasonTabs').addEventListener('click', (e) => {
  const b = e.target.closest('[data-s]');
  if (!b) return;
  ui.season = b.dataset.s; ui.cat = null;
  history.replaceState(null, '', '#' + ui.season);
  render();
});
$('cats').addEventListener('click', (e) => { const b = e.target.closest('[data-c]'); if (b) { ui.cat = b.dataset.c || null; render(); } });
$('grid').addEventListener('click', (e) => {
  const b = e.target.closest('[data-add]');
  if (!b) return;
  const [pid, i] = b.dataset.add.split('|');
  const p = st.products.find((x) => x.id === pid);
  const pr = p?.prices?.[+i];
  if (!pr) return;
  const key = pid + '|' + i;
  const it = cart.find((c) => c.key === key);
  if (it) it.qty++; else cart.push({ key, name: p.name, label: pr.label || '', price: Number(pr.price) || 0, qty: 1 });
  drawCart();
  $('drawer').classList.add('open');
});
$('cartList').addEventListener('click', (e) => {
  const b = e.target.closest('[data-q]');
  if (!b) return;
  const [i, d] = b.dataset.q.split('|').map(Number);
  cart[i].qty += d;
  if (cart[i].qty <= 0) cart.splice(i, 1);
  drawCart();
});
['cName', 'cPhone', 'cDate', 'cTime', 'cAddr', 'cRef', 'cNote'].forEach((id) => $(id).addEventListener('input', drawCart));
document.querySelectorAll('input[name=mode]').forEach((r) => r.addEventListener('change', drawCart));
$('payBtn').addEventListener('click', checkout);
$('geoBtn').addEventListener('click', () => {
  if (!navigator.geolocation) { $('geoMsg').textContent = 'Tu navegador no permite compartir ubicación. Escribí la dirección.'; return; }
  $('geoMsg').textContent = 'Buscando tu ubicación…';
  navigator.geolocation.getCurrentPosition(
    (p) => { geo.lat = +p.coords.latitude.toFixed(6); geo.lng = +p.coords.longitude.toFixed(6); $('geoMsg').innerHTML = `Ubicación guardada ✓ <a href="https://maps.google.com/?q=${geo.lat},${geo.lng}" target="_blank" rel="noopener">ver en el mapa</a>`; drawCart(); },
    () => { $('geoMsg').textContent = 'No pudimos tomar tu ubicación. Escribí la dirección y una referencia.'; },
    { enableHighAccuracy: true, timeout: 15000 });
});
$('sendWa').addEventListener('click', (e) => { if ($('sendWa').getAttribute('aria-disabled') === 'true') e.preventDefault(); });
$('cartBtn').addEventListener('click', () => $('drawer').classList.add('open'));
$('closeCart').addEventListener('click', () => $('drawer').classList.remove('open'));
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') $('drawer').classList.remove('open'); });

render();
loadCatalog()
  .then((d) => { Object.assign(st, d, { loaded: true }); render(); })
  .catch(() => { st.loaded = true; $('heroTitle').textContent = 'No pudimos cargar el catálogo'; $('heroSub').textContent = 'Probá de nuevo en un momento o escribinos por WhatsApp.'; });
