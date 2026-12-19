import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { readPublic } from "./publicApi";

// The Cloudflare function lives in functions/ (JavaScript, outside the tsconfig)
const caminhoDaFuncao = new URL("../../functions/api/publico/[[rota]].js", import.meta.url).href;
type Contexto = {
  request: Request;
  env: Record<string, string>;
  params: { rota?: string[] };
  waitUntil: (p: Promise<unknown>) => void;
};
let onRequest: (c: Contexto) => Promise<Response>;

const CIDADE = "945e9bd6-06ea-4591-9ddb-b43f2c7191ea";
const env = { SUPABASE_URL: "https://banco.test", SUPABASE_ANON_KEY: "chave-publica" };

/** What the fake "Supabase" answers, per table (or "rpc/<function>") */
let tabelas: Record<string, unknown[]>;
let chamadasAoBanco: string[];
let guardados: Map<string, Response>;
let pendentes: Promise<unknown>[];

function chamar(rota: string, metodo = "GET") {
  const request = new Request(`https://acheiaqui.app.br/api/publico/${rota}?x=1`, { method: metodo });
  return onRequest({
    request,
    env,
    params: { rota: rota.split("/").filter(Boolean) },
    waitUntil: (p) => pendentes.push(p),
  });
}

beforeEach(async () => {
  onRequest = (await import(/* @vite-ignore */ caminhoDaFuncao)).onRequest;
  tabelas = {};
  chamadasAoBanco = [];
  guardados = new Map();
  pendentes = [];
  vi.stubGlobal("caches", {
    default: {
      match: async (req: Request) => guardados.get(req.url)?.clone(),
      put: async (req: Request, res: Response) => void guardados.set(req.url, res),
    },
  });
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init: RequestInit) => {
      const caminho = url.replace(`${env.SUPABASE_URL}/rest/v1/`, "");
      chamadasAoBanco.push(caminho);
      expect((init.headers as Record<string, string>).apikey).toBe("chave-publica");
      const tabela = caminho.split("?")[0];
      if (tabelas[tabela] === undefined) return new Response("erro", { status: 500 });
      return Response.json(tabelas[tabela]);
    }),
  );
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("functions/api/publico", () => {
  it("só responde rotas conhecidas, com parâmetro válido e por GET", async () => {
    expect((await chamar("usuarios")).status).toBe(404);
    expect((await chamar("comercios/nao-e-uuid")).status).toBe(404);
    expect((await chamar("comercio/Slug Com Espaço")).status).toBe(404);
    expect((await chamar("cidades/extra")).status).toBe(404);
    expect((await chamar("cidades", "POST")).status).toBe(405);
    expect((await chamar("constructor")).status).toBe(404);
    expect(chamadasAoBanco).toEqual([]);
  });

  it("guarda a resposta: a segunda visita não vai ao banco", async () => {
    tabelas.comercios = [{ id: "c1", nome: "Loja" }];
    const primeira = await chamar(`comercios/${CIDADE}`);
    await Promise.all(pendentes);
    const segunda = await chamar(`comercios/${CIDADE}`);

    expect(primeira.headers.get("x-cache")).toBe("MISS");
    expect(segunda.headers.get("x-cache")).toBe("HIT");
    expect(await segunda.json()).toEqual([{ id: "c1", nome: "Loja" }]);
    expect(chamadasAoBanco).toEqual([`comercios?select=*&ativo=eq.true&cidade_id=eq.${CIDADE}&order=nome`]);
    // The browser does not cache it (React Query handles that); Cloudflare does
    expect(segunda.headers.get("cache-control")).toBe("no-cache");
    // The copy is kept for 1 day (to serve if the database fails), fresh for 60 s
    const copia = guardados.get(`https://acheiaqui.app.br/api/publico/comercios/${CIDADE}`);
    expect(copia?.headers.get("cache-control")).toBe("public, max-age=86400");
    expect(Number(copia?.headers.get("x-fresca-ate")) - Date.now()).toBeGreaterThan(55_000);
  });

  it("erro do banco não vai para o cache", async () => {
    const res = await chamar("cidades");
    expect(res.status).toBe(502);
    expect(guardados.size).toBe(0);
  });

  it("modal e comércio devolvem null quando não há", async () => {
    tabelas.modais_publicitarios = [];
    tabelas.comercios = [];
    expect(await (await chamar(`modal/${CIDADE}`)).json()).toBeNull();
    expect(await (await chamar("comercio/loja-que-nao-existe")).json()).toBeNull();
  });

  it("cardápio: uma chamada a get_public_menu", async () => {
    const menu = { business: { id: "loja1", slug: "pastel" }, items: [{ id: "item1" }] };
    tabelas["rpc/get_public_menu"] = menu as unknown as unknown[];

    const res = await chamar("cardapio/pastel");

    expect(await res.json()).toEqual(menu);
    expect(chamadasAoBanco).toEqual(["rpc/get_public_menu"]);
    const init = vi.mocked(fetch).mock.calls[0][1];
    expect(init?.method).toBe("POST");
    expect(JSON.parse(String(init?.body))).toEqual({ slug_param: "pastel" });
  });

  it("cardápio de loja inexistente ou sem cardápio é null, e fica no cache", async () => {
    tabelas["rpc/get_public_menu"] = null as unknown as unknown[];
    expect(await (await chamar("cardapio/pastel")).json()).toBeNull();
    expect((await chamar("cardapio/pastel")).headers.get("x-cache")).toBe("HIT");
    expect(chamadasAoBanco).toHaveLength(1);
  });

  describe("cópia vencida", () => {
    beforeEach(() => {
      vi.useFakeTimers();
      vi.setSystemTime(new Date("2026-11-09T12:00:00Z"));
      vi.spyOn(console, "error").mockImplementation(() => {});
    });
    const versao = (n: number) => ({ business: { slug: "pastel", versao: n } });
    const pedir = async () => {
      const res = await chamar("cardapio/pastel");
      return { cache: res.headers.get("x-cache"), corpo: await res.json() };
    };

    it("responde a cópia na hora e atualiza uma vez só em segundo plano", async () => {
      tabelas["rpc/get_public_menu"] = versao(1) as unknown as unknown[];
      await pedir();
      vi.advanceTimersByTime(59_000);
      expect((await pedir()).cache).toBe("HIT");

      vi.advanceTimersByTime(2_000);
      tabelas["rpc/get_public_menu"] = versao(2) as unknown as unknown[];
      expect(await pedir()).toEqual({ cache: "STALE", corpo: versao(1) });
      expect((await pedir()).cache).toBe("HIT"); // whoever arrives together does not trigger another refresh
      await Promise.all(pendentes);

      expect(await pedir()).toEqual({ cache: "HIT", corpo: versao(2) });
      expect(chamadasAoBanco).toHaveLength(2);
    });

    it("com o banco fora, segue servindo a cópia e só tenta de novo 10 s depois", async () => {
      tabelas["rpc/get_public_menu"] = versao(1) as unknown as unknown[];
      await pedir();
      vi.advanceTimersByTime(61_000);
      delete tabelas["rpc/get_public_menu"]; // the database starts answering 500

      expect(await pedir()).toEqual({ cache: "STALE", corpo: versao(1) });
      await Promise.all(pendentes);
      vi.advanceTimersByTime(5_000);
      expect(await pedir()).toEqual({ cache: "HIT", corpo: versao(1) });
      expect(chamadasAoBanco).toHaveLength(2);

      vi.advanceTimersByTime(6_000);
      expect(await pedir()).toEqual({ cache: "STALE", corpo: versao(1) });
      await Promise.all(pendentes);
      expect(chamadasAoBanco).toHaveLength(3);
    });
  });
});

describe("readPublic", () => {
  it("fora do build de produção não usa a rota", async () => {
    vi.stubEnv("PROD", false);
    expect(await readPublic("cidades")).toBeUndefined();
  });

  it("devolve o JSON da rota, inclusive null", async () => {
    vi.stubEnv("PROD", true);
    vi.stubGlobal("fetch", vi.fn(async () => Response.json(null)));
    expect(await readPublic("modal/x")).toBeNull();
  });

  it("falha ou resposta que não é JSON devolve undefined, para o serviço ir ao Supabase", async () => {
    vi.stubEnv("PROD", true);
    vi.stubGlobal("fetch", vi.fn(async () => new Response("<html>", { headers: { "content-type": "text/html" } })));
    expect(await readPublic("cidades")).toBeUndefined();
    vi.stubGlobal("fetch", vi.fn(async () => Response.json({ erro: "x" }, { status: 502 })));
    expect(await readPublic("cidades")).toBeUndefined();
    vi.stubGlobal("fetch", vi.fn(async () => Promise.reject(new TypeError("offline"))));
    expect(await readPublic("cidades")).toBeUndefined();
  });
});
