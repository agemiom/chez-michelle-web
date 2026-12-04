import { supabase, ACCENTS, esc, money, safeImg } from './datos.js';

const $ = (id) => document.getElementById(id);
const st = { seasons: [], products: [], notes: {} };
let editP = null, editS = null, newImg, qrUrl = '';
const msg = (t) => { $('admMsg').textContent = t || ''; };
const slugify = (s) => s.normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 50);

$('sAccent').innerHTML = Object.entries(ACCENTS).map(([k, v]) => `<option value="${k}">${esc(v[2])}</option>`).join('');

async function start() {
  if (!supabase) { $('noDb').classList.remove('hidden'); return; }
  const { data } = await supabase.auth.getSession();
  if (data.session) showPanel(); else $('loginForm').classList.remove('hidden');
}

$('loginForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  if (!$('lPass').value) { $('lMsg').textContent = 'Escribí tu contraseña o tocá “Entrar con link a mi correo”.'; return; }
  $('lMsg').textContent = 'Entrando…';
  const { error } = await supabase.auth.signInWithPassword({ email: $('lEmail').value.trim(), password: $('lPass').value });
  if (error) { $('lMsg').textContent = 'Email o contraseña incorrectos.'; return; }
  $('loginForm').classList.add('hidden');
  showPanel();
});
$('lLink').addEventListener('click', async () => {
  const email = $('lEmail').value.trim();
  if (!email) { $('lMsg').textContent = 'Escribí tu email primero.'; return; }
  $('lMsg').textContent = 'Enviando…';
  const { error } = await supabase.auth.signInWithOtp({ email, options: { shouldCreateUser: false, emailRedirectTo: location.origin + location.pathname } });
  $('lMsg').textContent = error ? 'No pudimos enviar el link. ¿Ese email tiene acceso al panel?' : 'Te mandamos un link a tu correo. Abrilo en este mismo dispositivo para entrar.';
});
supabase?.auth.onAuthStateChange((ev, session) => {
  if (ev === 'SIGNED_IN' && session && $('panel').classList.contains('hidden')) { $('loginForm').classList.add('hidden'); showPanel(); }
});
$('logout').addEventListener('click', async () => { await supabase.auth.signOut(); location.reload(); });

async function showPanel() {
  $('panel').classList.remove('hidden');
  $('logout').classList.remove('hidden');
  await reload();
  window.dispatchEvent(new Event('cm-panel'));
}

async function reload() {
  const [s, p, n, c] = await Promise.all([
    supabase.from('seasons').select('*'),
    supabase.from('products').select('*'),
    supabase.from('product_notes').select('*'),
    supabase.from('settings').select('*').eq('id', 'site').maybeSingle(),
  ]);
  if (s.error || p.error) { msg('No se pudieron cargar los datos. Revisá la conexión.'); return; }
  if (n.error) msg('Tu usuario no figura como administrador: pedí que agreguen tu email en la tabla admins.');
  st.seasons = s.data; st.products = p.data;
  st.notes = Object.fromEntries((n.data || []).map((x) => [x.product_id, x.notes]));
  const cf = c.data || {};
  $('cfWa').value = cf.wa || ''; $('cfHours').value = cf.hours || ''; $('cfAddr').value = cf.addr || '';
  $('cfPick').value = cf.pickup_addr || ''; $('cfBank').value = cf.qr_bank || ''; $('cfDelPay').value = cf.delivery_pay || 'moto';
  qrUrl = cf.qr_img || ''; $('cfQrPrev').src = safeImg(qrUrl) || 'data:image/gif;base64,R0lGODlhAQABAAAAACw=';
  draw();
}

document.querySelector('.tabs').addEventListener('click', (e) => {
  const b = e.target.closest('[data-tab]');
  if (!b) return;
  document.querySelectorAll('.tabs button').forEach((x) => x.setAttribute('aria-selected', x === b));
  document.querySelectorAll('[data-pane]').forEach((p) => p.classList.toggle('hidden', p.dataset.pane !== b.dataset.tab));
  msg('');
});

