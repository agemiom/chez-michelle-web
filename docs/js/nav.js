// Menú principal: marca la sección actual y abre el menú en celular
const page = document.body.dataset.page;
document.querySelectorAll('.mainnav a').forEach((a) => { if (a.dataset.nav === page) a.setAttribute('aria-current', 'page'); });
const btn = document.getElementById('menuBtn');
const nav = document.querySelector('.mainnav');
if (btn && nav) {
  btn.addEventListener('click', () => { const open = nav.classList.toggle('open'); btn.setAttribute('aria-expanded', String(open)); });
  document.addEventListener('click', (e) => { if (!nav.contains(e.target) && e.target !== btn) { nav.classList.remove('open'); btn.setAttribute('aria-expanded', 'false'); } });
}
