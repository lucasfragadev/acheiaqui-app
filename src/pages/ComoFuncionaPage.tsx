import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  ChevronDown,
  Search,
  Store,
  Star,
  BadgeCheck,
  Crown,
  ShoppingBag,
  MapPin,
  MessageCircle,
  Heart,
  Megaphone,
  UserPlus,
} from "lucide-react";
import { useMemo } from "react";
import { buildCityWhatsappUrl, cityConfig } from "../config/city";
import { useCidadeExigida } from "../contexts/CidadeContext";
import { juntarNomesDasCidades } from "../hooks/useCidades";

const whatsappUrl =
  buildCityWhatsappUrl(
    `Olá! Vi o ${cityConfig.appName} e quero saber mais sobre como anunciar meu negócio.`,
  );

// ── Section: Who it is for ────────────────────────────────────────────────────────
// The texts mention the city chosen by the visitor
const criarAudiences = (cidade: string) => [
  {
    icon: Search,
    title: "Moradores",
    description:
      `Encontre comércios, serviços e delivery perto de você em ${cidade} — sem precisar sair do app.`,
  },
  {
    icon: Store,
    title: "Comerciantes",
    description:
      "Apareça para quem mora na cidade. Cadastre seu negócio gratuitamente ou escolha um plano para se destacar.",
  },
];

// ── Passos: Consumidor ────────────────────────────────────────────────────────
const consumerSteps = [
  {
    icon: Search,
    step: "01",
    title: "Busque ou navegue por categoria",
    description:
      "Digite o que você precisa — farmácia, pizzaria, mecânico — ou explore as categorias disponíveis na cidade.",
  },
  {
    icon: MapPin,
    step: "02",
    title: "Veja o perfil do comércio",
    description:
      "Endereço, horário de funcionamento, fotos, avaliações e contato direto por WhatsApp ou Instagram.",
  },
  {
    icon: Heart,
    step: "03",
    title: "Salve favoritos",
    description:
      "Crie uma conta gratuita e favorite os comércios que você mais usa para acessar rapidamente.",
  },
  {
    icon: ShoppingBag,
    step: "04",
    title: "Peça pelo cardápio digital",
    description:
      "Comércios com delivery têm cardápio digital integrado. Você monta o pedido e finaliza pelo WhatsApp.",
  },
];

// ── Passos: Comerciante ───────────────────────────────────────────────────────
const criarBusinessSteps = (cidade: string) => [
  {
    icon: UserPlus,
    step: "01",
    title: "Cadastre seu negócio",
    description:
      "Preencha o formulário com nome, endereço, horários, WhatsApp, Instagram e fotos do seu comércio.",
  },
  {
    icon: Store,
    step: "02",
    title: "Apareça na busca local",
    description:
      `Seu negócio fica visível para os moradores de ${cidade} que buscam o que você oferece — gratuitamente.`,
  },
  {
    icon: BadgeCheck,
    step: "03",
    title: "Escolha um plano para se destacar",
    description:
      "Os planos Destaque e Exclusivo colocam seu negócio na frente da concorrência e trazem mais visibilidade.",
  },
  {
    icon: Megaphone,
    step: "04",
    title: "Crie campanhas e promoções",
    description:
      `Banners na home, modais promocionais, posts no Instagram do ${cityConfig.appName} — você decide como impactar a cidade.`,
  },
];

// ── Planos (resumo) ───────────────────────────────────────────────────────────
const plansOverview = [
  {
    icon: Store,
    name: "Presença",
    label: "Grátis",
    description:
      "Perfil completo com fotos, endereço, WhatsApp e avaliações. Aparece na busca local.",
    featured: false,
  },
  {
    icon: BadgeCheck,
    name: "Destaque",
    label: "Período de lançamento",
    description:
      "Selo de destaque, prioridade na listagem, mais visibilidade na home e cardápio digital incluso.",
    featured: true,
  },
  {
    icon: Crown,
    name: "Exclusivo",
    label: "1 vaga por categoria",
    description:
      "Prioridade máxima, exclusividade de categoria, campanhas com banner ou modal e apoio na criação.",
    featured: false,
  },
];

// ── FAQ ───────────────────────────────────────────────────────────────────────
const criarFaqs = (cidades: string) => [
  {
    q: "Preciso pagar para cadastrar meu comércio?",
    a: "Não. O plano Presença é gratuito e permite cadastro completo com fotos, endereço, horário e contato. Planos pagos adicionam destaque e mais visibilidade.",
  },
  {
    q: "Como funciona o cardápio digital?",
    a: "Está incluso nos planos Destaque e Exclusivo para negócios com delivery. No plano Presença, é possível contratar como adicional. O cliente monta o pedido no app e finaliza pelo WhatsApp.",
  },
  {
    q: "Preciso criar conta para buscar comércios?",
    a: "Não. Qualquer pessoa pode buscar e visualizar comércios sem login. A conta é necessária apenas para favoritar comércios e acompanhar pedidos em diferentes aparelhos.",
  },
  {
    q: "Como as avaliações funcionam?",
    a: "Clientes logados podem deixar avaliações nos comércios. Proprietários recebem notificação e podem responder diretamente pelo painel de negócios.",
  },
  {
    q: `Em quais cidades o ${cityConfig.appName} está?`,
    a: `Hoje em ${cidades}. Focamos em conectar moradores e comércios locais, com tudo pensado para a realidade de cada cidade.`,
  },
];