function draw() {
  const sel = $('aSeason'); const cur = sel.value;
  const seas = [...st.seasons].sort((a, b) => (a.sort ?? 99) - (b.sort ?? 99));
  sel.innerHTML = '<option value="">Todas las temporadas</option><option value="__none">Sin temporada</option>' + seas.map((s) => `<option value="${esc(s.id)}">${esc(s.name)}</option>`).join('');
  sel.value = cur;
  const q = $('aSearch').value.trim().toLowerCase();
  const list = st.products
    .filter((p) => (!sel.value || (sel.value === '__none' ? !(p.seasons || []).length : (p.seasons || []).includes(sel.value))) && (!q || String(p.name).toLowerCase().includes(q)))
    .sort((a, b) => String(a.category).localeCompare(b.category) || (a.sort ?? 999) - (b.sort ?? 999));
  $('pRows').innerHTML = list.length ? list.map((p) => {
    const img = safeImg(p.img);
    const note = st.notes[p.id];
    return `<div class="row">${img ? `<img src="${esc(img)}" alt="">` : '<div class="th"></div>'}
      <div><strong>${esc(p.name)}</strong>
        <div class="meta">${esc(p.category || '')} · ${(p.prices || []).map((x) => esc((x.label ? x.label + ' ' : '') + money(x.price))).join(' / ')}</div>
        <div>${(p.seasons || []).map((id) => `<span class="badge">${esc(st.seasons.find((s) => s.id === id)?.name || id)}</span>`).join('')}</div>
        ${note ? `<div class="meta">Nota: ${esc(note)}</div>` : ''}</div>
      <div class="acts"><button class="sm ${p.available === false ? '' : 'on'}" type="button" data-av="${esc(p.id)}">${p.available === false ? 'Agotado' : 'Disponible'}</button><button class="sm" type="button" data-ed="${esc(p.id)}">Editar</button><button class="sm" type="button" data-del="${esc(p.id)}">Borrar</button></div></div>`;
  }).join('') : '<p class="hint">No hay productos con este filtro.</p>';
  $('catList').innerHTML = [...new Set(st.products.map((p) => p.category).filter(Boolean))].map((c) => `<option value="${esc(c)}">`).join('');
  $('sRows').innerHTML = seas.map((s) => `<div class="row"><div class="th" style="background:${(ACCENTS[s.accent] || ACCENTS.navy)[0]}"></div>
    <div><strong>${esc(s.name)}</strong><div class="meta">${esc(s.sub || '')}</div><div class="meta">${st.products.filter((p) => (p.seasons || []).includes(s.id)).length} productos${s.note ? ' · ' + esc(s.note) : ''}</div></div>
    <div class="acts"><button class="sm ${s.active ? 'on' : ''}" type="button" data-sact="${esc(s.id)}">${s.active ? 'Visible' : 'Oculta'}</button><button class="sm" type="button" data-sed="${esc(s.id)}">Editar</button><button class="sm" type="button" data-sdel="${esc(s.id)}">Borrar</button></div></div>`).join('') || '<p class="hint">Todavía no hay temporadas.</p>';
}
$('aSeason').addEventListener('change', draw);
$('aSearch').addEventListener('input', draw);

function priceRow(l = '', p = '') {
  const d = document.createElement('div');
  d.className = 'prow';
  d.innerHTML = '<input placeholder="Presentación (ej. 8/10 personas)" aria-label="Presentación"><input type="number" min="0" step="1" placeholder="Precio" aria-label="Precio"><button type="button" class="sm" aria-label="Quitar presentación">×</button>';
  d.children[0].value = l; d.children[1].value = p;
  d.children[2].onclick = () => d.remove();
  $('fPrices').appendChild(d);
}
$('addPrice').addEventListener('click', () => priceRow());

function openP(p) {
  editP = p ? p.id : null; newImg = undefined;
  $('fName').value = p?.name || ''; $('fCat').value = p?.category || ''; $('fDesc').value = p?.description || '';
  $('fOrder').value = p?.sort ?? ''; $('fAvail').checked = p ? p.available !== false : true;
  $('fNotes').value = (p && st.notes[p.id]) || ''; $('fImg').value = '';
  $('fPrev').src = safeImg(p?.img) || 'data:image/gif;base64,R0lGODlhAQABAAAAACw=';
  $('fSeas').innerHTML = st.seasons.map((s) => `<label><input type="checkbox" value="${esc(s.id)}" ${(p?.seasons || []).includes(s.id) ? 'checked' : ''}> ${esc(s.name)}</label>`).join('');
  $('fPrices').innerHTML = '';
  (p?.prices?.length ? p.prices : [{}]).forEach((x) => priceRow(x.label || '', x.price ?? ''));
  $('pForm').classList.remove('hidden');
  $('fName').focus();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}
$('newP').addEventListener('click', () => openP(null));
$('cancelP').addEventListener('click', () => $('pForm').classList.add('hidden'));

$('fImg').addEventListener('change', async () => {
  const f = $('fImg').files[0];
  if (!f) return;
  msg('Subiendo foto…');
  const path = `${Date.now()}-${slugify(f.name.replace(/\.[^.]+$/, ''))}.${(f.name.split('.').pop() || 'jpg').toLowerCase()}`;
  const { error } = await supabase.storage.from('productos').upload(path, f, { contentType: f.type });
  if (error) { msg('No se pudo subir la foto. Probá con un JPG más liviano.'); return; }
  newImg = supabase.storage.from('productos').getPublicUrl(path).data.publicUrl;
  $('fPrev').src = newImg;
  msg('Foto lista. Guardá el producto para que quede.');
});

