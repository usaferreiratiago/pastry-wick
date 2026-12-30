import { z } from "zod";

import type { Insumo, Perfil, StatusReposicao } from "@/lib/api/types";
import { t } from "@/lib/i18n";

const transitions: Record<StatusReposicao, readonly StatusReposicao[]> = {
  solicitada: ["assumida", "cancelada"],
  assumida: ["despachada"],
  despachada: ["recebida"],
  recebida: [],
  cancelada: [],
};

const roleForStatus: Record<StatusReposicao, Perfil> = {
  solicitada: "operador",
  cancelada: "operador",
  recebida: "operador",
  assumida: "central",
  despachada: "central",
};

export const ETAPAS_DO_FLUXO: readonly StatusReposicao[] = [
  "solicitada",
  "assumida",
  "despachada",
  "recebida",
];

// Resolve labels on access so changing the locale also updates existing screens.
export const ROTULO_STATUS: Record<StatusReposicao, string> = {
  get solicitada() {
    return t("Requested", "Solicitada", "Solicitada");
  },
  get assumida() {
    return t("Claimed", "Assumida", "Asignada");
  },
  get despachada() {
    return t("Dispatched", "Despachada", "Enviada");
  },
  get recebida() {
    return t("Received", "Recebida", "Recibida");
  },
  get cancelada() {
    return t("Canceled", "Cancelada", "Cancelada");
  },
};

export const QUANTIDADE_MAXIMA = 999;
export const OBSERVACAO_MAXIMA = 280;
export const ITENS_MAXIMOS = 20;

export function podeTransicionar(from: StatusReposicao, to: StatusReposicao): boolean {
  return transitions[from].includes(to);
}

export function perfilPodeMoverPara(role: Perfil, to: StatusReposicao): boolean {
  return roleForStatus[to] === role;
}

export function estaEncerrada(status: StatusReposicao): boolean {
  return transitions[status].length === 0;
}

export const MENSAGEM_TRANSICAO_INVALIDA: Record<StatusReposicao, string> = {
  get solicitada() {
    return t(
      "This request already exists.",
      "Esta reposição já foi solicitada.",
      "Esta solicitud ya existe.",
    );
  },
  get assumida() {
    return t(
      "Only pending requests can be claimed.",
      "Só é possível assumir uma reposição que ainda está solicitada.",
      "Solo se pueden aceptar solicitudes pendientes.",
    );
  },
  get despachada() {
    return t(
      "Claim the request before dispatching it.",
      "Só é possível despachar uma reposição que já foi assumida.",
      "Acepta la solicitud antes de enviarla.",
    );
  },
  get recebida() {
    return t(
      "Wait for dispatch before confirming receipt.",
      "Só é possível confirmar o recebimento depois do despacho.",
      "Espera al envío para confirmar la recepción.",
    );
  },
  get cancelada() {
    return t(
      "You can only cancel before the central team claims the request.",
      "Só é possível cancelar antes de a central assumir.",
      "Solo puedes cancelar antes de que el equipo central acepte la solicitud.",
    );
  },
};

const quantityError = () => t("Enter a quantity.", "Informe a quantidade.", "Indica la cantidad.");
const supplyError = () => t("Choose a supply.", "Escolha o insumo.", "Elige un insumo.");
const locationError = () =>
  t("Select a location.", "Informe o ponto que está pedindo.", "Elige el punto de entrega.");
const requesterError = () =>
  t("Enter the requester's name.", "Informe quem está pedindo.", "Indica quién hace la solicitud.");
const itemsError = () =>
  t("Add at least one supply.", "Inclua pelo menos um insumo.", "Añade al menos un insumo.");

