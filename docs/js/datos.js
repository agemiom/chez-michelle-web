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