$('pForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const prices = [...$('fPrices').children].map((r) => ({ label: r.children[0].value.trim(), price: Number(r.children[1].value) || 0 })).filter((x) => x.label || x.price);
  const old = st.products.find((p) => p.id === editP);
  const id = editP || (slugify($('fName').value) || 'producto') + '-' + Math.random().toString(36).slice(2, 6);
  const row = {
    id, name: $('fName').value.trim(), category: $('fCat').value.trim(), description: $('fDesc').value.trim(),
    seasons: [...$('fSeas').querySelectorAll('input:checked')].map((i) => i.value), prices,
    available: $('fAvail').checked, sort: $('fOrder').value === '' ? 999 : Number($('fOrder').value),
    img: newImg !== undefined ? newImg : (old?.img || ''), updated_at: new Date().toISOString(),
  };
  const { error } = await supabase.from('products').upsert(row);
  if (error) { msg('No se pudo guardar. ¿Tu usuario es administrador?'); return; }
  const notes = $('fNotes').value.trim();
  if (notes || st.notes[id]) await supabase.from('product_notes').upsert({ product_id: id, notes });
  $('pForm').classList.add('hidden');
  msg('Producto guardado.');
  reload();
});

let pendingDel = null;
$('pRows').addEventListener('click', async (e) => {
  const t = e.target.closest('button');
  if (!t) return;
  if (t.dataset.ed) openP(st.products.find((p) => p.id === t.dataset.ed));
  if (t.dataset.av) {
    const p = st.products.find((x) => x.id === t.dataset.av);
    const { error } = await supabase.from('products').update({ available: p.available === false }).eq('id', p.id);
    if (error) msg('No se pudo cambiar.'); else reload();
  }
  if (t.dataset.del) {
    if (pendingDel !== t.dataset.del) { pendingDel = t.dataset.del; t.textContent = '¿Seguro? Tocá de nuevo'; return; }
    pendingDel = null;
    const { error } = await supabase.from('products').delete().eq('id', t.dataset.del);
    if (error) msg('No se pudo borrar.'); else { msg('Producto borrado.'); reload(); }
  }
});

function openS(s) {
  editS = s ? s.id : null;
  $('sName').value = s?.name || ''; $('sSub').value = s?.sub || ''; $('sNote').value = s?.note || '';
  $('sOrder').value = s?.sort ?? ''; $('sActive').checked = s ? !!s.active : true; $('sAccent').value = s?.accent || 'navy';
  $('sForm').classList.remove('hidden');
  $('sName').focus();
}
$('newS').addEventListener('click', () => openS(null));
$('cancelS').addEventListener('click', () => $('sForm').classList.add('hidden'));
$('sForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const row = {
    id: editS || slugify($('sName').value) || 'temporada-' + Date.now(),
    name: $('sName').value.trim(), sub: $('sSub').value.trim(), note: $('sNote').value.trim(),
    sort: $('sOrder').value === '' ? 99 : Number($('sOrder').value), active: $('sActive').checked, accent: $('sAccent').value,
  };
  const { error } = await supabase.from('seasons').upsert(row);
  if (error) { msg('No se pudo guardar.'); return; }
  $('sForm').classList.add('hidden');
  msg('Temporada guardada.');
  reload();
});
let pendingSDel = null;
$('sRows').addEventListener('click', async (e) => {
  const t = e.target.closest('button');
  if (!t) return;
  if (t.dataset.sed) openS(st.seasons.find((s) => s.id === t.dataset.sed));
  if (t.dataset.sact) {
    const s = st.seasons.find((x) => x.id === t.dataset.sact);
    const { error } = await supabase.from('seasons').update({ active: !s.active }).eq('id', s.id);
    if (error) msg('No se pudo cambiar.'); else reload();
  }
  if (t.dataset.sdel) {
    if (pendingSDel !== t.dataset.sdel) { pendingSDel = t.dataset.sdel; t.textContent = '¿Seguro? Tocá de nuevo'; return; }
    pendingSDel = null;
    const { error } = await supabase.from('seasons').delete().eq('id', t.dataset.sdel);
    if (error) msg('No se pudo borrar.'); else { msg('Temporada borrada. Sus productos siguen guardados.'); reload(); }
  }
});

$('cForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const { error } = await supabase.from('settings').upsert({ id: 'site', wa: $('cfWa').value.replace(/\D/g, ''), hours: $('cfHours').value.trim(), addr: $('cfAddr').value.trim(),
    pickup_addr: $('cfPick').value.trim(), qr_bank: $('cfBank').value.trim(), delivery_pay: $('cfDelPay').value, qr_img: qrUrl });
  msg(error ? 'No se pudo guardar.' : 'Datos guardados.');
});

$('cfQr').addEventListener('change', async () => {
  const f = $('cfQr').files[0];
  if (!f) return;
  msg('Subiendo QR…');
  const path = `qr/${Date.now()}.${(f.name.split('.').pop() || 'png').toLowerCase()}`;
  const { error } = await supabase.storage.from('productos').upload(path, f, { contentType: f.type });
  if (error) { msg('No se pudo subir el QR.'); return; }
  qrUrl = supabase.storage.from('productos').getPublicUrl(path).data.publicUrl;
  $('cfQrPrev').src = qrUrl;
  msg('QR listo. Tocá Guardar para que quede.');
});

start();
