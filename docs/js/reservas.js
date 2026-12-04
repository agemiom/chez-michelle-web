import { supabase, esc } from './datos.js';

const $ = (id) => document.getElementById(id);
const DAYS = ['domingos', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábados'];
let kind = 'brunch', slot = null, wa = '', weekdays = [];

const today = new Date(); today.setMinutes(today.getMinutes() - today.getTimezoneOffset());
$('rDate').min = today.toISOString().slice(0, 10);

async function init() {
  if (!supabase) { $('rMsg').textContent = 'Las reservas todavía no están activas. Escribinos por WhatsApp.'; return; }
  const [s, c] = await Promise.all([
    supabase.from('brunch_slots').select('weekday,time').eq('active', true),
    supabase.from('settings').select('wa').eq('id', 'site').maybeSingle(),
  ]);
  wa = String(c.data?.wa || '').replace(/\D/g, '');
  weekdays = [...new Set((s.data || []).map((x) => x.weekday))].sort();
  $('rDays').textContent = weekdays.length ? 'Brunch los ' + weekdays.map((d) => DAYS[d]).join(' y ') + '.' : 'Por ahora no hay turnos de brunch abiertos.';
}

function setKind(k) {
  kind = k; slot = null;
  document.querySelectorAll('#kinds button').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.k === k)));
  $('brunchBox').classList.toggle('hidden', k !== 'brunch');
  $('celeBox').classList.toggle('hidden', k !== 'celebracion');
  $('rTitle').textContent = k === 'brunch' ? 'Reservá tu brunch' : 'Celebrá con nosotros';
  $('rSub').textContent = k === 'brunch' ? 'Elegí el día y el turno. La reserva queda confirmada al instante.'
    : 'Contanos qué querés celebrar. Michelle te escribe para armar la propuesta y confirmar.';
  $('noteLbl').firstChild.textContent = k === 'brunch' ? 'Algo que debamos saber (alergias, silla de bebé…)' : 'Contanos tu idea (torta, mesa dulce, decoración, menú…)';
  $('rBtn').textContent = k === 'brunch' ? 'Reservar' : 'Enviar solicitud';
  $('rMsg').textContent = '';
  if (k === 'brunch') loadSlots();
}

async function loadSlots() {
  const d = $('rDate').value;
  slot = null;
  if (!d) { $('rSlots').innerHTML = '<p class="hint">Elegí un día para ver los turnos.</p>'; return; }
  const { data, error } = await supabase.rpc('brunch_availability', { p_date: d });
  if (error) { $('rSlots').innerHTML = '<p class="hint">No pudimos cargar los turnos.</p>'; return; }
  const ppl = Number($('rPeople').value) || 1;
  $('rSlots').innerHTML = (data || []).length ? data.map((s) => {
    const left = s.capacity - s.taken;
    return `<button type="button" data-t="${esc(s.slot_time)}" aria-pressed="false" ${left < ppl ? 'disabled' : ''}>${esc(s.slot_time)}<small>${left > 0 ? `quedan ${left}` : 'completo'}</small></button>`;
  }).join('') : '<p class="hint">Ese día no hay brunch. ' + esc($('rDays').textContent) + '</p>';
}

$('kinds').addEventListener('click', (e) => { const b = e.target.closest('[data-k]'); if (b) setKind(b.dataset.k); });
$('rDate').addEventListener('change', () => kind === 'brunch' && loadSlots());
$('rPeople').addEventListener('change', () => kind === 'brunch' && loadSlots());
$('rSlots').addEventListener('click', (e) => {
  const b = e.target.closest('[data-t]');
  if (!b || b.disabled) return;
  slot = b.dataset.t;
  $('rSlots').querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
});

$('rForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const err = (t) => { $('rMsg').textContent = t; };
  if (!$('rDate').value) return err('Elegí el día.');
  if (kind === 'brunch' && !slot) return err('Elegí un turno.');
  if ($('rName').value.trim().length < 2) return err('Escribí tu nombre.');
  const phone = $('rPhone').value.replace(/\D/g, '');
  if (phone.length < 7) return err('Escribí tu número de WhatsApp.');
  err('');
  $('rBtn').disabled = true;
  const { data, error } = await supabase.rpc('create_reservation', { p: {
    kind, date: $('rDate').value, time: kind === 'brunch' ? slot : $('rTime').value,
    people: Number($('rPeople').value), name: $('rName').value.trim(), phone: phone.length === 8 ? '591' + phone : phone,
    occasion: kind === 'celebracion' ? $('rOcc').value : '', note: $('rNote').value.trim(),
  } });
  $('rBtn').disabled = false;
  if (error) { err(error.message.includes('lugares') ? 'Ese turno se llenó recién. Elegí otro.' : 'No pudimos guardar la reserva. Probá de nuevo.'); loadSlots(); return; }
  const when = `${$('rDate').value}${kind === 'brunch' ? ' · ' + slot : $('rTime').value ? ' · ' + $('rTime').value : ''}`;
  $('dCode').textContent = 'Reserva ' + data.code;
  $('dTitle').textContent = data.status === 'confirmada' ? '¡Tu brunch está reservado!' : '¡Recibimos tu solicitud!';
  $('dText').textContent = data.status === 'confirmada'
    ? `Te esperamos el ${when} · ${$('rPeople').value} personas.`
    : `${$('rOcc').value} el ${when} · ${$('rPeople').value} personas. Michelle te escribe por WhatsApp para armar la propuesta.`;
  $('dWa').href = wa ? `https://wa.me/${wa}?text=${encodeURIComponent(`Hola Chez Michelle, hice la reserva ${data.code} para el ${when}.`)}` : '#';
  $('rForm').classList.add('hidden');
  $('rDone').classList.remove('hidden');
});
$('dAgain').addEventListener('click', () => { $('rDone').classList.add('hidden'); $('rForm').classList.remove('hidden'); $('rForm').reset(); setKind(kind); });

if (location.hash === '#celebraciones') setKind('celebracion');
init().then(() => kind === 'brunch' && loadSlots());
