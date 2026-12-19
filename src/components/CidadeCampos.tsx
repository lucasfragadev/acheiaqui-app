import { getNomeCidade, useCidades } from "../hooks/useCidades";

type CidadeSelectProps = {
  id: string;
  value: string;
  onChange: (cidadeId: string) => void;
  className: string;
};

/** Required city field of the admin forms */
export function CidadeSelect({ id, value, onChange, className }: CidadeSelectProps) {
  const { data: cidades = [], isLoading } = useCidades();

  return (
    <select
      id={id}
      required
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className={className}
    >
      <option value="">{isLoading ? "Carregando..." : "Selecione..."}</option>
      {cidades.map((cidade) => (
        <option key={cidade.id} value={cidade.id}>
          {getNomeCidade(cidade)}
          {cidade.ativa ? "" : " (ainda fora do site)"}
        </option>
      ))}
    </select>
  );
}

type CidadeFiltroProps = {
  value: string;
  onChange: (cidadeId: string) => void;
};

/** Filter for the admin lists; "" shows all cities */
export function CidadeFiltro({ value, onChange }: CidadeFiltroProps) {
  const { data: cidades = [] } = useCidades();

  return (
    <label className="flex items-center gap-2 text-sm text-content-subtitle">
      Cidade
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="rounded-lg border border-gold-subtle/30 bg-brand-shadow px-3 py-2 text-content-primary focus:border-gold-base focus:outline-none"
      >
        <option value="">Todas</option>
        {cidades.map((cidade) => (
          <option key={cidade.id} value={cidade.id}>
            {cidade.nome}
          </option>
        ))}
      </select>
    </label>
  );
}

/** Label with the city name in the admin lists */
export function CidadeEtiqueta({ cidadeId }: { cidadeId: string }) {
  const { data: cidades = [] } = useCidades();
  const cidade = cidades.find((c) => c.id === cidadeId);

  return (
    <span className="inline-block rounded-full border border-gold-subtle/40 bg-brand-shadow/80 px-2 py-1 text-xs text-content-subtitle">
      📍 {cidade?.nome ?? "…"}
    </span>
  );
}
