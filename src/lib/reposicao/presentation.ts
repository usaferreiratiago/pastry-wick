import type { ItemReposicao } from "@/lib/api";
import { getLocale, t } from "@/lib/i18n";

type SupplyLocale = 0 | 1 | 2;

interface SupplyEntry {
  readonly icon: string;
  readonly labels: readonly [string, string, string];
  readonly aliases?: readonly RegExp[];
}

export const SUPPLY_ICONS = [
  "ice",
  "dough",
  "pastel",
  "sugarcane",
  "oil",
  "coconut",
  "juice",
  "soda",
  "water",
  "beer",
  "box",
  "cart",
] as const;

export type SupplyIcon = (typeof SUPPLY_ICONS)[number];

const supplies: readonly SupplyEntry[] = [
  {
    icon: "ice",
    labels: ["Ice", "Gelo", "Hielo"],
    aliases: [/^gelos?$/i, /^ice$/i, /^hielos?$/i],
  },
  {
    icon: "pastel",
    labels: ["Pastel", "Pastel", "Pastel"],
    aliases: [/^pasteis?$/i, /^pastel(es)?$/i, /^empanada(s)?$/i],
  },
  {
    icon: "dough",
    labels: ["Pastry dough", "Massa de pastel", "Masa para empanadas"],
    aliases: [
      /^massa(s)?(\s+de\s+pastel)?$/i,
      /^(pastry\s+)?dough$/i,
      /^masa(\s+para\s+empanadas)?$/i,
    ],
  },
  {
    icon: "sugarcane",
    labels: ["Sugarcane", "Cana", "Caña de azúcar"],
    aliases: [/^cana(\s+de\s+acucar)?$/i, /^sugarcane$/i, /^cana(\s+de\s+azucar)?$/i],
  },
  {
    icon: "oil",
    labels: ["Oil", "Óleo", "Aceite"],
    aliases: [/^oleos?$/i, /^oils?$/i, /^aceites?$/i],
  },
  {
    icon: "coconut",
    labels: ["Coconut water", "Água de coco", "Agua de coco"],
    aliases: [/^agua\s+de\s+coco$/i, /^coconut\s+water$/i],
  },
  {
    icon: "coconut",
    labels: ["Coconut", "Coco", "Coco"],
    aliases: [/^cocos?$/i, /^coconuts?$/i],
  },
  {
    icon: "juice",
    labels: ["Juice", "Suco", "Jugo"],
    aliases: [/^sucos?$/i, /^juices?$/i, /^jugos?$/i],
  },
  {
    icon: "soda",
    labels: ["Soda", "Refrigerante", "Refresco"],
    aliases: [/^refrigerantes?$/i, /^sodas?$/i, /^refrescos?$/i, /^guaranas?$/i],
  },
  {
    icon: "water",
    labels: ["Water", "Água", "Agua"],
    aliases: [/^aguas?(\s+minerais?)?$/i, /^waters?$/i, /^agua\s+mineral$/i],
  },
  {
    icon: "beer",
    labels: ["Beer", "Cerveja", "Cerveza"],
    aliases: [/^cervejas?$/i, /^beers?$/i, /^cervezas?$/i],
  },
];

function key(name: string) {
  return name
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ");
}

function findSupply(name: string, matchPrefix = false): SupplyEntry | undefined {
  const normalized = key(name);
  if (!normalized) return undefined;

  const exactLabel = supplies.find(({ labels }) =>
    labels.some((label) => key(label) === normalized),
  );
  if (exactLabel) return exactLabel;

  const exactAlias = supplies.find(({ aliases }) =>
    aliases?.some((pattern) => pattern.test(normalized)),
  );
  if (exactAlias) return exactAlias;

  if (!matchPrefix) return undefined;

  const prefixLabel = supplies.find(({ labels }) =>
    labels.some((label) => {
      const k = key(label);
      return normalized === k || normalized.startsWith(k + " ");
    }),
  );
  if (prefixLabel) return prefixLabel;

  return supplies.find(({ aliases }) =>
    aliases?.some((pattern) => {
      const source = pattern.source.replace(/^\^|\$$/g, "");
      return new RegExp(`^(?:${source})(?:\\s|$)`, "i").test(normalized);
    }),
  );
}

