import { useState } from "react";
import {
  ArrowLeft,
  BadgeCheck,
  Check,
  ChevronDown,
  Crown,
  Image,
  Instagram,
  Megaphone,
  MessageCircle,
  Palette,
  ShoppingBag,
  Store,
  UtensilsCrossed,
  X,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useMemo } from "react";
import { buildCityWhatsappUrl, cityConfig } from "../config/city";
import { useCidadeExigida } from "../contexts/CidadeContext";
import { useComerciosAtivos } from "../hooks/useComercios";

const wa = (msg: string) => buildCityWhatsappUrl(msg);

// The messages mention the city chosen by the visitor
const criarWaMsgs = (cidade: string) => ({
  presenca: `Olá! Vi o ${cityConfig.appName} e quero cadastrar meu negócio gratuitamente. Como faço?`,
  destaque: `Olá! Vi o ${cityConfig.appName} e tenho interesse no plano Destaque — quero aparecer antes dos concorrentes. Pode me passar mais detalhes?`,
  exclusivo: `Olá! Vi o ${cityConfig.appName} e quero ser exclusivo na minha categoria em ${cidade}. Ainda tem vaga disponível?`,
  cardapio: `Olá! Vi o ${cityConfig.appName} e quero saber mais sobre o Cardápio Digital para o meu delivery. Como funciona?`,
  bannerHome: `Olá! Tenho interesse em colocar um banner no carrossel da home do ${cityConfig.appName}. Quais são as condições?`,
  modal: `Olá! Quero fazer uma campanha com modal promocional no ${cityConfig.appName}. Como funciona e quais datas estão disponíveis?`,
  instagram: `Olá! Tenho interesse em divulgação no Instagram do ${cityConfig.appName}. Como funciona?`,
  arte: `Olá! Preciso de ajuda para criar o material de divulgação do meu negócio no ${cityConfig.appName}. Pode me ajudar?`,
  ctaFinal: `Olá! Vi o ${cityConfig.appName} e quero anunciar meu negócio em ${cidade}. Quais planos estão disponíveis?`,
});


const plans = [
  {
    name: "Presença",
    tagline: "Existe no mapa. Pode ser encontrado.",
    description:
      "Para quem quer estar no AcheiAqui sem custo. O cliente busca, você aparece — mas sem vantagem sobre ninguém.",
    price: "Grátis",
    period: "para aparecer na cidade",
    icon: Store,
    cta: "Quero saber mais",
    waKey: "presenca" as const,
    featured: false,
    features: [
      { text: `Perfil no ${cityConfig.appName}`, enabled: true },
      { text: "Foto, endereço, WhatsApp e Instagram", enabled: true },
      { text: "Aparece na busca e nas categorias", enabled: true },
      { text: "Avaliações de clientes", enabled: true },
      {
        text: "Sem prioridade — concorrentes pagos aparecem antes",
        enabled: false,
        warning: true,
      },
      { text: "Sem selo de destaque", enabled: false, warning: true },
    ],
  },
  {
    name: "Destaque",
    tagline: "Aparece primeiro. Antes do concorrente.",
    description:
      "Para quem quer visibilidade real. Seu negócio sobe na listagem, ganha selo e é visto antes de qualquer gratuito — mesmo que o cliente não busque pelo seu nome.",
    price: "Período de lançamento",
    period: "condições especiais para os primeiros",
    icon: BadgeCheck,
    cta: "Quero saber mais",
    waKey: "destaque" as const,
    featured: true,
    features: [
      { text: "Tudo da Presença", enabled: true },
      { text: "Aparece acima de todos os perfis gratuitos", enabled: true },
      { text: "Selo de Destaque visível na listagem", enabled: true },
      { text: "Mais exposição na home e nas categorias", enabled: true },
      {
        text: "Sem exclusividade — outros Destaques competem com você",
        enabled: false,
        warning: true,
      },
    ],
  },
  {
    name: "Exclusivo",
    tagline: "Nenhum concorrente direto na sua frente. Nunca.",
    description:
      "Para quem quer dominar a categoria. Enquanto você mantiver o plano, nenhum outro negócio do mesmo segmento pode ocupar essa posição.",
    price: "Período de lançamento",
    period: "1 vaga por categoria",
    icon: Crown,
    cta: "Quero ser exclusivo",
    waKey: "exclusivo" as const,
    featured: false,
    features: [
      { text: "Tudo do Destaque", enabled: true },
      { text: "1º lugar fixo na sua categoria", enabled: true },
      {
        text: "Exclusividade: concorrentes não podem te superar",
        enabled: true,
      },
      { text: "Banner no carrossel da home incluso", enabled: true },
      { text: "Apoio na criação da campanha", enabled: true },
    ],
  },
];

