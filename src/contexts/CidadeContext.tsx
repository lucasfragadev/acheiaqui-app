import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { useCidades } from "../hooks/useCidades";
import { CidadeSeletor } from "../components/CidadeSeletor";
import type { Cidade } from "../types/database";

// The slug of the chosen city, saved on the device
const CIDADE_STORAGE_KEY = "acheiaqui:cidade";

function lerCidadeSalva() {
  try {
    return localStorage.getItem(CIDADE_STORAGE_KEY);
  } catch {
    return null;
  }
}

function salvarCidade(slug: string) {
  try {
    localStorage.setItem(CIDADE_STORAGE_KEY, slug);
  } catch {
    // No storage (blocked incognito tab): the choice only lasts for this visit
  }
}

type CidadeContextValue = {
  /** The site's city for this visitor; null while loading or while a choice is missing */
  cidade: Cidade | null;
  /** true until the city is known (loading or waiting for the choice) */
  carregando: boolean;
  cidadesAtivas: Cidade[];
  abrirSeletor: () => void;
  /** Used by the listing pages: only on them does the window open by itself */
  exigirCidade: () => () => void;
};

const CidadeContext = createContext<CidadeContextValue | null>(null);

export function CidadeProvider({ children }: { children: ReactNode }) {
  const { data: cidades = [], isPending, isError } = useCidades();
  const [slugEscolhido, setSlugEscolhido] = useState(lerCidadeSalva);
  const [seletorAberto, setSeletorAberto] = useState(false);
  const [paginasQueExigem, setPaginasQueExigem] = useState(0);

  const cidadesAtivas = useMemo(
    () => cidades.filter((cidade) => cidade.ativa),
    [cidades],
  );

  // The saved choice is valid if the city is still active; with only one
  // active city, it is everyone's city and there is nothing to choose.
  const cidade =
    cidadesAtivas.find((ativa) => ativa.slug === slugEscolhido) ??
    (cidadesAtivas.length === 1 ? cidadesAtivas[0] : null);
  const precisaEscolher = !cidade && cidadesAtivas.length > 1;
  const carregando = !cidade && !isError && (isPending || precisaEscolher);

  const escolherCidade = useCallback((escolhida: Cidade) => {
    salvarCidade(escolhida.slug);
    setSlugEscolhido(escolhida.slug);
    setSeletorAberto(false);
  }, []);

  const abrirSeletor = useCallback(() => setSeletorAberto(true), []);

  const exigirCidade = useCallback(() => {
    setPaginasQueExigem((total) => total + 1);
    return () => setPaginasQueExigem((total) => total - 1);
  }, []);

  const value = useMemo(
    () => ({ cidade, carregando, cidadesAtivas, abrirSeletor, exigirCidade }),
    [cidade, carregando, cidadesAtivas, abrirSeletor, exigirCidade],
  );

  const obrigatorio = precisaEscolher && paginasQueExigem > 0;

  return (
    <CidadeContext.Provider value={value}>
      {children}
      {(obrigatorio || (seletorAberto && cidadesAtivas.length > 1)) && (
        <CidadeSeletor
          cidades={cidadesAtivas}
          atual={cidade}
          onEscolher={escolherCidade}
          onFechar={obrigatorio ? undefined : () => setSeletorAberto(false)}
        />
      )}
    </CidadeContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useCidadeAtual() {
  const context = useContext(CidadeContext);
  if (!context) {
    throw new Error("useCidadeAtual precisa estar dentro do CidadeProvider");
  }
  return context;
}

/**
 * The city of the listing pages (Home, search, categories, favorites):
 * if the visitor has not chosen yet, the choice window opens.
 */
// eslint-disable-next-line react-refresh/only-export-components
export function useCidadeExigida() {
  const context = useCidadeAtual();
  const { exigirCidade } = context;

  useEffect(() => exigirCidade(), [exigirCidade]);

  return context;
}
