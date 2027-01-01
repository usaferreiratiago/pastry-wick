import { useId, useRef, useState } from "react";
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
  UserRound,
} from "lucide-react";
import { t } from "@/lib/i18n";
import type { Member, MemberInput } from "@/hooks/use-setup";
import { initials } from "../central/presentation";
import {
  cartTitle,
  formatCpf,
  formatSsn,
  isValidCpf,
  isValidSsn,
  roleLabel,
  streetAddress,
  type Controls,
  type MemberExtraFields,
  type TaxIdCountry,
} from "./model";
import { Editor, Field, Note, PanelTitle, Row, Toggle } from "./shared";

export type SupplierMember = Member &
  MemberExtraFields & {
    supplierId?: string;
    phone?: string;
    pixKey?: string;
    cnpj?: string;
    notes?: string;
  };

export type SupplierMemberInput = MemberInput &
  MemberExtraFields & {
    supplierId?: string;
    phone?: string;
    pixKey?: string;
    cnpj?: string;
    notes?: string;
  };

type SupplierOption = {
  id: string;
  name: string;
  active?: boolean;
};

type SupplierMemberDraft = SupplierMemberInput;

const MAX_AVATAR_BYTES = 2 * 1024 * 1024;

function digitsOnly(value: string): string {
  return value.replace(/\D+/g, "");
}

function formatCnpj(value: string): string {
  const digits = digitsOnly(value).slice(0, 14);
  return digits
    .replace(/^(\d{2})(\d)/, "$1.$2")
    .replace(/^(\d{2})\.(\d{3})(\d)/, "$1.$2.$3")
    .replace(/\.(\d{3})(\d)/, ".$1/$2")
    .replace(/(\d{4})(\d{1,2})$/, "$1-$2");
}

function isValidCnpj(value: string): boolean {
  const digits = digitsOnly(value);
  if (digits.length !== 14 || /^(\d)\1{13}$/.test(digits)) return false;

  const calcDigit = (base: string, weights: readonly number[]): number => {
    let sum = 0;
    for (let i = 0; i < weights.length; i++) {
      sum += Number(base[i]) * (weights[i] ?? 0);
    }
    const remainder = sum % 11;
    return remainder < 2 ? 0 : 11 - remainder;
  };

  const weights1 = [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2] as const;
  const weights2 = [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2] as const;

  const d1 = calcDigit(digits.slice(0, 12), weights1);
  if (d1 !== Number(digits[12])) return false;

  const d2 = calcDigit(digits.slice(0, 13), weights2);
  return d2 === Number(digits[13]);
}

function formatCpfOrCnpj(value: string): string {
  const digits = digitsOnly(value);
  if (digits.length > 11) {
    return formatCnpj(digits);
  }
  return formatCpf(digits);
}

function isValidCpfOrCnpj(value: string): boolean {
  const digits = digitsOnly(value);
  if (digits.length === 11) return isValidCpf(digits);
  if (digits.length === 14) return isValidCnpj(digits);
  return false;
}

function taxIdKindLabel(value: string): "CPF" | "CNPJ" | "CPF / CNPJ" {
  const digits = digitsOnly(value);
  if (digits.length === 14) return "CNPJ";
  if (digits.length === 11) return "CPF";
  return "CPF / CNPJ";
}

