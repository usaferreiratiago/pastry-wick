import { useState } from "react";
import { CircleCheck, KeyRound, LockKeyhole, Mail, Store, UserRound } from "lucide-react";
import { t } from "@/lib/i18n";
import type { Member, MemberInput } from "@/hooks/use-setup";
import { cartTitle, roleLabel, streetAddress, type Controls } from "./model";
import { Editor, Field, Note, PanelTitle, Row, Toggle } from "./shared";

export function Permissions({ role }: { role: Member["role"] }) {
  const operator = role === "operator";
  const manager = role === "manager";
  const allowed = operator
    ? [
        t("Request supplies", "Solicitar reposição", "Solicitar insumos"),
        t("Track deliveries", "Acompanhar entregas", "Seguimiento de entregas"),
        t("Confirm receipt", "Confirmar recebimento", "Confirmar recepción"),
      ]
    : [
        t(
          "View requests from all carts",
          "Ver pedidos de todos os carrinhos",
          "Ver pedidos de todos los carritos",
        ),
        t("Claim and dispatch orders", "Assumir e enviar pedidos", "Tomar y enviar pedidos"),
        ...(manager
          ? [
              t(
                "Manage carts, supplies and team access",
                "Gerenciar carrinhos, insumos e acessos",
                "Gestionar carritos, insumos y accesos",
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
                "Orders from unassigned carts",
                "Pedidos de outros carrinhos",
                "Pedidos de otros carritos",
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
  const [draft, setDraft] = useState<MemberInput>(() =>
    person
      ? {
          ...person,
          locationIds: person.locationIds.filter((id) => locations.some((c) => c.id === id)),
        }
      : {
          fullName: "",
          email: "",
          role: "operator",
          locationIds: locations.filter((c) => c.id === page.cartId).map((c) => c.id),
          status: "INVITED",
        },
  );
  const operator = draft.role === "operator";
  const selected = locations.filter((c) => draft.locationIds.includes(c.id));
  const cancel = () =>
    go(person ? { section: "team", id: person.id, view: "detail" } : { section: "team" });
  function toggle(id: string, add: boolean) {
    setDraft({
      ...draft,
      locationIds: add ? [...draft.locationIds, id] : draft.locationIds.filter((i) => i !== id),
    });
  }
  async function save() {
    if (operator && selected.length > 100)
      throw new Error(
        t(
          "Select up to 100 carts.",
          "Selecione até 100 carrinhos.",
          "Selecciona hasta 100 carritos.",
        ),
      );
    const saved = await api.saveMember({
      ...draft,
      email: draft.email.trim(),
      fullName: draft.fullName.trim(),
      locationIds: operator ? selected.map((cart) => cart.id) : [],
    });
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