const addOns = [
  {
    title: "Banner na Home",
    price: "campanha mensal",
    description:
      "Imagem no carrossel principal do app, ideal para marcas, lançamentos e campanhas com mais exposição.",
    icon: Image,
    waKey: "bannerHome" as const,
  },
  {
    title: "Modal Promocional",
    price: "semana ou fim de semana",
    description:
      "Promoção em destaque ao abrir o app. Bom para oferta relâmpago, evento, inauguração ou campanha sazonal.",
    icon: Megaphone,
    waKey: "modal" as const,
  },
  {
    title: `Instagram ${cityConfig.appName}`,
    price: "divulgação local",
    description:
      "Divulgação no Instagram do app para reforçar a campanha e levar o público da cidade para seu negócio.",
    icon: Instagram,
    waKey: "instagram" as const,
  },
  {
    title: "Criação de Arte",
    price: "sob demanda",
    description:
      "Apoio para criar banner, modal ou peça de divulgação quando o comerciante ainda não tem material pronto.",
    icon: Palette,
    waKey: "arte" as const,
  },
];

const deliveryTypes = [
  "Restaurantes",
  "Lanchonetes",
  "Pizzarias",
  "Açaí",
  "Marmitaria",
  "Delivery em geral",
];

const criarFaqs = (cidade: string) => [
  {
    question: "Como funciona o Destaque na listagem?",
    answer:
      "O negócio ganha selo de destaque e prioridade sobre os gratuitos. A ordenação considera se o comércio está aberto, avaliações e a categoria pesquisada. Mesmo sem busca, o cliente vê você primeiro.",
  },
  {
    question: "O que significa exclusividade por categoria?",
    answer:
      "No plano Exclusivo, apenas um negócio da categoria pode ocupar esse espaço enquanto mantiver o plano. É indicado para quem quer proteger a posição contra concorrentes diretos.",
  },
  {
    question: "Como funciona o banner na home?",
    answer:
      "Você envia a imagem do banner (1200×600px para mobile, 1920×430px para desktop) e ele aparece no carrossel da página inicial para todos os usuários de " +
      cidade +
      ".",
  },
  {
    question: "Como funciona o modal promocional?",
    answer:
      "É uma campanha avulsa por semana ou final de semana. O modal aparece em destaque ao abrir o app e pode levar o cliente para WhatsApp, oferta, perfil ou outro link definido.",
  },
  {
    question: "O cardápio digital está incluso nos planos?",
    answer:
      "O cardápio digital é um adicional separado, disponível para negócios que trabalham com delivery. Converse pelo WhatsApp para ativar — está disponível para qualquer plano.",
  },
];

const businessTypes = [
  "Comércio local",
  "Serviços",
  "Saúde e bem-estar",
  "Casa e construção",
  "Eventos e lazer",
  "Moda e beleza",
];