// Zod callbacks use the language active at validation time.
export const novaReposicaoSchema = z.object(
  {
    local: z.string({ error: locationError }).trim().min(1, { error: locationError }),
    solicitante: z.string({ error: requesterError }).trim().min(1, { error: requesterError }),
    prioridade: z.enum(["normal", "urgente"], {
      error: () => t("Select a priority.", "Escolha a prioridade.", "Elige la prioridad."),
    }),
    observacao: z
      .string({
        error: () =>
          t("Use text for the note.", "Use texto na observação.", "Escribe la nota como texto."),
      })
      .trim()
      .max(OBSERVACAO_MAXIMA, {
        error: () =>
          t(
            `Use up to ${OBSERVACAO_MAXIMA} characters for the note.`,
            `A observação pode ter até ${OBSERVACAO_MAXIMA} caracteres.`,
            `Usa hasta ${OBSERVACAO_MAXIMA} caracteres en la nota.`,
          ),
      }),
    itens: z
      .array(
        z.object(
          {
            insumoId: z.string({ error: supplyError }).min(1, { error: supplyError }),
            quantidade: z
              .number({ error: quantityError })
              .int({
                error: () =>
                  t("Use a whole number.", "Use um número inteiro.", "Usa un número entero."),
              })
              .min(1, {
                error: () =>
                  t(
                    "The minimum quantity is 1.",
                    "A quantidade mínima é 1.",
                    "La cantidad mínima es 1.",
                  ),
              })
              .max(QUANTIDADE_MAXIMA, {
                error: () =>
                  t(
                    `The maximum quantity is ${QUANTIDADE_MAXIMA}.`,
                    `A quantidade máxima é ${QUANTIDADE_MAXIMA}.`,
                    `La cantidad máxima es ${QUANTIDADE_MAXIMA}.`,
                  ),
              }),
          },
          { error: supplyError },
        ),
        { error: itemsError },
      )
      .min(1, { error: itemsError })
      .max(ITENS_MAXIMOS, {
        error: () =>
          t(
            `Add up to ${ITENS_MAXIMOS} supplies per request.`,
            `Inclua no máximo ${ITENS_MAXIMOS} insumos por reposição.`,
            `Añade hasta ${ITENS_MAXIMOS} insumos por solicitud.`,
          ),
      }),
  },
  { error: () => t("Review the request.", "Revise o pedido.", "Revisa la solicitud.") },
);

export type ErrosNovaReposicao = {
  geral?: string;
  observacao?: string;
  /** One message per item, in the same order as the form. */
  itens: (string | undefined)[];
};

/** Validate both the request shape and the uniqueness and availability of each supply. */
export function validarNovaReposicao(
  input: unknown,
  catalog: readonly Insumo[],
): ErrosNovaReposicao | null {
  const errors: ErrosNovaReposicao = { itens: [] };
  const result = novaReposicaoSchema.safeParse(input);
  if (!result.success) {
    for (const issue of result.error.issues) {
      const [field, index] = issue.path;
      if (field === "itens" && typeof index === "number") {
        errors.itens[index] ??= issue.message;
      } else if (field === "observacao") {
        errors.observacao ??= issue.message;
      } else {
        errors.geral ??= issue.message;
      }
    }
    return errors;
  }

  const seen = new Set<string>();
  result.data.itens.forEach((item, index) => {
    const supply = catalog.find((s) => s.id === item.insumoId);
    const min = supply?.minQuantity ?? 1;
    const max = supply?.maxQuantity ?? QUANTIDADE_MAXIMA;
    if (!supply) {
      errors.itens[index] = t(
        "This supply is no longer in the catalog.",
        "Este insumo não está no catálogo.",
        "Este insumo ya no está en el catálogo.",
      );
    } else if (item.quantidade < min || item.quantidade > max) {
      errors.itens[index] = t(
        "Choose between " + min + " and " + max + " units.",
        "Escolha entre " + min + " e " + max + " unidades.",
        "Elige entre " + min + " y " + max + " unidades.",
      );
    } else if (seen.has(item.insumoId)) {
      errors.itens[index] = t(
        "This supply is already listed. Adjust its quantity above.",
        "Este insumo já está na lista. Ajuste a quantidade na linha acima.",
        "Este insumo ya está en la lista. Ajusta la cantidad de arriba.",
      );
    }
    seen.add(item.insumoId);
  });
  return errors.itens.length ? errors : null;
}
