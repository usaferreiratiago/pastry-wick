import { useId, useRef, useState } from "react";
import {
  Camera,
  CircleCheck,
  FileText,
  KeyRound,
  LockKeyhole,
  Mail,
  QrCode,
  Store,
  Trash2,
  UserRound,
} from "lucide-react";
import { t } from "@/lib/i18n";
import type { Member, MemberInput } from "@/hooks/use-setup";
import { initials } from "../central/presentation";
import {
  ACCESS_ROLE_ORDER,
  cartTitle,
  formatCpf,
  formatSsn,
  isValidCpf,
  isValidSsn,
  roleCapabilities,
  roleLabel,
  streetAddress,
  type AccessRole,
  type Controls,
  type MemberExtraFields,
  type TaxIdCountry,
} from "./model";
import { Editor, Field, Note, PanelTitle, Row, Toggle } from "./shared";

type MemberDraft = Omit<MemberInput, "role" | "id"> &
  MemberExtraFields & {
    id?: string | undefined;
    role: AccessRole;
    pixKey?: string | undefined;
  };

type MemberSavePayload = MemberInput &
  MemberExtraFields & {
    pixKey?: string | undefined;
  };

const MAX_AVATAR_BYTES = 2 * 1024 * 1024;

export function MemberAvatar({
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

export function Permissions({ role }: { role: AccessRole }) {
  const caps = roleCapabilities(role);
  const operator = role === "operator";
  const dispatch = role === "dispatch";

  const allowed = operator
    ? [
        t("Request supplies", "Solicitar reposição", "Solicitar insumos"),
        t("Track deliveries", "Acompanhar entregas", "Seguimiento de entregas"),
        t("Confirm receipt", "Confirmar recebimento", "Confirmar recepción"),
      ]
    : dispatch
      ? [
          t(
            "View requests from all carts",
            "Ver pedidos de todos os carrinhos",
            "Ver pedidos de todos los carritos",
          ),
          t("Claim and dispatch orders", "Assumir e enviar pedidos", "Tomar y enviar pedidos"),
        ]
      : caps.ownerFullPower
        ? [
            t(
              "Full system owner power (view everything)",
              "Poder total do proprietário (ver tudo)",
              "Poder total del propietario (ver todo)",
            ),
            t(
              "Access full audit logs and compliance",
              "Auditoria completa e conformidade",
              "Auditoría completa y cumplimiento",
            ),
            t(
              "Manage administrators, managers, dispatchers and operators",
              "Gerenciar administradores, gestores, atendentes e operadores",
              "Gestionar administradores, gestores, despachadores y operadores",
            ),
          ]
        : [
            t(
              "View and manage dispatchers and operators",
              "Ver e gerenciar atendentes e operadores",
              "Ver y gestionar despachadores y operadores",
            ),
            t("Claim and dispatch orders", "Assumir e enviar pedidos", "Tomar y enviar pedidos"),
            t(
              "Manage carts, supplies and operational access",
              "Gerenciar carrinhos, insumos e acessos operacionais",
              "Gestionar carritos, insumos y accesos operativos",
            ),
          ];

  return (
    <div className="ws-permissions">
      <h3>{t("Allowed actions", "Pode fazer", "Acciones permitidas")}</h3>
      {allowed.map((name) => (
        <Row visual={<CircleCheck size={19} />} key={name} title={name} />
      ))}
      <hr />
      <h3>{t("Restricted", "Sem acesso", "Sin acceso")}</h3>
      {caps.ownerFullPower ? (
        <Row
          visual={<CircleCheck size={19} />}
          title={t(
            "No restrictions — full owner authority",
            "Sem restrições — autoridade máxima",
            "Sin restricciones — autoridad máxima",
          )}
        />
      ) : (
        <>
          <Row
            visual={<LockKeyhole size={18} />}
            title={
              operator
                ? t(
                    "Orders from unassigned carts",
                    "Pedidos de outros carrinhos",
                    "Pedidos de otros carritos",
                  )
                : t(
                    "System audit & owner controls",
                    "Auditoria global e controles do proprietário",
                    "Auditoría global y controles del propietario",
                  )
            }
          />
          {!caps.manageManager && (
            <Row
              visual={<LockKeyhole size={18} />}
              title={t(
                "Administrator & owner settings",
                "Configurações de administrador e proprietário",
                "Configuración de administrador y propietario",
              )}
            />
          )}
        </>
      )}
    </div>
  );
}

export function MemberForm({
  person,
  invite,
  data,
  api,
  go,
  page,
}: Pick<Controls, "data" | "api" | "go" | "page"> & {
  person: Member | undefined;
  invite: (member: Member) => Promise<void>;
}) {
  const locations = data.carts.filter((c) => c.active);
  const fileInputId = useId();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [draft, setDraft] = useState<MemberDraft>(() => {
    const ext = (person ?? {}) as Partial<MemberDraft>;
    const initialCountry: TaxIdCountry = ext.taxIdCountry ?? (ext.ssn && !ext.cpf ? "OTHER" : "BR");

    return person
      ? {
          ...person,
          role: (person.role as AccessRole) ?? "operator",
          locationIds: person.locationIds.filter((id) => locations.some((c) => c.id === id)),
          taxIdCountry: initialCountry,
          cpf: formatCpf(ext.cpf ?? ""),
          ssn: formatSsn(ext.ssn ?? ""),
          pixKey: ext.pixKey ?? "",
          avatarUrl: ext.avatarUrl ?? "",
        }
      : {
          fullName: "",
          email: "",
          role: "operator",
          locationIds: locations.filter((c) => c.id === page.cartId).map((c) => c.id),
          status: "INVITED",
          taxIdCountry: "BR",
          cpf: "",
          ssn: "",
          pixKey: "",
          avatarUrl: "",
        };
  });
  const [photoError, setPhotoError] = useState<string | null>(null);

  const operator = draft.role === "operator";
  const isBrazil = (draft.taxIdCountry ?? "BR") === "BR";
  const selected = locations.filter((c) => draft.locationIds.includes(c.id));
  const cancel = () =>
    go(person ? { section: "team", id: person.id, view: "detail" } : { section: "team" });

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
    const trimmedName = draft.fullName.trim();
    const trimmedEmail = draft.email.trim();
    const trimmedPix = (draft.pixKey ?? "").trim();

    if (!trimmedName) {
      throw new Error(
        t("Enter the full name.", "Informe o nome completo.", "Ingresa el nombre completo."),
      );
    }

    if (!person && !trimmedEmail) {
      throw new Error(
        t(
          "Enter the account email.",
          "Informe o e-mail de acesso.",
          "Ingresa el correo de acceso.",
        ),
      );
    }

    if (isBrazil) {
      if (!isValidCpf(draft.cpf ?? "")) {
        throw new Error(
          t(
            "Enter a valid Brazilian CPF.",
            "Informe um CPF brasileiro válido.",
            "Ingresa un CPF brasileño válido.",
          ),
        );
      }
      if (trimmedPix && trimmedPix.length < 4) {
        throw new Error(
          t(
            "Enter a valid PIX key.",
            "Informe uma chave PIX válida.",
            "Ingresa una clave PIX válida.",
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

    const payload: MemberSavePayload = {
      ...(person?.id ? { id: person.id } : {}),
      fullName: trimmedName,
      email: trimmedEmail,
      role: draft.role === "administrator" ? "manager" : draft.role,
      status: draft.status,
      locationIds: operator ? selected.map((cart) => cart.id) : [],
      taxIdCountry: isBrazil ? "BR" : "OTHER",
      cpf: isBrazil ? formatCpf(draft.cpf ?? "") : "",
      ssn: !isBrazil ? formatSsn(draft.ssn ?? "") : "",
      pixKey: isBrazil ? trimmedPix : "",
      avatarUrl: draft.avatarUrl ?? "",
    };

    const saved = await api.saveMember(payload as MemberInput);
    if (person) go({ section: "team", view: "detail", id: saved.id });
    else await invite(saved);
  }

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
          title={t("Member details", "Dados da pessoa", "Datos de la persona")}
          subtitle={t(
            "Each person signs in with their own account.",
            "Cada pessoa entra com sua própria conta.",
            "Cada persona accede con su propia cuenta.",
          )}
          back={cancel}
        />

        <div className="mb-5 flex flex-wrap items-center gap-4 rounded-2xl border p-4">
          <MemberAvatar name={draft.fullName} avatarUrl={draft.avatarUrl} size="lg" />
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
            <option value="BR">{t("Brazil (CPF)", "Brasil (CPF)", "Brasil (CPF)")}</option>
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
              label={t("CPF (required)", "CPF (obrigatório)", "CPF (obligatorio)")}
              required
              inputMode="numeric"
              maxLength={14}
              placeholder="000.000.000-00"
              value={draft.cpf ?? ""}
              onChange={(e) => setDraft({ ...draft, cpf: formatCpf(e.currentTarget.value) })}
            />
            <Field
              icon={QrCode}
              label={t("PIX key", "Chave PIX", "Clave PIX")}
              required={false}
              pattern=".*"
              maxLength={140}
              placeholder={t(
                "CPF, email, phone or random key",
                "CPF, e-mail, telefone ou chave aleatória",
                "CPF, correo, teléfono o clave aleatoria",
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
            onChange={(e) => setDraft({ ...draft, role: e.currentTarget.value as AccessRole })}
          >
            {ACCESS_ROLE_ORDER.map((role) => (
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
                  "The operator needs a cart to place orders.",
                  "O operador precisa de um carrinho para fazer pedidos.",
                  "El operador necesita un carrito para hacer pedidos.",
                )}
              </small>
            )}
          </fieldset>
        )}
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
          <MemberAvatar name={draft.fullName} avatarUrl={draft.avatarUrl} size="md" />
          <div className="min-w-0">
            <strong className="block truncate">
              {draft.fullName.trim() || t("New member", "Novo membro", "Nuevo miembro")}
            </strong>
            <small className="block truncate text-muted-foreground">
              {isBrazil
                ? `${t("CPF", "CPF", "CPF")}: ${draft.cpf || "—"}`
                : `${t("Social Security", "Social Security", "Social Security")}: ${draft.ssn || "—"}`}
            </small>
            {isBrazil && draft.pixKey?.trim() && (
              <small className="block truncate text-muted-foreground">
                {`${t("PIX", "PIX", "PIX")}: ${draft.pixKey.trim()}`}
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
        <Permissions role={draft.role} />
      </aside>
    </div>
  );
}
