import type { Reposicao, StatusReposicao } from "@/lib/api/types";

const ORDEM_STATUS: Record<StatusReposicao, number> = {
  solicitada: 0,
  assumida: 1,
  despachada: 2,
  recebida: 3,
  cancelada: 4,
};

/**
 * Group by stage. Show urgent requests first, then oldest requests.
 * Completed deliveries appear in reverse chronological order.
 */
export function ordenarFilaDaCentral(reposicoes: readonly Reposicao[]): Reposicao[] {
  return [...reposicoes].sort((a, b) => {
    const porStatus = ORDEM_STATUS[a.status] - ORDEM_STATUS[b.status];
    if (porStatus !== 0) return porStatus;
    if (a.status === "recebida") return b.atualizadaEm.localeCompare(a.atualizadaEm);
    if (a.prioridade !== b.prioridade) return a.prioridade === "urgente" ? -1 : 1;
    return a.criadaEm.localeCompare(b.criadaEm);
  });
}
