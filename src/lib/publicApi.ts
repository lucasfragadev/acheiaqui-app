// Public reads through the Cloudflare cache (functions/api/publico/[[rota]].js).
// Returns undefined when the route does not answer properly (failure, or does not exist,
// as in `npm run dev` and `vite preview`); then the caller queries Supabase directly.

const TEMPO_LIMITE_MS = 8000;

export async function readPublic<T>(rota: string): Promise<T | undefined> {
  if (!import.meta.env.PROD) return undefined;

  try {
    const res = await fetch(`/api/publico/${rota}`, {
      signal: AbortSignal.timeout(TEMPO_LIMITE_MS),
    });
    const ehJson = res.headers.get("content-type")?.includes("application/json");
    if (!res.ok || !ehJson) return undefined;
    return (await res.json()) as T;
  } catch {
    return undefined;
  }
}
