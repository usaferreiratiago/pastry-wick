import type { Cart, Member, SetupData, Supply, useSetup } from "@/hooks/use-setup";
import type { Reposicao } from "@/lib/api";
import { t } from "@/lib/i18n";
import { supplyName } from "@/lib/reposicao/presentation";
import type { Sessao } from "@/lib/sessao";

export type SetupSection = "overview" | "carts" | "supplies" | "team";
export type Page = {
  section: SetupSection;
  view?: "new" | "detail" | "edit" | "saved" | "code";
  id?: string;
  cartId?: string;
};
export type SetupProps = {
  session: Sessao;
  orders: Reposicao[];
  openOrder: (order: Reposicao) => void;
  openQueue: () => void;
  page: Page;
  go: (page: Page) => void;
};
export type Controls = SetupProps & {
  data: SetupData;
  api: ReturnType<typeof useSetup>;
};

export function sectionName(section: SetupSection) {
  return {
    overview: t("Set up dispatch", "Configurar a central", "Configurar la central"),
    carts: t("Carts", "Carrinhos", "Carritos"),
    supplies: t("Supplies", "Insumos", "Insumos"),
    team: t("Team and access", "Equipe e acessos", "Equipo y acceso"),
  }[section];
}

export function addLabel(section: SetupSection) {
  return {
    overview: sectionName("overview"),
    carts: t("New cart", "Novo carrinho", "Nuevo carrito"),
    supplies: t("New supply", "Novo insumo", "Nuevo insumo"),
    team: t("Create access", "Criar acesso", "Crear acceso"),
  }[section];
}

export function pageTitle(page: Page, data: SetupData | undefined) {
  if (page.view === "new") return addLabel(page.section);
  if (page.view === "edit") {
    if (page.section === "carts") return t("Edit cart", "Editar carrinho", "Editar carrito");
    if (page.section === "supplies") return t("Edit supply", "Editar insumo", "Editar insumo");
    return t("Edit access", "Editar acesso", "Editar acceso");
  }
  if (page.view === "code") return t("Access code", "Código de acesso", "Código de acceso");
  if (page.id && page.view) {
    if (page.section === "carts") {
      const cart = data?.carts.find((c) => c.id === page.id);
      if (cart) return cartTitle(cart);
    }
    if (page.section === "supplies") {
      const supply = data?.supplies.find((s) => s.id === page.id);
      if (supply) return supplyName(supply.name);
    }
    if (page.section === "team") {
      const member = data?.members.find((m) => m.id === page.id);
      if (member) return member.fullName;
    }
  }
  return sectionName(page.section);
}

export function cartTitle({ name, code }: Pick<Cart, "name" | "code">) {
  return [code, name].filter(Boolean).join(" · ");
}

export const streetAddress = (cart: Pick<Cart, "street" | "number">) =>
  [cart.street, cart.number].filter(Boolean).join(", ");

export const districtAddress = (cart: Pick<Cart, "district" | "city">) =>
  [cart.district, cart.city].filter(Boolean).join(", ");

export const fullAddress = (cart: Pick<Cart, "street" | "number" | "district" | "city">) =>
  [streetAddress(cart), districtAddress(cart)].filter(Boolean).join(", ");

export function googleMapsUrl(cart: Pick<Cart, "street" | "number" | "district" | "city">) {
  const query = fullAddress(cart);
  if (!query) return null;
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}

export function googleMapsEmbedUrl(cart: Pick<Cart, "street" | "number" | "district" | "city">) {
  const query = fullAddress(cart);
  if (!query) return null;
  return `https://maps.google.com/maps?q=${encodeURIComponent(query)}&t=k&z=17&ie=UTF8&iwloc=&output=embed`;
}

export const packageUnit = (s: Pick<Supply, "packaging" | "content">) =>
  [s.packaging, s.content].filter(Boolean).join(" de ");

export function roleLabel(role: Member["role"]) {
  return {
    operator: t("Operator", "Operador", "Operador"),
    dispatch: t("Dispatcher", "Atendente da central", "Responsable de despacho"),
    manager: t("Manager", "Gestor", "Administrador"),
  }[role];
}
