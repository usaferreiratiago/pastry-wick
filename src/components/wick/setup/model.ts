import type { Cart, Member, SetupData, Supply, useSetup } from "@/hooks/use-setup";
import type { Reposicao } from "@/lib/api";
import { t } from "@/lib/i18n";
import { supplyName } from "@/lib/reposicao/presentation";
import type { Sessao } from "@/lib/sessao";

export type SetupSection =
  "overview" | "carts" | "supplies" | "team" | "supplier-members" | "audit" | "chat";

export type PageView =
  "new" | "detail" | "edit" | "saved" | "code" | "members" | "member-new" | "member-edit";

export type Page = {
  section: SetupSection;
  view?: PageView | undefined;
  id?: string | undefined;
  cartId?: string | undefined;
  supplierId?: string | undefined;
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

export type SupplierContactRecord = {
  id: string;
  fullName: string;
  email?: string | undefined;
  role?: "operator" | "dispatch" | "manager" | undefined;
  status?: "INVITED" | "ACTIVE" | "SUSPENDED" | undefined;
  supplierId?: string | undefined;
  cpf?: string | undefined;
  cnpj?: string | undefined;
  phone?: string | undefined;
  pixKey?: string | undefined;
  avatarUrl?: string | undefined;
};

export type SetupDataWithSupplierContacts = SetupData & {
  supplierContacts?: SupplierContactRecord[] | undefined;
  supplierMembers?: SupplierContactRecord[] | undefined;
};

export type TaxIdCountry = "BR" | "OTHER";

export type MemberExtraFields = {
  taxIdCountry?: TaxIdCountry | undefined;
  cpf?: string | undefined;
  cnpj?: string | undefined;
  phone?: string | undefined;
  ssn?: string | undefined;
  pixKey?: string | undefined;
  avatarUrl?: string | undefined;
};

export type AccessRole = Member["role"] | "administrator";

export const ACCESS_ROLE_ORDER: readonly AccessRole[] = [
  "operator",
  "dispatch",
  "manager",
  "administrator",
] as const;

export type RoleCapabilities = {
  viewAll: boolean;
  audit: boolean;
  chat: boolean;
  manageDispatch: boolean;
  manageOperator: boolean;
  manageManager: boolean;
  ownerFullPower: boolean;
};

export function roleCapabilities(role: AccessRole): RoleCapabilities {
  if (role === "administrator") {
    return {
      viewAll: true,
      audit: true,
      chat: true,
      manageDispatch: true,
      manageOperator: true,
      manageManager: true,
      ownerFullPower: true,
    };
  }
  if (role === "manager") {
    return {
      viewAll: false,
      audit: false,
      chat: true,
      manageDispatch: true,
      manageOperator: true,
      manageManager: false,
      ownerFullPower: false,
    };
  }
  if (role === "dispatch") {
    return {
      viewAll: false,
      audit: false,
      chat: true,
      manageDispatch: false,
      manageOperator: false,
      manageManager: false,
      ownerFullPower: false,
    };
  }
  return {
    viewAll: false,
    audit: false,
    chat: true,
    manageDispatch: false,
    manageOperator: false,
    manageManager: false,
    ownerFullPower: false,
  };
}

export function sectionName(section: SetupSection) {
  return {
    overview: t("Set up dispatch", "Configurar a central", "Configurar la central"),
    carts: t("Carts", "Carrinhos", "Carritos"),
    supplies: t("Supplies", "Insumos", "Insumos"),
    team: t("Team and access", "Equipe e acessos", "Equipo y acceso"),
    "supplier-members": t(
      "Members Suppliers and access",
      "Membros fornecedores e acessos",
      "Miembros proveedores y accesos",
    ),
    audit: t("Audit log", "Auditoria do sistema", "Auditoría del sistema"),
    chat: t("Chat", "Chat", "Chat"),
  }[section];
}

export function addLabel(section: SetupSection) {
  return {
    overview: sectionName("overview"),
    carts: t("New cart", "Novo carrinho", "Nuevo carrito"),
    supplies: t("New supply", "Novo insumo", "Nuevo insumo"),
    team: t("Create access", "Criar acesso", "Crear acceso"),
    "supplier-members": t(
      "New supplier contact",
      "Novo contato do fornecedor",
      "Nuevo contacto del proveedor",
    ),
    audit: t("Export audit", "Exportar auditoria", "Exportar auditoría"),
    chat: t("New group", "Novo grupo", "Nuevo grupo"),
  }[section];
}

export function pageTitle(page: Page, data: SetupData | undefined) {
  if (page.view === "new") return addLabel(page.section);
  if (page.view === "edit") {
    if (page.section === "carts") return t("Edit cart", "Editar carrinho", "Editar carrito");
    if (page.section === "supplies") return t("Edit supply", "Editar insumo", "Editar insumo");
    if (page.section === "supplier-members") {
      return t(
        "Edit supplier contact",
        "Editar contato do fornecedor",
        "Editar contacto del proveedor",
      );
    }
    return t("Edit access", "Editar acesso", "Editar acceso");
  }
  if (page.view === "code") return t("Access code", "Código de acesso", "Código de acceso");
  if (page.view === "members") {
    return t(
      "Members Suppliers and access",
      "Membros fornecedores e acessos",
      "Miembros proveedores y accesos",
    );
  }
  if (page.view === "member-new") {
    return t("New supplier contact", "Novo contato do fornecedor", "Nuevo contacto del proveedor");
  }
  if (page.view === "member-edit") {
    return t(
      "Edit supplier contact",
      "Editar contato do fornecedor",
      "Editar contacto del proveedor",
    );
  }
  if (page.id) {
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
    if (page.section === "supplier-members") {
      const extData = data as SetupDataWithSupplierContacts | undefined;
      const contacts = extData?.supplierContacts ?? extData?.supplierMembers ?? [];
      const contact = contacts.find((m) => m.id === page.id);
      if (contact) return contact.fullName;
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
  const query = fullAddress(cart).trim();
  if (!query) return null;
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}

export function googleMapsEmbedUrl(cart: Pick<Cart, "street" | "number" | "district" | "city">) {
  const query = fullAddress(cart).trim();
  if (!query) return null;
  return `https://maps.google.com/maps?q=${encodeURIComponent(query)}&t=k&z=17&ie=UTF8&iwloc=&output=embed`;
}

export const packageUnit = (s: Pick<Supply, "packaging" | "content">) =>
  [s.packaging, s.content].filter(Boolean).join(" de ");

export function roleLabel(role: AccessRole) {
  return {
    operator: t("Operator", "Operador", "Operador"),
    dispatch: t("Dispatcher", "Atendente da central", "Responsable de despacho"),
    manager: t("Manager", "Gestor", "Gestor"),
    administrator: t("Administrator", "Administrador", "Administrador"),
  }[role];
}

export function formatCpf(value: string | null | undefined) {
  if (typeof value !== "string") return "";
  const digits = value.replace(/\D+/g, "").slice(0, 11);
  return digits
    .replace(/(\d{3})(\d)/, "$1.$2")
    .replace(/(\d{3})(\d)/, "$1.$2")
    .replace(/(\d{3})(\d{1,2})$/, "$1-$2");
}

export function isValidCpf(value: string | null | undefined) {
  if (typeof value !== "string") return false;
  const digits = value.replace(/\D+/g, "");
  if (digits.length !== 11 || /^(\d)\1{10}$/.test(digits)) return false;

  let sum = 0;
  for (let i = 0; i < 9; i++) sum += Number(digits[i]) * (10 - i);
  let check = (sum * 10) % 11;
  if (check === 10) check = 0;
  if (check !== Number(digits[9])) return false;

  sum = 0;
  for (let i = 0; i < 10; i++) sum += Number(digits[i]) * (11 - i);
  check = (sum * 10) % 11;
  if (check === 10) check = 0;
  return check === Number(digits[10]);
}

export function normalizeCnpjAlnum(value: string | null | undefined) {
  if (typeof value !== "string") return "";
  return value
    .replace(/[^A-Za-z0-9]+/g, "")
    .toUpperCase()
    .slice(0, 14);
}

export function formatCnpjAlnum(value: string | null | undefined) {
  const chars = normalizeCnpjAlnum(value);
  return chars
    .replace(/^([A-Z0-9]{2})([A-Z0-9])/, "$1.$2")
    .replace(/^([A-Z0-9]{2})\.([A-Z0-9]{3})([A-Z0-9])/, "$1.$2.$3")
    .replace(/\.([A-Z0-9]{3})([A-Z0-9])/, ".$1/$2")
    .replace(/([A-Z0-9]{4})([A-Z0-9]{1,2})$/, "$1-$2");
}

function charToCnpjValue(ch: string) {
  const code = ch.charCodeAt(0);
  if (code >= 48 && code <= 57) return code - 48;
  return code - 55;
}

export function isValidCnpjAlnum(value: string | null | undefined) {
  const chars = normalizeCnpjAlnum(value);
  if (chars.length !== 14 || /^([A-Z0-9])\1{13}$/.test(chars)) return false;

  const weights1 = [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
  const weights2 = [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];

  if (/^\d{14}$/.test(chars)) {
    const calcNum = (base: string, weights: number[]) => {
      let sum = 0;
      for (let i = 0; i < weights.length; i++) sum += Number(base[i]) * weights[i]!;
      const mod = sum % 11;
      return mod < 2 ? 0 : 11 - mod;
    };
    const d1 = calcNum(chars.slice(0, 12), weights1);
    if (d1 !== Number(chars[12])) return false;
    const d2 = calcNum(chars.slice(0, 13), weights2);
    return d2 === Number(chars[13]);
  }

  const calcAlnum = (base: string, weights: number[]) => {
    let sum = 0;
    for (let i = 0; i < weights.length; i++) sum += charToCnpjValue(base[i]!) * weights[i]!;
    const mod = sum % 11;
    return mod < 2 ? 0 : 11 - mod;
  };
  const d1 = calcAlnum(chars.slice(0, 12), weights1);
  if (d1 !== charToCnpjValue(chars[12]!)) return false;
  const d2 = calcAlnum(chars.slice(0, 13), weights2);
  return d2 === charToCnpjValue(chars[13]!);
}

export function formatSsn(value: string | null | undefined) {
  if (typeof value !== "string") return "";
  const digits = value.replace(/\D+/g, "").slice(0, 9);
  return digits.replace(/(\d{3})(\d)/, "$1-$2").replace(/(\d{3}-\d{2})(\d)/, "$1-$2");
}

export function isValidSsn(value: string | null | undefined) {
  if (typeof value !== "string") return false;
  const digits = value.replace(/\D+/g, "");
  return digits.length === 9 && !/^0{9}$/.test(digits);
}
