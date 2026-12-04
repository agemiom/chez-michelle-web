// Chez Michelle · función "pedidos"
// Una sola función para todo el circuito:
//   POST ?r=banco&key=…  → aviso de pago del banco (QR)            → marca pagado y despacha
//   GET/POST ?r=wa       → webhook de WhatsApp Cloud API (Meta)     → cotizaciones de las motos
//   POST (con sesión de admin) {action}                             → acciones del panel
//
// Variables (Supabase → Edge Functions → Secrets). Sin WA_TOKEN funciona en modo manual:
// los mensajes se registran y el panel los abre en WhatsApp con un toque.
//   WA_TOKEN, WA_PHONE_ID      número de WhatsApp Business (Meta)
//   WA_VERIFY_TOKEN            texto que se pone al configurar el webhook en Meta
//   WA_APP_SECRET              para validar la firma de Meta
//   WA_TEMPLATE                (opcional) plantilla aprobada con 1 variable para mensajes iniciados por el negocio
//   BANK_WEBHOOK_KEY           clave que va en la URL del aviso del banco
//   SITE_URL                   https://agemiom.github.io/chez-michelle-web
import { createClient } from "npm:@supabase/supabase-js@2.45.4";

const env = (k: string) => Deno.env.get(k) ?? "";
const db = createClient(env("SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY"));
const SITE = env("SITE_URL") || "https://agemiom.github.io/chez-michelle-web";
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
};
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...CORS, "Content-Type": "application/json" } });
const bs = (n: number | null | undefined) => "Bs " + Number(n ?? 0).toLocaleString("es-BO");
const digits = (s: string) => String(s ?? "").replace(/\D/g, "");

type Sent = { phone: string; body: string; url: string; status: string };

