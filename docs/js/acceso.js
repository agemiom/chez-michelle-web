import { supabase, esc, money, safeImg, videoEmbed, fmtDate, fmtHour } from './datos.js';
import { recipeBody } from './comprar.js';

const $ = (id) => document.getElementById(id);
const token = new URLSearchParams(location.search).get('t') || '';
let settings = {}, drawn = '';

async function load() {
  if (!supabase || !/^[0-9a-f-]{36}$/i.test(token)) return notFound();
  const [{ data: e }, c] = await Promise.all([
    supabase.rpc('get_enrollment', { p_token: token }),
    supabase.from('settings').select('*').eq('id', 'site').maybeSingle(),
  ]);
  settings = c.data || {};
  if (!e) return notFound();
  draw(e);
  if (e.status === 'esperando_pago') setTimeout(load, 8000);
}
function notFound() { $('aTitle').textContent = 'No encontramos este acceso'; $('aSub').textContent = 'Revisa el enlace o escríbenos por WhatsApp.'; }

function draw(e) {
  const key = e.status + (e.lessons || []).map((l) => l.video_url).join('');
  if (key === drawn) return; drawn = key;
  const isRecipe = e.type === 'recipe';
  const pres = e.course?.kind === 'presencial';
  $('aCode').textContent = `${isRecipe ? 'Receta premium' : pres ? 'Taller presencial' : 'Curso grabado'} · código ${e.code}`;
  const paid = e.status === 'pagado';
  $('aTitle').textContent = e.status === 'cancelado' ? 'Esta inscripción fue cancelada'
    : !paid ? `${e.name}, solo falta tu pago` : isRecipe ? `${e.name}, tu receta está lista` : pres ? `${e.name}, tu lugar está confirmado` : `${e.name}, ya puedes ver tu curso`;
  $('aSub').textContent = paid ? 'Guarda este enlace: es tu acceso personal.' : e.title;

  const wa = String(settings.wa || '').replace(/\D/g, '');
  $('payBox').classList.toggle('hidden', e.status !== 'esperando_pago');
  if (e.status === 'esperando_pago') {
    $('payAmount').textContent = money(e.amount);
    $('payCode').textContent = e.code;
    const qr = safeImg(settings.qr_img);
    $('payQr').classList.toggle('hidden', !qr); if (qr) $('payQr').src = qr;
    $('payBank').textContent = qr ? (settings.qr_bank || '') : 'En un momento te enviamos el QR por WhatsApp.';
    $('payWa').href = wa ? `https://wa.me/${wa}?text=${encodeURIComponent(`Hola, Chez Michelle. Ya pagué ${e.title} (código ${e.code}, ${money(e.amount)}). Te envío el comprobante.`)}` : '#';
  }

  if (isRecipe) {
    const r = e.recipe || {};
    const im = (r.images || []).map(safeImg).filter(Boolean)[0];
    $('accContent').innerHTML = `<article class="post" style="padding-inline:0">
      <h1>${esc(r.title || e.title)}</h1>${r.excerpt ? `<p class="lede">${esc(r.excerpt)}</p>` : ''}
      ${im ? `<img class="cover" src="${esc(im)}" alt="">` : ''}
      ${paid && e.content ? recipeBody(e.content) : ''}</article>`;
    return;
  }
  const c = e.course || {};
  if (pres) {
    $('accContent').innerHTML = paid ? `<div class="ticket" style="margin-top:16px">
      <span class="caps">Tu entrada</span><h2 class="serifh">${esc(c.title)}</h2>
      ${c.starts_at ? `<p><b>${esc(fmtDate(c.starts_at))}</b> a las <b>${esc(fmtHour(c.starts_at))}</b>${c.duration ? ` · ${esc(c.duration)}` : ''}</p>` : ''}
      ${c.place ? `<p>📍 ${esc(c.place)}</p>` : ''}${c.includes ? `<p class="hint">Incluye: ${esc(c.includes)}</p>` : ''}
      <p class="hint">Muestra el código <b>${esc(e.code)}</b> al llegar.</p></div>` : '';
    return;
  }
  const lessons = e.lessons || [];
  const playable = lessons.filter((l) => videoEmbed(l.video_url));
  $('accContent').innerHTML = `<section class="stack" style="gap:16px;margin-top:16px">
    ${playable.length ? `<div class="player" id="player"></div><h2 class="serifh" id="nowTitle" style="font-size:26px"></h2><p class="hint" id="nowDesc"></p>` : ''}
    <ol class="lessons">${lessons.map((l, i) => `<li data-l="${esc(l.id)}"><span class="n">${i + 1}</span><div>${esc(l.title)}${l.duration ? `<small>${esc(l.duration)}</small>` : ''}</div>${videoEmbed(l.video_url) ? `<button type="button" data-play="${esc(l.id)}">${paid ? 'Ver clase' : 'Ver muestra'}</button>` : `<span class="hint">${paid ? '' : '🔒'}</span>`}</li>`).join('')}</ol>
  </section>`;
  const play = (id) => {
    const l = lessons.find((x) => x.id === id); if (!l) return;
    $('player').innerHTML = `<iframe src="${esc(videoEmbed(l.video_url))}" title="${esc(l.title)}" allow="autoplay; fullscreen; picture-in-picture" allowfullscreen></iframe>`;
    $('nowTitle').textContent = l.title; $('nowDesc').textContent = l.description || '';
    $('accContent').querySelectorAll('[data-l]').forEach((li) => li.setAttribute('aria-current', String(li.dataset.l === id)));
  };
  $('accContent').querySelectorAll('[data-play]').forEach((b) => b.onclick = () => { play(b.dataset.play); $('player').scrollIntoView({ behavior: 'smooth', block: 'start' }); });
  if (playable[0]) play(playable[0].id);
}
load();