export default function ComoFuncionaPage() {
  const navigate = useNavigate();
  const { cidade, cidadesAtivas } = useCidadeExigida();
  const nomeCidade = cidade?.nome ?? "sua cidade";
  const audiences = useMemo(() => criarAudiences(nomeCidade), [nomeCidade]);
  const businessSteps = useMemo(
    () => criarBusinessSteps(nomeCidade),
    [nomeCidade],
  );
  const faqs = useMemo(
    () => criarFaqs(juntarNomesDasCidades(cidadesAtivas)),
    [cidadesAtivas],
  );

  useEffect(() => {
    window.scrollTo(0, 0);
    document.title = `Como Funciona | ${cityConfig.appName}`;
  }, []);

  const handleBack = () => {
    if (window.history.length > 1) {
      navigate(-1);
    } else {
      navigate("/");
    }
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

      {/* ── Hero ── */}
      <section className="relative mx-auto max-w-3xl pb-16 pt-4 text-center">
        <div className="pointer-events-none absolute left-1/2 top-0 h-64 w-[min(500px,100%)] -translate-x-1/2 rounded-full bg-gold-base/10 blur-3xl" />

        <div className="relative">
          <span className="inline-flex items-center gap-2 rounded-full border border-gold-base/30 bg-gold-base/10 px-4 py-2 text-xs font-semibold uppercase tracking-[0.18em] text-gold-highlight">
            <span className="h-2 w-2 rounded-full bg-status-open" />
            {cidade ? `${cidade.nome} — ${cidade.uf}` : cityConfig.appName}
          </span>

          <h1 className="mx-auto mt-6 max-w-2xl text-4xl font-extrabold leading-tight text-content-primary sm:text-5xl">
            Como o{" "}
            <span className="bg-gold-gradient bg-clip-text text-transparent">
              {cityConfig.appName}
            </span>{" "}
            funciona
          </h1>

          <p className="mx-auto mt-5 max-w-xl text-base leading-8 text-content-subtitle sm:text-lg">
            Uma plataforma local que conecta quem mora em {nomeCidade} com os
            comércios e serviços da própria cidade.
          </p>
        </div>
      </section>

      {/* ── Who it is for ── */}
      <section className="mx-auto max-w-4xl pb-16">
        <p className="mb-7 text-center text-sm font-semibold uppercase tracking-[0.18em] text-content-muted">
          Para quem é
        </p>

        <div className="grid gap-4 sm:grid-cols-2">
          {audiences.map((a) => {
            const Icon = a.icon;
            return (
              <div
                key={a.title}
                className="rounded-2xl border border-gold-base/15 bg-white/[0.04] p-6"
              >
                <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-gold-gradient">
                  <Icon className="h-6 w-6 text-brand-shadow" />
                </div>
                <h2 className="text-lg font-bold text-content-primary">
                  {a.title}
                </h2>
                <p className="mt-2 text-sm leading-7 text-content-subtitle">
                  {a.description}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* ── Passos: Consumidor ── */}
      <section className="mx-auto max-w-4xl pb-16">
        <p className="mb-2 text-center text-sm font-semibold uppercase tracking-[0.18em] text-content-muted">
          Para moradores
        </p>
        <h2 className="mb-8 text-center text-2xl font-extrabold text-content-primary">
          Encontre o que precisa em segundos
        </h2>

        <div className="grid gap-4 sm:grid-cols-2">
          {consumerSteps.map((s) => {
            const Icon = s.icon;
            return (
              <div
                key={s.step}
                className="rounded-2xl border border-gold-base/15 bg-white/[0.04] p-6"
              >
                <div className="mb-4 flex items-center gap-3">
                  <span className="text-3xl font-extrabold leading-none text-gold-base/25">
                    {s.step}
                  </span>
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gold-base/10">
                    <Icon className="h-5 w-5 text-gold-highlight" />
                  </div>
                </div>
                <h3 className="text-base font-bold text-content-primary">
                  {s.title}
                </h3>
                <p className="mt-2 text-sm leading-7 text-content-subtitle">
                  {s.description}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* ── Passos: Comerciante ── */}
      <section className="mx-auto max-w-4xl pb-16">
        <p className="mb-2 text-center text-sm font-semibold uppercase tracking-[0.18em] text-content-muted">
          Para comerciantes
        </p>
        <h2 className="mb-8 text-center text-2xl font-extrabold text-content-primary">
          Coloque seu negócio no mapa
        </h2>

        <div className="grid gap-4 sm:grid-cols-2">
          {businessSteps.map((s) => {
            const Icon = s.icon;
            return (
              <div
                key={s.step}
                className="rounded-2xl border border-gold-base/15 bg-white/[0.04] p-6"
              >
                <div className="mb-4 flex items-center gap-3">
                  <span className="text-3xl font-extrabold leading-none text-gold-base/25">
                    {s.step}
                  </span>
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gold-base/10">
                    <Icon className="h-5 w-5 text-gold-highlight" />
                  </div>
                </div>
                <h3 className="text-base font-bold text-content-primary">
                  {s.title}
                </h3>
                <p className="mt-2 text-sm leading-7 text-content-subtitle">
                  {s.description}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* ── Planos (resumo) ── */}
      <section className="mx-auto max-w-5xl pb-16">
        <p className="mb-2 text-center text-sm font-semibold uppercase tracking-[0.18em] text-content-muted">
          Planos para comerciantes
        </p>
        <h2 className="mb-8 text-center text-2xl font-extrabold text-content-primary">
          Do gratuito ao exclusivo
        </h2>

        <div className="grid gap-4 lg:grid-cols-3">
          {plansOverview.map((plan) => {
            const Icon = plan.icon;
            return (
              <article
                key={plan.name}
                className={`relative rounded-2xl border p-6 transition-transform duration-200 hover:-translate-y-1 ${
                  plan.featured
                    ? "border-gold-base/60 bg-brand-light/35 shadow-[0_18px_60px_rgba(217,194,129,0.16)]"
                    : "border-gold-base/15 bg-white/[0.04]"
                }`}
              >
                {plan.featured && (
                  <span className="absolute right-5 top-0 rounded-b-lg bg-gold-gradient px-4 py-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-brand-shadow">
                    Mais popular
                  </span>
                )}

                <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-gold-gradient">
                  <Icon className="h-6 w-6 text-brand-shadow" />
                </div>

                <h3 className="text-sm font-bold uppercase tracking-[0.18em] text-content-muted">
                  {plan.name}
                </h3>
                <p className="mt-1 text-lg font-extrabold text-content-primary">
                  {plan.label}
                </p>
                <p className="mt-3 text-sm leading-7 text-content-subtitle">
                  {plan.description}
                </p>
              </article>
            );
          })}
        </div>

        <div className="mt-6 text-center">
          <a
            href="/anuncie"
            className="text-sm font-semibold text-gold-highlight underline underline-offset-4 hover:text-gold-base transition-colors"
          >
            Ver todos os planos e adicionais →
          </a>
        </div>
      </section>

      {/* ── Reviews ── */}
      <section className="mx-auto max-w-3xl pb-16">
        <div className="rounded-2xl border border-gold-base/15 bg-white/[0.04] p-8 text-center">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-gold-gradient">
            <Star className="h-7 w-7 text-brand-shadow" />
          </div>
          <h2 className="text-xl font-extrabold text-content-primary">
            Avaliações reais de clientes
          </h2>
          <p className="mx-auto mt-3 max-w-lg text-sm leading-7 text-content-subtitle">
            Qualquer pessoa logada pode avaliar um comércio. Os proprietários
            recebem notificação e podem responder diretamente pelo painel —
            construindo reputação local de forma transparente.
          </p>
        </div>
      </section>

      {/* ── FAQ ── */}
      <section className="mx-auto max-w-3xl pb-16">
        <p className="mb-6 text-center text-sm font-semibold uppercase tracking-[0.18em] text-content-muted">
          Dúvidas frequentes
        </p>

        <div className="divide-y divide-gold-base/10">
          {faqs.map((faq) => (
            <FaqItem key={faq.q} question={faq.q} answer={faq.a} />
          ))}
        </div>
      </section>

      {/* ── CTA final ── */}
      <section className="mx-auto max-w-3xl pb-10 text-center">
        <h2 className="text-3xl font-extrabold text-content-primary">
          Pronto para começar?
        </h2>
        <p className="mx-auto mt-3 max-w-xl text-base leading-7 text-content-subtitle">
          Cadastre seu negócio gratuitamente ou fale com a gente pelo WhatsApp
          para saber mais sobre os planos.
        </p>

        <div className="mt-7 flex flex-col items-center gap-4 sm:flex-row sm:justify-center">
          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-3 rounded-xl bg-[#25D366] px-8 py-4 text-base font-bold text-white transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#20bd5a]"
          >
            <MessageCircle className="h-5 w-5" />
            Falar no WhatsApp
          </a>

          <a
            href="/anuncie"
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-gold-base/30 px-8 py-4 text-base font-bold text-gold-highlight transition-all duration-200 hover:-translate-y-0.5 hover:border-gold-base/60"
          >
            Ver planos
          </a>
        </div>
      </section>
    </main>
  );
}

// ── FAQ component with toggle ─────────────────────────────────────────────────
function FaqItem({ question, answer }: { question: string; answer: string }) {
  const [open, setOpen] = useState(false);

  return (
    <div className="py-2">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center justify-between gap-4 py-4 text-left"
      >
        <span className="text-base font-semibold text-content-primary">
          {question}
        </span>
        <ChevronDown
          className={`h-5 w-5 shrink-0 text-gold-base transition-transform ${
            open ? "rotate-180" : ""
          }`}
        />
      </button>
      {open && (
        <p className="pb-4 text-sm leading-7 text-content-subtitle">{answer}</p>
      )}
    </div>
  );
}
