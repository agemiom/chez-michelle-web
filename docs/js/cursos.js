import { supabase, esc, money, safeImg, videoEmbed, fmtDate, fmtHour } from './datos.js';
import { setupBuy } from './comprar.js';

const $ = (id) => document.getElementById(id);
let courses = [];
let filter = '';
const buy = setupBuy();
const imgs = (c) => (c.images || []).map(safeImg).filter(Boolean);
const upcoming = (c) => c.kind !== 'presencial' || !c.starts_at || new Date(c.starts_at) > new Date();

async function load() {
  if (!supabase) return;
  const { data } = await supabase.from('courses').select('*').eq('published', true).order('starts_at', { ascending: true, nullsFirst: false }).order('created_at', { ascending: false });
  courses = (data || []).filter(upcoming);
  route();
}

function list() {
  $('listView').classList.remove('hidden'); $('postView').classList.add('hidden');
  document.title = 'Cursos y talleres · Chez Michelle';
  const hasP = courses.some((c) => c.kind === 'presencial'), hasG = courses.some((c) => c.kind === 'grabado');
  $('cChips').innerHTML = hasP && hasG ? [['', 'Todos'], ['presencial', 'Talleres presenciales'], ['grabado', 'Cursos grabados']].map(([k, t]) => `<button type="button" data-f="${k}" aria-pressed="${filter === k}">${t}</button>`).join('') : '';
  const shown = courses.filter((c) => !filter || c.kind === filter);
  $('cGrid').innerHTML = shown.map((c) => {
    const im = imgs(c)[0];
    const when = c.kind === 'presencial' && c.starts_at ? `${fmtDate(c.starts_at, { weekday: 'short', day: 'numeric', month: 'short' })} · ${fmtHour(c.starts_at)}` : '';
    return `<button class="post-card" type="button" data-slug="${esc(c.slug)}">
      <div class="ph">${im ? `<img src="${esc(im)}" alt="" loading="lazy">` : '<div class="ini"><img src="img/logo-azul.png" alt=""></div>'}</div>
      <div class="pb"><div><span class="flag ${c.kind === 'presencial' ? 'gold' : ''}">${c.kind === 'presencial' ? 'Taller presencial' : 'Curso grabado'}</span></div>
        <h3>${esc(c.title)}</h3>${c.excerpt ? `<p>${esc(c.excerpt)}</p>` : ''}
        <div class="meta">${[when, c.kind === 'presencial' ? c.place : c.level, Number(c.price) ? money(c.price) : 'Gratis'].filter(Boolean).map(esc).join('<span aria-hidden="true">·</span>')}</div></div>
    </button>`;
  }).join('');
  $('cEmpty').classList.toggle('hidden', !!shown.length);
  $('cEmpty').textContent = courses.length ? 'No hay cursos con este filtro.' : 'Muy pronto vas a encontrar aquí nuestros cursos y talleres.';
}

