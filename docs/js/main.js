import { loadCatalog, supabase, ACCENTS, esc, money, safeImg, photos } from './datos.js';

const $ = (id) => document.getElementById(id);
const st = { seasons: [], products: [], settings: {}, loaded: false };
const ui = { season: decodeURIComponent(location.hash.slice(1)) || null, cat: null };
const geo = { lat: null, lng: null };
const sheet = { p: null, opt: 0, qty: 1, idx: 0 };
const mode = () => document.querySelector('input[name=mode]:checked')?.value || 'pickup';
let cart = [];
try { cart = JSON.parse(localStorage.getItem('cm-cart') || '[]'); } catch { cart = []; }

const minPrice = (p) => Math.min(...(p.prices || []).map((x) => Number(x.price) || 0));

// ───────── Catálogo ─────────
function render() {
  const seasons = st.seasons.filter((s) => s.active).sort((a, b) => (a.sort ?? 99) - (b.sort ?? 99));
  if (!seasons.find((s) => s.id === ui.season)) ui.season = seasons[0]?.id || null;
  $('seasonTabs').innerHTML = seasons.map((s) => `<button type="button" role="tab" data-s="${esc(s.id)}" aria-selected="${s.id === ui.season}">${esc(s.name)}</button>`).join('');

  const s = seasons.find((x) => x.id === ui.season);
  const [bg, ink] = ACCENTS[s?.accent] || ACCENTS.navy;
  $('hero').style.setProperty('--accent', bg);
  $('hero').style.setProperty('--accent-ink', ink);
  $('heroTitle').textContent = s ? s.name : (st.loaded ? 'Muy pronto, nuestro catálogo' : 'Cargando el catálogo…');
  $('heroSub').textContent = s?.sub || '';
  // Oculta las partes con texto de relleno, como [fecha límite]
  const note = (s?.note || '').split('·').map((x) => x.trim()).filter((x) => x && !/\[.*\]/.test(x)).join(' · ');
  $('heroNote').textContent = note;
  $('heroNote').classList.toggle('hidden', !note);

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
    const ph = photos(p);
    const out = p.available === false;
    const from = (p.prices || []).length > 1 ? 'Desde ' : '';
    return `<button class="card" type="button" data-p="${esc(p.id)}" aria-label="${esc(p.name)}, ${from}${money(minPrice(p))}">
      <div class="ph">${ph[0] ? `<img src="${esc(ph[0])}" alt="" loading="lazy">` : '<div class="ini" aria-hidden="true"><img src="img/logo-azul.png" alt=""></div>'}
        ${out ? '<span class="tag">Agotado por ahora</span>' : ''}${ph.length > 1 ? `<span class="tag right">${ph.length} fotos</span>` : ''}</div>
      <div class="cb"><div class="caps">${esc(p.category || '')}</div><h3>${esc(p.name)}</h3>
        <div class="price">${(p.prices || []).length ? `${from}<b>${money(minPrice(p))}</b>` : ''}</div></div>
    </button>`;
  }).join('');
  $('empty').classList.toggle('hidden', !!list.length || !st.loaded || !s);
  $('empty').textContent = 'Todavía no hay productos en esta colección.';

  $('footAddr').textContent = st.settings.addr || '';
  $('footHours').textContent = st.settings.hours || '';
  const wa = String(st.settings.wa || '').replace(/\D/g, '');
  $('footWa').href = wa ? `https://wa.me/${wa}` : '#';
  drawCart();
}

