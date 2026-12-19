// dynamic meta tags for businesses

// The same escaping as the menu preview (functions/cardapio/[slug].js)
function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export async function onRequest(context) {
  try {
    const { slug } = context.params;

    const SUPABASE_URL = context.env.SUPABASE_URL;
    const SUPABASE_KEY = context.env.SUPABASE_ANON_KEY;

    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/comercios?slug=eq.${encodeURIComponent(slug)}&ativo=eq.true&select=nome,descricao,categoria,endereco,imagem_url,cidade:cidades(nome)&limit=1`,
      {
        headers: {
          apikey: SUPABASE_KEY,
          Authorization: `Bearer ${SUPABASE_KEY}`,
        },
      },
    );

    const data = await res.json();
    const comercio = data?.[0];

    if (!comercio) {
      return context.next();
    }

    const titulo = `${comercio.nome} — AcheiAqui`;
    const descricao = comercio.descricao
      ? comercio.descricao.slice(0, 160)
      : comercio.cidade?.nome
        ? `${comercio.categoria} em ${comercio.cidade.nome}. Encontre no AcheiAqui.`
        : `${comercio.categoria}. Encontre no AcheiAqui.`;
    const imagem =
      comercio.imagem_url || "https://acheiaqui.app.br/logos/og-image.png?v=2";
    const url = `https://acheiaqui.app.br/comercio/${slug}`;

    const indexResponse = await context.next();
    const indexHtml = await indexResponse.text();

    const htmlFinal = indexHtml
      .replace(/<title>.*?<\/title>/s, `<title>${escapeHtml(titulo)}</title>`)
      .replace(/<meta property="og:title".*?\/>/gs, "")
      .replace(/<meta property="og:description".*?\/>/gs, "")
      .replace(/<meta property="og:image".*?\/>/gs, "")
      .replace(/<meta property="og:url".*?\/>/gs, "")
      .replace(/<meta property="og:type".*?\/>/gs, "")
      .replace(/<meta name="twitter:.*?\/>/gs, "")
      .replace(/<meta name="description".*?\/>/gs, "")
      .replace(
        "</head>",
        `<meta property="og:type" content="website" />
  <meta property="og:url" content="${escapeHtml(url)}" />
  <meta property="og:title" content="${escapeHtml(titulo)}" />
  <meta property="og:description" content="${escapeHtml(descricao)}" />
  <meta property="og:image" content="${escapeHtml(imagem)}" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:url" content="${escapeHtml(url)}" />
  <meta name="twitter:title" content="${escapeHtml(titulo)}" />
  <meta name="twitter:description" content="${escapeHtml(descricao)}" />
  <meta name="twitter:image" content="${escapeHtml(imagem)}" />
  <meta name="description" content="${escapeHtml(descricao)}" />
</head>`,
      );

    return new Response(htmlFinal, {
      headers: { "content-type": "text/html;charset=UTF-8" },
    });
  } catch (e) {
    return context.next();
  }
}
