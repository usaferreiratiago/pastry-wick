import { useEffect, useId, useRef, useState } from "react";
import {
  Building2,
  Camera,
  CircleCheck,
  FileText,
  KeyRound,
  LockKeyhole,
  Mail,
  Phone,
  QrCode,
  Store,
  Trash2,
  Truck,
  UserRound,
} from "lucide-react";
import { t } from "@/lib/i18n";
import { initials } from "../central/presentation";
import { cartTitle, formatCpf, isValidCpf, streetAddress, type Controls } from "./model";
import { Banner, Editor, Field, Note, PanelTitle, Row, Toggle } from "./shared";

export type SupplierContactRole = "operator" | "dispatch" | "manager";
export type SupplierContactStatus = "INVITED" | "ACTIVE" | "SUSPENDED";

export type SupplierMember = {
  id: string;
  supplierId?: string | undefined;
  fullName: string;
  email: string;
  role: SupplierContactRole;
  status: SupplierContactStatus;
  locationIds: string[];
  cpf?: string | undefined;
  cnpj?: string | undefined;
  phone?: string | undefined;
  pixKey?: string | undefined;
  notes?: string | undefined;
  avatarUrl?: string | undefined;
};

export type SupplierMemberInput = Omit<SupplierMember, "id"> & {
  id?: string | undefined;
};

export type SupplierOption = {
  id: string;
  name: string;
  active?: boolean | undefined;
};

type SupplierMemberDraft = SupplierMemberInput;

type CnpjLookupState =
  | { status: "idle" }
  | { status: "checking" }
  | { status: "found"; legalName: string; situation: string }
  | { status: "not_found" }
  | { status: "error" };

type CnpjRecordPayload = {
  legalName?: string;
  nome_fantasia?: string;
  razao_social?: string;
  situation?: string;
  descricao_situacao_cadastral?: string;
};

const MAX_AVATAR_BYTES = 2 * 1024 * 1024;

function supplierRoleLabel(role: SupplierContactRole): string {
  return {
    operator: t("Operator", "Operador", "Operador"),
    dispatch: t("Dispatcher", "Atendente da central", "Responsable de despacho"),
    manager: t("Manager", "Gestor", "Administrador"),
  }[role];
}

function onlyDigits(value: string): string {
  return value.replace(/\D+/g, "");
}

function normalizeAlnum(value: string): string {
  return value
    .replace(/[^A-Za-z0-9]+/g, "")
    .toUpperCase()
    .slice(0, 14);
}

function formatCnpjAlnum(value: string): string {
  const chars = normalizeAlnum(value);
  return chars
    .replace(/^([A-Z0-9]{2})([A-Z0-9])/, "$1.$2")
    .replace(/^([A-Z0-9]{2})\.([A-Z0-9]{3})([A-Z0-9])/, "$1.$2.$3")
    .replace(/\.([A-Z0-9]{3})([A-Z0-9])/, ".$1/$2")
    .replace(/([A-Z0-9]{4})([A-Z0-9]{1,2})$/, "$1-$2");
}

function charToCnpjValue(ch: string): number {
  const code = ch.charCodeAt(0);
  if (code >= 48 && code <= 57) return code - 48;
  return code - 55;
}