// ───────── Ficha de producto ─────────
function openSheet(id) {
  const p = st.products.find((x) => x.id === id);
  if (!p) return;
  Object.assign(sheet, { p, opt: 0, qty: 1, idx: 0 });
  const ph = photos(p);
  $('pTrack').innerHTML = ph.length ? ph.map((u, i) => `<img src="${esc(u)}" alt="${esc(p.name)}${ph.length > 1 ? ' · foto ' + (i + 1) : ''}">`).join('')
    : '<div class="ini"><img src="img/logo-azul.png" alt=""></div>';
  $('pDots').innerHTML = ph.length > 1 ? ph.map((_, i) => `<button type="button" data-i="${i}" aria-label="Ver foto ${i + 1}" aria-current="${i === 0}"></button>`).join('') : '';
  $('gPrev').classList.toggle('hidden', ph.length < 2);
  $('gNext').classList.toggle('hidden', ph.length < 2);
  $('pTrack').scrollLeft = 0;
  $('pCat').textContent = p.category || '';
  $('pName').textContent = p.name;
  $('pDesc').textContent = p.description || '';
  const opts = p.prices || [];
  $('pOpts').innerHTML = '<legend class="caps">Presentación</legend>' + opts.map((o, i) =>
    `<label class="opt"><input type="radio" name="opt" value="${i}" ${i === 0 ? 'checked' : ''}><span>${esc(o.label || 'Unidad')}</span><b>${money(o.price)}</b></label>`).join('');
  $('pOpts').classList.toggle('hidden', !opts.length);
  const out = p.available === false || !opts.length;
  $('pAdd').disabled = out;
  $('pOut').textContent = p.available === false ? 'Por ahora está agotado. Escríbenos por WhatsApp para consultar.' : '';
  drawSheet();
  $('pSheet').showModal();
}
function drawSheet() {
  const o = sheet.p?.prices?.[sheet.opt];
  $('pQty').textContent = sheet.qty;
  $('pAdd').textContent = o ? `Agregar · ${money(o.price * sheet.qty)}` : 'Agregar';
}
function goPhoto(i) {
  const t = $('pTrack'); const n = t.children.length;
  sheet.idx = (i + n) % n;
  t.scrollTo({ left: sheet.idx * t.clientWidth, behavior: 'smooth' });
}
$('pTrack').addEventListener('scroll', () => {
  const t = $('pTrack');
  const i = Math.round(t.scrollLeft / Math.max(t.clientWidth, 1));
  sheet.idx = i;
  $('pDots').querySelectorAll('button').forEach((b, k) => b.setAttribute('aria-current', String(k === i)));
}, { passive: true });
$('pDots').addEventListener('click', (e) => { const b = e.target.closest('[data-i]'); if (b) goPhoto(Number(b.dataset.i)); });
$('gPrev').addEventListener('click', () => goPhoto(sheet.idx - 1));
$('gNext').addEventListener('click', () => goPhoto(sheet.idx + 1));
$('pOpts').addEventListener('change', (e) => { sheet.opt = Number(e.target.value); drawSheet(); });
$('pMinus').addEventListener('click', () => { sheet.qty = Math.max(1, sheet.qty - 1); drawSheet(); });
$('pPlus').addEventListener('click', () => { sheet.qty = Math.min(50, sheet.qty + 1); drawSheet(); });
$('pAdd').addEventListener('click', () => {
  const p = sheet.p, pr = p.prices[sheet.opt];
  const key = p.id + '|' + sheet.opt;
  const it = cart.find((c) => c.key === key);
  if (it) it.qty += sheet.qty; else cart.push({ key, name: p.name, label: pr.label || '', price: Number(pr.price) || 0, qty: sheet.qty, img: photos(p)[0] || '' });
  drawCart();
  $('pSheet').close();
  toast(`${p.name} se agregó a tu pedido`);
});
$('pSheet').addEventListener('click', (e) => { if (e.target === $('pSheet') || e.target.closest('[data-close]')) $('pSheet').close(); });

let toastT;
function toast(t) {
  $('toast').innerHTML = `${esc(t)} <button type="button" id="toastGo">Ver pedido</button>`;
  $('toast').classList.add('on');
  $('toastGo').onclick = openCart;
  clearTimeout(toastT); toastT = setTimeout(() => $('toast').classList.remove('on'), 3500);
}

// ───────── Pedido ─────────
function drawCart() {
  try { localStorage.setItem('cm-cart', JSON.stringify(cart)); } catch {}
  const n = cart.reduce((a, c) => a + c.qty, 0);
  const total = cart.reduce((a, c) => a + c.price * c.qty, 0);
  $('cartCount').textContent = n;
  $('barCount').textContent = n;
  $('barTotal').textContent = money(total);
  $('cartBar').classList.toggle('hidden', !n);
  $('cartList').innerHTML = cart.length
    ? cart.map((c, i) => `<div class="li">${c.img ? `<img src="${esc(safeImg(c.img))}" alt="">` : '<span class="th"></span>'}
        <div><b>${esc(c.name)}</b><small>${esc(c.label)} · ${money(c.price)}</small></div>
        <div class="qty"><button type="button" data-q="${i}|-1" aria-label="Quitar uno de ${esc(c.name)}">−</button><span>${c.qty}</span><button type="button" data-q="${i}|1" aria-label="Agregar uno de ${esc(c.name)}">+</button></div></div>`).join('')
    : '<p class="hint">Tu pedido está vacío. Toca un producto para agregarlo.</p>';
  $('cartTotal').textContent = money(total);
  $('checkout').classList.toggle('hidden', !cart.length);

  const m = mode();
  $('delBox').classList.toggle('hidden', m !== 'delivery');
  const wa = String(st.settings.wa || '').replace(/\D/g, '');
  const lines = ['Hola, Chez Michelle. Quiero hacer este pedido:', ...cart.map((c) => `• ${c.qty} × ${c.name}${c.label ? ' (' + c.label + ')' : ''}: ${money(c.price * c.qty)}`), `Subtotal: ${money(total)}`, m === 'delivery' ? 'Lo quiero con delivery.' : 'Lo recojo yo.'];
  if ($('cName').value) lines.push('Nombre: ' + $('cName').value);
  if ($('cDate').value) lines.push('Para el: ' + $('cDate').value + ($('cTime').value ? ' a las ' + $('cTime').value : ''));
  if (m === 'delivery' && $('cAddr').value) lines.push('Dirección: ' + $('cAddr').value + ($('cRef').value ? ' (' + $('cRef').value + ')' : ''));
  if (m === 'delivery' && geo.lat != null) lines.push(`Ubicación: https://maps.google.com/?q=${geo.lat},${geo.lng}`);
  if ($('cNote').value) lines.push('Comentarios: ' + $('cNote').value);
  $('sendWa').href = (wa && cart.length) ? `https://wa.me/${wa}?text=${encodeURIComponent(lines.join('\n'))}` : (wa ? `https://wa.me/${wa}` : '#');
  $('payBtn').classList.toggle('hidden', !supabase || !cart.length);
  $('payHint').classList.toggle('hidden', !supabase || !cart.length);
}

