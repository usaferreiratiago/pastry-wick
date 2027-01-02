import { useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  Boxes,
  ChevronRight,
  Package,
  Pencil,
  Search,
  Smartphone,
  Users,
  X,
} from "lucide-react";
import type { Member, Supply } from "@/hooks/use-setup";
import { t } from "@/lib/i18n";
import { packaging, quantityLabel, supplyImage, supplyName } from "@/lib/reposicao/presentation";
import {
  Badge,
  Banner,
  Editor,
  Field,
  Info,
  Ledger,
  LedgerRow,
  PanelTitle,
  Row,
  Success,
  Toggle,
} from "./shared";
import { packageUnit, type Controls } from "./model";
import {
  SupplierMemberAvatar,
  SuppliersMembersForm,
  type SupplierMember,
  type SupplierMemberInput,
} from "./suppliers-members-form";

type SupplyWithIcon = Supply & { icon?: string | undefined };
type SupplyDraftInput = Omit<Supply, "id"> & {
  id?: string | undefined;
  icon?: string | undefined;
};

type SuppliesApiExtension = {
  saveSupplierMember?: (payload: SupplierMemberInput) => Promise<SupplierMember>;
  inviteSupplierMember?: (member: SupplierMember) => Promise<void>;
  inviteMember?: (member: Member) => Promise<void>;
  supplierMembers?: SupplierMember[];
};

type SupplierTeamMode = "catalog" | "members" | "new" | "edit";

const PACKAGE_OPTIONS = [
  { key: "bag", label: () => packaging("bag") },
  { key: "box", label: () => packaging("box") },
  { key: "bottle", label: () => packaging("bottle") },
  { key: "bundle", label: () => packaging("bundle") },
  { key: "roll", label: () => packaging("roll") },
  { key: "pack", label: () => packaging("pack") },
  { key: "unit", label: () => packaging("unit") },
  { key: "jug", label: () => t("Jug", "Galão", "Garrafa") },
  { key: "bale", label: () => t("Bale", "Fardo", "Paca") },
] as const;

const SUPPLY_ICON_OPTIONS = [
  { value: "/wick/dough.svg", src: "/wick/dough.svg", label: () => t("Dough", "Massa", "Masa") },
  {
    value: "/wick/pastel.svg",
    src: "/wick/pastel.svg",
    label: () => t("Pastel", "Pastel", "Pastel"),
  },
  { value: "/wick/oil.svg", src: "/wick/oil.svg", label: () => t("Oil", "Óleo", "Aceite") },
  { value: "/wick/ice.svg", src: "/wick/ice.svg", label: () => t("Ice", "Gelo", "Hielo") },
  {
    value: "/wick/sugarcane.svg",
    src: "/wick/sugarcane.svg",
    label: () => t("Sugarcane", "Cana", "Caña"),
  },
  {
    value: "/wick/coconut.svg",
    src: "/wick/coconut.svg",
    label: () => t("Coconut", "Coco", "Coco"),
  },
  { value: "/wick/juice.svg", src: "/wick/juice.svg", label: () => t("Juice", "Suco", "Jugo") },
  {
    value: "/wick/soda.svg",
    src: "/wick/soda.svg",
    label: () => t("Soda", "Refrigerante", "Refresco"),
  },
  { value: "/wick/water.svg", src: "/wick/water.svg", label: () => t("Water", "Água", "Agua") },
  { value: "/wick/beer.svg", src: "/wick/beer.svg", label: () => t("Beer", "Cerveja", "Cerveza") },
  { value: "/wick/box.svg", src: "/wick/box.svg", label: () => t("Box", "Caixa", "Caja") },
  { value: "/wick/cart.svg", src: "/wick/cart.svg", label: () => t("Cart", "Carrinho", "Carrito") },
] as const;

const SUPPLY_NAME_ALIASES: Array<[RegExp, () => string]> = [
  [/^coco$/i, () => t("Coconut", "Coco", "Coco")],
  [/^coconut$/i, () => t("Coconut", "Coco", "Coco")],
  [/^(agua de coco|coconut water)$/i, () => t("Coconut water", "Água de coco", "Agua de coco")],
];

