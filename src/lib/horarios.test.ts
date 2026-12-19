import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { filtrarAbertosAgora, isAberto } from "./horarios";

// Week of 10/26/2026 (Monday) to 11/01/2026 (Sunday), in local time.
const DIAS = {
  seg: "2026-10-26",
  ter: "2026-10-27",
  qua: "2026-10-28",
  qui: "2026-10-29",
  sex: "2026-10-30",
  sab: "2026-10-31",
  dom: "2026-11-01",
} as const;

type Dia = keyof typeof DIAS;

function agora(dia: Dia, hora: string) {
  vi.setSystemTime(new Date(`${DIAS[dia]}T${hora}:00`));
}

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

// Texts copied from the active businesses in production (2026-11-01).
const casos: Array<[horario: string, dia: Dia, hora: string, aberto: boolean]> = [
  ["Todos os dias: 8h às 18h", "dom", "10:00", true],
  ["Todos os dias: 8h às 18h", "seg", "07:59", false],
  ["Todos os dias: 8h às 18h", "seg", "18:00", true],
  ["Todos os dias: 8h às 18h", "seg", "18:01", false],
  ["Todos os dias: 9h às 21h30", "qua", "21:30", true],
  ["Todos os dias: 9h às 21h30", "qua", "21:31", false],
  ["Todos os dias: 7h30 às 20h", "qua", "07:29", false],
  ["Todos os dias: 7h30 às 20h", "qua", "07:30", true],
  ["Todos os dias: 17h às 23h59", "sex", "23:59", true],
  ["Todos os dias: 17h às 23h59", "sab", "00:30", false],

  // two shifts on the same day
  ["Segunda-feira à Sexta: 5h às 11h e 13h às 21h \n Sábado: 8h às 12h", "qua", "05:00", true],
  ["Segunda-feira à Sexta: 5h às 11h e 13h às 21h \n Sábado: 8h às 12h", "qua", "12:00", false],
  ["Segunda-feira à Sexta: 5h às 11h e 13h às 21h \n Sábado: 8h às 12h", "qua", "20:00", true],
  ["Segunda-feira à Sexta: 5h às 11h e 13h às 21h \n Sábado: 8h às 12h", "sab", "09:00", true],
  ["Segunda-feira à Sexta: 5h às 11h e 13h às 21h \n Sábado: 8h às 12h", "sab", "13:00", false],
  ["Segunda-feira à Sexta: 5h às 11h e 13h às 21h \n Sábado: 8h às 12h", "dom", "09:00", false],
  ["Segunda à Sábado: 8h às 12h, das 14h as 18h30 \n Domingo: 8h às 12h", "sab", "13:00", false],
  ["Segunda à Sábado: 8h às 12h, das 14h as 18h30 \n Domingo: 8h às 12h", "sab", "18:00", true],
  ["Segunda à Sábado: 8h às 12h, das 14h as 18h30 \n Domingo: 8h às 12h", "dom", "15:00", false],
  ["Todos os dias 8h às 12h, das 14h as 18h", "seg", "10:00", true],
  ["Todos os dias 8h às 12h, das 14h as 18h", "seg", "13:00", false],

  // one schedule per day
  ["Segunda-feira a Quinta: 10h às 21h30 \n Sexta-feira: 10h às 22h  \n Sábado: 14h às 22h30 \n Domingo: 14h às 22h15", "qui", "21:45", false],
  ["Segunda-feira a Quinta: 10h às 21h30 \n Sexta-feira: 10h às 22h  \n Sábado: 14h às 22h30 \n Domingo: 14h às 22h15", "sex", "21:45", true],
  ["Segunda-feira a Quinta: 10h às 21h30 \n Sexta-feira: 10h às 22h  \n Sábado: 14h às 22h30 \n Domingo: 14h às 22h15", "sab", "12:00", false],
  ["Segunda-feira a Quinta: 10h às 21h30 \n Sexta-feira: 10h às 22h  \n Sábado: 14h às 22h30 \n Domingo: 14h às 22h15", "dom", "22:10", true],
  ["Segunda-feira: 08h às 17h \n Terça-feira: 08h às 20h \n Quarta-feira: 08h às 17h \n Quinta-feita: 08h às 20h \n Sexta-feira: 08h às 17h", "ter", "19:00", true],
  ["Segunda-feira: 08h às 17h \n Terça-feira: 08h às 20h \n Quarta-feira: 08h às 17h \n Quinta-feita: 08h às 20h \n Sexta-feira: 08h às 17h", "qua", "19:00", false],
  ["Segunda-feira: 08h às 17h \n Terça-feira: 08h às 20h \n Quarta-feira: 08h às 17h \n Quinta-feita: 08h às 20h \n Sexta-feira: 08h às 17h", "qui", "19:00", true],
  ["Segunda-feira: 08h às 17h \n Terça-feira: 08h às 20h \n Quarta-feira: 08h às 17h \n Quinta-feita: 08h às 20h \n Sexta-feira: 08h às 17h", "sab", "10:00", false],

  // day ranges
  ["Quinta-feira à Domingo: 18h às 22h", "qua", "19:00", false],
  ["Quinta-feira à Domingo: 18h às 22h", "dom", "19:00", true],
  ["Terça-feira a Sábado: 8h às 19h", "seg", "10:00", false],
  ["Terça-feira a Sábado: 8h às 19h", "ter", "10:00", true],
  ["Sexta-feira à Sábado: 8h às 18h", "qui", "10:00", false],
  ["Sexta-feira à Sábado: 8h às 18h", "sex", "10:00", true],
  ["Segunda-feira a Sexta: 8h às 20h", "sab", "10:00", false],

  // days joined by "e" (and): both count
  ["Segunda-feira a Sexta: 8h às 18h \n Sábado e Domingo: 18h às 22h", "sab", "19:00", true],
  ["Segunda-feira a Sexta: 8h às 18h \n Sábado e Domingo: 18h às 22h", "dom", "19:00", true],
  ["Segunda-feira a Sexta: 8h às 18h \n Sábado e Domingo: 18h às 22h", "sab", "10:00", false],
  ["Segunda-feira à Sexta: 8h às 20h \n Sábado e Domingo: 8h às 14h", "sab", "10:00", true],
  ["Segunda-feira à Sexta: 8h às 20h \n Sábado e Domingo: 8h às 14h", "dom", "10:00", true],
  ["Quinta-feira: 18h30 às 22h \n Sexta-feira e Sábado: 18h30 às 22h30 \n Domingo: 18h30 às 22h", "sex", "20:00", true],
  ["Quinta-feira: 18h30 às 22h \n Sexta-feira e Sábado: 18h30 às 22h30 \n Domingo: 18h30 às 22h", "sab", "22:30", true],
  ["Quinta-feira: 18h30 às 22h \n Sexta-feira e Sábado: 18h30 às 22h30 \n Domingo: 18h30 às 22h", "qui", "22:15", false],
  ["Quinta-feira: 18h30 às 22h \n Sexta-feira e Sábado: 18h30 às 22h30 \n Domingo: 18h30 às 22h", "seg", "20:00", false],

  // no schedule or always open
  ["24h", "dom", "03:00", true],
  ["", "seg", "10:00", false],
  ["   ", "seg", "10:00", false],
];

describe("isAberto", () => {
  it.each(casos)("%j, %s às %s → %s", (horario, dia, hora, aberto) => {
    agora(dia, hora);
    expect(isAberto(horario)).toBe(aberto);
  });
});

describe("filtrarAbertosAgora", () => {
  it("mantém só os comércios abertos agora", () => {
    agora("sab", "19:00");
    const comercios = [
      { id: 1, horario: "Segunda-feira a Sexta: 8h às 18h \n Sábado e Domingo: 18h às 22h" },
      { id: 2, horario: "Segunda-feira a Sexta: 8h às 20h" },
      { id: 3, horario: "24h" },
      { id: 4, horario: "" },
    ];
    expect(filtrarAbertosAgora(comercios).map((c) => c.id)).toEqual([1, 3]);
  });
});
