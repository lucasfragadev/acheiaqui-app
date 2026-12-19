/** Removes accents and lowercases for comparisons */
function norm(str: string): string {
  return str
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

// ─── Day helpers ────────────────────────────────────────────────────────

const RANGES_DIAS: Array<{ chaves: string[]; dias: number[] }> = [
  { chaves: ["todos os dias", "todo dia"],                                                           dias: [0,1,2,3,4,5,6] },
  // monday as the start
  { chaves: ["segunda a domingo",    "segunda-feira a domingo"],                                    dias: [1,2,3,4,5,6,0] },
  { chaves: ["segunda a sabado",     "segunda-feira a sabado"],                                     dias: [1,2,3,4,5,6] },
  { chaves: ["segunda a sexta-feira","segunda a sexta","segunda-feira a sexta-feira","segunda-feira a sexta"], dias: [1,2,3,4,5] },
  { chaves: ["segunda a quinta-feira","segunda a quinta","segunda-feira a quinta-feira","segunda-feira a quinta"], dias: [1,2,3,4] },
  { chaves: ["segunda a quarta-feira","segunda a quarta","segunda-feira a quarta-feira","segunda-feira a quarta"], dias: [1,2,3] },
  { chaves: ["segunda a terca-feira","segunda a terca","segunda-feira a terca-feira","segunda-feira a terca"],    dias: [1,2] },
  // tuesday as the start
  { chaves: ["terca a domingo",  "terca-feira a domingo"],                                          dias: [2,3,4,5,6,0] },
  { chaves: ["terca a sabado",   "terca-feira a sabado"],                                           dias: [2,3,4,5,6] },
  { chaves: ["terca a sexta-feira","terca a sexta","terca-feira a sexta-feira","terca-feira a sexta"], dias: [2,3,4,5] },
  { chaves: ["terca a quinta-feira","terca a quinta","terca-feira a quinta-feira","terca-feira a quinta"], dias: [2,3,4] },
  { chaves: ["terca a quarta-feira","terca a quarta","terca-feira a quarta-feira","terca-feira a quarta"],  dias: [2,3] },
  // wednesday as the start
  { chaves: ["quarta a domingo",  "quarta-feira a domingo"],                                        dias: [3,4,5,6,0] },
  { chaves: ["quarta a sabado",   "quarta-feira a sabado"],                                         dias: [3,4,5,6] },
  { chaves: ["quarta a sexta-feira","quarta a sexta","quarta-feira a sexta-feira","quarta-feira a sexta"], dias: [3,4,5] },
  { chaves: ["quarta a quinta-feira","quarta a quinta","quarta-feira a quinta-feira","quarta-feira a quinta"], dias: [3,4] },
  // thursday as the start
  { chaves: ["quinta a domingo", "quinta-feira a domingo"],                                         dias: [4,5,6,0] },
  { chaves: ["quinta a sabado",  "quinta-feira a sabado"],                                          dias: [4,5,6] },
  { chaves: ["quinta a sexta-feira","quinta a sexta","quinta-feira a sexta-feira","quinta-feira a sexta"], dias: [4,5] },
  // friday as the start
  { chaves: ["sexta a domingo",  "sexta-feira a domingo"],                                          dias: [5,6,0] },
  { chaves: ["sexta a sabado",   "sexta-feira a sabado"],                                           dias: [5,6] },
  // saturday as the start
  { chaves: ["sabado a domingo"],                                                                   dias: [6,0] },
];

const DIAS_SIMPLES: Array<{ chave: string; dia: number }> = [
  { chave: "domingo",       dia: 0 },
  { chave: "sabado",        dia: 6 },
  { chave: "segunda-feira", dia: 1 },
  { chave: "segunda",       dia: 1 },
  { chave: "terca-feira",   dia: 2 },
  { chave: "terca",         dia: 2 },
  { chave: "quarta-feira",  dia: 3 },
  { chave: "quarta",        dia: 3 },
  { chave: "quinta-feira",  dia: 4 },
  { chave: "quinta",        dia: 4 },
  { chave: "sexta-feira",   dia: 5 },
  { chave: "sexta",         dia: 5 },
];

function getDiasValidos(p: string): number[] {
  const range = RANGES_DIAS.find((r) => r.chaves.some((c) => p.includes(c)));
  if (range) return range.dias;
  // "Saturday and Sunday": every day mentioned counts, not just the first
  const citados = DIAS_SIMPLES.filter((d) => p.includes(d.chave)).map((d) => d.dia);
  return citados.length > 0 ? citados : [0, 1, 2, 3, 4, 5, 6];
}

// ─── Schedule helpers ────────────────────────────────────────────────────────

const HORARIO_REGEX =
  /(\d{1,2})h?(\d{0,2})(?:min)?\s*(?:as|a|ate|-|–)\s*(\d{1,2})h?(\d{0,2})(?:min)?/g;

function toMinutes(h: string, m: string): number {
  return Number.parseInt(h) * 60 + Number.parseInt(m || "0");
}

function dentroDoPeriodo(atual: number, inicio: number, fim: number): boolean {
  if (fim < inicio) return atual >= inicio || atual <= fim; // vira meia-noite
  return atual >= inicio && atual <= fim;
}

function periodoContemAgora(p: string, agora: number): boolean {
  const matches = [...p.matchAll(HORARIO_REGEX)];
  return matches.some((m) =>
    dentroDoPeriodo(agora, toMinutes(m[1], m[2]), toMinutes(m[3], m[4]))
  );
}

// ─── isAberto ────────────────────────────────────────────────────────────────

export function isAberto(horario: string): boolean {
  if (!horario?.trim()) return false;

  try {
    const lower = horario.toLowerCase().trim();
    if (lower.includes("24 horas") || lower.includes("24h")) return true;
    if (lower.includes("fechado")) return false;

    const agora = new Date();
    const tempoAtual = agora.getHours() * 60 + agora.getMinutes();
    const diaAtual = agora.getDay();

    return lower
      .split(/[|\n]/)
      .map((p) => norm(p.trim()))
      .filter(Boolean)
      .some(
        (p) =>
          getDiasValidos(p).includes(diaAtual) && periodoContemAgora(p, tempoAtual)
      );
  } catch (error) {
    console.error("Erro ao verificar horário:", error);
    return true;
  }
}

export function filtrarAbertosAgora<T extends { horario: string }>(
  comercios: T[],
): T[] {
  return comercios.filter((comercio) => isAberto(comercio.horario));
}