const packageLabel = () => t("Packaging", "Embalagem", "Envase");
const availableLabel = () => t("Available", "Disponível", "Disponible");
const perOrder = () => t("Per order", "Por pedido", "Por pedido");
const backLabel = () => t("Back to catalog", "Voltar ao catálogo", "Volver al catálogo");
const catalog = () => t("Replenishment catalog", "Catálogo de reposição", "Catálogo de reposición");

function getAuthHeaders(): HeadersInit {
  const token =
    typeof window !== "undefined" ? window.localStorage.getItem("wick.access_token") : null;
  return {
    Accept: "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

async function fetchSupplierMembersApi(supplierId: string): Promise<SupplierMember[]> {
  const query = supplierId ? `?supplierId=${encodeURIComponent(supplierId)}` : "";
  const res = await fetch(`/api/v1/supplier-members${query}`, {
    method: "GET",
    credentials: "include",
    headers: getAuthHeaders(),
  });
  if (res.status === 404) return [];
  if (!res.ok) {
    const body = (await res.json().catch(() => null)) as { message?: string } | null;
    throw new Error(body?.message || `HTTP ${res.status}`);
  }
  const body = (await res.json()) as { data?: SupplierMember[] } | SupplierMember[];
  if (Array.isArray(body)) return body;
  return Array.isArray(body.data) ? body.data : [];
}

async function persistSupplierMemberApi(payload: SupplierMemberInput): Promise<SupplierMember> {
  const isUpdate = Boolean(payload.id);
  const url = isUpdate
    ? `/api/v1/supplier-members/${encodeURIComponent(payload.id!)}`
    : "/api/v1/supplier-members";
  const res = await fetch(url, {
    method: isUpdate ? "PATCH" : "POST",
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      ...getAuthHeaders(),
    },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const body = (await res.json().catch(() => null)) as { message?: string } | null;
    throw new Error(body?.message || `HTTP ${res.status}`);
  }
  const body = (await res.json()) as { data?: SupplierMember } | SupplierMember;
  const saved = "data" in body && body.data ? body.data : (body as SupplierMember);
  if (!saved?.id) {
    throw new Error("Resposta inválida do servidor ao salvar contato do fornecedor.");
  }
  return saved;
}

function stripAccentsLower(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

function resolveSupplyName(name: string) {
  const trimmed = name.trim();
  if (!trimmed) return "";
  const normalized = stripAccentsLower(trimmed);

  for (const [pattern, label] of SUPPLY_NAME_ALIASES) {
    if (pattern.test(normalized)) return label();
  }

  return supplyName(trimmed);
}

function resolveIcon(name: string, icon?: string | undefined) {
  if (icon && icon.trim()) return icon.trim();
  const normalized = stripAccentsLower(name.trim());
  if (normalized === "coco" || normalized === "coconut" || normalized.includes("coco")) {
    return "/wick/coconut.svg";
  }
  return supplyImage(name);
}

function normalizeSearch(value: string) {
  return stripAccentsLower(value)
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function matchesSupply(supply: Supply, query: string) {
  const normalizedQuery = normalizeSearch(query);
  if (!normalizedQuery) return true;

  const tokens = normalizedQuery.split(" ").filter(Boolean);
  const haystack = normalizeSearch(
    [
      supply.name,
      resolveSupplyName(supply.name),
      supply.packaging,
      packaging(supply.packaging),
      packaging(packageUnit(supply)),
      supply.content,
    ]
      .filter(Boolean)
      .join(" "),
  );
  const compactHaystack = haystack.replace(/\s+/g, "");

  return tokens.every((token) => haystack.includes(token) || compactHaystack.includes(token));
}

function Availability({ active }: { active: boolean }) {
  return (
    <Badge active={active}>
      {active ? availableLabel() : t("Unavailable", "Indisponível", "No disponible")}
    </Badge>
  );
}

function Illustration({
  name,
  icon,
  large = false,
}: {
  name: string;
  icon?: string | undefined;
  large?: boolean;
}) {
  const src = resolveIcon(name, icon);
  return (
    <span className={large ? "ws-art ws-art-large" : "ws-art"} data-icon={src}>
      <img
        src={src}
        alt=""
        onError={(e) => {
          const img = e.currentTarget;
          if (img.dataset["fallbackApplied"]) return;
          img.dataset["fallbackApplied"] = "1";
          img.src = supplyImage(name);
        }}
      />
    </span>
  );
}

function SupplyEditor({
  item,
  api,
  go,
}: { item: SupplyWithIcon | undefined } & Pick<Controls, "api" | "go">) {
  const [draft, setDraft] = useState(() => {
    const initialIcon = item?.icon?.trim() || resolveIcon(item?.name ?? "", "");
    return {
      name: item?.name ?? "",
      packaging: item ? packaging(item.packaging) : "",
      content: item?.content ?? "",
      min: String(item?.minQuantity ?? 1),
      max: String(item?.maxQuantity ?? 3),
      active: item?.active ?? true,
      icon: initialIcon,
    };
  });

  function bind(key: Exclude<keyof typeof draft, "active">) {
    return {
      value: draft[key],
      onChange: (e: React.ChangeEvent<HTMLInputElement>) =>
        setDraft({ ...draft, [key]: e.currentTarget.value }),
    };
  }

  const packageOptions = useMemo(() => {
    const seen = new Set<string>();
    return PACKAGE_OPTIONS.map((option) => ({
      key: option.key,
      value: option.label(),
    })).filter((option) => {
      if (seen.has(option.value)) return false;
      seen.add(option.value);
      return true;
    });
  }, []);

  const minQuantity = Number(draft.min);
  const maxQuantity = Number(draft.max);
  const valid =
    Number.isInteger(minQuantity) &&
    Number.isInteger(maxQuantity) &&
    minQuantity > 0 &&
    maxQuantity >= minQuantity &&
    maxQuantity <= 999;

  const activeIcon = draft.icon.trim() || resolveIcon(draft.name, "");

  const value: SupplyDraftInput = {
    ...(item?.id !== undefined ? { id: item.id } : {}),
    name: draft.name.trim(),
    packaging:
      item && draft.packaging === packaging(item.packaging)
        ? item.packaging
        : draft.packaging.trim(),
    content: draft.content.trim(),
    minQuantity,
    maxQuantity,
    active: draft.active,
    icon: activeIcon,
  };

  const unit = packageUnit(value as Supply);
  const previewCount = Math.min(Math.max(2, minQuantity), maxQuantity);
  const quantity = quantityLabel({
    nome: resolveSupplyName(value.name) || value.name,
    quantidade: previewCount,
    unidadeMedida: unit,
  });
  const cancel = () => go(item ? { section: "supplies", id: item.id } : { section: "supplies" });

  async function save() {
    if (!value.name) {
      throw new Error(
        t("Enter the supply name.", "Informe o nome do insumo.", "Ingresa el nombre del insumo."),
      );
    }
    if (!valid)
      throw new Error(
        t(
          "Check the order limits.",
          "Confira os limites por pedido.",
          "Verifica los límites por pedido.",
        ),
      );
    const saved = await api.saveSupply(value as Supply);
    go({ section: "supplies", view: "saved", id: saved.id });
  }

  return (
    <div className="ws-columns">
      <Editor
        cancel={cancel}
        save={save}
        busy={api.busy}
        label={
          item
            ? t("Save changes", "Salvar alterações", "Guardar cambios")
            : t("Register supply", "Cadastrar insumo", "Registrar insumo")
        }
      >
        <PanelTitle
          back={cancel}
          title={t("Supply details", "Dados do insumo", "Datos del insumo")}
          subtitle={t(
            "Operators see this information when ordering.",
            "Estas informações aparecem no aplicativo do carrinho.",
            "Estos datos aparecen al hacer pedidos desde el carrito.",
          )}
        />
        <Field
          label={t("Supply name", "Nome do insumo", "Nombre del insumo")}
          {...bind("name")}
          maxLength={100}
          icon={Package}
        />

        <div className="mt-4">
          <label className="mb-2 block text-sm font-medium">
            {t("Supply icon (SVG)", "Ícone do insumo (SVG)", "Ícono del insumo (SVG)")}
          </label>
          <div
            className="grid grid-cols-4 gap-2 sm:grid-cols-6"
            role="radiogroup"
            aria-label={t(
              "Choose supply icon",
              "Escolha o ícone do insumo",
              "Elige el ícono del insumo",
            )}
          >
            {SUPPLY_ICON_OPTIONS.map((option) => {
              const selected = activeIcon === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => setDraft({ ...draft, icon: option.value })}
                  className={`flex cursor-pointer flex-col items-center justify-center gap-1 rounded-lg border p-2 text-center text-xs transition ${
                    selected
                      ? "border-primary bg-primary/10 ring-2 ring-primary/30"
                      : "border-border bg-background hover:bg-muted/60"
                  }`}
                >
                  <img
                    src={option.src}
                    alt=""
                    className="h-9 w-9 object-contain"
                    onError={(e) => {
                      const img = e.currentTarget;
                      if (img.dataset["fallbackApplied"]) return;
                      img.dataset["fallbackApplied"] = "1";
                      img.src = supplyImage(draft.name);
                    }}
                  />
                  <span className="w-full truncate">{option.label()}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="ws-pair mt-4">
          <Field
            label={packageLabel()}
            {...bind("packaging")}
            maxLength={40}
            list="ws-packages"
            placeholder={packaging("bag")}
          />
          <datalist id="ws-packages">
            {packageOptions.map((option) => (
              <option key={option.key} value={option.value} />
            ))}
          </datalist>
          <Field
            label={t("Contents per package", "Conteúdo por embalagem", "Contenido por envase")}
            {...bind("content")}
            maxLength={80}
            placeholder="5 kg"
          />
        </div>
        <h3>{t("Quantity per order", "Quantidade por pedido", "Cantidad por pedido")}</h3>
        <div className="ws-pair">
          <Field
            {...bind("min")}
            type="number"
            label={t("Minimum", "Mínimo", "Mínimo")}
            min={1}
            max={999}
            step={1}
          />
          <Field
            {...bind("max")}
            type="number"
            label={t("Maximum", "Máximo", "Máximo")}
            min={valid ? minQuantity : Math.max(1, minQuantity)}
            max={999}
            step={1}
          />
        </div>
        {!valid && (
          <p role="alert" className="cw-error">
            {t(
              "Use whole numbers from 1 to 999. The maximum must be at least the minimum.",
              "Use números inteiros de 1 a 999. O máximo deve ser igual ou maior que o mínimo.",
              "Usa números enteros del 1 al 999. El máximo debe ser igual o mayor que el mínimo.",
            )}
          </p>
        )}
        <Toggle
          label={t("Available to carts", "Disponível nos carrinhos", "Disponible en los carritos")}
          hint={t(
            "Changes apply to future requests.",
            "As alterações valem para os próximos pedidos.",
            "Los cambios se aplican a pedidos futuros.",
          )}
          checked={draft.active}
          onChange={(active) => setDraft({ ...draft, active })}
        />
      </Editor>
      <aside className="cw-card ws-panel">
        <PanelTitle
          title={t("Supply preview", "Prévia do insumo", "Vista previa del insumo")}
          subtitle={t(
            "How it appears in the cart",
            "Como aparece ao fazer um pedido",
            "Así aparece al hacer un pedido",
          )}
        />
        <Illustration name={draft.name} icon={activeIcon} large />
        <div className="cw-between mt-7">
          <h2>{resolveSupplyName(value.name) || t("Supply", "Insumo", "Insumo")}</h2>
          <Availability active={draft.active} />
        </div>
        <small>{value.packaging && packaging(unit)}</small>
        <hr />
        <small>{t("Example order", "Exemplo de pedido", "Ejemplo de pedido")}</small>
        <h3 className="mt-2">{valid && value.name && value.packaging ? quantity : "—"}</h3>
        {valid && (
          <div className="ws-tint mt-8">
            <Row
              visual={<Boxes size={20} />}
              title={perOrder()}
              copy={minQuantity + "–" + maxQuantity + " × " + (value.content || "…")}
            />
          </div>
        )}
      </aside>
    </div>
  );
}

function SupplySaved({
  item,
  data,
  session,
  go,
}: { item: SupplyWithIcon } & Pick<Controls, "go" | "data" | "session">) {
  const available = [item, ...data.supplies.filter((s) => s.id !== item.id)].filter(
    (s) => s.active,
  ) as SupplyWithIcon[];
  return (
    <>
      <Success
        title={t("Supply saved", "Insumo salvo", "Insumo guardado")}
        description={
          item.active
            ? t(
                "Operators can now order this supply.",
                "A equipe já pode pedir este insumo.",
                "El equipo ya puede pedir este insumo.",
              )
            : t(
                "This item is hidden from new orders.",
                "Este item está oculto nos novos pedidos.",
                "Este artículo está oculto en los nuevos pedidos.",
              )
        }
        label={t("Catalog updated", "Catálogo atualizado", "Catálogo actualizado")}
      />
      <div className="ws-columns">
        <section className="cw-card ws-panel">
          <PanelTitle
            title={t("Supply details", "Dados do insumo", "Datos del insumo")}
            subtitle={session.rede}
          />
          <div className="ws-person mb-5">
            <Illustration name={item.name} icon={item.icon} />
            <div>
              <h2>{resolveSupplyName(item.name)}</h2>
              <small>{packaging(packageUnit(item))}</small>
            </div>
            <Availability active={item.active} />
          </div>
          <Info name={packageLabel()}>{packaging(item.packaging)}</Info>
          <Info name={t("Minimum quantity", "Quantidade mínima", "Cantidad mínima")}>
            {item.minQuantity}
          </Info>
          <Info name={t("Maximum quantity", "Quantidade máxima", "Cantidad máxima")}>
            {item.maxQuantity}
          </Info>
          <Info name={t("Availability", "Disponibilidade", "Disponibilidad")}>
            {item.active
              ? t("All carts", "Todos os carrinhos", "Todos los carritos")
              : t("No carts", "Nenhum carrinho", "Ningún carrito")}
          </Info>
          <footer className="ws-actions">
            <button
              className="cw-button cw-primary cursor-pointer"
              onClick={() => go({ section: "supplies", id: item.id })}
            >
              <ArrowLeft size={19} />
              {backLabel()}
            </button>
          </footer>
        </section>
        <aside className="cw-card ws-panel">
          <h3>{t("In the cart catalog", "Catálogo no carrinho", "Catálogo del carrito")}</h3>
          <small className="mb-5">
            {t(
              "Operators can request these supplies.",
              "Os operadores podem pedir estes itens.",
              "Los operadores pueden solicitar estos artículos.",
            )}
          </small>
          {available.map((s) => (
            <Row
              key={s.id}
              title={resolveSupplyName(s.name)}
              copy={packaging(packageUnit(s))}
              visual={<Illustration name={s.name} icon={s.icon} />}
              onClick={() => go({ section: "supplies", view: "edit", id: s.id })}
            />
          ))}
          {!available.length && (
            <p>
              {t(
                "No available supplies.",
                "Nenhum insumo disponível.",
                "No hay insumos disponibles.",
              )}
            </p>
          )}
        </aside>
      </div>
    </>
  );
}

export function Supplies({ page, api, session, data, go }: Controls) {
  const supplies = data.supplies as SupplyWithIcon[];
  const extApi = api as Controls["api"] & SuppliesApiExtension;
  const extData = data as Controls["data"] & {
    suppliers?: Array<{ id: string; name: string; active?: boolean }>;
  };

  const [search, setSearch] = useState("");
  const [selectedSupplyId, setSelectedSupplyId] = useState<string | undefined>(undefined);
  const [teamMode, setTeamMode] = useState<SupplierTeamMode>("catalog");
  const [editingMemberId, setEditingMemberId] = useState<string | undefined>(undefined);
  const [supplierMembers, setSupplierMembers] = useState<SupplierMember[]>(
    () => extApi.supplierMembers ?? [],
  );
  const [membersError, setMembersError] = useState<string | null>(null);
  const [savedMemberNotice, setSavedMemberNotice] = useState<SupplierMember | null>(null);

  const filteredSupplies = useMemo(
    () => supplies.filter((s) => matchesSupply(s, search)),
    [supplies, search],
  );
  const listItem =
    filteredSupplies.find((s) => s.id === selectedSupplyId) ??
    filteredSupplies.find((s) => s.id === page.id) ??
    filteredSupplies[0];
  const item = supplies.find((s) => s.id === page.id) ?? listItem;

  const suppliers = useMemo(() => {
    if (extData.suppliers?.length) return extData.suppliers;
    return [
      {
        id: "default-supplier",
        name: session.rede || t("Main supplier", "Fornecedor principal", "Proveedor principal"),
        active: true,
      },
    ];
  }, [extData.suppliers, session.rede]);

  const activeSupplierId = page.supplierId ?? suppliers[0]?.id ?? "default-supplier";

  useEffect(() => {
    if (teamMode === "catalog" || extApi.supplierMembers) return;
    let active = true;
    setMembersError(null);
    fetchSupplierMembersApi(activeSupplierId)
      .then((rows) => {
        if (active) setSupplierMembers(rows);
      })
      .catch((err: unknown) => {
        if (active) {
          setMembersError(
            err instanceof Error
              ? err.message
              : t(
                  "Failed to load supplier contacts.",
                  "Falha ao carregar contatos do fornecedor.",
                  "Error al cargar contactos del proveedor.",
                ),
          );
        }
      });
    return () => {
      active = false;
    };
  }, [teamMode, activeSupplierId, extApi.supplierMembers]);

  const editingSupplierMember = useMemo(() => {
    if (!editingMemberId) return undefined;
    return supplierMembers.find((m) => m.id === editingMemberId);
  }, [editingMemberId, supplierMembers]);

  async function handleSaveSupplierMember(payload: SupplierMemberInput): Promise<SupplierMember> {
    const saved = extApi.saveSupplierMember
      ? await extApi.saveSupplierMember(payload)
      : await persistSupplierMemberApi(payload);

    if (!saved?.id) {
      throw new Error(
        t(
          "Server did not return a valid contact ID.",
          "Servidor não retornou um ID válido para o contato.",
          "El servidor no devolvió un ID válido para el contacto.",
        ),
      );
    }

    const normalized: SupplierMember = {
      ...payload,
      ...saved,
      id: saved.id,
      supplierId: saved.supplierId ?? payload.supplierId ?? activeSupplierId,
      pixKey: saved.pixKey ?? payload.pixKey ?? "",
      phone: saved.phone ?? payload.phone ?? "",
      notes: saved.notes ?? payload.notes ?? "",
    };

    setSupplierMembers((prev) => {
      const exists = prev.some((m) => m.id === normalized.id);
      return exists
        ? prev.map((m) => (m.id === normalized.id ? normalized : m))
        : [normalized, ...prev];
    });
    setMembersError(null);
    setSavedMemberNotice(normalized);
    return normalized;
  }

  async function handleInviteSupplierMember(member: SupplierMember) {
    if (extApi.inviteSupplierMember) {
      await extApi.inviteSupplierMember(member);
    } else if (extApi.inviteMember) {
      await extApi.inviteMember(member as Member);
    }
    setSavedMemberNotice(member);
    setEditingMemberId(undefined);
    setTeamMode("members");
  }

  if (page.view === "edit" || page.view === "new")
    return (
      <SupplyEditor
        key={page.id}
        item={page.view === "edit" ? item : undefined}
        go={go}
        api={api}
      />
    );
  if (page.view === "saved" && item)
    return <SupplySaved item={item} session={session} data={data} go={go} />;

  if (teamMode !== "catalog") {
    const teamGo: Controls["go"] = (nextPage) => {
      if (nextPage.section === "supplies") {
        if (nextPage.view === "detail" && nextPage.id) {
          setEditingMemberId(nextPage.id);
          setTeamMode("members");
          return;
        }
        setEditingMemberId(undefined);
        setTeamMode("members");
        return;
      }
      setTeamMode("catalog");
      go(nextPage);
    };

    return (
      <>
        <Banner
          title={t("Supplier team", "Equipe do fornecedor", "Equipo del proveedor")}
          description={t(
            "Manage supplier contacts, CPF and PIX keys for payouts.",
            "Gerencie contatos do fornecedor, CPF e chaves PIX para repasses.",
            "Gestiona contactos del proveedor, CPF y claves PIX para pagos.",
          )}
          section="supplies"
          add={() => {
            setEditingMemberId(undefined);
            setTeamMode("new");
          }}
          icon={Users}
        />
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            className="cw-button inline-flex cursor-pointer items-center gap-1.5"
            onClick={() => {
              setEditingMemberId(undefined);
              setTeamMode("catalog");
              go({ section: "supplies" });
            }}
          >
            <ArrowLeft size={16} />
            {backLabel()}
          </button>
          {teamMode === "members" && (
            <button
              type="button"
              className="cw-button cw-primary cursor-pointer"
              onClick={() => {
                setEditingMemberId(undefined);
                setTeamMode("new");
              }}
            >
              {t("Add contact", "Adicionar contato", "Agregar contacto")}
            </button>
          )}
        </div>
        {membersError && teamMode === "members" && (
          <div
            role="alert"
            className="mb-4 rounded-xl border border-destructive/50 bg-destructive/10 p-3 text-sm text-destructive"
          >
            {membersError}
          </div>
        )}
        {savedMemberNotice && teamMode === "members" && (
          <div className="mb-4 rounded-xl border bg-muted/40 p-3 text-sm">
            <strong>{savedMemberNotice.fullName}</strong> {t("saved.", "salvo.", "guardado.")}
            {savedMemberNotice.pixKey ? ` PIX: ${savedMemberNotice.pixKey}` : ""}
          </div>
        )}
        {teamMode === "members" ? (
          <div className="cw-card ws-panel">
            <PanelTitle
              title={t("Supplier contacts", "Contatos do fornecedor", "Contactos del proveedor")}
              subtitle={session.rede}
            />
            {supplierMembers.length === 0 ? (
              <p className="text-muted-foreground">
                {t(
                  "No supplier contacts registered yet.",
                  "Nenhum contato de fornecedor cadastrado ainda.",
                  "Aún no hay contactos de proveedores registrados.",
                )}
              </p>
            ) : (
              supplierMembers.map((member) => {
                const memberCopy = [
                  member.email,
                  member.cpf ? `CPF: ${member.cpf}` : null,
                  member.pixKey ? `PIX: ${member.pixKey}` : null,
                ]
                  .filter(Boolean)
                  .join(" · ");

                return (
                  <Row
                    key={member.id}
                    visual={
                      <SupplierMemberAvatar
                        name={member.fullName}
                        avatarUrl={member.avatarUrl}
                        size="sm"
                      />
                    }
                    title={member.fullName}
                    {...(memberCopy ? { copy: memberCopy } : {})}
                    onClick={() => {
                      setEditingMemberId(member.id);
                      setTeamMode("edit");
                    }}
                  />
                );
              })
            )}
          </div>
        ) : (
          <SuppliersMembersForm
            key={`${teamMode}-${editingMemberId ?? "new"}`}
            person={teamMode === "edit" ? editingSupplierMember : undefined}
            supplierId={activeSupplierId}
            suppliers={suppliers}
            data={data}
            api={api}
            go={teamGo}
            page={page}
            invite={handleInviteSupplierMember}
            saveSupplierMember={handleSaveSupplierMember}
          />
        )}
      </>
    );
  }

  const edit = (supply: SupplyWithIcon) => go({ section: "supplies", view: "edit", id: supply.id });
  return (
    <>
      <Banner
        title={catalog()}
        description={t(
          "All carts share the same supply names and package sizes.",
          "A equipe vê os mesmos nomes e embalagens em todos os carrinhos.",
          "Todos los carritos ven los mismos nombres y envases.",
        )}
        section="supplies"
        add={() => go({ section: "supplies", view: "new" })}
        icon={Boxes}
      />
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div className="relative flex min-w-60 flex-1 items-center">
          <Search size={18} className="pointer-events-none absolute left-3 text-muted-foreground" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.currentTarget.value)}
            placeholder={t(
              "Search by supply name",
              "Buscar por nome do insumo",
              "Buscar por nombre del insumo",
            )}
            aria-label={t("Search supplies", "Buscar insumos", "Buscar insumos")}
            className="w-full rounded-lg border bg-background py-2.5 pr-10 pl-10 text-sm outline-none focus:ring-2 focus:ring-ring"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch("")}
              aria-label={t("Clear search", "Limpar busca", "Limpiar búsqueda")}
              className="absolute right-3 cursor-pointer text-muted-foreground hover:text-foreground"
            >
              <X size={16} />
            </button>
          )}
        </div>
        <button
          type="button"
          onClick={() => {
            setEditingMemberId(undefined);
            setTeamMode("members");
          }}
          className="cw-button inline-flex cursor-pointer items-center gap-1.5"
        >
          <Users size={16} />
          {t("Supplier team", "Equipe do fornecedor", "Equipo del proveedor")}
        </button>
      </div>
      <style>{`
        .supply-row-no-chevron .cw-chevron,
        .supply-row-no-chevron [data-chevron],
        .supply-row-no-chevron svg.lucide-chevron-right:first-of-type {
          display: none;
        }
      `}</style>
      <div className="ws-columns">
        <Ledger
          title={t("Dispatch supplies", "Insumos da central", "Insumos de la central")}
          labels={[
            t("Supply", "Insumo", "Insumo"),
            packageLabel(),
            t("In the cart", "No carrinho", "En el carrito"),
          ]}
          empty={!listItem}
          footer={
            <>
              <Smartphone size={17} />
              {search.trim()
                ? t(
                    `${filteredSupplies.length} of ${supplies.length} supplies`,
                    `${filteredSupplies.length} de ${supplies.length} insumos`,
                    `${filteredSupplies.length} de ${supplies.length} insumos`,
                  )
                : t(
                    "Shared catalog for all carts",
                    "Catálogo compartilhado com os carrinhos",
                    "Catálogo compartido con los carritos",
                  )}
            </>
          }
        >
          {filteredSupplies.map((s) => (
            <div key={s.id} className="flex items-center gap-1">
              <div
                role="button"
                tabIndex={0}
                onClick={() => setSelectedSupplyId(s.id)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    setSelectedSupplyId(s.id);
                  }
                }}
                className="supply-row-no-chevron min-w-0 flex-1 cursor-pointer"
              >
                <LedgerRow
                  title={resolveSupplyName(s.name)}
                  visual={<Illustration name={s.name} icon={s.icon} />}
                  secondary={packaging(packageUnit(s))}
                  status={<Availability active={s.active} />}
                  selected={listItem?.id === s.id}
                  select={() => setSelectedSupplyId(s.id)}
                />
              </div>
              <button
                type="button"
                onClick={() => edit(s)}
                aria-label={t(
                  `Edit ${resolveSupplyName(s.name)}`,
                  `Editar ${resolveSupplyName(s.name)}`,
                  `Editar ${resolveSupplyName(s.name)}`,
                )}
                className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-lg text-muted-foreground transition hover:bg-muted/70 hover:text-foreground"
              >
                <ChevronRight size={18} />
              </button>
            </div>
          ))}
        </Ledger>
        {listItem && (
          <aside className="cw-card ws-panel ws-preview">
            <h3 className="mb-7">
              {t("Operator view", "No aplicativo do operador", "En la aplicación del operador")}
            </h3>
            <Illustration name={listItem.name} icon={listItem.icon} large />
            <div className="cw-between my-6">
              <h2>{resolveSupplyName(listItem.name)}</h2>
              <Availability active={listItem.active} />
            </div>
            <Info name={packageLabel()}>{packaging(packageUnit(listItem))}</Info>
            <Info name={perOrder()}>
              {listItem.minQuantity}–{listItem.maxQuantity} × {listItem.content}
            </Info>
            <button
              className="cw-button cw-primary ws-bottom cursor-pointer"
              onClick={() => edit(listItem)}
            >
              <Pencil size={19} />
              {t("Edit supply", "Editar insumo", "Editar insumo")}
            </button>
          </aside>
        )}
      </div>
    </>
  );
}