export default function AnunciePage() {
  const navigate = useNavigate();
  const { cidade } = useCidadeExigida();
  const nomeCidade = cidade?.nome ?? "sua cidade";
  const { data: comercios, isLoading: carregandoComercios } =
    useComerciosAtivos();
  const waMsgs = useMemo(() => criarWaMsgs(nomeCidade), [nomeCidade]);
  const faqs = useMemo(() => criarFaqs(nomeCidade), [nomeCidade]);
  // Numbers for the chosen city: the businesses counted on the site itself.
  // A newly opened city, with no businesses, does not show "0 Businesses".
  const totalNegocios = comercios?.length ?? 0;
  const stats = [
    ...(carregandoComercios || totalNegocios > 0
      ? [
          {
            value: carregandoComercios ? "…" : String(totalNegocios),
            label: totalNegocios === 1 ? "Negócio" : "Negócios",
          },
        ]
      : []),
    ...(cidade?.habitantes
      ? [
          {
            value: `${Math.round(cidade.habitantes / 1000)}k`,
            label: "Habitantes",
          },
        ]
      : []),
    { value: "100%", label: "Local" },
  ];
  const [openFaq, setOpenFaq] = useState<number | null>(null);

  const handleBack = () => {
    if (window.history.length > 1) {
      navigate(-1);
      return;
    }
    navigate("/");
  };

  return (
    <main className="min-h-screen overflow-hidden bg-[radial-gradient(ellipse_at_60%_20%,#01377C_0%,#011C40_70%)] px-5 py-12 text-content-primary sm:px-6 lg:px-8">
      {/* Back button */}
      <button
        type="button"
        onClick={handleBack}
        className="fixed left-4 top-4 z-30 flex h-11 w-11 items-center justify-center rounded-full border border-gold-base/25 bg-brand-shadow/80 text-gold-highlight shadow-brand backdrop-blur-md transition-colors hover:bg-brand-shadow"
        aria-label="Voltar"
      >
        <ArrowLeft className="h-5 w-5" />
      </button>

      {/* ── HERO ── */}
      <section className="relative mx-auto max-w-5xl pb-12 text-center">
        <div className="pointer-events-none absolute left-1/2 top-0 h-72 w-[min(620px,100%)] -translate-x-1/2 rounded-full bg-gold-base/10 blur-3xl" />

        <div className="relative">
          <span className="inline-flex items-center gap-2 rounded-full border border-gold-base/30 bg-gold-base/10 px-4 py-2 text-xs font-semibold uppercase tracking-[0.18em] text-gold-highlight">
            <span className="h-2 w-2 rounded-full bg-status-open" />
            Vagas abertas
          </span>

          <h1 className="mx-auto mt-6 max-w-3xl text-4xl font-extrabold leading-tight text-content-primary sm:text-5xl lg:text-6xl">
            Seu negócio na frente de{" "}
            <span className="bg-gold-gradient bg-clip-text text-transparent">
              toda {nomeCidade}
            </span>
          </h1>

          <p className="mx-auto mt-5 max-w-2xl text-base leading-8 text-content-subtitle sm:text-lg">
            Seja encontrado por quem mora em {nomeCidade} e procura onde
            comprar, contratar, pedir ou visitar.
          </p>

          <div className="mt-9 flex flex-wrap justify-center gap-7 sm:gap-12">
            {stats.map((stat) => (
              <div key={stat.label} className="min-w-20 text-center">
                <strong className="block text-3xl font-extrabold text-gold-highlight">
                  {stat.value}
                </strong>
                <span className="mt-1 block text-xs font-semibold uppercase tracking-[0.14em] text-content-muted">
                  {stat.label}
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── BUSINESS TYPES ── */}
      <section className="mx-auto max-w-5xl pb-10">
        <div className="rounded-2xl border border-gold-base/15 bg-white/[0.04] p-5">
          <p className="text-center text-sm font-semibold uppercase tracking-[0.18em] text-content-muted">
            Funciona para vários tipos de negócio
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-3">
            {businessTypes.map((type) => (
              <span
                key={type}
                className="rounded-full border border-gold-base/20 bg-brand-shadow/30 px-4 py-2 text-sm font-medium text-content-subtitle"
              >
                {type}
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* ── PLANOS ── */}
      <section className="mx-auto max-w-6xl pb-10">
        <p className="mb-7 text-center text-sm font-semibold uppercase tracking-[0.18em] text-content-muted">
          Escolha seu plano
        </p>

        <div className="grid gap-4 lg:grid-cols-3">
          {plans.map((plan) => {
            const Icon = plan.icon;
            return (
              <article
                key={plan.name}
                className={`relative flex flex-col rounded-2xl border p-6 transition-transform duration-200 hover:-translate-y-1 ${
                  plan.featured
                    ? "border-gold-base/60 bg-brand-light/35 shadow-[0_18px_60px_rgba(217,194,129,0.16)]"
                    : "border-gold-base/15 bg-white/[0.04]"
                }`}
              >
                {plan.featured && (
                  <span className="absolute right-5 top-0 rounded-b-lg bg-gold-gradient px-4 py-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-brand-shadow">
                    Mais escolhido
                  </span>
                )}

                <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-gold-gradient">
                  <Icon className="h-6 w-6 text-brand-shadow" />
                </div>

                <h2 className="text-sm font-bold uppercase tracking-[0.18em] text-content-muted">
                  {plan.name}
                </h2>

                {/* Tagline — the heart of the change */}
                <p className="mt-2 text-lg font-bold leading-snug text-content-primary">
                  "{plan.tagline}"
                </p>

                <p className="mt-2 text-sm leading-6 text-content-subtitle">
                  {plan.description}
                </p>

                <div className="my-4 h-px bg-gold-base/10" />

                <p className="text-2xl font-extrabold leading-none text-content-primary">
                  {plan.price}
                </p>
                <p className="mt-1 text-xs text-content-muted">{plan.period}</p>

                <div className="my-4 h-px bg-gold-base/10" />

                <ul className="flex-1 space-y-3">
                  {plan.features.map((feature) => (
                    <li
                      key={feature.text}
                      className={`flex items-start gap-3 text-sm leading-5 ${
                        feature.enabled
                          ? "text-content-subtitle"
                          : "warning" in feature && feature.warning
                            ? "text-status-closed/70"
                            : "text-content-primary/30"
                      }`}
                    >
                      {feature.enabled ? (
                        <Check className="mt-0.5 h-4 w-4 shrink-0 text-status-open" />
                      ) : (
                        <X
                          className={`mt-0.5 h-4 w-4 shrink-0 ${
                            "warning" in feature && feature.warning
                              ? "text-status-closed/60"
                              : "text-content-primary/20"
                          }`}
                        />
                      )}
                      <span>{feature.text}</span>
                    </li>
                  ))}
                </ul>

                <a
                  href={wa(waMsgs[plan.waKey])}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`mt-6 flex w-full items-center justify-center rounded-xl px-4 py-3 text-sm font-bold transition-all duration-200 hover:-translate-y-0.5 ${
                    plan.featured
                      ? "bg-gold-gradient text-brand-shadow"
                      : "border border-gold-base/30 text-gold-highlight hover:border-gold-base/60"
                  }`}
                >
                  {plan.cta}
                </a>
              </article>
            );
          })}
        </div>
      </section>

      {/* ── DIGITAL MENU — SEPARATE SECTION ── */}
      <section className="mx-auto max-w-6xl pb-12">
        <div className="rounded-2xl border border-gold-base/20 bg-white/[0.04] p-6 sm:p-8">
          <div className="flex flex-col gap-6 sm:flex-row sm:items-start">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-gold-gradient">
              <UtensilsCrossed className="h-7 w-7 text-brand-shadow" />
            </div>

            <div className="flex-1">
              <span className="text-xs font-semibold uppercase tracking-[0.18em] text-content-muted">
                Adicional para delivery
              </span>
              <h2 className="mt-1 text-xl font-extrabold text-content-primary">
                Cardápio Digital
              </h2>
              <p className="mt-2 max-w-2xl text-sm leading-7 text-content-subtitle">
                Para negócios que vendem por delivery ou querem exibir produtos
                e serviços com foto e preço. Disponível como adicional para
                qualquer plano — converse pelo WhatsApp para ativar.
              </p>

              <div className="mt-4 flex flex-wrap gap-2">
                {deliveryTypes.map((type) => (
                  <span
                    key={type}
                    className="rounded-full border border-gold-base/20 bg-brand-shadow/40 px-3 py-1 text-xs font-medium text-content-subtitle"
                  >
                    {type}
                  </span>
                ))}
              </div>
            </div>

            <a
              href={wa(waMsgs.cardapio)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl border border-gold-base/30 px-5 py-3 text-sm font-bold text-gold-highlight transition-all duration-200 hover:-translate-y-0.5 hover:border-gold-base/60 sm:self-center"
            >
              <ShoppingBag className="h-4 w-4" />
              Saber mais
            </a>
          </div>
        </div>
      </section>

      {/* ── ADICIONAIS ── */}
      <section className="mx-auto max-w-6xl pb-12">
        <p className="mb-7 text-center text-sm font-semibold uppercase tracking-[0.18em] text-content-muted">
          Adicionais e campanhas
        </p>

        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {addOns.map((addOn) => {
            const Icon = addOn.icon;
            return (
              <article
                key={addOn.title}
                className="rounded-2xl border border-gold-base/15 bg-white/[0.04] p-5"
              >
                <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-gold-base/10">
                  <Icon className="h-5 w-5 text-gold-highlight" />
                </div>
                <h3 className="text-base font-bold text-content-primary">
                  {addOn.title}
                </h3>
                <p className="mt-1 text-sm font-semibold text-gold-highlight">
                  {addOn.price}
                </p>
                <p className="mt-3 text-sm leading-6 text-content-subtitle">
                  {addOn.description}
                </p>
                <a
                  href={wa(waMsgs[addOn.waKey])}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-gold-base underline-offset-2 hover:underline"
                >
                  <MessageCircle className="h-3.5 w-3.5" />
                  Saber mais
                </a>
              </article>
            );
          })}
        </div>
      </section>

      {/* ── FAQ ── */}
      <section className="mx-auto max-w-3xl pb-14">
        <p className="mb-5 text-center text-sm font-semibold uppercase tracking-[0.18em] text-content-muted">
          Dúvidas frequentes
        </p>

        <div className="divide-y divide-gold-base/10">
          {faqs.map((faq, index) => {
            const isOpen = openFaq === index;
            return (
              <div key={faq.question} className="py-2">
                <button
                  type="button"
                  onClick={() => setOpenFaq(isOpen ? null : index)}
                  className="flex w-full items-center justify-between gap-4 py-4 text-left"
                  aria-expanded={isOpen}
                >
                  <span className="text-base font-semibold text-content-primary">
                    {faq.question}
                  </span>
                  <ChevronDown
                    className={`h-5 w-5 shrink-0 text-gold-base transition-transform duration-200 ${
                      isOpen ? "rotate-180" : ""
                    }`}
                  />
                </button>
                {isOpen && (
                  <p className="pb-4 text-sm leading-7 text-content-subtitle">
                    {faq.answer}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* ── CTA FINAL ── */}
      <section className="mx-auto max-w-3xl pb-10 text-center">
        <h2 className="text-3xl font-extrabold text-content-primary">
          Pronto para vender mais em {nomeCidade}?
        </h2>
        <p className="mx-auto mt-3 max-w-xl text-base leading-7 text-content-subtitle">
          Fale pelo WhatsApp e escolha o melhor plano ou campanha para divulgar
          seu negócio no {cityConfig.appName}.
        </p>
        <a
          href={wa(waMsgs.ctaFinal)}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-7 inline-flex items-center justify-center gap-3 rounded-xl bg-[#25D366] px-8 py-4 text-base font-bold text-white transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#20bd5a]"
        >
          <MessageCircle className="h-5 w-5" />
          Falar no WhatsApp
        </a>
      </section>
    </main>
  );
}