function localeIndex(): SupplyLocale {
  const locale = getLocale().toLowerCase();
  if (locale.startsWith("pt")) return 1;
  if (locale.startsWith("es")) return 2;
  return 0;
}

// Only translate known labels. Do not replace custom names entered by a business.
export function supplyName(name: string) {
  const supply = findSupply(name, false);
  if (!supply) return name;
  return t(supply.labels[0], supply.labels[1], supply.labels[2]);
}

export function supplyImage(name: string, icon?: string | undefined) {
  if (icon && icon.trim()) {
    const clean = icon.trim();
    if (clean.startsWith("/wick/") || clean.startsWith("http")) return clean;
    return "/wick/" + clean.replace(/\.svg$/i, "") + ".svg";
  }
  const supply = findSupply(name, true);
  return "/wick/" + (supply?.icon ?? "box") + ".svg";
}

export function supplyLabelByLocale(name: string, locale: SupplyLocale = localeIndex()) {
  const supply = findSupply(name, false);
  return supply ? supply.labels[locale] : name;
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

function translateSize(rawSize: string): string {
  const trimmed = rawSize.trim();
  const match = /^(\d+(?:[.,]\d+)?)\s*(.+)$/.exec(trimmed);
  if (!match) return trimmed;

  const amount = match[1] ?? trimmed;
  const unitKey = key(match[2] ?? "");

  if (
    unitKey === "unidades" ||
    unitKey === "unidade" ||
    unitKey === "units" ||
    unitKey === "unit" ||
    unitKey === "unidades"
  ) {
    const count = Number(amount.replace(",", "."));
    if (count === 1) return `${amount} ${t("unit", "unidade", "unidad")}`;
    return `${amount} ${t("units", "unidades", "unidades")}`;
  }

  return `${amount} ${match[2]?.trim() ?? ""}`.trim();
}

function packageInfo(raw: string) {
  const unit = raw.trim();
  const parts = /^(?<name>\S+?)(?:\s+(?:de|of|·)\s+(?<size>.+))?$/i.exec(unit)?.groups;
  const name = parts?.["name"] ? key(parts["name"]) : undefined;
  const labels = name
    ? packages.find(([en, enPl, pt, ptPl, es, esPl]) =>
        [en, enPl, pt, ptPl, es, esPl].some((variant) => key(variant) === name),
      )
    : undefined;
  return { labels, size: parts?.["size"]?.trim() };
}

export function quantityLabel(item: Pick<ItemReposicao, "nome" | "unidadeMedida" | "quantidade">) {
  const { labels, size } = packageInfo(item.unidadeMedida);
  const count = item.quantidade;
  const displayName = supplyName(item.nome);
  if (!labels) return count + " × " + displayName;

  const name = displayName.toLocaleLowerCase(getLocale());
  const unit =
    count === 1 ? t(labels[0], labels[2], labels[4]) : t(labels[1], labels[3], labels[5]);
  const localizedSize = size ? ` (${translateSize(size)})` : "";

  return count + " " + unit + localizedSize + t(" of ", " de ", " de ") + name;
}

export function packaging(raw: string) {
  const { labels, size } = packageInfo(raw);
  if (!labels) return t(raw.replace(/\s+de\s+/i, " · "), raw, raw);

  const localizedSize = size ? translateSize(size) : undefined;
  const english = localizedSize
    ? /^\d+(?:[.,]\d+)?\s*(?:kg|g|l|ml|lb|oz)$/i.test(localizedSize)
      ? localizedSize + " " + labels[0]
      : labels[0] + " · " + localizedSize
    : labels[0];

  const text = localizedSize
    ? t(english, labels[2] + " de " + localizedSize, labels[4] + " de " + localizedSize)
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