async function post(slug) {
  const c = courses.find((x) => x.slug === slug);
  if (!c) { history.replaceState(null, '', 'cursos.html'); return list(); }
  $('listView').classList.add('hidden'); $('postView').classList.remove('hidden');
  document.title = `${c.title} · Chez Michelle`;
  const pres = c.kind === 'presencial';
  const [les, seats, prev] = await Promise.all([
    pres ? { data: [] } : supabase.from('course_lessons').select('id,title,description,duration,free_preview,sort').eq('course_id', c.id).order('sort'),
    pres ? supabase.rpc('course_seats', { p_course: c.id }) : { data: null },
    pres ? { data: [] } : supabase.rpc('course_previews', { p_course: c.id }),
  ]);
  const lessons = les.data || [];
  const previews = Object.fromEntries((prev.data || []).map((p) => [p.lesson_id, p.video_url]));
  const left = seats.data;
  const full = pres && left != null && left < 1;
  const ph = imgs(c);
  const paras = (t) => String(t || '').split(/\n{2,}/).map((p) => p.trim()).filter(Boolean).map((p) => `<p>${esc(p).replace(/\n/g, '<br>')}</p>`).join('');
  $('post').innerHTML = `
    <a class="back" href="cursos.html">‹ Ver todos los cursos</a>
    <div><span class="flag ${pres ? 'gold' : ''}">${pres ? 'Taller presencial' : 'Curso grabado'}</span>${c.level ? ` <span class="flag">${esc(c.level)}</span>` : ''}</div>
    <h1>${esc(c.title)}</h1>
    ${c.excerpt ? `<p class="lede">${esc(c.excerpt)}</p>` : ''}
    <div class="course-head">
      <div class="stack" style="gap:20px">
        ${ph[0] ? `<img class="cover" src="${esc(ph[0])}" alt="${esc(c.title)}">` : ''}
        <div id="preview"></div>
        ${c.description ? `<div class="prose">${paras(c.description)}</div>` : ''}
        ${!pres && lessons.length ? `<section><h2 class="serifh" style="font-size:28px;margin-bottom:12px">Contenido del curso</h2>
          <ol class="lessons">${lessons.map((l, i) => `<li><span class="n">${i + 1}</span><div>${esc(l.title)}${l.duration ? `<small>${esc(l.duration)}</small>` : ''}</div>${previews[l.id] && videoEmbed(previews[l.id]) ? `<button type="button" data-prev="${esc(l.id)}">Ver muestra</button>` : '<span class="hint">🔒</span>'}</li>`).join('')}</ol></section>` : ''}
      </div>
      <aside class="course-box">
        <div class="price">${Number(c.price) ? money(c.price) : 'Gratis'}</div>
        <dl>
          ${pres && c.starts_at ? `<dt>Fecha</dt><dd>${esc(fmtDate(c.starts_at))}</dd><dt>Hora</dt><dd>${esc(fmtHour(c.starts_at))}</dd>` : ''}
          ${c.duration ? `<dt>Duración</dt><dd>${esc(c.duration)}</dd>` : ''}
          ${pres && c.place ? `<dt>Lugar</dt><dd>${esc(c.place)}</dd>` : ''}
          ${!pres ? `<dt>Clases</dt><dd>${lessons.length} videos · acceso para siempre</dd>` : ''}
          ${pres && left != null ? `<dt>Cupos</dt><dd>${full ? 'Agotados' : left <= 3 ? `¡Quedan ${left}!` : `${left} disponibles`}</dd>` : ''}
          ${c.includes ? `<dt>Incluye</dt><dd>${esc(c.includes)}</dd>` : ''}
        </dl>
        <button class="btn wide" type="button" id="enroll" ${full ? 'disabled' : ''}>${full ? 'Cupos agotados' : pres ? 'Reservar mi lugar' : Number(c.price) ? 'Comprar el curso' : 'Inscribirme gratis'}</button>
        <p class="hint">${pres ? 'Tu lugar queda confirmado cuando se registra el pago.' : 'Apenas se confirme tu pago, ves todas las clases desde tu enlace personal.'}</p>
      </aside>
    </div>`;
  $('enroll').onclick = () => buy.open({ type: 'course', id: c.id, kind: pres ? 'Taller presencial' : 'Curso grabado', title: c.title,
    text: Number(c.price) ? `Total: ${money(c.price)}. Te mostramos el QR para pagar${pres ? ' y te confirmamos tu lugar por WhatsApp.' : ' y, apenas se confirme el pago, se abren todas las clases.'}` : 'Es gratis: déjanos tus datos y listo.' });
  $('post').querySelectorAll('[data-prev]').forEach((b) => b.onclick = () => {
    $('preview').innerHTML = `<div class="player"><iframe src="${esc(videoEmbed(previews[b.dataset.prev]))}" title="Clase de muestra" allow="autoplay; fullscreen; picture-in-picture" allowfullscreen></iframe></div>`;
    $('preview').scrollIntoView({ behavior: 'smooth', block: 'center' });
  });
  window.scrollTo(0, 0);
}

function route() {
  const slug = new URLSearchParams(location.search).get('c');
  if (slug) post(slug); else list();
}
$('cGrid').addEventListener('click', (e) => { const b = e.target.closest('[data-slug]'); if (b) { history.pushState(null, '', '?c=' + encodeURIComponent(b.dataset.slug)); route(); } });
$('cChips').addEventListener('click', (e) => { const b = e.target.closest('[data-f]'); if (b) { filter = b.dataset.f; list(); } });
document.addEventListener('click', (e) => { const a = e.target.closest('a.back'); if (a) { e.preventDefault(); history.pushState(null, '', 'cursos.html'); route(); } });
window.addEventListener('popstate', route);
load();
