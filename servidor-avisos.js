// Servidor de avisos de TADC Assistant (Cloudflare Workers)
// Necesita: un KV enlazado con el nombre AVISOS y un Cron Trigger: 1 0 * * *
const enc = new TextEncoder();
const b64 = (b) => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "Content-Type", "Access-Control-Allow-Methods": "GET,POST,OPTIONS" };
const PERMITIDOS = /(^|\.)(fcm\.googleapis\.com|push\.services\.mozilla\.com|push\.apple\.com|notify\.windows\.com)$/;
const EC = { name: "ECDSA", namedCurve: "P-256" };

// La primera vez crea las claves y las guarda; no tienes que copiarlas
async function claves(env) {
  let k = await env.AVISOS.get("vapid", "json");
  if (!k) {
    const par = await crypto.subtle.generateKey(EC, true, ["sign", "verify"]);
    k = { privada: await crypto.subtle.exportKey("jwk", par.privateKey), publica: b64(await crypto.subtle.exportKey("raw", par.publicKey)) };
    await env.AVISOS.put("vapid", JSON.stringify(k));
  }
  return k;
}

async function empujar(env, endpoint) {
  const k = await claves(env);
  const datos = b64(enc.encode(JSON.stringify({ typ: "JWT", alg: "ES256" }))) + "." +
    b64(enc.encode(JSON.stringify({ aud: new URL(endpoint).origin, exp: Math.floor(Date.now() / 1000) + 43200, sub: "https://workers.dev" })));
  const llave = await crypto.subtle.importKey("jwk", k.privada, EC, false, ["sign"]);
  const firma = await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, llave, enc.encode(datos));
  return fetch(endpoint, { method: "POST", headers: { Authorization: `vapid t=${datos}.${b64(firma)}, k=${k.publica}`, TTL: "86400", Urgency: "high" } });
}

const valido = (e) => { try { const u = new URL(e); return u.protocol === "https:" && PERMITIDOS.test(u.hostname); } catch { return false; } };

export default {
  async fetch(req, env) {
    const ruta = new URL(req.url).pathname;
    const responder = (texto, status = 200) => new Response(texto, { status, headers: CORS });
    if (req.method === "OPTIONS") return responder(null, 204);
    if (!env.AVISOS) return responder("Falta enlazar el KV con el nombre AVISOS", 500);
    if (req.method === "GET" && ruta === "/clave") return responder((await claves(env)).publica);
    if (req.method === "POST" && (ruta === "/avisar" || ruta === "/probar")) {
      const { endpoint } = await req.json().catch(() => ({}));
      if (!valido(endpoint)) return responder("Suscripción no válida", 400);
      if (ruta === "/probar") { const r = await empujar(env, endpoint); return responder(r.ok ? "ok" : "El servicio de notificaciones respondió " + r.status, r.ok ? 200 : 502); }
      const id = b64(await crypto.subtle.digest("SHA-256", enc.encode(endpoint)));
      await env.AVISOS.put("sub:" + id, endpoint, { expirationTtl: 172800 });
      return responder("ok");
    }
    return responder("Servidor de avisos activo");
  },

  // Se ejecuta a las 00:01 UTC (19:01 en Ecuador), cuando ya se renovó el límite
  async scheduled(evento, env) {
    const { keys } = await env.AVISOS.list({ prefix: "sub:" });
    for (const { name } of keys) {
      const endpoint = await env.AVISOS.get(name);
      if (!endpoint) continue;
      const r = await empujar(env, endpoint);
      if (r.ok || r.status === 404 || r.status === 410) await env.AVISOS.delete(name);
    }
  },
};
