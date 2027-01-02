import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileSearch,
  FileText,
  LockKeyhole,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { getLocale, t } from "@/lib/i18n";
import { initials } from "../central/presentation";
import { ListaCarregando, mensagemDeErro } from "../estados-de-lista";
import { recordAuditEvent } from "./audit-log";
import { roleCapabilities, roleLabel, type AccessRole, type Controls } from "./model";
import { Badge, Banner, Ledger, LedgerRow, PanelTitle, Row } from "./shared";

export type WarrantSituation =
  "Pendente de Cumprimento" | "Cumprido" | "Revogado" | "Sem Registro" | string;

export interface BnmpWarrant {
  id: string;
  numero: string;
  nome: string;
  situacao: WarrantSituation;
  data: string;
  orgaoExpedidor: string;
  peca: string;
  documentoUrl?: string;
}

export interface CriminalRecordCheck {
  id: string;
  cpf: string;
  cpfMasked: string;
  personName: string;
  hasRecords: boolean;
  checkedAt: string;
  checkedById: string;
  checkedByName: string;
  source: string;
  protocol?: string;
  notes?: string;
  warrants: BnmpWarrant[];
}

export interface CpfCheckPayload {
  cpf: string;
  personName?: string;
  notes?: string;
}

interface CriminalRecordsProps extends Pick<Controls, "session" | "go"> {
  records?: CriminalRecordCheck[];
  onCheckCpf?: (payload: CpfCheckPayload) => Promise<CriminalRecordCheck>;
  onRefresh?: () => Promise<CriminalRecordCheck[] | void> | void;
  /** Limiar em horas para sinalizar reconsulta recomendada (padrão: 24h) */
  staleAfterHours?: number;
  /** Limiar em horas para sinalizar consulta crítica/vencida (padrão: 72h) */
  criticalAfterHours?: number;
}

type StalenessLevel = "fresh" | "warning" | "critical";

const DEFAULT_STALE_HOURS = 24;
const DEFAULT_CRITICAL_HOURS = 72;

function onlyDigits(value: string): string {
  return value.replace(/\D+/g, "");
}

function isValidCpf(cpf: string): boolean {
  const digits = onlyDigits(cpf);
  if (digits.length !== 11 || /^(\d)\1{10}$/.test(digits)) return false;

  let sum = 0;
  for (let i = 0; i < 9; i += 1) sum += Number(digits[i]) * (10 - i);
  let rem = (sum * 10) % 11;
  if (rem === 10) rem = 0;
  if (rem !== Number(digits[9])) return false;

  sum = 0;
  for (let i = 0; i < 10; i += 1) sum += Number(digits[i]) * (11 - i);
  rem = (sum * 10) % 11;
  if (rem === 10) rem = 0;
  return rem === Number(digits[10]);
}

function formatCpf(value: string): string {
  const d = onlyDigits(value).slice(0, 11);
  if (d.length <= 3) return d;
  if (d.length <= 6) return `${d.slice(0, 3)}.${d.slice(3)}`;
  if (d.length <= 9) return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6)}`;
  return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6, 9)}-${d.slice(9)}`;
}

function buildCpfCheckPayload(params: {
  cpf: string;
  personName?: string;
  notes?: string;
}): CpfCheckPayload {
  const payload: CpfCheckPayload = { cpf: onlyDigits(params.cpf) };
  const trimmedName = params.personName?.trim();
  const trimmedNotes = params.notes?.trim();
  if (trimmedName) payload.personName = trimmedName;
  if (trimmedNotes) payload.notes = trimmedNotes;
  return payload;
}

function getStaleness(
  checkedAt: string,
  nowMs: number,
  staleHours: number,
  criticalHours: number,
): { level: StalenessLevel; hoursElapsed: number } {
  const ts = new Date(checkedAt).getTime();
  if (Number.isNaN(ts)) return { level: "critical", hoursElapsed: criticalHours };
  const hoursElapsed = Math.max(0, (nowMs - ts) / (1000 * 60 * 60));
  if (hoursElapsed >= criticalHours) return { level: "critical", hoursElapsed };
  if (hoursElapsed >= staleHours) return { level: "warning", hoursElapsed };
  return { level: "fresh", hoursElapsed };
}