function formatPhone(value: string): string {
  const digits = digitsOnly(value).slice(0, 11);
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

export function SupplierMemberPermissions({ role }: { role: Member["role"] }) {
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
                "Manage supplier team and payouts",
                "Gerenciar equipe e repasses do fornecedor",
                "Gestionar equipo y pagos del proveedor",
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
          title={t("Organization setup", "Cadastros da central", "Configuración de la central")}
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
  supplierId?: string;
  suppliers?: SupplierOption[];
  invite: (member: SupplierMember) => Promise<void>;
  saveSupplierMember?: (payload: SupplierMemberInput) => Promise<SupplierMember>;
}) {
  const locations = data.carts.filter((c) => c.active);
  const fileInputId = useId();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [draft, setDraft] = useState<SupplierMemberDraft>(() => {
    const ext = (person ?? {}) as SupplierMemberDraft;
    const initialCountry: TaxIdCountry =
      ext.taxIdCountry ?? (ext.ssn && !ext.cpf && !ext.cnpj ? "OTHER" : "BR");
    const defaultSupplierId =
      ext.supplierId ?? supplierId ?? suppliers.find((s) => s.active !== false)?.id ?? "";
    const rawTaxDoc = ext.cnpj || ext.cpf || "";

    return person
      ? {
          ...person,
          supplierId: defaultSupplierId,
          locationIds: person.locationIds.filter((id) => locations.some((c) => c.id === id)),
          taxIdCountry: initialCountry,
          cpf: formatCpfOrCnpj(rawTaxDoc),
          cnpj: digitsOnly(rawTaxDoc).length > 11 ? formatCnpj(rawTaxDoc) : "",
          ssn: formatSsn(ext.ssn ?? ""),
          pixKey: ext.pixKey ?? "",
          phone: formatPhone(ext.phone ?? ""),
          notes: ext.notes ?? "",
          avatarUrl: ext.avatarUrl ?? "",
        }
      : {
          fullName: "",
          email: "",
          role: "operator",
          locationIds: locations.filter((c) => c.id === page.cartId).map((c) => c.id),
          status: "INVITED",
          supplierId: defaultSupplierId,
          taxIdCountry: "BR",
          cpf: "",
          cnpj: "",
          ssn: "",
          pixKey: "",
          phone: "",
          notes: "",
          avatarUrl: "",
        };
  });

  const [photoError, setPhotoError] = useState<string | null>(null);

  const operator = draft.role === "operator";
  const isBrazil = (draft.taxIdCountry ?? "BR") === "BR";
  const selected = locations.filter((c) => draft.locationIds.includes(c.id));
  const currentSupplier = suppliers.find((s) => s.id === draft.supplierId);

  const cancel = () =>
    go(person ? { section: "supplies", id: person.id, view: "detail" } : { section: "supplies" });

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

    const rawBrDoc = draft.cpf || draft.cnpj || "";
    if (isBrazil) {
      if (!isValidCpfOrCnpj(rawBrDoc)) {
        throw new Error(
          t(
            "Enter a valid Brazilian CPF or CNPJ.",
            "Informe um CPF ou CNPJ brasileiro válido.",
            "Ingresa un CPF o CNPJ brasileño válido.",
          ),
        );
      }
    } else if (!isValidSsn(draft.ssn ?? "")) {
      throw new Error(
        t(
          "Enter a valid Social Security Number.",
          "Informe um Social Security válido.",
          "Ingresa un Social Security válido.",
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

    const formattedBrDoc = isBrazil ? formatCpfOrCnpj(rawBrDoc) : "";
    const isCnpj = digitsOnly(formattedBrDoc).length === 14;

    const payload: SupplierMemberDraft = {
      ...draft,
      email: draft.email.trim(),
      fullName: draft.fullName.trim(),
      supplierId: (draft.supplierId ?? "").trim(),
      phone: formatPhone(draft.phone ?? ""),
      locationIds: operator ? selected.map((cart) => cart.id) : [],
      taxIdCountry: isBrazil ? "BR" : "OTHER",
      cpf: isBrazil ? formattedBrDoc : "",
      cnpj: isBrazil && isCnpj ? formattedBrDoc : "",
      ssn: !isBrazil ? formatSsn(draft.ssn ?? "") : "",
      pixKey: isBrazil ? (draft.pixKey ?? "").trim() : "",
      notes: (draft.notes ?? "").trim(),
      avatarUrl: draft.avatarUrl ?? "",
    };

    const persist =
      saveSupplierMember ??
      (
        api as unknown as {
          saveSupplierMember?: (p: SupplierMemberInput) => Promise<SupplierMember>;
        }
      ).saveSupplierMember ??
      (async (p: SupplierMemberInput) =>
        (await api.saveMember(p as MemberInput)) as SupplierMember);

    const saved = await persist(payload);
    if (person) go({ section: "supplies", view: "detail", id: saved.id });
    else await invite(saved);
  }

  const currentBrDoc = draft.cpf || draft.cnpj || "";

  return (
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
            "Linked to supplies operations and payouts.",
            "Vinculado à operação de insumos e repasses.",
            "Vinculado a la operación de insumos y pagos.",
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
                  className="cw-button inline-flex items-center gap-1.5 text-xs text-destructive"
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

        <label className="ws-field">
          <span>{t("Document country", "País do documento", "País del documento")}</span>
          <select
            value={draft.taxIdCountry ?? "BR"}
            onChange={(e) =>
              setDraft({
                ...draft,
                taxIdCountry: e.currentTarget.value as TaxIdCountry,
              })
            }
          >
            <option value="BR">
              {t("Brazil (CPF or CNPJ)", "Brasil (CPF ou CNPJ)", "Brasil (CPF o CNPJ)")}
            </option>
            <option value="OTHER">
              {t(
                "Other countries (Social Security)",
                "Outros países (Social Security)",
                "Otros países (Social Security)",
              )}
            </option>
          </select>
        </label>

        {isBrazil ? (
          <>
            <Field
              icon={FileText}
              label={t(
                "CPF or CNPJ (required)",
                "CPF ou CNPJ (obrigatório)",
                "CPF o CNPJ (obligatorio)",
              )}
              required
              inputMode="numeric"
              maxLength={18}
              placeholder="000.000.000-00 / 00.000.000/0000-00"
              value={currentBrDoc}
              onChange={(e) => {
                const formatted = formatCpfOrCnpj(e.currentTarget.value);
                const isCnpj = digitsOnly(formatted).length > 11;
                setDraft({
                  ...draft,
                  cpf: formatted,
                  cnpj: isCnpj ? formatted : "",
                });
              }}
            />
            <Field
              icon={QrCode}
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
          </>
        ) : (
          <Field
            icon={FileText}
            label={t(
              "Social Security (required)",
              "Social Security (obrigatório)",
              "Social Security (obligatorio)",
            )}
            required
            inputMode="numeric"
            maxLength={11}
            placeholder="000-00-0000"
            value={draft.ssn ?? ""}
            onChange={(e) => setDraft({ ...draft, ssn: formatSsn(e.currentTarget.value) })}
          />
        )}

        <h3>{t("Role and access", "Perfil e ponto de trabalho", "Perfil y punto de trabajo")}</h3>
        <label className="ws-field">
          <span>{t("Role", "Perfil", "Perfil")}</span>
          <select
            value={draft.role}
            onChange={(e) => setDraft({ ...draft, role: e.currentTarget.value as Member["role"] })}
          >
            {(["operator", "dispatch", "manager"] as const).map((role) => (
              <option key={role} value={role}>
                {roleLabel(role)}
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
          subtitle={roleLabel(draft.role)}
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
              {isBrazil
                ? `${taxIdKindLabel(currentBrDoc)}: ${currentBrDoc || "—"}`
                : `${t("Social Security", "Social Security", "Social Security")}: ${draft.ssn || "—"}`}
            </small>
            {isBrazil && draft.pixKey?.trim() && (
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
  );
}
