// Public reads served through the Cloudflare cache.
//
// Stress test on 2026-11-09: with 100 people, every visitor fetched from
// Supabase the same business list, the same banners and the same menu,
// and the Free plan machine ran out of memory. These reads are the same for
// everyone, so the response stays in the Cloudflare cache for a few
// seconds and Supabase serves ~1 request per minute per route, not 1 per person.
//
// It is a closed list of queries (it does not forward arbitrary paths to
// Supabase). The site (src/lib/publicApi.ts) goes back to querying Supabase directly
// if this route fails.
//
// Test step 19: when the copy expired, everyone arriving together went to
// Supabase at the same time, and if it failed the route returned 502 and the site went straight
// to Supabase, doubling the load right at the worst moment. Now the copy is kept
// for up to 1 day: once expired, it is served immediately (x-cache: STALE) while ONE
// refresh runs in the background; if Supabase fails, the old copy
// stays valid and the next attempt only goes out 10 s later.
//
//   GET /api/publico/cidades
//   GET /api/publico/comercios/<cidade_id>
//   GET /api/publico/banners/<cidade_id>
//   GET /api/publico/modal/<cidade_id>
//   GET /api/publico/comercio/<slug>
//   GET /api/publico/cardapio/<slug>

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SLUG = /^[a-z0-9-]{1,120}$/;

/** The same queries as src/services (getCidades, getComerciosAtivos...) */
const ROTAS = {
  cidades: {
    segundos: 300,
    consultar: (db) => db("cidades?select=*&order=nome"),
  },
  comercios: {
    segundos: 60,
    parametro: UUID,
    consultar: (db, cidade) =>
      db(`comercios?select=*&ativo=eq.true&cidade_id=eq.${cidade}&order=nome`),
  },
  banners: {
    segundos: 60,
    parametro: UUID,
    consultar: (db, cidade) =>
      db(`banners?select=*&ativo=eq.true&cidade_id=eq.${cidade}&order=ordem.asc`),
  },
  modal: {
    segundos: 60,
    parametro: UUID,
    consultar: async (db, cidade) => {
      const agora = new Date().toISOString();
      const linhas = await db(
        `modais_publicitarios?select=*&ativo=eq.true&cidade_id=eq.${cidade}` +
          `&or=(data_fim.is.null,data_fim.gte.${agora})&order=prioridade.desc&limit=1`,
      );
      return linhas[0] ?? null;
    },
  },
  comercio: {
    segundos: 30,
    parametro: SLUG,
    consultar: async (db, slug) => {
      const linhas = await db(`comercios?select=*&slug=eq.${slug}&ativo=eq.true`);
      return linhas[0] ?? null;
    },
  },
  cardapio: {
    segundos: 60,
    parametro: SLUG,
    // The whole menu in one query (supabase/migrations/20261109020000_cardapio_numa_consulta.sql)
    consultar: (db, slug) => db.rpc("get_public_menu", { slug_param: slug }),
  },
};

/** How long the copy is kept to be served if Supabase fails */
const GUARDAR_POR = 24 * 60 * 60;
/** Interval between attempts to refresh an expired copy */
const ESPERA_ENTRE_ATUALIZACOES = 10_000;

function json(corpo, status, extras = {}) {
  return new Response(JSON.stringify(corpo), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", ...extras },
  });
}

export async function onRequest(context) {
  const { request, env, params } = context;
  if (request.method !== "GET") return json({ erro: "método não permitido" }, 405);

  const [nome, valor, ...resto] = params.rota ?? [];
  const rota = Object.hasOwn(ROTAS, nome) ? ROTAS[nome] : null;
  const parametroOk = rota && (rota.parametro ? rota.parametro.test(valor ?? "") : valor === undefined);
  if (!rota || !parametroOk || resto.length) return json({ erro: "rota desconhecida" }, 404);

  // The cache key is only the route (no query string), so nobody can bypass the cache
  const url = new URL(request.url);
  const chave = new Request(`${url.origin}/api/publico/${nome}${valor ? `/${valor}` : ""}`);
  const cache = caches.default;

  const consultar = async (caminho, init = {}) => {
    const res = await fetch(`${env.SUPABASE_URL}/rest/v1/${caminho}`, {
      ...init,
      headers: {
        apikey: env.SUPABASE_ANON_KEY,
        Authorization: `Bearer ${env.SUPABASE_ANON_KEY}`,
        ...init.headers,
      },
    });
    if (!res.ok) throw new Error(`Supabase respondeu ${res.status} em ${caminho.split("?")[0]}`);
    return res.json();
  };
  const db = (caminho) => consultar(caminho);
  db.rpc = (funcao, argumentos) =>
    consultar(`rpc/${funcao}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(argumentos),
    });

  /** Queries Supabase and stores the response with its expiry time */
  const atualizar = async () => {
    const dados = await rota.consultar(db, valor);
    const resposta = guardavel(dados, rota.segundos * 1000);
    await cache.put(chave, resposta.clone());
    return resposta;
  };

  const guardada = await cache.match(chave);
  if (guardada) {
    if (Date.now() < Number(guardada.headers.get("x-fresca-ate"))) return comoResposta(guardada, "HIT");

    // Expired: holds the slot for 10 s (whoever arrives together gets a HIT) and refreshes in the background
    const segurando = new Response(guardada.clone().body, guardada);
    segurando.headers.set("x-fresca-ate", String(Date.now() + ESPERA_ENTRE_ATUALIZACOES));
    context.waitUntil(
      cache
        .put(chave, segurando)
        .then(atualizar)
        .catch((erro) => console.error("api/publico (atualização):", erro)),
    );
    return comoResposta(guardada, "STALE");
  }

  try {
    return comoResposta(await atualizar(), "MISS");
  } catch (erro) {
    // No stored copy and no Supabase: the error does not go to the cache; the site tries Supabase directly
    console.error("api/publico:", erro);
    return json({ erro: "falha ao consultar" }, 502, { "cache-control": "no-store" });
  }
}

/** Response for the Cloudflare cache: stored for 1 day, fresh only for the route's lifetime */
function guardavel(dados, frescaPorMs) {
  return json(dados, 200, {
    "cache-control": `public, max-age=${GUARDAR_POR}`,
    "x-fresca-ate": String(Date.now() + frescaPorMs),
  });
}

/** The browser does not cache it: React Query already has its own cache and must be able to reload */
function comoResposta(resposta, situacao) {
  const saida = new Response(resposta.body, resposta);
  saida.headers.set("cache-control", "no-cache");
  saida.headers.set("x-cache", situacao);
  return saida;
}
