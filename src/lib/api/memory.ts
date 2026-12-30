import { t } from "@/lib/i18n";
import {
  MENSAGEM_TRANSICAO_INVALIDA,
  podeTransicionar,
  validarNovaReposicao,
} from "@/lib/reposicao/regras";

import { ErroDeApi, type WickApi } from "./client";
import { criarReposicoesExemplo, formatarCodigo, INSUMOS_EXEMPLO } from "./seed";
import type {
  AcaoReposicaoInput,
  Insumo,
  ItemReposicao,
  Reposicao,
  StatusReposicao,
} from "./types";

interface Estado {
  /** Each change advances the revision used to reconcile browser tabs. */
  revisao: number;
  proximoNumero: number;
  reposicoes: Reposicao[];
}

type Mensagem = { tipo: "ola" } | { tipo: "estado"; estado: Estado };

interface OpcoesMemoria {
  /** Simulated latency in milliseconds for testing loading states. */
  latencia?: number;
  insumos?: Insumo[];
  catalog?: () => Insumo[];
  cart?: (
    label: string,
  ) => { local: string; locationId: string; locationAddress: string } | undefined;
  /** Broadcast channel for synchronizing tabs in this browser. */
  canal?: string;
}

/** In-memory demo data is temporary and stays in the browser. */
export function criarMemoriaApi(opcoes: OpcoesMemoria = {}): WickApi {
  const latencia = opcoes.latencia ?? 0;
  const catalog = () => opcoes.catalog?.() ?? opcoes.insumos ?? INSUMOS_EXEMPLO;
  const ouvintes = new Set<() => void>();
  let estado: Estado | null = null;
  let canal: BroadcastChannel | null = null;

  function obterEstado(): Estado {
    if (!estado) {
      const reposicoes = criarReposicoesExemplo(Date.now());
      const ultimoNumero = Math.max(0, ...reposicoes.map((r) => Number(r.codigo.slice(4))));
      estado = { revisao: 0, proximoNumero: ultimoNumero + 1, reposicoes };
      conectarCanal();
    }
    return estado;
  }

  function conectarCanal() {
    if (!opcoes.canal || typeof window === "undefined" || typeof BroadcastChannel === "undefined") {
      return;
    }
    canal = new BroadcastChannel(opcoes.canal);
    canal.onmessage = (evento: MessageEvent<Mensagem>) => {
      const mensagem = evento.data;
      if (mensagem.tipo === "ola") {
        if (estado && estado.revisao > 0) canal?.postMessage({ tipo: "estado", estado });
        return;
      }
      if (estado && mensagem.estado.revisao > estado.revisao) {
        estado = mensagem.estado;
        avisar();
      }
    };
    canal.postMessage({ tipo: "ola" } satisfies Mensagem);
  }

  function avisar() {
    for (const ouvinte of ouvintes) ouvinte();
  }

  function publicar() {
    if (!estado) return;
    estado = { ...estado, revisao: estado.revisao + 1 };
    canal?.postMessage({ tipo: "estado", estado } satisfies Mensagem);
    avisar();
  }

  async function esperar() {
    if (latencia > 0) await new Promise((resolve) => setTimeout(resolve, latencia));
  }

  function mover(input: AcaoReposicaoInput, para: StatusReposicao): Reposicao {
    const atual = obterEstado();
    const reposicao = atual.reposicoes.find((r) => r.id === input.id);
    if (!reposicao)
      throw new ErroDeApi(
        () => t("Request not found.", "Reposição não encontrada.", "No se encontró la solicitud."),
        404,
      );
    const por = input.por.trim();
    if (!por)
      throw new ErroDeApi(
        () =>
          t(
            "Enter the name of the person performing this action.",
            "Informe quem está realizando a ação.",
            "Indica quién realiza esta acción.",
          ),
        400,
      );
    if (
      (para === "assumida" || para === "despachada") &&
      reposicao.responsavel &&
      reposicao.responsavel !== por
    ) {
      throw new ErroDeApi(
        () =>
          t(
            `${reposicao.responsavel} already claimed this request.`,
            `Esta reposição já foi assumida por ${reposicao.responsavel}.`,
            `${reposicao.responsavel} ya se hizo cargo de esta solicitud.`,
          ),
        409,
        "VERSION_CONFLICT",
      );
    }
    if (input.version !== undefined && input.version !== reposicao.version) {
      throw new ErroDeApi(
        () =>
          t(
            "The request changed. Refresh the list to see its current status.",
            "A reposição mudou. Atualize a lista para conferir o andamento.",
            "La solicitud cambió. Actualiza la lista para consultar su estado.",
          ),
        409,
        "VERSION_CONFLICT",
      );
    }
    if (!podeTransicionar(reposicao.status, para)) {
      throw new ErroDeApi(() => MENSAGEM_TRANSICAO_INVALIDA[para], 409, "INVALID_TRANSITION");
    }

    const agora = Date.now();
    const em = new Date(agora).toISOString();
    let courierName = reposicao.courierName ?? null;
    let estimatedArrivalAt = reposicao.estimatedArrivalAt ?? null;
    if (para === "despachada") {
      // Keep the original demo dispatch shortcut working.
      courierName = (input.courierName ?? "Bruno").trim();
      estimatedArrivalAt = input.estimatedArrivalAt ?? new Date(agora + 15 * 60_000).toISOString();
      if (!courierName || !(Date.parse(estimatedArrivalAt) > agora)) {
        throw new ErroDeApi(
          () =>
            t(
              "Enter a courier and an estimated arrival time in the future.",
              "Informe o entregador e uma previsão de chegada futura.",
              "Indica el repartidor y una hora de llegada futura.",
            ),
          400,
        );
      }
    }
    const atualizada: Reposicao = {
      ...reposicao,
      version: (reposicao.version ?? reposicao.historico.length) + 1,
      status: para,
      responsavel: para === "assumida" ? por : reposicao.responsavel,
      courierName,
      estimatedArrivalAt,
      historico: [...reposicao.historico, { status: para, em, por }],
      atualizadaEm: em,
    };
    estado = {
      ...atual,
      reposicoes: atual.reposicoes.map((r) => (r.id === atualizada.id ? atualizada : r)),
    };
    publicar();
    return atualizada;
  }

  return {
    async listarInsumos() {
      await esperar();
      return catalog();
    },

    async listarReposicoes(filtro) {
      await esperar();
      const { reposicoes } = obterEstado();
      const local = filtro?.local;
      const rows = reposicoes.map((r) => ({ ...r, ...opcoes.cart?.(r.local) }));
      const lista = local ? rows.filter((r) => r.local === local) : rows;
      return [...lista].sort((a, b) => b.criadaEm.localeCompare(a.criadaEm));
    },

    async criarReposicao(input) {
      await esperar();
      const insumos = catalog();
      const erros = validarNovaReposicao(input, insumos);
      if (erros) {
        const mensagem =
          erros.geral ?? erros.itens.find((e) => e !== undefined) ?? erros.observacao;
        throw new ErroDeApi(
          mensagem ??
            (() =>
              t(
                "Review the request details.",
                "Revise os dados da reposição.",
                "Revisa los datos de la solicitud.",
              )),
          400,
        );
      }

      const atual = obterEstado();
      const em = new Date().toISOString();
      const itens: ItemReposicao[] = input.itens.map((i) => {
        const insumo = insumos.find((x) => x.id === i.insumoId);
        if (!insumo)
          throw new ErroDeApi(
            () =>
              t(
                "This supply is outside the catalog.",
                "Este insumo não está no catálogo.",
                "Este insumo no está en el catálogo.",
              ),
            400,
          );
        return {
          insumoId: insumo.id,
          nome: insumo.nome,
          unidadeMedida: insumo.unidadeMedida,
          quantidade: i.quantidade,
        };
      });
      const solicitante = input.solicitante.trim();
      const local = input.local.trim();
      const nova: Reposicao = {
        id: crypto.randomUUID(),
        codigo: formatarCodigo(atual.proximoNumero),
        version: 1,
        local,
        locationAddress: atual.reposicoes.find((r) => r.local === local)?.locationAddress ?? null,
        ...opcoes.cart?.(local),
        solicitante,
        prioridade: input.prioridade,
        observacao: input.observacao.trim(),
        itens,
        status: "solicitada",
        responsavel: null,
        responsavelId: null,
        courierName: null,
        estimatedArrivalAt: null,
        historico: [{ status: "solicitada", em, por: solicitante }],
        criadaEm: em,
        atualizadaEm: em,
      };
      estado = {
        ...atual,
        proximoNumero: atual.proximoNumero + 1,
        reposicoes: [...atual.reposicoes, nova],
      };
      publicar();
      return nova;
    },

    async cancelarReposicao(input) {
      await esperar();
      return mover(input, "cancelada");
    },

    async assumirReposicao(input) {
      await esperar();
      return mover(input, "assumida");
    },

    async despacharReposicao(input) {
      await esperar();
      return mover(input, "despachada");
    },

    async confirmarRecebimento(input) {
      await esperar();
      return mover(input, "recebida");
    },

    assinar(aoMudar) {
      ouvintes.add(aoMudar);
      return () => {
        ouvintes.delete(aoMudar);
      };
    },
  };
}
