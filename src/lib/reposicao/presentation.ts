import type { ItemReposicao } from "@/lib/api";
import { getLocale, t } from "@/lib/i18n";

const supplies = [
  { icon: "ice", labels: ["Ice", "Gelo", "Hielo"] },
  { icon: "dough", labels: ["Pastry dough", "Massa de pastel", "Masa para empanadas"] },
  { icon: "sugarcane", labels: ["Sugarcane", "Cana", "Caña de azúcar"] },
  { icon: "oil", labels: ["Oil", "Óleo", "Aceite"] },
] as const;

function key(name: string) {
  return name
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

// Only translate known labels. Do not replace custom names entered by a business.
export function supplyName(name: string) {
  const supply = supplies.find(({ labels }) => labels.some((label) => key(label) === key(name)));
  return supply ? t(supply.labels[0], supply.labels[1], supply.labels[2]) : name;
}

export function supplyImage(name: string) {
  const value = key(name);
  const supply = supplies.find(({ labels }) =>
    labels.some((label) => value === key(label) || value.startsWith(key(label) + " ")),
  );
  return "/wick/" + (supply?.icon ?? "box") + ".svg";
}

const packages = [
  ["bag", "bags", "saco", "sacos", "bolsa", "bolsas"],
  ["roll", "rolls", "rolo", "rolos", "rollo", "rollos"],
  ["bundle", "bundles", "feixe", "feixes", "manojo", "manojos"],
  ["bottle", "bottles", "garrafa", "garrafas", "botella", "botellas"],
  ["bale", "bales", "fardo", "fardos", "fardo", "fardos"],
  ["box", "boxes", "caixa", "caixas", "caja", "cajas"],
  ["pack", "packs", "pacote", "pacotes", "paquete", "paquetes"],
  ["unit", "units", "unidade", "unidades", "unidad", "unidades"],
  ["jug", "jugs", "galão", "galões", "garrafa", "garrafas"],
] as const;

function packageInfo(raw: string) {
  const unit = raw.trim();
  const parts = /^(?<name>\S+)(?: de (?<size>.+))?$/i.exec(unit)?.groups;
  const name = parts?.["name"]?.toLowerCase();
  const labels = packages.find(([en, , pt, , es]) => name === pt || name === en || name === es);
  return { labels, size: parts?.["size"] };
}

export function quantityLabel(item: Pick<ItemReposicao, "nome" | "unidadeMedida" | "quantidade">) {
  const { labels } = packageInfo(item.unidadeMedida);
  const count = item.quantidade;
  const displayName = supplyName(item.nome);
  if (!labels) return count + " × " + displayName;
  const name = displayName.toLocaleLowerCase(getLocale());
  const unit =
    count === 1 ? t(labels[0], labels[2], labels[4]) : t(labels[1], labels[3], labels[5]);
  return count + " " + unit + t(" of ", " de ", " de ") + name;
}

export function packaging(raw: string) {
  const { labels, size } = packageInfo(raw);
  // The API keeps the legacy " de " separator in each package snapshot.
  if (!labels) return t(raw.replace(" de ", " · "), raw, raw);
  const english =
    size && /^\d+(?:[.,]\d+)?\s*(?:kg|g|l|ml|lb|oz)$/i.test(size)
      ? size + " " + labels[0]
      : labels[0] + " · " + size;
  const text = size
    ? t(english, labels[2] + " de " + size, labels[4] + " de " + size)
    : t(labels[0], labels[2], labels[4]);
  return text.charAt(0).toLocaleUpperCase(getLocale()) + text.slice(1);
}

export function cartName(location: string) {
  const prefix = t("Cart ", "Carrinho ", "Carrito ");
  return /^\d/.test(location)
    ? prefix + location
    : location.replace(/^(Carrinho|Cart|Carrito)\s+/i, prefix);
}

export function duration(start: string, end: string) {
  const minutes = Math.max(0, Math.floor((Date.parse(end) - Date.parse(start)) / 60_000));
  if (!minutes) return "< 1 min";
  if (minutes < 60) return minutes + " min";
  return Math.floor(minutes / 60) + " h " + (minutes % 60) + " min";
}
