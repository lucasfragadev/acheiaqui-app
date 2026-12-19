import { useEffect } from "react";
import { Link } from "react-router-dom";
import { cityConfig } from "../config/city";
import { useCidadeAtual } from "../contexts/CidadeContext";
import { juntarNomesDasCidades } from "../hooks/useCidades";

const LAST_UPDATE = "6 de novembro de 2026";

export function TermosDeUso() {
  // The Terms apply to all the cities served
  const cidades = juntarNomesDasCidades(useCidadeAtual().cidadesAtivas);
  useEffect(() => {
    window.scrollTo(0, 0);
    document.title = `Termos de Uso | ${cityConfig.appName}`;
  }, []);

  return (
    <div className="min-h-screen bg-brand-gradient font-sans text-content-primary">
      <header className="border-b border-[rgba(217,194,129,0.20)] px-4 py-4">
        <div className="mx-auto max-w-3xl">
          <Link
            to="/"
            className="flex items-center gap-1 text-sm text-gold-base transition-colors hover:text-gold-highlight"
          >
            Voltar ao início
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-4 py-10">
        <div className="mb-10">
          <p className="mb-2 text-xs font-semibold uppercase tracking-widest text-gold-base">
            {cityConfig.appName}
          </p>
          <h1 className="mb-1 text-2xl font-bold text-content-primary">
            Termos de Uso
          </h1>
          <p className="text-sm text-content-muted">
            Última atualização: {LAST_UPDATE}
          </p>
        </div>

        <div className="space-y-8">
          <Section title="1. Aceitação dos termos">
            <p>
              Ao acessar ou usar o{" "}
              <strong className="text-gold-highlight">
                {cityConfig.appName}
              </strong>
              , você declara que leu, entendeu e concorda com estes Termos de
              Uso. Se não concordar, não utilize a plataforma.
            </p>
          </Section>

          <Section title="2. O que é a plataforma">
            <p>
              O {cityConfig.appName} é uma plataforma digital que conecta
              consumidores a comércios e serviços locais{" "}
              {cidades ? `de ${cidades} e região` : "das cidades atendidas"}. Atuamos como vitrine digital, não somos responsáveis pelos
              produtos, preços ou atendimento dos estabelecimentos listados.
            </p>
          </Section>

          <Section title="3. Cadastro de usuários">
            <List
              items={[
                "Você deve fornecer informações verdadeiras ao se cadastrar",
                "É responsável pela segurança da sua conta e senha",
                "É proibido criar contas falsas, duplicadas ou em nome de terceiros sem autorização",
                "Reservamo-nos o direito de suspender contas que violem estes termos",
              ]}
            />
          </Section>

          <Section title="4. Cadastro de comerciantes">
            <p>Ao cadastrar um comércio, o responsável declara que:</p>
            <List
              items={[
                "As informações fornecidas, como nome, endereço, contato e fotos, são verdadeiras e autorizadas",
                "Possui autorização para representar o estabelecimento cadastrado",
                "Manterá as informações atualizadas e removerá o cadastro caso o negócio encerre",
              ]}
            />
            <p className="mt-3">
              Cadastros com informações falsas ou enganosas serão removidos sem
              aviso prévio.
            </p>
          </Section>

          <Section title="5. Uso permitido">
            <List
              items={[
                "Buscar e visualizar comércios e serviços locais",
                "Contatar estabelecimentos via WhatsApp ou telefone",
                "Cadastrar e gerenciar seu próprio comércio",
              ]}
            />
          </Section>

          <Section title="6. Uso proibido">
            <List
              items={[
                "Publicar conteúdo falso, ofensivo ou enganoso",
                "Tentar acessar sistemas ou dados de terceiros sem autorização",
                "Usar a plataforma para fins ilegais ou prejudiciais",
                "Realizar scraping ou coleta automatizada de dados",
                "Sobrecarregar servidores ou realizar ataques à infraestrutura",
                "Comercializar acesso à plataforma sem autorização",
              ]}
            />
          </Section>

          <Section title="7. Conteúdo gerado pelo usuário">
            <p>
              Ao publicar fotos, textos ou qualquer conteúdo, você nos concede
              licença não exclusiva para exibi-lo na plataforma. Você garante
              possuir os direitos sobre o conteúdo publicado.
            </p>
            <p className="mt-2">
              Removemos conteúdo que viole direitos de terceiros, seja ofensivo
              ou ilegal, sem necessidade de aviso prévio.
            </p>
          </Section>

          <Section title="8. Limitação de responsabilidade">
            <p>O {cityConfig.appName} não se responsabiliza por:</p>
            <List
              items={[
                "Informações desatualizadas ou incorretas fornecidas pelos comerciantes",
                "Transações realizadas entre usuários e estabelecimentos",
                "Danos decorrentes de uso inadequado da plataforma por terceiros",
                "Indisponibilidade temporária do serviço por manutenção ou falhas técnicas",
              ]}
            />
          </Section>

          <Section title="9. Propriedade intelectual">
            <p>
              O nome, logotipo, design e código do {cityConfig.appName} são de
              propriedade exclusiva dos desenvolvedores. É proibido copiar,
              reproduzir ou distribuir qualquer parte da plataforma sem
              autorização expressa por escrito.
            </p>
          </Section>

          <Section title="10. Alterações e encerramento">
            <p>
              Podemos alterar, suspender ou encerrar a plataforma a qualquer
              momento. Em caso de mudanças relevantes, notificaremos os usuários
              pelo app com antecedência mínima de{" "}
              <strong className="text-content-primary">10 dias</strong>.
            </p>
          </Section>

          <Section title="11. Lei aplicável e foro">
            <p>
              Estes termos são regidos pela legislação brasileira. Eventuais
              disputas serão submetidas ao foro da comarca de{" "}
              <strong className="text-content-primary">
                {cityConfig.forum}
              </strong>
              , salvo disposição legal em contrário.
            </p>
          </Section>

          <Section title="12. Contato">
            <p>
              Dúvidas sobre estes termos:{" "}
              <a
                href={`mailto:${cityConfig.email}`}
                className="text-gold-highlight underline underline-offset-2 transition-colors hover:text-gold-base"
              >
                {cityConfig.email}
              </a>
            </p>
          </Section>
        </div>

        <div className="mt-12 flex gap-6 border-t border-[rgba(217,194,129,0.20)] pt-6 text-sm text-content-muted">
          <Link
            to="/politica-de-privacidade"
            className="transition-colors hover:text-gold-base"
          >
            Política de Privacidade
          </Link>
        </div>
      </main>
    </div>
  );
}

function Section({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="border-l-2 border-[rgba(217,194,129,0.30)] pl-4">
      <h2 className="mb-3 text-base font-semibold text-content-primary">
        {title}
      </h2>
      <div className="space-y-2 text-sm leading-relaxed text-content-subtitle">
        {children}
      </div>
    </section>
  );
}

function List({ items }: { items: string[] }) {
  return (
    <ul className="mt-2 space-y-1 text-sm text-content-muted">
      {items.map((item) => (
        <li key={item} className="flex gap-2">
          <span className="mt-0.5 shrink-0 text-gold-deep">-</span>
          <span>{item}</span>
        </li>
      ))}
    </ul>
  );
}