function formatAgeLabel(hoursElapsed: number): string {
  if (hoursElapsed < 1) {
    const mins = Math.max(1, Math.round(hoursElapsed * 60));
    return t(`${mins}m ago`, `há ${mins} min`, `hace ${mins} min`);
  }
  if (hoursElapsed < 48) {
    const hours = Math.round(hoursElapsed);
    return t(`${hours}h ago`, `há ${hours}h`, `hace ${hours}h`);
  }
  const days = Math.floor(hoursElapsed / 24);
  return t(`${days}d ago`, `há ${days}d`, `hace ${days}d`);
}

function formatDateBr(value: string): string {
  if (/^\d{2}\/\d{2}\/\d{4}$/.test(value)) return value;
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return value;
  return parsed.toLocaleDateString(getLocale(), {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

function formatDateTime(value: string): string {
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return value;
  return parsed.toLocaleString(getLocale(), {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function triggerFileDownload(content: string, filename: string, mime: string): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function isSafeHttpUrl(raw: string | undefined): raw is string {
  if (!raw) return false;
  try {
    const parsed = new URL(raw, window.location.origin);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

function getAuthHeaders(): HeadersInit {
  const token =
    typeof window !== "undefined" ? window.localStorage.getItem("wick.access_token") : null;
  return {
    Accept: "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

async function fetchSavedRecords(signal?: AbortSignal): Promise<CriminalRecordCheck[]> {
  const res = await fetch("/api/v1/criminal-records", {
    method: "GET",
    credentials: "include",
    headers: getAuthHeaders(),
    ...(signal ? { signal } : {}),
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}`);
  }
  const json = (await res.json()) as { data?: CriminalRecordCheck[] } | CriminalRecordCheck[];
  return Array.isArray(json) ? json : (json.data ?? []);
}

async function requestCpfCheck(payload: CpfCheckPayload): Promise<CriminalRecordCheck> {
  const res = await fetch("/api/v1/criminal-records/check", {
    method: "POST",
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      ...getAuthHeaders(),
    },
    body: JSON.stringify(buildCpfCheckPayload(payload)),
  });
  if (!res.ok) {
    const body = (await res.json().catch(() => null)) as { message?: string } | null;
    throw new Error(body?.message || `HTTP ${res.status}`);
  }
  const json = (await res.json()) as { data?: CriminalRecordCheck } | CriminalRecordCheck;
  return "data" in json && json.data ? json.data : (json as CriminalRecordCheck);
}

function RecordStatusBadge({ hasRecords }: { hasRecords: boolean }) {
  return (
    <Badge active={!hasRecords} pending={hasRecords}>
      {hasRecords
        ? t("Warrant found", "Mandado encontrado", "Orden encontrada")
        : t("Clear", "Sem pendências", "Sin registros")}
    </Badge>
  );
}

function StalenessFlag({ level, hoursElapsed }: { level: StalenessLevel; hoursElapsed: number }) {
  const age = formatAgeLabel(hoursElapsed);
  if (level === "critical") {
    return (
      <span
        role="status"
        className="inline-flex items-center gap-1 rounded-full border border-destructive/40 bg-destructive/15 px-2.5 py-0.5 text-[11px] font-semibold text-destructive"
        title={t(
          "Outdated: recheck official agency portals immediately.",
          "Desatualizado: reconsulte os portais oficiais imediatamente.",
          "Desactualizado: vuelve a consultar los portales oficiales.",
        )}
      >
        <AlertTriangle size={12} />
        {t(`Recheck now (${age})`, `Reconsultar (${age})`, `Reconsultar (${age})`)}
      </span>
    );
  }
  if (level === "warning") {
    return (
      <span
        role="status"
        className="inline-flex items-center gap-1 rounded-full border border-amber-500/40 bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-amber-700 dark:text-amber-300"
        title={t(
          "May be outdated: recheck agency portals periodically.",
          "Pode estar desatualizado: reconsulte periodicamente nos órgãos.",
          "Puede estar desactualizado: reconsulta periódicamente.",
        )}
      >
        <AlertTriangle size={12} />
        {t(`Check again (${age})`, `Alerta reconsulta (${age})`, `Alerta (${age})`)}
      </span>
    );
  }
  return (
    <span
      role="status"
      className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-medium text-emerald-700 dark:text-emerald-300"
    >
      <CheckCircle2 size={12} />
      {t(`Fresh (${age})`, `Recente (${age})`, `Reciente (${age})`)}
    </span>
  );
}

export function CriminalRecords({
  session,
  go,
  records: externalRecords,
  onCheckCpf,
  onRefresh,
  staleAfterHours = DEFAULT_STALE_HOURS,
  criticalAfterHours = DEFAULT_CRITICAL_HOURS,
}: CriminalRecordsProps) {
  const actorRole: AccessRole = (session as unknown as { role?: AccessRole }).role ?? "operator";
  const actorId: string =
    (session as unknown as { id?: string; userId?: string }).id ??
    (session as unknown as { id?: string; userId?: string }).userId ??
    session.nome;
  const caps = roleCapabilities(actorRole);
  const canAccess = actorRole === "administrator" || actorRole === "manager" || Boolean(caps.audit);

  const [records, setRecords] = useState<CriminalRecordCheck[]>(externalRecords ?? []);
  const [loading, setLoading] = useState(!externalRecords);
  const [checking, setChecking] = useState(false);
  const [recheckingId, setRecheckingId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [cpfInput, setCpfInput] = useState("");
  const [personNameInput, setPersonNameInput] = useState("");
  const [notesInput, setNotesInput] = useState("");
  const [search, setSearch] = useState("");
  const [onlyStale, setOnlyStale] = useState(false);
  const [selectedId, setSelectedId] = useState<string | undefined>(undefined);
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 60_000);
    return () => window.clearInterval(timer);
  }, []);

  const loadRecords = useCallback(
    async (signal?: AbortSignal) => {
      if (!canAccess) return;
      setLoading(true);
      setError("");
      try {
        if (onRefresh) {
          const result = await onRefresh();
          if (!signal?.aborted && Array.isArray(result)) setRecords(result);
        } else if (!externalRecords) {
          const rows = await fetchSavedRecords(signal);
          if (!signal?.aborted) setRecords(rows);
        }
      } catch (err) {
        if (!signal?.aborted) setError(mensagemDeErro(err));
      } finally {
        if (!signal?.aborted) setLoading(false);
      }
    },
    [canAccess, externalRecords, onRefresh],
  );

  useEffect(() => {
    if (externalRecords) {
      setRecords(externalRecords);
      setLoading(false);
      return;
    }
    const controller = new AbortController();
    void loadRecords(controller.signal);
    return () => controller.abort();
  }, [externalRecords, loadRecords]);

  const staleCount = useMemo(
    () =>
      records.filter(
        (rec) =>
          getStaleness(rec.checkedAt, nowMs, staleAfterHours, criticalAfterHours).level !== "fresh",
      ).length,
    [records, nowMs, staleAfterHours, criticalAfterHours],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const qDigits = onlyDigits(q);
    return records.filter((rec) => {
      if (onlyStale) {
        const level = getStaleness(rec.checkedAt, nowMs, staleAfterHours, criticalAfterHours).level;
        if (level === "fresh") return false;
      }
      if (!q) return true;
      const matchesDigits = qDigits.length >= 3 && onlyDigits(rec.cpf).includes(qDigits);
      const warrantText = rec.warrants
        .map((w) => `${w.numero} ${w.nome} ${w.situacao} ${w.orgaoExpedidor} ${w.peca}`)
        .join(" ");
      const haystack =
        `${rec.personName} ${rec.cpf} ${rec.cpfMasked} ${rec.protocol ?? ""} ${warrantText}`.toLowerCase();
      return matchesDigits || haystack.includes(q);
    });
  }, [records, search, onlyStale, nowMs, staleAfterHours, criticalAfterHours]);

  const selected = useMemo(
    () => filtered.find((r) => r.id === selectedId) ?? filtered[0],
    [filtered, selectedId],
  );

  const executeCheck = useCallback(
    async (payload: CpfCheckPayload, options: { isRecheck: boolean; recordId?: string }) => {
      setError("");
      if (options.isRecheck && options.recordId) {
        setRecheckingId(options.recordId);
      } else {
        setChecking(true);
      }

      try {
        const cleanPayload = buildCpfCheckPayload(payload);
        const saved = onCheckCpf
          ? await onCheckCpf(cleanPayload)
          : await requestCpfCheck(cleanPayload);

        setRecords((prev) => {
          const idx = prev.findIndex(
            (item) => item.id === saved.id || onlyDigits(item.cpf) === cleanPayload.cpf,
          );
          if (idx >= 0) {
            const next = [...prev];
            next[idx] = saved;
            return next;
          }
          return [saved, ...prev];
        });
        setSelectedId(saved.id);
        setNowMs(Date.now());

        recordAuditEvent({
          action: "ACCESS_GRANTED",
          entity: "system",
          entityId: saved.id,
          entityLabel: `BNMP / CPF ${saved.cpfMasked}`,
          actorId,
          actorName: session.nome,
          actorRole,
          summary: `${options.isRecheck ? "Reconsulta" : "Consulta"} de antecedentes criminais (${saved.personName}) — ${
            saved.hasRecords ? `${saved.warrants.length} mandado(s)` : "sem registros"
          }`,
        });

        if (!options.isRecheck) {
          setCpfInput("");
          setPersonNameInput("");
          setNotesInput("");
        }

        toast.success(
          saved.hasRecords
            ? t(
                "Criminal record / warrant found and saved.",
                "Mandado/antecedente encontrado e salvo no banco.",
                "Registro encontrado y guardado.",
              )
            : t(
                "CPF checked and saved with no pending warrants.",
                "CPF consultado e salvo sem pendências.",
                "CPF consultado sin pendientes.",
              ),
        );
      } catch (err) {
        setError(mensagemDeErro(err));
      } finally {
        setChecking(false);
        setRecheckingId(null);
      }
    },
    [actorId, actorRole, onCheckCpf, session.nome],
  );

  const handleCheck = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      if (!isValidCpf(cpfInput)) {
        setError(
          t("Enter a valid Brazilian CPF.", "Informe um CPF válido.", "Ingresa un CPF válido."),
        );
        return;
      }
      await executeCheck(
        buildCpfCheckPayload({
          cpf: cpfInput,
          personName: personNameInput,
          notes: notesInput,
        }),
        { isRecheck: false },
      );
    },
    [cpfInput, executeCheck, notesInput, personNameInput],
  );

  const downloadWarrant = useCallback((rec: CriminalRecordCheck, warrant: BnmpWarrant) => {
    if (isSafeHttpUrl(warrant.documentoUrl)) {
      window.open(warrant.documentoUrl, "_blank", "noopener,noreferrer");
      return;
    }
    const payload = JSON.stringify(
      {
        consultaId: rec.id,
        cpfMascarado: rec.cpfMasked,
        consultadoEm: rec.checkedAt,
        consultadoPor: rec.checkedByName,
        fonte: rec.source,
        avisoAtualizacao:
          "Informações podem estar desatualizadas; reconsulte constantemente nos portais oficiais.",
        mandado: warrant,
      },
      null,
      2,
    );
    triggerFileDownload(
      payload,
      `bnmp-${warrant.numero.replace(/[^a-zA-Z0-9.-]/g, "_")}.json`,
      "application/json;charset=utf-8;",
    );
  }, []);

  const exportCsv = useCallback(() => {
    const headers = [
      "consulta_id",
      "cpf_mascarado",
      "nome_consultado",
      "possui_pendencia",
      "alerta_reconsulta",
      "consultado_em",
      "consultado_por",
      "numero_mandado",
      "nome_mandado",
      "situacao",
      "data_mandado",
      "orgao_expedidor",
      "peca",
    ];
    const esc = (v: string) => `"${v.replace(/\r?\n/g, " ").replaceAll('"', '""')}"`;
    const rows: string[] = [];

    for (const rec of filtered) {
      const staleness = getStaleness(
        rec.checkedAt,
        nowMs,
        staleAfterHours,
        criticalAfterHours,
      ).level;
      if (!rec.warrants.length) {
        rows.push(
          [
            rec.id,
            rec.cpfMasked,
            rec.personName,
            rec.hasRecords ? "SIM" : "NAO",
            staleness.toUpperCase(),
            rec.checkedAt,
            rec.checkedByName,
            "",
            "",
            "Sem Registro",
            "",
            rec.source,
            "",
          ]
            .map(esc)
            .join(","),
        );
      } else {
        for (const w of rec.warrants) {
          rows.push(
            [
              rec.id,
              rec.cpfMasked,
              rec.personName,
              "SIM",
              staleness.toUpperCase(),
              rec.checkedAt,
              rec.checkedByName,
              w.numero,
              w.nome,
              w.situacao,
              w.data,
              w.orgaoExpedidor,
              w.peca,
            ]
              .map(esc)
              .join(","),
          );
        }
      }
    }

    triggerFileDownload(
      "\uFEFF" + [headers.join(","), ...rows].join("\n"),
      `antecedentes-bnmp-${new Date().toISOString().slice(0, 10)}.csv`,
      "text/csv;charset=utf-8;",
    );
  }, [criticalAfterHours, filtered, nowMs, staleAfterHours]);

  if (!canAccess) {
    return (
      <div className="cw-card ws-panel">
        <PanelTitle
          title={t("Restricted access", "Acesso restrito", "Acceso restringido")}
          subtitle={roleLabel(actorRole)}
        />
        <div className="mt-4 flex items-start gap-3 rounded-xl border p-4">
          <LockKeyhole size={22} className="mt-0.5 shrink-0 text-destructive" />
          <div>
            <strong className="block">
              {t(
                "Manager or Administrator only",
                "Acesso exclusivo de Manager e Administrator",
                "Solo Manager y Administrator",
              )}
            </strong>
            <small className="text-muted-foreground">
              {t(
                "Criminal record and BNMP warrant queries are restricted to managers and administrators.",
                "Consultas de antecedentes criminais e mandados (BNMP) são restritas a Manager e Administrator.",
                "Las consultas de antecedentes y órdenes están restringidas a Manager y Administrator.",
              )}
            </small>
          </div>
        </div>
        <button
          type="button"
          className="cw-button cursor-pointer mt-4"
          onClick={() => go({ section: "overview" })}
        >
          {t("Back to setup", "Voltar para configuração", "Volver a configuración")}
        </button>
      </div>
    );
  }

  const selectedStaleness = selected
    ? getStaleness(selected.checkedAt, nowMs, staleAfterHours, criticalAfterHours)
    : null;

  return (
    <>
      <Banner
        title={t(
          "Criminal records & BNMP",
          "Antecedentes criminais e BNMP",
          "Antecedentes penales y BNMP",
        )}
        description={t(
          "Check Brazilian CPF against police/BNMP warrant sources and persist results in the database.",
          "Consulte o CPF em órgãos responsáveis/BNMP para verificar antecedentes ou mandados e salve no banco.",
          "Consulta el CPF en fuentes de órdenes/BNMP y guarda los resultados en la base de datos.",
        )}
        section="overview"
        add={exportCsv}
        icon={ShieldAlert}
      />

      <div
        role="alert"
        className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3.5 text-sm"
      >
        <div className="flex items-start gap-2.5">
          <AlertTriangle size={19} className="mt-0.5 shrink-0 text-amber-600 dark:text-amber-400" />
          <div>
            <strong className="block">
              {t(
                "Constant recheck required — records may be outdated",
                "Alerta: informações podem estar desatualizadas — reconsulte constantemente nos órgãos",
                "Alerta: los datos pueden estar desactualizados — reconsulta constantemente",
              )}
            </strong>
            <small className="text-muted-foreground">
              {t(
                `Saved results can change (revocations, new warrants, updates). Recheck after ${staleAfterHours}h (critical at ${criticalAfterHours}h).`,
                `Mandados e certidões sofrem alterações (cumprimento, revogação ou novos registros). Reconsulte após ${staleAfterHours}h (crítico em ${criticalAfterHours}h).`,
                `Los registros cambian; reconsulta tras ${staleAfterHours}h (crítico en ${criticalAfterHours}h).`,
              )}
            </small>
          </div>
        </div>
        <button
          type="button"
          className="cw-button cursor-pointer text-xs"
          aria-pressed={onlyStale}
          onClick={() => setOnlyStale((v) => !v)}
        >
          <AlertTriangle size={14} />
          {onlyStale
            ? t("Showing stale only", "Mostrando alertas", "Mostrando alertas")
            : t(
                `Stale alerts (${staleCount})`,
                `Alertas (${staleCount})`,
                `Alertas (${staleCount})`,
              )}
        </button>
      </div>

      <form onSubmit={(e) => void handleCheck(e)} className="cw-card ws-panel mb-4">
        <div className="grid gap-3 md:grid-cols-12">
          <label className="md:col-span-4">
            <span className="mb-1 block text-xs font-medium">{t("CPF", "CPF", "CPF")}</span>
            <input
              type="text"
              inputMode="numeric"
              value={formatCpf(cpfInput)}
              onChange={(e) => setCpfInput(onlyDigits(e.target.value).slice(0, 11))}
              placeholder="000.000.000-00"
              required
              className="w-full rounded-lg border bg-background px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-ring"
            />
          </label>
          <label className="md:col-span-4">
            <span className="mb-1 block text-xs font-medium">
              {t("Full name (optional)", "Nome completo (opcional)", "Nombre completo (opcional)")}
            </span>
            <input
              type="text"
              value={personNameInput}
              onChange={(e) => setPersonNameInput(e.target.value)}
              placeholder={t("Person name", "Nome da pessoa", "Nombre de la persona")}
              className="w-full rounded-lg border bg-background px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-ring"
            />
          </label>
          <label className="md:col-span-4">
            <span className="mb-1 block text-xs font-medium">
              {t("Reference / Notes", "Observação interna", "Nota interna")}
            </span>
            <input
              type="text"
              value={notesInput}
              onChange={(e) => setNotesInput(e.target.value)}
              placeholder={t(
                "Hiring, supplier, etc.",
                "Admissão, fornecedor, etc.",
                "Alta, proveedor, etc.",
              )}
              className="w-full rounded-lg border bg-background px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-ring"
            />
          </label>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <small className="text-muted-foreground">
            {t(
              "Visible only to Manager and Administrator. Saved in database.",
              "Visível apenas para Manager e Administrator. Persistido no banco de dados.",
              "Visible solo para Manager y Administrator. Guardado en BD.",
            )}
          </small>
          <div className="flex items-center gap-2">
            <button
              type="button"
              className="cw-button cursor-pointer text-xs disabled:cursor-not-allowed"
              disabled={loading || checking || Boolean(recheckingId)}
              onClick={() => void loadRecords()}
            >
              <RefreshCw size={15} className={loading ? "motion-safe:animate-spin" : ""} />
              {t("Reload", "Atualizar", "Actualizar")}
            </button>
            <button
              type="submit"
              className="cw-button cw-primary cursor-pointer text-xs disabled:cursor-not-allowed"
              disabled={checking || Boolean(recheckingId)}
            >
              <FileSearch size={16} />
              {checking
                ? t("Checking CPF…", "Consultando CPF…", "Consultando CPF…")
                : t("Check CPF", "Consultar CPF", "Consultar CPF")}
            </button>
          </div>
        </div>

        {error && (
          <p role="alert" className="cw-error mt-3">
            {error}
          </p>
        )}
      </form>

      <div className="mb-4 flex flex-wrap items-center gap-2.5">
        <div className="relative min-w-60 flex-1">
          <Search
            size={18}
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t(
              "Filter saved checks by CPF, name or warrant number",
              "Filtrar consultas salvas por CPF, nome ou número do mandado",
              "Filtrar por CPF, nombre o número de orden",
            )}
            className="w-full rounded-lg border bg-background py-2.5 pr-9 pl-10 text-sm outline-none focus:ring-2 focus:ring-ring"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch("")}
              aria-label={t("Clear search", "Limpar busca", "Limpiar búsqueda")}
              className="absolute right-2.5 top-1/2 cursor-pointer -translate-y-1/2 text-muted-foreground hover:text-foreground"
            >
              <X size={16} />
            </button>
          )}
        </div>
        {(search || onlyStale) && (
          <button
            type="button"
            className="cw-button cursor-pointer text-xs"
            onClick={() => {
              setSearch("");
              setOnlyStale(false);
            }}
          >
            <RotateCcw size={15} />
            {t("Reset", "Limpar", "Restablecer")}
          </button>
        )}
      </div>

      {loading ? (
        <ListaCarregando />
      ) : (
        <div className="ws-columns">
          <Ledger
            title={`${session.rede} · ${t("Saved checks", "Consultas salvas", "Consultas guardadas")}`}
            labels={[
              t("Person & CPF", "Pessoa e CPF", "Persona y CPF"),
              t("Checked at", "Consulta", "Consulta"),
              t("Status", "Situação", "Estado"),
            ]}
            empty={!selected}
            footer={
              <>
                <ShieldCheck size={17} />
                {t(
                  `${filtered.length} of ${records.length} records · ${staleCount} need recheck`,
                  `${filtered.length} de ${records.length} registros · ${staleCount} com alerta`,
                  `${filtered.length} de ${records.length} registros · ${staleCount} alertas`,
                )}
              </>
            }
          >
            {filtered.map((rec) => {
              const staleness = getStaleness(
                rec.checkedAt,
                nowMs,
                staleAfterHours,
                criticalAfterHours,
              );
              return (
                <LedgerRow
                  key={rec.id}
                  title={rec.personName || rec.cpfMasked}
                  copy={`${rec.cpfMasked} · ${rec.warrants.length} ${t("warrant(s)", "mandado(s)", "orden(es)")}`}
                  visual={
                    <span className="cw-circle cw-yellow">
                      {rec.hasRecords ? <ShieldAlert size={18} /> : <CheckCircle2 size={18} />}
                    </span>
                  }
                  secondary={
                    <span className="block space-y-1 text-left">
                      <strong className="block text-xs">{rec.source}</strong>
                      <small className="block text-muted-foreground">
                        {formatDateTime(rec.checkedAt)}
                      </small>
                      <StalenessFlag
                        level={staleness.level}
                        hoursElapsed={staleness.hoursElapsed}
                      />
                    </span>
                  }
                  status={<RecordStatusBadge hasRecords={rec.hasRecords} />}
                  selected={selected?.id === rec.id}
                  select={() => setSelectedId(rec.id)}
                />
              );
            })}
          </Ledger>

          <aside className="cw-card ws-panel ws-preview">
            {selected && selectedStaleness ? (
              <>
                <div className="ws-person">
                  <span className="cw-circle ws-gold">
                    {initials(selected.personName || "CPF")}
                  </span>
                  <div className="min-w-0">
                    <h2 className="truncate">{selected.personName || selected.cpfMasked}</h2>
                    <small className="block truncate">
                      {`${selected.cpfMasked} · ${selected.source}`}
                    </small>
                  </div>
                  <RecordStatusBadge hasRecords={selected.hasRecords} />
                </div>

                <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                  <StalenessFlag
                    level={selectedStaleness.level}
                    hoursElapsed={selectedStaleness.hoursElapsed}
                  />
                  <button
                    type="button"
                    className="cw-button cursor-pointer text-xs disabled:cursor-not-allowed"
                    disabled={recheckingId === selected.id || checking}
                    onClick={() =>
                      void executeCheck(
                        buildCpfCheckPayload({
                          cpf: selected.cpf,
                          personName: selected.personName,
                          ...(selected.notes ? { notes: selected.notes } : {}),
                        }),
                        { isRecheck: true, recordId: selected.id },
                      )
                    }
                  >
                    <RefreshCw
                      size={14}
                      className={recheckingId === selected.id ? "motion-safe:animate-spin" : ""}
                    />
                    {recheckingId === selected.id
                      ? t("Rechecking…", "Reconsultando…", "Reconsultando…")
                      : t("Recheck now", "Reconsultar agora", "Reconsultar")}
                  </button>
                </div>

                <hr />

                <div className="mb-4 space-y-2">
                  <Row
                    visual={<UserCheck size={17} />}
                    title={t("Checked by", "Consultado por", "Consultado por")}
                    copy={`${selected.checkedByName} · ${formatDateTime(selected.checkedAt)}`}
                  />
                  {selected.protocol && (
                    <Row
                      visual={<FileText size={17} />}
                      title={t("Protocol", "Protocolo", "Protocolo")}
                      copy={selected.protocol}
                    />
                  )}
                  {selected.notes && (
                    <Row
                      visual={<ShieldCheck size={17} />}
                      title={t("Notes", "Observação", "Nota")}
                      copy={selected.notes}
                    />
                  )}
                </div>

                <div className="rounded-xl border p-3">
                  <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    {t("Found warrants (BNMP)", "Mandados encontrados", "Órdenes encontradas")}
                  </h3>

                  {selected.warrants.length === 0 ? (
                    <p className="text-xs text-muted-foreground">
                      {t(
                        "No warrants or criminal records found for this CPF.",
                        "Nenhum mandado ou antecedente encontrado para este CPF.",
                        "No se encontraron órdenes ni antecedentes para este CPF.",
                      )}
                    </p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full border-collapse text-left text-xs">
                        <thead>
                          <tr className="border-b text-muted-foreground">
                            <th className="py-2 pr-2 font-semibold">Número</th>
                            <th className="py-2 pr-2 font-semibold">Nome</th>
                            <th className="py-2 pr-2 font-semibold">Situação</th>
                            <th className="py-2 pr-2 font-semibold">Data</th>
                            <th className="py-2 pr-2 font-semibold">Órgão Expedidor</th>
                            <th className="py-2 pr-2 font-semibold">Peça</th>
                            <th className="py-2 text-right font-semibold">Ações</th>
                          </tr>
                        </thead>
                        <tbody>
                          {selected.warrants.map((w) => (
                            <tr key={w.id} className="border-b last:border-b-0">
                              <td className="py-2 pr-2 font-mono">{w.numero}</td>
                              <td className="py-2 pr-2">{w.nome}</td>
                              <td className="py-2 pr-2">{w.situacao}</td>
                              <td className="py-2 pr-2 whitespace-nowrap">
                                {formatDateBr(w.data)}
                              </td>
                              <td className="py-2 pr-2">{w.orgaoExpedidor}</td>
                              <td className="py-2 pr-2">{w.peca}</td>
                              <td className="py-2 text-right">
                                <button
                                  type="button"
                                  onClick={() => downloadWarrant(selected, w)}
                                  aria-label={`Baixar mandado ${w.numero}`}
                                  title="Baixar"
                                  className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border hover:bg-muted"
                                >
                                  <Download size={15} />
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                      <p className="mt-2 text-[11px] text-muted-foreground">
                        Total de registros: {selected.warrants.length}
                      </p>
                    </div>
                  )}
                </div>
              </>
            ) : (
              <PanelTitle
                title={t("Warrant details", "Detalhes da consulta", "Detalles de consulta")}
                subtitle={t("No record selected", "Nenhuma consulta selecionada", "Sin selección")}
              />
            )}
          </aside>
        </div>
      )}
    </>
  );
}