function openCart() { $('drawer').classList.add('open'); $('drawer').setAttribute('aria-hidden', 'false'); $('scrim').classList.add('on'); document.body.classList.add('lock'); $('toast').classList.remove('on'); }
function closeCart() { $('drawer').classList.remove('open'); $('drawer').setAttribute('aria-hidden', 'true'); $('scrim').classList.remove('on'); document.body.classList.remove('lock'); }

async function checkout() {
  const m = mode();
  const err = (t) => { $('cMsg').textContent = t; return null; };
  if (!cart.length) return err('Tu pedido está vacío.');
  if ($('cName').value.trim().length < 2) { $('cName').focus(); return err('Escribe tu nombre.'); }
  const phone = $('cPhone').value.replace(/\D/g, '');
  if (phone.length < 7) { $('cPhone').focus(); return err('Escribe tu número de WhatsApp.'); }
  if (m === 'delivery' && $('cAddr').value.trim().length < 4 && geo.lat == null) { $('cAddr').focus(); return err('Escribe tu dirección o toca “Usar mi ubicación actual”.'); }
  err('');
  $('payBtn').disabled = true;
  $('payBtn').textContent = 'Creando tu pedido…';
  const { data, error } = await supabase.rpc('create_order', { p: {
    name: $('cName').value.trim(), phone: phone.length === 8 ? '591' + phone : phone, mode: m,
    address: $('cAddr').value.trim(), ref: $('cRef').value.trim(), lat: geo.lat, lng: geo.lng,
    date: $('cDate').value || null, time: $('cTime').value, note: $('cNote').value.trim(),
    items: cart.map((c) => { const [id, i] = c.key.split('|'); return { id, i: Number(i), qty: c.qty }; }),
  } });
  $('payBtn').disabled = false;
  $('payBtn').textContent = 'Continuar al pago';
  if (error || !data?.token) return err(error?.message?.includes('disponible') ? 'Uno de los productos ya no está disponible. Revisa tu pedido.' : 'No pudimos crear tu pedido. Inténtalo de nuevo o escríbenos por WhatsApp.');
  cart = []; drawCart();
  location.href = 'pedido.html?t=' + data.token;
}

// ───────── Eventos ─────────
$('seasonTabs').addEventListener('click', (e) => {
  const b = e.target.closest('[data-s]');
  if (!b) return;
  ui.season = b.dataset.s; ui.cat = null;
  history.replaceState(null, '', '#' + ui.season);
  render();
  b.scrollIntoView({ inline: 'nearest', block: 'nearest' });
});
$('cats').addEventListener('click', (e) => { const b = e.target.closest('[data-c]'); if (b) { ui.cat = b.dataset.c || null; render(); } });
$('grid').addEventListener('click', (e) => { const b = e.target.closest('[data-p]'); if (b) openSheet(b.dataset.p); });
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
  if (!navigator.geolocation) { $('geoMsg').textContent = 'Tu navegador no permite compartir la ubicación. Escribe la dirección.'; return; }
  $('geoMsg').textContent = 'Buscando tu ubicación…';
  navigator.geolocation.getCurrentPosition(
    (p) => { geo.lat = +p.coords.latitude.toFixed(6); geo.lng = +p.coords.longitude.toFixed(6); $('geoMsg').innerHTML = `Ubicación guardada ✓ <a href="https://maps.google.com/?q=${geo.lat},${geo.lng}" target="_blank" rel="noopener">Ver en el mapa</a>`; drawCart(); },
    () => { $('geoMsg').textContent = 'No pudimos obtener tu ubicación. Escribe la dirección y una referencia.'; },
    { enableHighAccuracy: true, timeout: 15000 });
});
$('cartBtn').addEventListener('click', openCart);
$('cartBar').addEventListener('click', openCart);
$('closeCart').addEventListener('click', closeCart);
$('scrim').addEventListener('click', closeCart);
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeCart(); });
$('cDate').min = new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10);

render();
loadCatalog()
  .then((d) => { Object.assign(st, d, { loaded: true }); render(); })
  .catch(() => { st.loaded = true; $('heroTitle').textContent = 'No pudimos cargar el catálogo'; $('heroSub').textContent = 'Vuelve a intentarlo en un momento o escríbenos por WhatsApp.'; });
