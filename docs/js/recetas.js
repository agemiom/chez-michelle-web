import { supabase, esc, money, safeImg } from './datos.js';
import { setupBuy, recipeBody } from './comprar.js';

const $ = (id) => document.getElementById(id);
let recipes = [];
let filter = '';
const buy = setupBuy();

const imgs = (r) => (r.images || []).map(safeImg).filter(Boolean);
const timeTxt = (m) => !m ? '' : m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ' ' + (m % 60) + ' min' : ''}`;

async function load() {
  if (!supabase) return;
  const { data } = await supabase.from('recipes').select('*').eq('published', true).order('published_at', { ascending: false, nullsFirst: false }).order('created_at', { ascending: false });
  recipes = data || [];
  route();
}

function list() {
  $('listView').classList.remove('hidden'); $('postView').classList.add('hidden');
  document.title = 'Recetario · Chez Michelle';
  const tags = [...new Set(recipes.flatMap((r) => r.tags || []))].sort();
  const chips = [['', 'Todas'], ['free', 'Gratis'], ['paid', 'Premium'], ...tags.map((t) => ['#' + t, t])];
  $('rChips').innerHTML = recipes.length ? chips.map(([k, t]) => `<button type="button" data-f="${esc(k)}" aria-pressed="${filter === k}">${esc(t)}</button>`).join('') : '';
  const shown = recipes.filter((r) => !filter || (filter === 'free' ? r.access === 'free' : filter === 'paid' ? r.access === 'paid' : (r.tags || []).includes(filter.slice(1))));
  $('rGrid').innerHTML = shown.map((r) => {
    const im = imgs(r)[0];
    return `<button class="post-card" type="button" data-slug="${esc(r.slug)}">
      <div class="ph">${im ? `<img src="${esc(im)}" alt="" loading="lazy">` : '<div class="ini"><img src="img/logo-azul.png" alt=""></div>'}</div>
      <div class="pb"><div>${r.access === 'paid' ? `<span class="flag gold">Premium · ${money(r.price)}</span>` : '<span class="flag">Gratis</span>'}</div>
        <h3>${esc(r.title)}</h3>${r.excerpt ? `<p>${esc(r.excerpt)}</p>` : ''}
        <div class="meta">${[timeTxt(r.time_min), r.servings, r.difficulty].filter(Boolean).map(esc).join('<span aria-hidden="true">·</span>')}</div></div>
    </button>`;
  }).join('');
  $('rEmpty').classList.toggle('hidden', !!shown.length);
  $('rEmpty').textContent = recipes.length ? 'No hay recetas con este filtro.' : 'Muy pronto vas a encontrar aquí nuestras recetas.';
}

async function post(slug) {
  const r = recipes.find((x) => x.slug === slug);
  if (!r) { history.replaceState(null, '', 'recetas.html'); return list(); }
  $('listView').classList.add('hidden'); $('postView').classList.remove('hidden');
  document.title = `${r.title} · Recetario Chez Michelle`;
  const ph = imgs(r);
  let content = null;
  if (r.access === 'free') { const { data } = await supabase.from('recipe_content').select('*').eq('recipe_id', r.id).maybeSingle(); content = data; }
  $('post').innerHTML = `
    <a class="back" href="recetas.html">‹ Volver al recetario</a>
    <div>${r.access === 'paid' ? `<span class="flag gold">Receta premium</span>` : '<span class="flag">Receta libre</span>'} ${(r.tags || []).map((t) => `<span class="flag">${esc(t)}</span>`).join(' ')}</div>
    <h1>${esc(r.title)}</h1>
    ${r.excerpt ? `<p class="lede">${esc(r.excerpt)}</p>` : ''}
    ${(r.time_min || r.servings || r.difficulty) ? `<div class="facts">${r.time_min ? `<div><span>Tiempo</span>${esc(timeTxt(r.time_min))}</div>` : ''}${r.servings ? `<div><span>Rinde</span>${esc(r.servings)}</div>` : ''}${r.difficulty ? `<div><span>Dificultad</span>${esc(r.difficulty)}</div>` : ''}</div>` : ''}
    ${ph[0] ? `<img class="cover" id="cover" src="${esc(ph[0])}" alt="${esc(r.title)}">${ph.length > 1 ? `<div class="thumbs">${ph.map((u, i) => `<button type="button" data-ph="${esc(u)}" aria-current="${i === 0}" aria-label="Ver foto ${i + 1}"><img src="${esc(u)}" alt=""></button>`).join('')}</div>` : ''}` : ''}
    <div id="body"></div>`;
  $('body').innerHTML = content ? recipeBody(content) : r.access === 'paid' ? `
    <div class="locked">
      <span class="caps" style="color:#D8D2C6">Recetario premium</span>
      <h2>Desbloquea la receta completa</h2>
      <p>Accede a los ingredientes con cantidades exactas, el paso a paso y los secretos de Michelle. Pagas una sola vez y la receta queda disponible en tu enlace personal.</p>
      <div class="price">${money(r.price)}</div>
      <button class="btn" type="button" id="buyBtn">Comprar receta</button>
    </div>` : '<p class="hint">Esta receta todavía no tiene contenido.</p>';
  if ($('buyBtn')) $('buyBtn').onclick = () => buy.open({ type: 'recipe', id: r.id, kind: 'Receta premium', title: r.title, text: `Total: ${money(r.price)}. Te mostramos el QR para pagar y, apenas se confirme el pago, se abre la receta completa.` });
  $('post').querySelectorAll('[data-ph]').forEach((b) => b.onclick = () => { $('cover').src = b.dataset.ph; $('post').querySelectorAll('[data-ph]').forEach((x) => x.setAttribute('aria-current', String(x === b))); });
  window.scrollTo(0, 0);
}

function route() {
  const slug = new URLSearchParams(location.search).get('r');
  if (slug) post(slug); else list();
}
$('rGrid').addEventListener('click', (e) => { const b = e.target.closest('[data-slug]'); if (b) { history.pushState(null, '', '?r=' + encodeURIComponent(b.dataset.slug)); route(); } });
$('rChips').addEventListener('click', (e) => { const b = e.target.closest('[data-f]'); if (b) { filter = b.dataset.f; list(); } });
document.addEventListener('click', (e) => { const a = e.target.closest('a.back'); if (a) { e.preventDefault(); history.pushState(null, '', 'recetas.html'); route(); } });
window.addEventListener('popstate', route);
load();
