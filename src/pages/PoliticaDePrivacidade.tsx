import { useEffect } from "react";
import { Link } from "react-router-dom";
import { cityConfig } from "../config/city";

const LAST_UPDATE = "10 de maio de 2026";

export function PoliticaDePrivacidade() {
  useEffect(() => {
    window.scrollTo(0, 0);
    document.title = `Política de Privacidade | ${cityConfig.appName}`;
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
            Política de Privacidade
          </h1>
          <p className="text-sm text-content-muted">
            Última atualização: {LAST_UPDATE}
          </p>
        </div>

        <div className="space-y-8">
          <Section title="1. Quem somos">
            <p>
              O{" "}
              <strong className="text-gold-highlight">
                {cityConfig.appName}
              </strong>{" "}
              é uma plataforma digital que conecta consumidores a comércios e
              serviços locais. Tratamos seus dados pessoais com transparência e
              segurança, em conformidade com a{" "}
              <strong className="text-content-primary">
                Lei Geral de Proteção de Dados, LGPD - Lei nº 13.709/2018
              </strong>
              .
            </p>
          </Section>

          <Section title="2. Quais dados coletamos">
            <p>
              Coletamos apenas o necessário para o funcionamento da plataforma:
            </p>
            <List
              items={[
                "Nome e e-mail ao criar conta",
                "Localização aproximada para exibir comércios próximos, com sua autorização",
                "Dados de navegação via cookies, como páginas visitadas e tempo de sessão",
                "Informações fornecidas por comerciantes ao cadastrar seu negócio",
              ]}
            />
          </Section>

          <Section title="3. Como usamos seus dados">
            <p>Seus dados são usados exclusivamente para:</p>
            <List
              items={[
                "Permitir acesso e uso da plataforma",
                "Exibir resultados de busca relevantes à sua localização",
                "Enviar comunicações essenciais sobre sua conta",
                "Melhorar os serviços com base em dados agregados e anônimos",
              ]}
            />
            <p className="mt-3">
              <strong className="text-gold-highlight">
                Não vendemos, alugamos ou compartilhamos
              </strong>{" "}
              seus dados pessoais com terceiros para fins comerciais.
            </p>
          </Section>

          <Section title="4. Base legal LGPD - Art. 7">
            <p>O tratamento dos seus dados se baseia em:</p>
            <List
              items={[
                "Consentimento para cookies não essenciais e geolocalização",
                "Execução de contrato para dados necessários ao uso da plataforma",
                "Legítimo interesse para melhorias e segurança do serviço",
              ]}
            />
          </Section>

          <Section title="5. Seus direitos LGPD - Art. 18">
            <p>Você tem direito a:</p>
            <List
              items={[
                "Confirmar se tratamos seus dados",
                "Acessar os dados que temos sobre você",
                "Corrigir dados incompletos ou desatualizados",
                "Solicitar anonimização, bloqueio ou eliminação dos dados",
                "Revogar o consentimento a qualquer momento",
                "Solicitar a portabilidade dos seus dados",
              ]}
            />
            <p className="mt-3">
              Para exercer qualquer direito, entre em contato:{" "}
              <a
                href={`mailto:${cityConfig.email}`}
                className="text-gold-highlight underline underline-offset-2 transition-colors hover:text-gold-base"
              >
                {cityConfig.email}
              </a>
            </p>
          </Section>

          <Section title="6. Cookies">
            <p>
              Usamos cookies essenciais, necessários para o funcionamento, e
              cookies de análise, para entender como o app é usado. O banner
              exibido no primeiro acesso registra sua preferência sobre este
              aviso.
            </p>
          </Section>

          <Section title="7. Segurança">
            <p>
              Os dados são armazenados com criptografia em trânsito, por HTTPS,
              e em repouso via Supabase. Adotamos medidas técnicas e
              organizacionais para proteger contra acessos não autorizados,
              perda ou destruição.
            </p>
          </Section>

          <Section title="8. Retenção de dados">
            <p>
              Seus dados são mantidos enquanto sua conta estiver ativa ou pelo
              prazo necessário para cumprir obrigações legais. Após solicitação
              de exclusão, removemos seus dados em até{" "}
              <strong className="text-content-primary">30 dias</strong>, salvo
              obrigação legal de retenção.
            </p>
          </Section>

          <Section title="9. Contato e Encarregado DPO">
            <p>Dúvidas, solicitações ou reclamações:</p>
            <ul className="mt-2 space-y-1 text-sm text-content-muted">
              <li>
                E-mail:{" "}
                <a
                  href={`mailto:${cityConfig.email}`}
                  className="text-gold-highlight underline underline-offset-2 transition-colors hover:text-gold-base"
                >
                  {cityConfig.email}
                </a>
              </li>
              <li>WhatsApp: {cityConfig.whatsapp}</li>
            </ul>
            <p className="mt-3 text-sm text-content-muted">
              Você também pode registrar reclamação junto à ANPD em{" "}
              <a
                href="https://www.gov.br/anpd"
                target="_blank"
                rel="noopener noreferrer"
                className="text-gold-highlight underline underline-offset-2 transition-colors hover:text-gold-base"
              >
                www.gov.br/anpd
              </a>
              .
            </p>
          </Section>

          <Section title="10. Alterações nesta política">
            <p>
              Podemos atualizar esta política periodicamente. Quando houver
              mudanças relevantes, notificaremos pelo app. O uso continuado após
              a notificação implica aceite das alterações.
            </p>
          </Section>
        </div>

        <div className="mt-12 flex gap-6 border-t border-[rgba(217,194,129,0.20)] pt-6 text-sm text-content-muted">
          <Link
            to="/termos-de-uso"
            className="transition-colors hover:text-gold-base"
          >
            Termos de Uso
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
