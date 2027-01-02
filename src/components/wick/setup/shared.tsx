import { ArrowLeft, Check, ChevronRight, CircleCheck, Plus, type LucideIcon } from "lucide-react";
import { useEffect, useRef, useState, type ComponentProps, type ReactNode } from "react";
import { t } from "@/lib/i18n";
import { mensagemDeErro } from "../estados-de-lista";
import { addLabel, type SetupSection } from "./model";

export function Banner({
  icon: Icon,
  title,
  description,
  section,
  add,
}: {
  icon: LucideIcon;
  title: string;
  description: string;
  section: SetupSection;
  add: () => void;
}) {
  return (
    <div className="ws-banner">
      <span className="cw-circle ws-gold">
        <Icon size={28} />
      </span>
      <div>
        <h2>{title}</h2>
        <p>{description}</p>
      </div>
      <button type="button" className="cw-button cursor-pointer" onClick={add}>
        <Plus size={20} />
        {addLabel(section)}
      </button>
    </div>
  );
}

export function Success({
  title,
  description,
  label,
}: {
  title: string;
  description: string;
  label: string;
}) {
  return (
    <div role="status" className="ws-banner ws-success">
      <span className="cw-circle">
        <Check size={30} />
      </span>
      <div>
        <h2>{title}</h2>
        <p>{description}</p>
      </div>
      <span>
        <CircleCheck size={17} />
        {label}
      </span>
    </div>
  );
}

export function PanelTitle({
  title,
  subtitle,
  back,
  children,
}: {
  title: string;
  subtitle?: string;
  back?: () => void;
  children?: ReactNode;
}) {
  return (
    <header className="ws-title">
      {back && (
        <button
          className="cw-button cursor-pointer"
          type="button"
          aria-label={t("Back", "Voltar", "Volver")}
          onClick={back}
        >
          <ArrowLeft size={19} />
        </button>
      )}
      <div>
        <h2>{title}</h2>
        {subtitle && <small>{subtitle}</small>}
      </div>
      {children}
    </header>
  );
}

export function Note({
  icon: Icon,
  children,
  title,
}: {
  icon: LucideIcon;
  title: string;
  children: ReactNode;
}) {
  return (
    <div className="ws-note">
      <Icon size={20} />
      <div>
        <strong>{title}</strong>
        <small>{children}</small>
      </div>
    </div>
  );
}

export function Row({
  visual,
  title,
  copy,
  onClick,
}: {
  visual: ReactNode;
  title: string;
  copy?: string;
  onClick?: () => void;
}) {
  const content = (
    <>
      {visual}
      <span className="grow">
        <strong>{title}</strong>
        {copy && <small>{copy}</small>}
      </span>
    </>
  );
  return onClick ? (
    <button type="button" className="ws-row cursor-pointer" onClick={onClick}>
      {content}
      <ChevronRight size={18} />
    </button>
  ) : (
    <div className="ws-row">{content}</div>
  );
}

export function Info({ name, children }: { name: string; children: ReactNode }) {
  return (
    <div className="ws-info">
      <span>{name}</span>
      <strong>{children}</strong>
    </div>
  );
}

export function Ledger({
  title,
  labels,
  children,
  footer,
  empty,
}: {
  title: string;
  labels: [string, string, string];
  children: ReactNode;
  footer: ReactNode;
  empty: boolean;
}) {
  return (
    <section className="cw-card ws-panel ws-ledger">
      <h2>{title}</h2>
      {empty ? (
        <p className="my-8 text-muted-foreground">
          {t("No records yet.", "Nenhum cadastro ainda.", "Aún no hay registros.")}
        </p>
      ) : (
        <>
          <div className="ws-table-head" aria-hidden="true">
            {labels.map((label, idx) => (
              <span key={`${label}-${idx}`}>{label}</span>
            ))}
          </div>
          <div className="ws-rows">{children}</div>
        </>
      )}
      <footer>{footer}</footer>
    </section>
  );
}

export function LedgerRow({
  selected,
  visual,
  title,
  copy,
  secondary,
  status,
  select,
}: {
  selected: boolean;
  visual: ReactNode;
  title: string;
  copy?: string;
  secondary: ReactNode;
  status: ReactNode;
  select: () => void;
}) {
  return (
    <button
      type="button"
      className="ws-table-row cursor-pointer"
      aria-pressed={selected}
      onClick={select}
    >
      <span>
        {visual}
        <span>
          <strong>{title}</strong>
          {copy && <small>{copy}</small>}
        </span>
      </span>
      <span>{secondary}</span>
      <span>{status}</span>
    </button>
  );
}

export function Badge({
  active,
  children,
  pending = false,
}: {
  active: boolean;
  children: ReactNode;
  pending?: boolean;
}) {
  return (
    <span className={`ws-badge ${active ? "cw-green" : pending ? "cw-yellow" : "cw-pink"}`}>
      {children}
    </span>
  );
}

export function Field({
  label,
  icon: Icon,
  ...props
}: { label: string; icon?: LucideIcon } & ComponentProps<"input">) {
  return (
    <label className="ws-field">
      <span>{label}</span>
      <span>
        <input required type="text" pattern=".*\S.*" {...props} />
        {Icon && <Icon size={19} />}
      </span>
    </label>
  );
}

export function Toggle({
  label,
  hint,
  checked,
  onChange,
}: {
  label: string;
  hint: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <label className="ws-toggle cursor-pointer">
      <span className="grow">
        <strong>{label}</strong>
        <small>{hint}</small>
      </span>
      <input
        type="checkbox"
        role="switch"
        checked={checked}
        onChange={(e) => onChange(e.currentTarget.checked)}
      />
    </label>
  );
}

export function Failure({ message }: { message: string }) {
  const ref = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (message) ref.current?.focus();
  }, [message]);
  return message ? (
    <p className="cw-error" ref={ref} tabIndex={-1} role="alert">
      {message}
    </p>
  ) : null;
}

export function Editor({
  children,
  save,
  label,
  cancel,
  busy,
}: {
  children: ReactNode;
  save: () => Promise<void>;
  label: string;
  cancel: () => void;
  busy: boolean;
}) {
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const lock = useRef(false);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  async function submit() {
    if (busy || lock.current) return;
    lock.current = true;
    setError("");
    setSaving(true);
    try {
      await save();
    } catch (reason) {
      if (mounted.current) setError(mensagemDeErro(reason));
    } finally {
      lock.current = false;
      if (mounted.current) setSaving(false);
    }
  }

  return (
    <form
      className="cw-card ws-panel ws-editor"
      aria-busy={busy || saving}
      onSubmit={(e) => {
        e.preventDefault();
        void submit();
      }}
    >
      <fieldset disabled={busy || saving}>{children}</fieldset>
      <Failure message={error} />
      <footer className="ws-actions">
        <button
          type="button"
          disabled={busy || saving}
          className="cw-button cursor-pointer disabled:cursor-not-allowed"
          onClick={cancel}
        >
          {t("Cancel", "Cancelar", "Cancelar")}
        </button>
        <button
          type="submit"
          disabled={busy || saving}
          className="cw-button cw-primary cursor-pointer disabled:cursor-not-allowed"
        >
          <Check size={20} />
          {saving ? t("Saving…", "Salvando…", "Guardando…") : label}
        </button>
      </footer>
    </form>
  );
}
