import { t } from "@/lib/i18n";
import type { EventoReposicao, Insumo, ItemReposicao, Reposicao, StatusReposicao } from "./types";

/** Fictional supplies used by the in-memory demo. */
export const INSUMOS_EXEMPLO: Insumo[] = [
  { id: "ins-gelo", nome: "Gelo", unidadeMedida: "saco de 5 kg" },
  { id: "ins-massa", nome: "Massa de pastel", unidadeMedida: "rolo de 2 kg" },
  { id: "ins-cana", nome: "Cana", unidadeMedida: "Feixe de 5 kg" },
  { id: "ins-oleo", nome: "Óleo", unidadeMedida: "Garrafa de 900 ml" },
  { id: "ins-coco", nome: "Coco", unidadeMedida: "unidade" },
];

const MINUTO = 60_000;
const MASP = "Carrinho 024 · MASP";

function item(insumoId: string, quantidade: number): ItemReposicao {
  const insumo = INSUMOS_EXEMPLO.find((i) => i.id === insumoId);
  if (!insumo) throw new Error(`Unknown demo supply ${insumoId}`);
  return { insumoId, nome: insumo.nome, unidadeMedida: insumo.unidadeMedida, quantidade };
}

interface Rascunho {
  numero: number;
  local: string;
  solicitante: string;
  prioridade: Reposicao["prioridade"];
  observacao: string;
  itens: ItemReposicao[];
  /** Completed stages, elapsed minutes and actors. */
  etapas: { status: StatusReposicao; haMinutos: number; por: string }[];
}

function montar(agora: number, r: Rascunho): Reposicao {
  const historico: EventoReposicao[] = r.etapas.map((e) => ({
    status: e.status,
    em: new Date(agora - e.haMinutos * MINUTO).toISOString(),
    por: e.por,
  }));
  const primeiro = historico[0];
  const ultimo = historico[historico.length - 1];
  if (!primeiro || !ultimo) throw new Error("Demo request has no history.");
  const assumida = historico.find((e) => e.status === "assumida");
  const despachada = historico.find((e) => e.status === "despachada");
  return {
    id: `rep-exemplo-${r.numero}`,
    codigo: formatarCodigo(r.numero),
    version: historico.length,
    local: r.local,
    locationAddress: r.local === MASP ? "Av. Paulista, 1578" : null,
    solicitante: r.solicitante,
    prioridade: r.prioridade,
    observacao: r.observacao,
    itens: r.itens,
    status: ultimo.status,
    responsavel: assumida?.por ?? null,
    responsavelId: null,
    courierName: despachada ? "Bruno" : null,
    estimatedArrivalAt: despachada
      ? new Date(Date.parse(despachada.em) + 15 * MINUTO).toISOString()
      : null,
    historico,
    criadaEm: primeiro.em,
    atualizadaEm: ultimo.em,
  };
}

export function formatarCodigo(numero: number): string {
  return `REP-${String(numero).padStart(4, "0")}`;
}

/** Demo requests with timestamps relative to the provided time. */
export function criarReposicoesExemplo(agora: number): Reposicao[] {
  return [
    montar(agora, {
      numero: 1838,
      local: MASP,
      solicitante: "Lucas Alves",
      prioridade: "normal",
      observacao: "",
      itens: [item("ins-massa", 4), item("ins-oleo", 1)],
      etapas: [
        { status: "solicitada", haMinutos: 1460, por: "Lucas Alves" },
        { status: "assumida", haMinutos: 1458, por: "Ana Souza" },
        { status: "despachada", haMinutos: 1454, por: "Ana Souza" },
        { status: "recebida", haMinutos: 1446, por: "Lucas Alves" },
      ],
    }),
    montar(agora, {
      numero: 1839,
      local: "Carrinho 039 · Brigadeiro",
      solicitante: "Marina Costa",
      prioridade: "normal",
      observacao: "Deixar a cana ao lado da moenda.",
      itens: [item("ins-cana", 3), item("ins-massa", 2)],
      etapas: [
        { status: "solicitada", haMinutos: 28, por: "Marina Costa" },
        { status: "assumida", haMinutos: 20, por: "Ana Souza" },
        { status: "despachada", haMinutos: 5, por: "Ana Souza" },
      ],
    }),
    montar(agora, {
      numero: 1841,
      local: "Carrinho 016 · Trianon",
      solicitante: "Jonas Pereira",
      prioridade: "urgente",
      observacao: "A massa acaba ainda hoje.",
      itens: [item("ins-massa", 5)],
      etapas: [
        { status: "solicitada", haMinutos: 18, por: "Jonas Pereira" },
        { status: "assumida", haMinutos: 9, por: "Ana Souza" },
      ],
    }),
    montar(agora, {
      numero: 1840,
      local: "Carrinho 008 · Consolação",
      solicitante: "Bianca Souza",
      prioridade: "normal",
      observacao: "",
      itens: [item("ins-oleo", 2), item("ins-cana", 4), item("ins-gelo", 3)],
      etapas: [{ status: "solicitada", haMinutos: 21, por: "Bianca Souza" }],
    }),
    montar(agora, {
      numero: 1842,
      local: MASP,
      solicitante: "Lucas Alves",
      prioridade: "urgente",
      observacao: "O gelo acabou.",
      itens: [item("ins-gelo", 2)],
      etapas: [{ status: "solicitada", haMinutos: 12, por: "Lucas Alves" }],
    }),
  ];
}

/** Translate only built-in notes when rendering demo data. */
export function translateSeedNote(note: string): string {
  switch (note) {
    case "Deixar a cana ao lado da moenda.":
      return t("Leave the sugarcane next to the press.", note, "Deja la caña junto al molino.");
    case "A massa acaba ainda hoje.":
      return t("We’ll run out of dough today.", note, "La masa se acabará hoy.");
    case "O gelo acabou.":
      return t("We’re out of ice.", note, "Se acabó el hielo.");
    default:
      return note;
  }
}