function isValidCnpjAlnum(value: string): boolean {
  const chars = normalizeAlnum(value);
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

function getAuthHeaders(): HeadersInit {
  const token =
    typeof window !== "undefined" ? window.localStorage.getItem("wick.access_token") : null;
  return {
    Accept: "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

async function checkCnpjExists(cnpjCode: string, signal: AbortSignal): Promise<CnpjLookupState> {
  try {
    const internal = await fetch(`/api/v1/cnpj/${encodeURIComponent(cnpjCode)}`, {
      method: "GET",
      credentials: "include",
      headers: getAuthHeaders(),
      signal,
    });

    if (internal.status === 404) {
      const publicRes = await fetch(
        `https://brasilapi.com.br/api/cnpj/v1/${encodeURIComponent(cnpjCode)}`,
        { signal },
      );
      if (publicRes.status === 404) return { status: "not_found" };
      if (!publicRes.ok) return { status: "error" };
      const payload = (await publicRes.json()) as CnpjRecordPayload;
      return {
        status: "found",
        legalName: payload.nome_fantasia?.trim() || payload.razao_social?.trim() || cnpjCode,
        situation: payload.descricao_situacao_cadastral?.trim() || "OK",
      };
    }

    if (!internal.ok) return { status: "error" };
    const body = (await internal.json()) as { data?: CnpjRecordPayload } & CnpjRecordPayload;
    const record: CnpjRecordPayload = body.data ?? body;
    return {
      status: "found",
      legalName:
        record.legalName?.trim() ||
        record.nome_fantasia?.trim() ||
        record.razao_social?.trim() ||
        cnpjCode,
      situation: record.situation?.trim() || record.descricao_situacao_cadastral?.trim() || "OK",
    };
  } catch (err) {
    if ((err as { name?: string })?.name === "AbortError") return { status: "idle" };
    return { status: "error" };
  }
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

function formatPhone(value: string): string {
  const digits = value.replace(/\D+/g, "").slice(0, 11);
  if (!digits) return "";
  if (digits.length <= 2) return `(${digits}`;
  if (digits.length <= 6) return `(${digits.slice(0, 2)}) ${digits.slice(2)}`;
  if (digits.length <= 10) {
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
  }
  return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
}

export function SupplierMemberAvatar({
  name,
  avatarUrl,
  size = "md",
  tone = "gold",
}: {
  name: string;
  avatarUrl?: string | undefined;
  size?: "sm" | "md" | "lg";
  tone?: "gold" | "yellow";
}) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const src = avatarUrl?.trim() ?? "";
  const showPhoto = Boolean(src) && failedUrl !== src;

  const dimensions =
    size === "lg" ? "h-16 w-16" : size === "sm" ? "h-9 w-9 text-xs" : "h-11 w-11 text-sm";

  if (showPhoto) {
    return (
      <span
        className={`relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full border border-border bg-muted ${dimensions}`}
      >
        <img
          src={src}
          alt={name || t("Profile photo", "Foto de perfil", "Foto de perfil")}
          className="h-full w-full object-cover"
          onError={() => setFailedUrl(src)}
        />
      </span>
    );
  }

  return (
    <span
      className={`cw-circle ${tone === "yellow" ? "cw-yellow" : "ws-gold"} shrink-0 ${dimensions}`}
    >
      {name.trim() ? initials(name) : <UserRound size={size === "lg" ? 22 : 19} />}
    </span>
  );
}

export function SupplierMemberPermissions({ role }: { role: SupplierContactRole }) {
  const operator = role === "operator";
  const manager = role === "manager";
  const allowed = operator
    ? [
        t("Receive supply orders", "Receber pedidos de insumos", "Recibir pedidos de insumos"),
        t("Update dispatch status", "Atualizar status de envio", "Actualizar estado de envío"),
        t("View assigned carts", "Ver carrinhos vinculados", "Ver carritos vinculados"),
      ]
    : [
        t(
          "Manage supplier catalog & pricing",
          "Gerenciar catálogo e preços do fornecedor",
          "Gestionar catálogo y precios del proveedor",
        ),
        t("Claim and dispatch orders", "Assumir e enviar pedidos", "Tomar y enviar pedidos"),
        ...(manager
          ? [
              t(
                "Manage supplier contacts and payouts",
                "Gerenciar contatos e repasses do fornecedor",
                "Gestionar contactos y pagos del proveedor",
              ),
            ]
          : []),
      ];

  return (
    <div className="ws-permissions">
      <h3>{t("Allowed actions", "Pode fazer", "Acciones permitidas")}</h3>
      {allowed.map((name) => (
        <Row visual={<CircleCheck size={19} />} key={name} title={name} />
      ))}
      <hr />
      <h3>{t("Restricted", "Sem acesso", "Sin acceso")}</h3>
      <Row
        visual={<LockKeyhole size={18} />}
        title={
          operator
            ? t(
                "Other suppliers' orders",
                "Pedidos de outros fornecedores",
                "Pedidos de otros proveedores",
              )
            : t(
                "Confirm receipt for operators",
                "Receber em nome dos operadores",
                "Confirmar entregas por los operadores",
              )
        }
      />
      {!manager && (
        <Row
          visual={<LockKeyhole size={18} />}
          title={t(
            "Supplier directory settings",
            "Configurações de fornecedores",
            "Configuración de proveedores",
          )}
        />
      )}
    </div>
  );
}

export function SuppliersMembersForm({
  person,
  supplierId,
  suppliers = [],
  invite,
  saveSupplierMember,
  data,
  api,
  go,
  page,
}: Pick<Controls, "data" | "api" | "go" | "page"> & {
  person: SupplierMember | undefined;
  supplierId?: string | undefined;
  suppliers?: SupplierOption[] | undefined;
  invite: (member: SupplierMember) => Promise<void>;
  saveSupplierMember?: ((payload: SupplierMemberInput) => Promise<SupplierMember>) | undefined;
}) {
  const locations = data.carts.filter((c) => c.active);
  const fileInputId = useId();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [draft, setDraft] = useState<SupplierMemberDraft>(() => {
    const defaultSupplierId =
      person?.supplierId ?? supplierId ?? suppliers.find((s) => s.active !== false)?.id ?? "";

    return person
      ? {
          id: person.id,
          supplierId: defaultSupplierId,
          fullName: person.fullName,
          email: person.email,
          role: person.role,
          status: person.status,
          locationIds: person.locationIds.filter((id) => locations.some((c) => c.id === id)),
          cpf: formatCpf(person.cpf ?? ""),
          cnpj: formatCnpjAlnum(person.cnpj ?? ""),
          pixKey: person.pixKey ?? "",
          phone: formatPhone(person.phone ?? ""),
          notes: person.notes ?? "",
          avatarUrl: person.avatarUrl ?? "",
        }
      : {
          supplierId: defaultSupplierId,
          fullName: "",
          email: "",
          role: "operator",
          status: "INVITED",
          locationIds: locations.filter((c) => c.id === page.cartId).map((c) => c.id),
          cpf: "",
          cnpj: "",
          pixKey: "",
          phone: "",
          notes: "",
          avatarUrl: "",
        };
  });

  const [photoError, setPhotoError] = useState<string | null>(null);
  const [cnpjLookup, setCnpjLookup] = useState<CnpjLookupState>({ status: "idle" });

  const operator = draft.role === "operator";
  const cpfValue = draft.cpf ?? "";
  const cpfDigits = onlyDigits(cpfValue);
  const cpfValid = cpfDigits.length > 0 && isValidCpf(cpfDigits);

  const cnpjValue = draft.cnpj ?? "";
  const cnpjCode = normalizeAlnum(cnpjValue);
  const cnpjValid = cnpjCode.length > 0 && isValidCnpjAlnum(cnpjCode);

  const selected = locations.filter((c) => draft.locationIds.includes(c.id));
  const currentSupplier = suppliers.find((s) => s.id === draft.supplierId);

  useEffect(() => {
    if (!cnpjCode || !cnpjValid || !/^\d{14}$/.test(cnpjCode)) {
      setCnpjLookup({ status: "idle" });
      return;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setCnpjLookup({ status: "checking" });
      const result = await checkCnpjExists(cnpjCode, controller.signal);
      if (!controller.signal.aborted) {
        setCnpjLookup(result);
      }
    }, 450);

    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [cnpjCode, cnpjValid]);

  const cancel = () =>
    go(
      person
        ? { section: "supplier-members", id: person.id, view: "detail" }
        : { section: "supplier-members" },
    );

  function toggle(id: string, add: boolean) {
    setDraft((prev) => ({
      ...prev,
      locationIds: add ? [...prev.locationIds, id] : prev.locationIds.filter((i) => i !== id),
    }));
  }

  function handlePhotoChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.currentTarget.files?.[0];
    if (!file) return;
    setPhotoError(null);

    if (!file.type.startsWith("image/")) {
      setPhotoError(
        t(
          "Select a valid image file (PNG, JPG or WebP).",
          "Selecione uma imagem válida (PNG, JPG ou WebP).",
          "Selecciona una imagen válida (PNG, JPG o WebP).",
        ),
      );
      return;
    }

    if (file.size > MAX_AVATAR_BYTES) {
      setPhotoError(
        t(
          "Photo must be 2 MB or smaller.",
          "A foto deve ter no máximo 2 MB.",
          "La foto debe pesar 2 MB o menos.",
        ),
      );
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setDraft((prev) => ({ ...prev, avatarUrl: reader.result as string }));
      }
    };
    reader.onerror = () => {
      setPhotoError(
        t(
          "Could not read the selected image.",
          "Não foi possível ler a imagem selecionada.",
          "No se pudo leer la imagen seleccionada.",
        ),
      );
    };
    reader.readAsDataURL(file);
  }

  function clearPhoto() {
    setPhotoError(null);
    setDraft((prev) => ({ ...prev, avatarUrl: "" }));
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  async function save() {
    if (!draft.fullName.trim()) {
      throw new Error(
        t("Enter the full name.", "Informe o nome completo.", "Ingresa el nombre completo."),
      );
    }

    if (suppliers.length > 0 && !(draft.supplierId ?? "").trim()) {
      throw new Error(
        t("Select a supplier.", "Selecione um fornecedor.", "Selecciona un proveedor."),
      );
    }

    if (!cpfDigits || !cpfValid) {
      throw new Error(t("Enter a valid CPF.", "Informe um CPF válido.", "Ingresa un CPF válido."));
    }

    if (cnpjCode && !cnpjValid) {
      throw new Error(
        t(
          "Enter a valid CNPJ (letters and numbers).",
          "Informe um CNPJ válido (letras e números).",
          "Ingresa un CNPJ válido (letras y números).",
        ),
      );
    }

    if (cnpjCode && cnpjLookup.status === "not_found") {
      throw new Error(
        t(
          "CNPJ was not found in the public registry.",
          "CNPJ não encontrado na base pública.",
          "El CNPJ no se encontró en el registro público.",
        ),
      );
    }

    if (operator && selected.length > 100) {
      throw new Error(
        t(
          "Select up to 100 carts.",
          "Selecione até 100 carrinhos.",
          "Selecciona hasta 100 carritos.",
        ),
      );
    }

    const payload: SupplierMemberInput = {
      ...((person?.id ?? draft.id) ? { id: person?.id ?? draft.id } : {}),
      supplierId: (draft.supplierId ?? "").trim(),
      fullName: draft.fullName.trim(),
      email: draft.email.trim(),
      role: draft.role,
      status: draft.status,
      locationIds: operator ? selected.map((cart) => cart.id) : [],
      cpf: formatCpf(cpfDigits),
      cnpj: cnpjCode ? formatCnpjAlnum(cnpjCode) : "",
      pixKey: (draft.pixKey ?? "").trim(),
      phone: formatPhone(draft.phone ?? ""),
      notes: (draft.notes ?? "").trim(),
      avatarUrl: draft.avatarUrl ?? "",
    };

    const extApi = api as unknown as {
      saveSupplierMember?: (p: SupplierMemberInput) => Promise<SupplierMember>;
    };

    const saved: SupplierMember = saveSupplierMember
      ? await saveSupplierMember(payload)
      : extApi.saveSupplierMember
        ? await extApi.saveSupplierMember(payload)
        : await persistSupplierMemberApi(payload);

    if (person) {
      go({ section: "supplier-members", view: "detail", id: saved.id });
    } else {
      await invite(saved);
    }
  }

  return (
    <>
      <Banner
        title={t(
          "Supplier members and access",
          "Membros fornecedores e acessos",
          "Miembros proveedores y accesos",
        )}
        description={t(
          "Grant individual access for supplier contacts with CPF, optional alphanumeric CNPJ and PIX.",
          "Libere acesso individual para contatos de fornecedores com CPF, CNPJ alfanumérico opcional e PIX.",
          "Otorga acceso individual a contactos de proveedores con CPF, CNPJ alfanumérico opcional y PIX.",
        )}
        section="supplier-members"
        add={() => go({ section: "supplier-members", view: "new" })}
        icon={Truck}
      />

      <div className="ws-columns">
        <Editor
          cancel={cancel}
          save={save}
          busy={api.busy}
          label={
            person
              ? t("Save changes", "Salvar alterações", "Guardar cambios")
              : t("Create access", "Criar acesso", "Crear acceso")
          }
        >
          <PanelTitle
            title={t(
              "Supplier contact details",
              "Dados do contato do fornecedor",
              "Datos del contacto del proveedor",
            )}
            subtitle={t(
              "Independent supplier directory for supplies operations and payouts.",
              "Cadastro independente de fornecedores para operação e repasses.",
              "Directorio independiente de proveedores para operación y pagos.",
            )}
            back={cancel}
          />

          <div className="mb-5 flex flex-wrap items-center gap-4 rounded-2xl border p-4">
            <SupplierMemberAvatar name={draft.fullName} avatarUrl={draft.avatarUrl} size="lg" />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold">
                {t("Profile photo", "Foto de perfil", "Foto de perfil")}
              </p>
              <small className="block text-muted-foreground">
                {t(
                  "PNG, JPG or WebP up to 2 MB.",
                  "PNG, JPG ou WebP até 2 MB.",
                  "PNG, JPG o WebP hasta 2 MB.",
                )}
              </small>
              <div className="mt-2.5 flex flex-wrap items-center gap-2">
                <input
                  ref={fileInputRef}
                  id={fileInputId}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handlePhotoChange}
                  className="sr-only"
                />
                <label
                  htmlFor={fileInputId}
                  className="cw-button inline-flex cursor-pointer items-center gap-1.5 text-xs"
                >
                  <Camera size={15} />
                  {draft.avatarUrl
                    ? t("Change photo", "Trocar foto", "Cambiar foto")
                    : t("Upload photo", "Adicionar foto", "Subir foto")}
                </label>
                {draft.avatarUrl && (
                  <button
                    type="button"
                    onClick={clearPhoto}
                    className="cw-button inline-flex cursor-pointer items-center gap-1.5 text-xs text-destructive"
                  >
                    <Trash2 size={15} />
                    {t("Remove photo", "Remover foto", "Quitar foto")}
                  </button>
                )}
              </div>
              {photoError && (
                <p role="alert" className="mt-1.5 text-xs text-destructive">
                  {photoError}
                </p>
              )}
            </div>
          </div>

          {suppliers.length > 0 && (
            <label className="ws-field">
              <span className="inline-flex items-center gap-1.5">
                <Building2 size={15} />
                {t("Supplier", "Fornecedor", "Proveedor")}
              </span>
              <select
                value={draft.supplierId ?? ""}
                onChange={(e) => setDraft({ ...draft, supplierId: e.currentTarget.value })}
              >
                <option value="">
                  {t("Select supplier...", "Selecione o fornecedor...", "Seleccionar proveedor...")}
                </option>
                {suppliers.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </label>
          )}

          <Field
            icon={UserRound}
            label={t("Full name", "Nome completo", "Nombre completo")}
            maxLength={100}
            value={draft.fullName}
            onChange={(e) => setDraft({ ...draft, fullName: e.currentTarget.value })}
          />
          <Field
            icon={Mail}
            label={t("Account email", "E-mail de acesso", "Correo de acceso")}
            type="email"
            maxLength={254}
            readOnly={!!person}
            value={draft.email}
            onChange={(e) => setDraft({ ...draft, email: e.currentTarget.value })}
          />
          <Field
            icon={Phone}
            label={t("Phone", "Telefone", "Teléfono")}
            inputMode="tel"
            maxLength={16}
            placeholder="(11) 99999-9999"
            value={draft.phone ?? ""}
            onChange={(e) => setDraft({ ...draft, phone: formatPhone(e.currentTarget.value) })}
          />

          <Field
            icon={FileText}
            label={t("CPF", "CPF", "CPF")}
            inputMode="numeric"
            maxLength={14}
            placeholder="000.000.000-00"
            value={cpfValue}
            onChange={(e) => setDraft({ ...draft, cpf: formatCpf(e.currentTarget.value) })}
          />
          {cpfDigits.length > 0 && (
            <div className="-mt-2 mb-3 text-xs">
              {cpfValid ? (
                <p className="text-emerald-700 dark:text-emerald-400">
                  {t("Valid CPF.", "CPF válido.", "CPF válido.")}
                </p>
              ) : (
                <p role="alert" className="text-destructive">
                  {t("Invalid CPF.", "CPF inválido.", "CPF inválido.")}
                </p>
              )}
            </div>
          )}

          <Field
            icon={FileText}
            required={false}
            pattern=".*"
            label={t("CNPJ (optional)", "CNPJ (opcional)", "CNPJ (opcional)")}
            maxLength={18}
            placeholder="AA.AAA.AAA/AAAA-00"
            value={cnpjValue}
            onChange={(e) => setDraft({ ...draft, cnpj: formatCnpjAlnum(e.currentTarget.value) })}
          />
          {cnpjCode.length > 0 && (
            <div className="-mt-2 mb-3 text-xs">
              {!cnpjValid && (
                <p role="alert" className="text-destructive">
                  {t(
                    "Invalid CNPJ (letters and numbers).",
                    "CNPJ inválido (letras e números).",
                    "CNPJ inválido (letras y números).",
                  )}
                </p>
              )}
              {cnpjValid && !/^\d{14}$/.test(cnpjCode) && (
                <p className="text-emerald-700 dark:text-emerald-400">
                  {t(
                    "Valid alphanumeric CNPJ format.",
                    "CNPJ alfanumérico válido.",
                    "CNPJ alfanumérico válido.",
                  )}
                </p>
              )}
              {cnpjValid && cnpjLookup.status === "checking" && (
                <p className="text-muted-foreground">
                  {t(
                    "Checking CNPJ in public registry...",
                    "Consultando existência do CNPJ...",
                    "Verificando CNPJ...",
                  )}
                </p>
              )}
              {cnpjValid && cnpjLookup.status === "found" && (
                <p className="text-emerald-700 dark:text-emerald-400">
                  {t(
                    `CNPJ found: ${cnpjLookup.legalName} (${cnpjLookup.situation})`,
                    `CNPJ encontrado: ${cnpjLookup.legalName} (${cnpjLookup.situation})`,
                    `CNPJ encontrado: ${cnpjLookup.legalName} (${cnpjLookup.situation})`,
                  )}
                </p>
              )}
              {cnpjValid && cnpjLookup.status === "not_found" && (
                <p role="alert" className="text-destructive">
                  {t(
                    "CNPJ not found in public registry.",
                    "CNPJ não encontrado na base pública.",
                    "CNPJ no encontrado en el registro público.",
                  )}
                </p>
              )}
              {cnpjValid && cnpjLookup.status === "error" && (
                <p className="text-amber-700 dark:text-amber-400">
                  {t(
                    "CNPJ format valid; could not confirm online registry now.",
                    "CNPJ válido; não foi possível confirmar existência online agora.",
                    "CNPJ válido; no se pudo confirmar en línea ahora.",
                  )}
                </p>
              )}
            </div>
          )}

          <Field
            icon={QrCode}
            required={false}
            pattern=".*"
            label={t("PIX key", "Chave PIX", "Clave PIX")}
            maxLength={140}
            placeholder={t(
              "CPF, CNPJ, email, phone or random key",
              "CPF, CNPJ, e-mail, telefone ou chave aleatória",
              "CPF, CNPJ, correo, teléfono o clave aleatoria",
            )}
            value={draft.pixKey ?? ""}
            onChange={(e) => setDraft({ ...draft, pixKey: e.currentTarget.value })}
          />

          <h3>{t("Role and access", "Perfil e ponto de trabalho", "Perfil y punto de trabajo")}</h3>
          <label className="ws-field">
            <span>{t("Role", "Perfil", "Perfil")}</span>
            <select
              value={draft.role}
              onChange={(e) =>
                setDraft({ ...draft, role: e.currentTarget.value as SupplierContactRole })
              }
            >
              {(["operator", "dispatch", "manager"] as const).map((role) => (
                <option key={role} value={role}>
                  {supplierRoleLabel(role)}
                </option>
              ))}
            </select>
          </label>

          {operator && (
            <fieldset className="ws-checks">
              <legend>
                {t("Authorized carts", "Carrinhos autorizados", "Carritos autorizados")}
              </legend>
              <div>
                {locations.map((c) => (
                  <label key={c.id}>
                    <input
                      type="checkbox"
                      checked={draft.locationIds.includes(c.id)}
                      onChange={(e) => toggle(c.id, e.currentTarget.checked)}
                    />
                    {cartTitle(c)}
                  </label>
                ))}
              </div>
              {!selected.length && (
                <small>
                  {t(
                    "Select carts if this contact handles specific delivery points.",
                    "Selecione os carrinhos se este contato atender pontos específicos.",
                    "Selecciona carritos si este contacto atiende puntos específicos.",
                  )}
                </small>
              )}
            </fieldset>
          )}

          <label className="ws-field">
            <span>{t("Notes", "Observações", "Notas")}</span>
            <textarea
              rows={3}
              maxLength={500}
              placeholder={t(
                "Delivery windows, bank details or contact instructions",
                "Janelas de entrega, dados bancários ou instruções",
                "Horarios de entrega, datos bancarios o instrucciones",
              )}
              value={draft.notes ?? ""}
              onChange={(e) => setDraft({ ...draft, notes: e.currentTarget.value })}
            />
          </label>

          {person && (
            <Toggle
              label={t("Account enabled", "Acesso ativo", "Acceso activo")}
              hint={t(
                "Disabling access ends this person’s sessions.",
                "Desativar o acesso encerra as sessões desta pessoa.",
                "Desactivar el acceso cierra las sesiones de esta persona.",
              )}
              checked={draft.status !== "SUSPENDED"}
              onChange={(enabled) =>
                setDraft({
                  ...draft,
                  status: enabled
                    ? person.status === "INVITED"
                      ? "INVITED"
                      : "ACTIVE"
                    : "SUSPENDED",
                })
              }
            />
          )}

          {!person && (
            <Note
              icon={KeyRound}
              title={t("Activate with a code", "Ativação com código", "Activación con código")}
            >
              {t(
                "Share the single-use code privately so this person can create a password.",
                "Entregue o código individual em privado para que a pessoa crie a própria senha.",
                "Comparte el código de un solo uso en privado para que la persona defina su contraseña.",
              )}
            </Note>
          )}
        </Editor>

        <aside className="cw-card ws-panel">
          <PanelTitle
            title={t("Permissions", "Permissões", "Permisos")}
            subtitle={supplierRoleLabel(draft.role)}
          />
          <div className="ws-person mb-5 border-b pb-4">
            <SupplierMemberAvatar name={draft.fullName} avatarUrl={draft.avatarUrl} size="md" />
            <div className="min-w-0">
              <strong className="block truncate">
                {draft.fullName.trim() || t("New contact", "Novo contato", "Nuevo contacto")}
              </strong>
              {currentSupplier && (
                <small className="block truncate text-muted-foreground">
                  {`${t("Supplier", "Fornecedor", "Proveedor")}: ${currentSupplier.name}`}
                </small>
              )}
              <small className="block truncate text-muted-foreground">
                {`CPF: ${cpfValue || "—"}`}
              </small>
              <small className="block truncate text-muted-foreground">
                {`CNPJ: ${cnpjValue || "—"}`}
              </small>
              {draft.pixKey?.trim() && (
                <small className="block truncate text-muted-foreground">
                  {`${t("PIX", "PIX", "PIX")}: ${draft.pixKey.trim()}`}
                </small>
              )}
              {draft.phone?.trim() && (
                <small className="block truncate text-muted-foreground">
                  {`${t("Phone", "Telefone", "Teléfono")}: ${draft.phone.trim()}`}
                </small>
              )}
            </div>
          </div>

          {operator && selected.length > 0 && (
            <div className="mb-5 border-b pb-4">
              {selected.map((c) => (
                <Row
                  key={c.id}
                  visual={
                    <span className="cw-circle ws-gold">
                      <Store size={20} />
                    </span>
                  }
                  title={cartTitle(c)}
                  copy={streetAddress(c)}
                />
              ))}
            </div>
          )}

          <SupplierMemberPermissions role={draft.role} />
        </aside>
      </div>
    </>
  );
}
