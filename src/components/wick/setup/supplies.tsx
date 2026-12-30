import { useState } from "react";
import { ArrowLeft, Boxes, Package, Pencil, Smartphone } from "lucide-react";
import type { Supply } from "@/hooks/use-setup";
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

const packageLabel = () => t("Packaging", "Embalagem", "Envase");
const availableLabel = () => t("Available", "Disponível", "Disponible");
const perOrder = () => t("Per order", "Por pedido", "Por pedido");
const backLabel = () => t("Back to catalog", "Voltar ao catálogo", "Volver al catálogo");
const catalog = () => t("Replenishment catalog", "Catálogo de reposição", "Catálogo de reposición");

function Availability({ active }: { active: boolean }) {
  return (
    <Badge active={active}>
      {active ? availableLabel() : t("Unavailable", "Indisponível", "No disponible")}
    </Badge>
  );
}
function Illustration({ name, large = false }: { name: string; large?: boolean }) {
  const src = supplyImage(name);
  return (
    <span className={large ? "ws-art ws-art-large" : "ws-art"} data-icon={src}>
      <img src={src} alt="" />
    </span>
  );
}

function SupplyEditor({
  item,
  api,
  go,
}: { item: Supply | undefined } & Pick<Controls, "api" | "go">) {
  const [draft, setDraft] = useState(() => ({
    name: item?.name ?? "",
    packaging: item ? packaging(item.packaging) : "",
    content: item?.content ?? "",
    min: String(item?.minQuantity ?? 1),
    max: String(item?.maxQuantity ?? 3),
    active: item?.active ?? true,
  }));
  function bind(key: Exclude<keyof typeof draft, "active">) {
    return {
      value: draft[key],
      onChange: (e: React.ChangeEvent<HTMLInputElement>) =>
        setDraft({ ...draft, [key]: e.currentTarget.value }),
    };
  }
  const minQuantity = Number(draft.min),
    maxQuantity = Number(draft.max);
  const valid =
    Number.isInteger(minQuantity) &&
    Number.isInteger(maxQuantity) &&
    minQuantity > 0 &&
    maxQuantity >= minQuantity &&
    maxQuantity <= 999;
  const value = {
    id: item?.id,
    name: draft.name.trim(),
    packaging:
      item && draft.packaging === packaging(item.packaging)
        ? item.packaging
        : draft.packaging.trim(),
    content: draft.content.trim(),
    minQuantity,
    maxQuantity,
    active: draft.active,
  };
  const unit = packageUnit(value);
  const previewCount = Math.min(Math.max(2, minQuantity), maxQuantity);
  const quantity = quantityLabel({
    nome: value.name,
    quantidade: previewCount,
    unidadeMedida: unit,
  });
  const cancel = () => go(item ? { section: "supplies", id: item.id } : { section: "supplies" });
  async function save() {
    if (!valid)
      throw new Error(
        t(
          "Check the order limits.",
          "Confira os limites por pedido.",
          "Verifica los límites por pedido.",
        ),
      );
    const saved = await api.saveSupply(value);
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
        <div className="ws-pair">
          <Field
            label={packageLabel()}
            {...bind("packaging")}
            maxLength={40}
            list="ws-packages"
            placeholder={packaging("bag")}
          />
          <datalist id="ws-packages">
            {["bag", "box", "bottle", "bundle", "roll", "pack", "unit", "jug", "bale"].map(
              (unit) => (
                <option key={unit} value={packaging(unit)} />
              ),
            )}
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
        <Illustration name={draft.name} large />
        <div className="cw-between mt-7">
          <h2>{supplyName(value.name) || t("Supply", "Insumo", "Insumo")}</h2>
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
}: { item: Supply } & Pick<Controls, "go" | "data" | "session">) {
  const available = [item, ...data.supplies.filter((s) => s.id !== item.id)].filter(
    (s) => s.active,
  );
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
            <Illustration name={item.name} />
            <div>
              <h2>{supplyName(item.name)}</h2>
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
              className="cw-button cw-primary"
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
              title={supplyName(s.name)}
              copy={packaging(packageUnit(s))}
              visual={<Illustration name={s.name} />}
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
  const supplies = data.supplies;
  const item = supplies.find((s) => s.id === page.id) ?? supplies[0];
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
  const edit = (supply: Supply) => go({ section: "supplies", view: "edit", id: supply.id });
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
      <div className="ws-columns">
        <Ledger
          title={t("Dispatch supplies", "Insumos da central", "Insumos de la central")}
          labels={[
            t("Supply", "Insumo", "Insumo"),
            packageLabel(),
            t("In the cart", "No carrinho", "En el carrito"),
          ]}
          empty={!item}
          footer={
            <>
              <Smartphone size={17} />
              {t(
                "Shared catalog for all carts",
                "Catálogo compartilhado com os carrinhos",
                "Catálogo compartido con los carritos",
              )}
            </>
          }
        >
          {supplies.map((s) => (
            <LedgerRow
              key={s.id}
              title={supplyName(s.name)}
              visual={<Illustration name={s.name} />}
              secondary={packaging(packageUnit(s))}
              status={<Availability active={s.active} />}
              selected={item?.id === s.id}
              select={() => edit(s)}
            />
          ))}
        </Ledger>
        {item && (
          <aside className="cw-card ws-panel ws-preview">
            <h3 className="mb-7">
              {t("Operator view", "No aplicativo do operador", "En la aplicación del operador")}
            </h3>
            <Illustration name={item.name} large />
            <div className="cw-between my-6">
              <h2>{supplyName(item.name)}</h2>
              <Availability active={item.active} />
            </div>
            <Info name={packageLabel()}>{packaging(packageUnit(item))}</Info>
            <Info name={perOrder()}>
              {item.minQuantity}–{item.maxQuantity} × {item.content}
            </Info>
            <button className="cw-button cw-primary ws-bottom" onClick={() => edit(item)}>
              <Pencil size={19} />
              {t("Edit supply", "Editar insumo", "Editar insumo")}
            </button>
          </aside>
        )}
      </div>
    </>
  );
}
