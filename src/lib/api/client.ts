import type {
  AcaoReposicaoInput,
  FiltroReposicoes,
  Insumo,
  NovaReposicaoInput,
  Reposicao,
} from "./types";

/** Shared interface for the demo and NestJS adapters. */
export interface WickApi {
  listarInsumos(): Promise<Insumo[]>;
  listarReposicoes(filtro?: FiltroReposicoes): Promise<Reposicao[]>;
  /** An operator opens a replenishment request. */
  criarReposicao(input: NovaReposicaoInput): Promise<Reposicao>;
  /** Cancellation stays in the demo until WICK-04. */
  cancelarReposicao(input: AcaoReposicaoInput): Promise<Reposicao>;
  /** A dispatch team member claims the request. */
  assumirReposicao(input: AcaoReposicaoInput): Promise<Reposicao>;
  /** The claimant dispatches the supplies. */
  despacharReposicao(input: AcaoReposicaoInput): Promise<Reposicao>;
  /** An operator confirms receipt. */
  confirmarRecebimento(input: AcaoReposicaoInput): Promise<Reposicao>;
  /** Subscribe to external updates and return a cleanup function. */
  assinar?(aoMudar: () => void): () => void;
}

/** Error categories shared with the Wick mobile HTTP client. */
export type ApiErrorKind =
  "network" | "unauthorized" | "forbidden" | "notFound" | "conflict" | "invalid" | "server";

export function kindForStatus(status: number | null): ApiErrorKind {
  if (status === null) return "network";
  if (status === 401) return "unauthorized";
  if (status === 403) return "forbidden";
  if (status === 404) return "notFound";
  if (status === 409) return "conflict";
  if (status === 400 || status === 422) return "invalid";
  return "server";
}

/** An API error with a safe, localized message. */
export class ErroDeApi extends Error {
  readonly status: number | null;
  readonly code: string | undefined;

  get kind(): ApiErrorKind {
    return kindForStatus(this.status);
  }

  constructor(message: string | (() => string), status: number | null = null, code?: string) {
    super(typeof message === "string" ? message : undefined);
    // A cached query error can stay visible while the user switches languages.
    if (typeof message === "function") {
      Object.defineProperty(this, "message", { configurable: true, get: message });
    }
    this.name = "ErroDeApi";
    this.status = status;
    this.code = code;
  }
}
