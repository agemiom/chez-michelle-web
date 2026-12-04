// Compra de recetas premium e inscripción a cursos (compartido)
import { supabase, esc } from './datos.js';

export function setupBuy() {
  const $ = (id) => document.getElementById(id);
  let item = null;
  const dlg = $('buy');
  dlg.addEventListener('click', (e) => { if (e.target === dlg || e.target.closest('[data-close]')) dlg.close(); });
  $('buyForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const err = (t) => { $('bMsg').textContent = t; };
    if ($('bName').value.trim().length < 2) { $('bName').focus(); return err('Escribe tu nombre.'); }
    let phone = $('bPhone').value.replace(/\D/g, '');
    if (phone.length < 7) { $('bPhone').focus(); return err('Escribe tu número de WhatsApp.'); }
    if (phone.length === 8) phone = '591' + phone;
    err(''); $('bGo').disabled = true; $('bGo').textContent = 'Un momento…';
    const { data, error } = await supabase.rpc('create_enrollment', { p: { type: item.type, id: item.id, name: $('bName').value.trim(), phone, email: $('bEmail').value.trim() } });
    $('bGo').disabled = false; $('bGo').textContent = 'Continuar';
    if (error || !data?.token) return err(error?.message?.includes('cupos') ? 'Ya no quedan cupos para este taller.' : 'No pudimos completar tu inscripción. Inténtalo de nuevo.');
    location.href = 'acceso.html?t=' + data.token;
  });
  return {
    open(it) {
      item = it;
      $('buyKind').textContent = it.kind; $('buyTitle').textContent = it.title; $('buyText').textContent = it.text || '';
      $('bMsg').textContent = '';
      dlg.showModal(); $('bName').focus();
    },
  };
}

export function recipeBody(c) {
  const groups = (c.ingredients || []).filter((g) => (g.items || []).length);
  const paras = (t) => String(t || '').split(/\n{2,}|\r\n\r\n/).map((p) => p.trim()).filter(Boolean).map((p) => `<p>${esc(p).replace(/\n/g, '<br>')}</p>`).join('');
  return `${c.intro ? `<div class="prose">${paras(c.intro)}</div>` : ''}
    <div class="recipe">
      ${groups.length ? `<aside class="ingr"><h2>Ingredientes</h2>${groups.map((g) => `${g.group ? `<h3>${esc(g.group)}</h3>` : ''}<ul>${g.items.map((i) => `<li>${esc(i)}</li>`).join('')}</ul>`).join('')}</aside>` : '<div></div>'}
      <section><h2>Preparación</h2><ol class="method">${(c.steps || []).filter(Boolean).map((s) => `<li><span>${esc(s)}</span></li>`).join('')}</ol>
        ${c.tips ? `<div class="tip"><b>El secreto de Michelle.</b> ${esc(c.tips)}</div>` : ''}</section>
    </div>`;
}