// ───────── WhatsApp ─────────
async function send(phone: string, body: string, orderId: string | null): Promise<Sent> {
  const to = digits(phone);
  const url = `https://wa.me/${to}?text=${encodeURIComponent(body)}`;
  let status = "manual";
  if (env("WA_TOKEN") && env("WA_PHONE_ID")) {
    const tpl = env("WA_TEMPLATE");
    const payload = tpl
      ? { messaging_product: "whatsapp", to, type: "template", template: { name: tpl, language: { code: "es" },
          components: [{ type: "body", parameters: [{ type: "text", text: body.replace(/\s*\n\s*/g, " · ").slice(0, 1000) }] }] } }
      : { messaging_product: "whatsapp", to, type: "text", text: { body, preview_url: true } };
    const r = await fetch(`https://graph.facebook.com/v21.0/${env("WA_PHONE_ID")}/messages`, {
      method: "POST",
      headers: { Authorization: `Bearer ${env("WA_TOKEN")}`, "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    status = r.ok ? "enviado" : "error";
    if (!r.ok) console.error("WhatsApp", r.status, await r.text());
  }
  await db.from("wa_messages").insert({ order_id: orderId, direction: "out", phone: to, body, status });
  return { phone: to, body, url, status };
}

async function settings() {
  const { data } = await db.from("settings").select("*").eq("id", "site").maybeSingle();
  return data ?? {};
}

const mapLink = (o: any) => (o.lat != null && o.lng != null) ? `https://maps.google.com/?q=${o.lat},${o.lng}` : "";
const orderLink = (o: any) => `${SITE}/pedido.html?t=${o.token}`;

// ───────── Pasos del circuito ─────────
async function markPaid(orderId: string, ref: string) {
  const { data: o } = await db.from("orders")
    .update({ status: "pagado", paid_at: new Date().toISOString(), payment_ref: ref })
    .eq("id", orderId).eq("status", "esperando_pago").select("*").maybeSingle();
  if (!o) return { already: true, sent: [] as Sent[] };
  const s = await settings();
  const sent: Sent[] = [];
  if (o.mode === "delivery") {
    sent.push(await send(o.phone, `Hola ${first(o.customer_name)}, recibimos tu pago del pedido ${o.code} ✅\nEstamos cotizando tu delivery y en unos minutos te enviamos el costo.\nSigue tu pedido aquí: ${orderLink(o)}`, o.id));
    sent.push(...(await dispatch(o, s)));
  } else {
    sent.push(await send(o.phone, `Hola ${first(o.customer_name)}, recibimos tu pago del pedido ${o.code} ✅\nTe esperamos para que lo recojas${o.wanted_date ? " el " + o.wanted_date : ""}${o.wanted_time ? " a las " + o.wanted_time : ""}${s.pickup_addr ? " en " + s.pickup_addr : ""}.\nSigue tu pedido aquí: ${orderLink(o)}`, o.id));
  }
  return { already: false, sent };
}

async function dispatch(o: any, s: any): Promise<Sent[]> {
  const { data: riders } = await db.from("riders").select("*").eq("active", true);
  await db.from("orders").update({ status: "cotizando_envio" }).eq("id", o.id);
  const lines = [
    `🛵 Chez Michelle · Pedido ${o.code}`,
    s.pickup_addr ? `Recoger en: ${s.pickup_addr}` : "",
    `Entrega: ${o.address || "ver ubicación"}${o.ref ? " (" + o.ref + ")" : ""}`,
    mapLink(o) ? `Ubicación: ${mapLink(o)}` : "",
    o.wanted_date ? `Para: ${o.wanted_date}${o.wanted_time ? " " + o.wanted_time : ""}` : "",
    "",
    "Responde solo con tu precio en Bs (ejemplo: 25). El primero que responda se queda con el pedido.",
  ].filter((l, i, a) => l !== "" || a[i - 1] !== "");
  const out: Sent[] = [];
  for (const r of riders ?? []) out.push(await send(r.phone, lines.join("\n"), o.id));
  return out;
}

async function choose(orderId: string, riderId: string, amount: number) {
  // Gana la primera cotización: solo se asigna si el pedido sigue cotizando.
  const { data: o } = await db.from("orders")
    .update({ status: "envio_cotizado", rider_id: riderId, delivery_cost: amount })
    .eq("id", orderId).in("status", ["cotizando_envio", "pagado"]).select("*").maybeSingle();
  if (!o) return { taken: true, sent: [] as Sent[] };
  await db.from("rider_quotes").upsert({ order_id: orderId, rider_id: riderId, amount, chosen: true }, { onConflict: "order_id,rider_id" });
  const s = await settings();
  const { data: rider } = await db.from("riders").select("*").eq("id", riderId).single();
  const pay = s.delivery_pay === "qr"
    ? `Para enviarlo, paga el delivery con el QR que aparece en tu pedido: ${orderLink(o)}`
    : `El delivery se lo pagas a ${first(rider?.name)} cuando te entregue. Sigue tu pedido aquí: ${orderLink(o)}`;
  const sent: Sent[] = [];
  sent.push(await send(o.phone, `Hola ${first(o.customer_name)} 🤍 Tu delivery del pedido ${o.code} cuesta ${bs(amount)}.\n${pay}`, o.id));
  if (rider) sent.push(await send(rider.phone, `✅ El pedido ${o.code} es tuyo por ${bs(amount)}. Pasa a recogerlo${s.pickup_addr ? " en " + s.pickup_addr : ""}. Entrega: ${o.address}${mapLink(o) ? " · " + mapLink(o) : ""}`, o.id));
  const { data: others } = await db.from("wa_messages").select("phone").eq("order_id", orderId).eq("direction", "out");
  const notified = new Set((others ?? []).map((m) => m.phone));
  const { data: riders } = await db.from("riders").select("phone").eq("active", true);
  for (const r of riders ?? []) {
    if (r.phone !== rider?.phone && notified.has(digits(r.phone))) sent.push(await send(r.phone, `Gracias 🙌 el pedido ${o.code} ya fue asignado.`, o.id));
  }
  return { taken: false, sent };
}

const first = (n?: string) => String(n ?? "").trim().split(/\s+/)[0] ?? "";

// ───────── Webhook de WhatsApp ─────────
async function verifyMeta(req: Request, raw: string) {
  const secret = env("WA_APP_SECRET");
  if (!secret) return false;
  const sig = req.headers.get("x-hub-signature-256") ?? "";
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const mac = new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(raw)));
  const hex = "sha256=" + [...mac].map((b) => b.toString(16).padStart(2, "0")).join("");
  return safeEq(hex, sig);
}
function safeEq(a: string, b: string) {
  if (a.length !== b.length) return false;
  let x = 0;
  for (let i = 0; i < a.length; i++) x |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return x === 0;
}

async function onIncoming(from: string, text: string) {
  const phone = digits(from);
  const { data: rider } = await db.from("riders").select("*").eq("phone", phone).eq("active", true).maybeSingle();
  if (rider) {
    // Pedido abierto más reciente al que se le mandó la ubicación a esta moto
    const since = new Date(Date.now() - 3 * 3600e3).toISOString();
    const { data: msgs } = await db.from("wa_messages").select("order_id, orders!inner(status)")
      .eq("phone", phone).eq("direction", "out").gte("created_at", since)
      .in("orders.status", ["cotizando_envio"]).order("created_at", { ascending: false }).limit(1);
    const orderId = msgs?.[0]?.order_id ?? null;
    await db.from("wa_messages").insert({ order_id: orderId, direction: "in", phone, body: text });
    const m = text.replace(/bs\.?/gi, "").match(/(\d+(?:[.,]\d{1,2})?)/);
    if (orderId && m) {
      const amount = Number(m[1].replace(",", "."));
      if (amount > 0 && amount < 1000) {
        await db.from("rider_quotes").upsert({ order_id: orderId, rider_id: rider.id, amount }, { onConflict: "order_id,rider_id" });
        const r = await choose(orderId, rider.id, amount);
        if (r.taken) await send(phone, "Gracias 🙌 ese pedido ya fue asignado.", orderId);
      }
    }
    return;
  }
  // Mensaje de un cliente: queda en el historial de su último pedido
  const { data: o } = await db.from("orders").select("id").eq("phone", phone).order("created_at", { ascending: false }).limit(1).maybeSingle();
  await db.from("wa_messages").insert({ order_id: o?.id ?? null, direction: "in", phone, body: text });
}

// ───────── Aviso de pago del banco ─────────
// Formato genérico: { reference | code | glosa, amount, transaction_id }.
// Cada banco (BCP, BNB, Ganadero) manda su propio formato: se adapta en readBank().
function readBank(b: any) {
  const ref = String(b.reference ?? b.code ?? b.glosa ?? b.description ?? "");
  const code = (ref.toUpperCase().match(/\b[0-9A-F]{6}\b/) ?? [""])[0];
  return { code, amount: Number(b.amount ?? b.monto ?? 0), tx: String(b.transaction_id ?? b.id ?? ref) };
}

// Inscripción pagada: avisa al cliente con su enlace de acceso
async function enrollPaid(id: string, ref: string) {
  const { data: e } = await db.from("enrollments").update({ status: "pagado", paid_at: new Date().toISOString(), payment_ref: ref })
    .eq("id", id).eq("status", "esperando_pago").select("*").maybeSingle();
  if (!e) return { already: true, sent: [] as Sent[] };
  const link = `${SITE}/acceso.html?t=${e.token}`;
  const body = e.item_type === "recipe"
    ? `Hola ${first(e.name)}, recibimos tu pago ✅ Ya puedes ver la receta completa de ${e.title} aquí:\n${link}`
    : `Hola ${first(e.name)}, recibimos tu pago ✅ Tu inscripción a ${e.title} está confirmada. Todo lo que necesitas está aquí:\n${link}`;
  return { already: false, sent: [await send(e.phone, body, null)] };
}

async function onBank(b: any) {
  const { code, amount, tx } = readBank(b);
  if (!code) return { ok: false, error: "sin código de pedido" };
  const { data: o } = await db.from("orders").select("*").eq("code", code).maybeSingle();
  if (!o) {
    const { data: e } = await db.from("enrollments").select("*").eq("code", code).maybeSingle();
    if (!e) return { ok: false, error: "código no encontrado" };
    if (e.status !== "esperando_pago") return { ok: true, ignored: true };
    if (amount + 0.001 < Number(e.amount)) return { ok: false, error: "monto menor al de la inscripción" };
    await enrollPaid(e.id, tx);
    return { ok: true, paid: "inscripcion" };
  }
  if (o.status === "esperando_pago") {
    if (amount + 0.001 < Number(o.subtotal)) return { ok: false, error: "monto menor al pedido" };
    await markPaid(o.id, tx);
    return { ok: true, paid: "pedido" };
  }
  if (o.status === "envio_cotizado" && !o.delivery_paid && amount + 0.001 >= Number(o.delivery_cost ?? 0)) {
    await db.from("orders").update({ delivery_paid: true }).eq("id", o.id);
    await send(o.phone, `Recibimos el pago del delivery del pedido ${o.code} ✅ Ya sale para tu casa.`, o.id);
    return { ok: true, paid: "delivery" };
  }
  return { ok: true, ignored: true };
}

// ───────── Acciones del panel ─────────
async function isAdmin(req: Request) {
  const jwt = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (!jwt) return false;
  const { data } = await db.auth.getUser(jwt);
  const email = data.user?.email?.toLowerCase();
  if (!email) return false;
  const { data: a } = await db.from("admins").select("email").ilike("email", email).maybeSingle();
  return !!a;
}

async function adminAction(b: any) {
  const { data: o } = b.order_id ? await db.from("orders").select("*").eq("id", b.order_id).maybeSingle() : { data: null };
  switch (b.action) {
    case "confirmar_pago": {
      if (!o) return { error: "pedido no encontrado" };
      return await markPaid(o.id, String(b.ref ?? "manual"));
    }
    case "despachar": {
      if (!o) return { error: "pedido no encontrado" };
      return { sent: await dispatch(o, await settings()) };
    }
    case "elegir_moto": {
      if (!o) return { error: "pedido no encontrado" };
      return await choose(o.id, String(b.rider_id), Number(b.amount));
    }
    case "pago_delivery": {
      if (!o) return { error: "pedido no encontrado" };
      await db.from("orders").update({ delivery_paid: true }).eq("id", o.id);
      return { sent: [await send(o.phone, `Recibimos el pago del delivery del pedido ${o.code} ✅ Ya sale para tu casa.`, o.id)] };
    }
    case "ping": return { ok: true };
    case "confirmar_inscripcion": {
      if (!b.enrollment_id) return { error: "inscripción no encontrada" };
      return await enrollPaid(String(b.enrollment_id), String(b.ref ?? "manual"));
    }
    case "estado": {
      if (!o) return { error: "pedido no encontrado" };
      const msgs: Record<string, string> = {
        listo: `Tu pedido ${o.code} está listo para que lo recojas 🤍`,
        en_camino: `Tu pedido ${o.code} ya va en camino 🛵`,
        entregado: `¡Gracias por elegir Chez Michelle! Que lo disfrutes 🤍`,
        retirado: `¡Gracias por elegir Chez Michelle! Que lo disfrutes 🤍`,
        cancelado: `Tu pedido ${o.code} fue cancelado. Escríbenos si tienes alguna duda.`,
      };
      if (!(b.status in msgs)) return { error: "estado inválido" };
      await db.from("orders").update({ status: b.status }).eq("id", o.id);
      return { sent: [await send(o.phone, msgs[b.status], o.id)] };
    }
    case "mensaje": {
      return { sent: [await send(String(b.phone), String(b.body).slice(0, 1500), o?.id ?? null)] };
    }
  }
  return { error: "acción desconocida" };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  const url = new URL(req.url);
  const route = url.searchParams.get("r");
  try {
    if (route === "wa") {
      if (req.method === "GET") {
        const ok = url.searchParams.get("hub.mode") === "subscribe" && env("WA_VERIFY_TOKEN") &&
          url.searchParams.get("hub.verify_token") === env("WA_VERIFY_TOKEN");
        return new Response(ok ? url.searchParams.get("hub.challenge") ?? "" : "forbidden", { status: ok ? 200 : 403 });
      }
      const raw = await req.text();
      if (!(await verifyMeta(req, raw))) return new Response("firma inválida", { status: 401 });
      const body = JSON.parse(raw);
      for (const e of body.entry ?? []) for (const c of e.changes ?? []) for (const m of c.value?.messages ?? []) {
        const text = m.text?.body ?? m.button?.text ?? m.interactive?.button_reply?.title ?? "";
        if (text) await onIncoming(m.from, text);
      }
      return new Response("ok");
    }
    if (route === "banco") {
      if (!env("BANK_WEBHOOK_KEY") || !safeEq(url.searchParams.get("key") ?? "", env("BANK_WEBHOOK_KEY"))) return json({ error: "no autorizado" }, 401);
      return json(await onBank(await req.json()));
    }
    if (req.method === "POST") {
      if (!(await isAdmin(req))) return json({ error: "no autorizado" }, 401);
      const r = await adminAction(await req.json());
      return json({ ...r, auto: !!(env("WA_TOKEN") && env("WA_PHONE_ID")) });
    }
    return json({ ok: true, auto: !!(env("WA_TOKEN") && env("WA_PHONE_ID")) });
  } catch (e) {
    console.error(e);
    return json({ error: String((e as Error).message ?? e) }, 500);
  }
});
