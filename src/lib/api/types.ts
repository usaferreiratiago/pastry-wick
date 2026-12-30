/** The HTTP adapter maps WICK-01 responses to this shared UI and demo model. */

export const STATUS_REPOSICAO = [
  "solicitada",
  "assumida",
  "despachada",
  "recebida",
  "cancelada",
] as const;

export type StatusReposicao = (typeof STATUS_REPOSICAO)[number];

export type Prioridade = "normal" | "urgente";

export type Perfil = "operador" | "central";

export interface Insumo {
  minQuantity?: number;
  maxQuantity?: number;
  id: string;
  nome: string;
  /** Package or unit shown next to the quantity. */
  unidadeMedida: string;
}

export interface ItemReposicao {
  insumoId: string;
  nome: string;
  unidadeMedida: string;
  quantidade: number;
}

export interface EventoReposicao {
  status: StatusReposicao;
  /** ISO 8601 timestamp. */
  em: string;
  /** Name of the person who performed the action. */
  por: string;
}

export interface Reposicao {
  id: string;
  version?: number;
  /** Human-readable code such as REP-0012. */
  codigo: string;
  /** Location that requested supplies. */
  local: string;
  locationId?: string;
  locationAddress?: string | null;
  solicitante: string;
  prioridade: Prioridade;
  observacao: string;
  itens: ItemReposicao[];
  status: StatusReposicao;
  /** Claimant name or null before the request is claimed. */
  responsavel: string | null;
  responsavelId?: string | null;
  courierName?: string | null;
  estimatedArrivalAt?: string | null;
  historico: EventoReposicao[];
  criadaEm: string;
  atualizadaEm: string;
}

export interface NovaReposicaoInput {
  /** Keep this key for explicit retries of the same intent. */
  idempotencyKey?: string;
  local: string;
  solicitante: string;
  prioridade: Prioridade;
  observacao: string;
  itens: { insumoId: string; quantidade: number }[];
}

export interface AcaoReposicaoInput {
  id: string;
  /** Demo only. Nest gets the actor from the authenticated session. */
  por: string;
  version?: number;
  idempotencyKey?: string;
  courierName?: string;
  estimatedArrivalAt?: string;
}

export interface FiltroReposicoes {
  /** Restrict results to the specified location when present. */
  local?: string;
}
