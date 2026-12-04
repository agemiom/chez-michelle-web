// Chez Michelle · Capa de datos
// Supabase cuando config.js tiene URL y clave; si no, el archivo data/catalogo.json.
import { SUPABASE_URL, SUPABASE_ANON_KEY } from './config.js';

let client = null;
if (SUPABASE_URL && SUPABASE_ANON_KEY) {
  const { createClient } = await import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/+esm');
  client = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
}
export const supabase = client;

export const ACCENTS = {
  navy: ['#0F1430', '#F4EEE4', 'Azul noche (marca)'],
  rosa: ['#D6959A', '#2A1B20', 'Rosa empolvado (galletas)'],
  navidad: ['#C3D0C0', '#1F2B25', 'Menta de las cajas (Navidad)'],
  crema: ['#E2D6C2', '#1C1A2B', 'Crema'],
};

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const money = (n) => 'Bs ' + (Number(n) || 0).toLocaleString('es-BO');
export const safeImg = (u) => (typeof u === 'string' && (u.startsWith('img/') || u.startsWith('https://'))) ? u : '';

export const photos = (p) => {
  const list = (Array.isArray(p?.images) && p.images.length ? p.images : [p?.img]).map(safeImg).filter(Boolean);
  return [...new Set(list)];
};

export async function loadCatalog() {
  if (!supabase) {
    const r = await fetch('data/catalogo.json');
    return r.json();
  }
  const [s, p, c] = await Promise.all([
    supabase.from('seasons').select('*'),
    supabase.from('products').select('*'),
    supabase.from('settings').select('*').eq('id', 'site').maybeSingle(),
  ]);
  if (s.error || p.error) throw s.error || p.error;
  return { seasons: s.data, products: p.data, settings: c.data || {} };
}

// Convierte un enlace de YouTube, Vimeo o Google Drive en uno que se puede ver dentro de la página
export function videoEmbed(url) {
  const u = String(url || '').trim();
  let m = u.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/))([\w-]{11})/);
  if (m) return `https://www.youtube-nocookie.com/embed/${m[1]}?rel=0`;
  m = u.match(/vimeo\.com\/(?:video\/)?(\d+)(?:\/(\w+))?/);
  if (m) return `https://player.vimeo.com/video/${m[1]}${m[2] ? '?h=' + m[2] : ''}`;
  m = u.match(/drive\.google\.com\/file\/d\/([\w-]+)/);
  if (m) return `https://drive.google.com/file/d/${m[1]}/preview`;
  return '';
}
export const fmtDate = (iso, opts = { weekday: 'long', day: 'numeric', month: 'long' }) => {
  const s = new Date(iso).toLocaleDateString('es-BO', opts); return s.charAt(0).toUpperCase() + s.slice(1);
};
export const fmtHour = (iso) => new Date(iso).toLocaleTimeString('es-BO', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
