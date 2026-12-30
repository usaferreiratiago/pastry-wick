import type { Reposicao, StatusReposicao } from "@/lib/api";
import { translateSeedNote } from "@/lib/api/seed";
import { getLocale, localTime, t } from "@/lib/i18n";
import { cartName, quantityLabel as quantity } from "@/lib/reposicao/presentation";
import type { Sessao } from "@/lib/sessao";

export function stageLabel(status: StatusReposicao) {
  const labels = {
    solicitada: t("Requested", "Solicitado", "Solicitado"),
    assumida: t("Being prepared", "Em separação", "En preparación"),
    despachada: t("On the way", "A caminho", "En camino"),
    recebida: t("Received", "Recebido", "Recibido"),
    cancelada: t("Canceled", "Cancelado", "Cancelado"),
  };
  return labels[status];
}

export const orderNumber = (r: Reposicao) => r.codigo.replace(/^REP-/, "#");
export const shortName = (location: string) => location.replace(/^(Carrinho|Cart|Carrito)\s+/i, "");
export const cartLabel = (r: Reposicao) => shortName(r.local);
export const destination = (r: Reposicao) => cartName(r.local);
export const initials = (name: string) =>
  name
    .trim()
    .split(/\s+/)
    .filter((p) => p.length > 2)
    .slice(0, 2)
    .map((p) => p[0])
    .join("")
    .toUpperCase() || name.slice(0, 2).toUpperCase();

export const time = (value: number | string) => localTime(new Date(value).toISOString());
export const dateTime = (iso: string) =>
  new Intl.DateTimeFormat(getLocale(), {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(iso));

export function elapsed(iso: string, now: number) {
  const min = Math.floor((now - Date.parse(iso)) / 60_000);
  if (min < 1) return t("now", "agora", "ahora");
  const interval = min < 60 ? min + " min" : Math.floor(min / 60) + " h";
  return t(interval + " ago", "há " + interval, "hace " + interval);
}

export function suggestedArrival() {
  const date = new Date(Date.now() + 15 * 60_000);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}

export function canDispatch(r: Reposicao, session: Sessao) {
  return (
    r.status === "assumida" &&
    (r.responsavelId ? r.responsavelId === session.userId : r.responsavel === session.nome)
  );
}

export function summary(r: Reposicao) {
  const [first, ...others] = r.itens;
  if (!first) return t("No items", "Sem itens", "Sin artículos");
  return quantity(first) + (others.length ? " +" + others.length : "");
}

// Only localize the built-in examples. Never rewrite notes entered by an operator.
export function note(r: Reposicao) {
  return r.id.startsWith("rep-exemplo-") ? translateSeedNote(r.observacao) : r.observacao;
}
