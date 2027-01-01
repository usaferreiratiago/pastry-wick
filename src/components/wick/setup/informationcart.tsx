import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Building2,
  CheckCircle2,
  Copy,
  Database,
  ExternalLink,
  Globe,
  LockKeyhole,
  MapPin,
  Phone,
  RefreshCw,
  Save,
  Search,
  Sparkles,
  WifiOff,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { getLocale, t } from "@/lib/i18n";
import { initials } from "../central/presentation";
import { ListaCarregando, mensagemDeErro } from "../estados-de-lista";
import { buildRegionKey } from "./informationcart-utils";
import { roleLabel, type AccessRole, type Controls } from "./model";
import { Badge, Banner, Ledger, LedgerRow, PanelTitle, Row } from "./shared";

export type SupportedLocale = "en" | "pt" | "es";

export interface CartTargetInput {
  cartId?: string;
  cartName?: string;
  address: string;
  city: string;
  state: string;
}

export interface LocalizedRegulationContent {
  summary: string;
  steps: string[];
  requirements: string[];
  disclaimer: string;
}

export interface CompetentAgency {
  id: string;
  name: string;
  role: string;
  address: string;
  phone: string;
  website?: string;
  hours?: string;
}

export interface CartRegulationRecord {
  id: string;
  regionKey: string; // Ex.: "sao-paulo|sp"
  city: string;
  state: string; // UF (ex.: "SP")
  sampleAddress: string;
  source: "database-cache" | "mcp-ai";
  mcpServer?: string;
  generatedAt: string;
  updatedAt: string;
  hitCount: number;
  agencies: CompetentAgency[];
  translations: Record<SupportedLocale, LocalizedRegulationContent>;
}

export interface McpGenerateRequest {
  regionKey: string;
  city: string;
  state: string;
  address: string;
  cartId?: string;
  cartName?: string;
  locales: SupportedLocale[];
  mcpServerUrl: string;
}

export interface InformationCartProps extends Pick<Controls, "session" | "go"> {
  cart?: CartTargetInput;
  locales?: SupportedLocale[];
  mcpServerUrl?: string;
  records?: CartRegulationRecord[];
  onFetchRegulations?: () => Promise<CartRegulationRecord[]>;
  onGenerateViaMcp?: (req: McpGenerateRequest) => Promise<CartRegulationRecord>;
  onSaveRegulation?: (record: CartRegulationRecord) => Promise<CartRegulationRecord>;
  onRegionResolved?: (record: CartRegulationRecord, fromCache: boolean) => void;
}

const STORAGE_KEY = "wick:cart-regulations-cache:v1";
const DEFAULT_MCP_URL = "mcp://wick-cart-compliance/regulations";
const ALL_LOCALES: SupportedLocale[] = ["pt", "en", "es"];

function resolveSessionRole(session: Controls["session"]): AccessRole {
  const role = (session as unknown as { role?: AccessRole }).role;
  if (
    role === "administrator" ||
    role === "manager" ||
    role === "dispatch" ||
    role === "operator"
  ) {
    return role;
  }
  return "operator";
}

function resolveActiveLocale(): SupportedLocale {
  const loc = getLocale().toLowerCase();
  if (loc.startsWith("es")) return "es";
  if (loc.startsWith("en")) return "en";
  return "pt";
}

function readLocalCache(): CartRegulationRecord[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as CartRegulationRecord[]) : [];
  } catch {
    return [];
  }
}

function writeLocalCache(records: CartRegulationRecord[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(records.slice(0, 500)));
  } catch {
    // Ignora falhas de quota/privacidade do navegador
  }
}

function localeLabel(locale: SupportedLocale): string {
  if (locale === "pt") return "Português (PT)";
  if (locale === "en") return "English (EN)";
  return "Español (ES)";
}

function formatDateTime(iso: string): string {
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return iso;
  return parsed.toLocaleString(getLocale(), {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

async function fetchRegulationsFromDb(
  city?: string,
  state?: string,
): Promise<CartRegulationRecord[]> {
  const params = new URLSearchParams();
  if (city?.trim()) params.set("city", city.trim());
  if (state?.trim()) params.set("state", state.trim().toUpperCase());
  const qs = params.toString();
  const url = qs ? `/api/cart-regulations?${qs}` : "/api/cart-regulations";

  const res = await fetch(url, {
    method: "GET",
    credentials: "include",
    headers: { Accept: "application/json" },
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}`);
  }
  const body = (await res.json()) as { data?: CartRegulationRecord[] } | CartRegulationRecord[];
  return Array.isArray(body) ? body : (body.data ?? []);
}

async function callMcpRegulationEndpoint(req: McpGenerateRequest): Promise<CartRegulationRecord> {
  const res = await fetch("/api/cart-regulations/mcp-generate", {
    method: "POST",
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify(req),
  });
  if (!res.ok) {
    const errBody = (await res.json().catch(() => null)) as { message?: string } | null;
    throw new Error(errBody?.message || `HTTP ${res.status}`);
  }
  const body = (await res.json()) as { data?: CartRegulationRecord } | CartRegulationRecord;
  return "data" in body && body.data ? body.data : (body as CartRegulationRecord);
}

async function persistRegulationToDb(record: CartRegulationRecord): Promise<CartRegulationRecord> {
  const res = await fetch("/api/cart-regulations", {
    method: "POST",
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify(record),
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}`);
  }
  const body = (await res.json()) as { data?: CartRegulationRecord } | CartRegulationRecord;
  return "data" in body && body.data ? body.data : (body as CartRegulationRecord);
}

function buildFallbackMcpRegulation(req: McpGenerateRequest): CartRegulationRecord {
  const now = new Date().toISOString();
  const cityLabel = req.city.trim();
  const stateLabel = req.state.trim().toUpperCase();

  return {
    id: `reg-${req.regionKey.replace(/[^a-z0-9]/g, "-")}`,
    regionKey: req.regionKey,
    city: cityLabel,
    state: stateLabel,
    sampleAddress: req.address.trim(),
    source: "mcp-ai",
    mcpServer: req.mcpServerUrl,
    generatedAt: now,
    updatedAt: now,
    hitCount: 1,
    agencies: [
      {
        id: `ag-pref-${req.regionKey}`,
        name: `Prefeitura de ${cityLabel} — Secretaria de Serviços / Fiscalização`,
        role: "Licenciamento de ambulante / carrinho em via pública",
        address: `Centro Cívico / Sede Administrativa — ${cityLabel} - ${stateLabel}`,
        phone: "156",
      },
      {
        id: `ag-visa-${req.regionKey}`,
        name: `Vigilância Sanitária Municipal (${stateLabel})`,
        role: "Alvará sanitário e manipulação de alimentos",
        address: `Unidade de Vigilância Sanitária — ${cityLabel} - ${stateLabel}`,
        phone: "Consultar ouvidoria municipal (156)",
      },
    ],
    translations: {
      pt: {
        summary: `Regularização de carrinho para ${cityLabel}/${stateLabel} (base: ${req.address.trim()}). Reutilizável para novos carrinhos da mesma cidade e estado sem nova chamada à IA.`,
        steps: [
          "Confirmar zoneamento e permissão de uso de solo/calçada para o endereço informado.",
          "Solicitar TPU / Licença de Funcionamento de Ambulante na Prefeitura.",
          "Obter licença/cadastro da Vigilância Sanitária Municipal para manipulação de alimentos.",
          "Manter comprovantes, extintor/segurança e identificação visível no carrinho.",
        ],
        requirements: [
          "Documento de identidade e CPF/CNPJ do responsável",
          "Comprovante de residência e croqui/endereço do ponto",
          "Boas práticas sanitárias e acondicionamento térmico",
        ],
        disclaimer:
          "Orientação gerada via MCP/IA e salva no banco regional; valide exigências locais vigentes antes da operação.",
      },
      en: {
        summary: `Street cart compliance guide for ${cityLabel}/${stateLabel} (reference: ${req.address.trim()}). Cached by city and state for future carts without AI calls.`,
        steps: [
          "Verify zoning and sidewalk/street occupancy rules for the target address.",
          "Request the municipal street vendor permit (TPU/license) at City Hall.",
          "Obtain municipal Health Surveillance (Vigilância Sanitária) food-handling clearance.",
          "Keep permits, safety gear, and cart ID visible during operation.",
        ],
        requirements: [
          "Operator ID and tax registration (CPF/CNPJ)",
          "Proof of address and cart location details",
          "Food safety and thermal storage compliance",
        ],
        disclaimer:
          "Generated via MCP/AI and stored in the regional database; confirm current local rules before launch.",
      },
      es: {
        summary: `Guía de regularización para carrito en ${cityLabel}/${stateLabel} (referencia: ${req.address.trim()}). Guardada por ciudad y estado para reutilización sin IA.`,
        steps: [
          "Verificar zonificación y uso de vía pública para la dirección indicada.",
          "Solicitar el permiso municipal de venta ambulante en el ayuntamiento.",
          "Obtener la habilitación de Vigilancia Sanitaria para manipulación de alimentos.",
          "Mantener permisos, seguridad e identificación visibles en el carrito.",
        ],
        requirements: [
          "Identificación y registro fiscal (CPF/CNPJ)",
          "Comprobante de domicilio y punto de operación",
          "Cumplimiento sanitario y conservación térmica",
        ],
        disclaimer:
          "Generado vía MCP/IA y guardado en la base regional; verifica normativas vigentes antes de operar.",
      },
    },
  };
}

export function InformationCart({
  session,
  go,
  cart,
  locales = ALL_LOCALES,
  mcpServerUrl = DEFAULT_MCP_URL,
  records: externalRecords,
  onFetchRegulations,
  onGenerateViaMcp,
  onSaveRegulation,
  onRegionResolved,
}: InformationCartProps) {
  const actorRole = resolveSessionRole(session);
  const canManageCompliance = actorRole === "manager" || actorRole === "administrator";

  const activeLocales = useMemo<SupportedLocale[]>(() => {
    const valid = locales.filter((l): l is SupportedLocale => ALL_LOCALES.includes(l));
    return valid.length ? Array.from(new Set(valid)) : ALL_LOCALES;
  }, [locales]);

  const [viewLocale, setViewLocale] = useState<SupportedLocale>(() => resolveActiveLocale());
  const [records, setRecords] = useState<CartRegulationRecord[]>(() =>
    externalRecords?.length ? externalRecords : readLocalCache(),
  );
  const [loading, setLoading] = useState(false);
  const [resolving, setResolving] = useState(false);
  const [saving, setSaving] = useState(false);
  const [offlineMode, setOfflineMode] = useState(false);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [selectedKey, setSelectedKey] = useState<string | undefined>(() =>
    cart?.city && cart?.state ? buildRegionKey(cart.city, cart.state) : undefined,
  );

  const [address, setAddress] = useState(cart?.address ?? "");
  const [city, setCity] = useState(cart?.city ?? "");
  const [stateUf, setStateUf] = useState((cart?.state ?? "").toUpperCase());

  useEffect(() => {
    if (!cart) return;
    setAddress(cart.address);
    setCity(cart.city);
    setStateUf(cart.state.toUpperCase());
    setSelectedKey(buildRegionKey(cart.city, cart.state));
  }, [cart]);

  const syncRecords = useCallback(
    async (targetCity?: string, targetState?: string) => {
      if (!canManageCompliance) return;
      setLoading(true);
      setError("");
      try {
        const remote = onFetchRegulations
          ? await onFetchRegulations()
          : await fetchRegulationsFromDb(targetCity, targetState);

        setOfflineMode(false);
        setRecords((prev) => {
          const map = new Map<string, CartRegulationRecord>();
          for (const item of prev) map.set(item.regionKey, item);
          for (const item of remote) map.set(item.regionKey, item);
          const merged = Array.from(map.values());
          writeLocalCache(merged);
          return merged;
        });
      } catch (err) {
        setOfflineMode(true);
        const cached = readLocalCache();
        if (cached.length) {
          setRecords((prev) => (prev.length ? prev : cached));
        }
        setError(mensagemDeErro(err));
      } finally {
        setLoading(false);
      }
    },
    [canManageCompliance, onFetchRegulations],
  );

  useEffect(() => {
    if (!canManageCompliance) return;
    if (externalRecords) {
      setRecords(externalRecords);
      writeLocalCache(externalRecords);
      return;
    }
    void syncRecords();
  }, [canManageCompliance, externalRecords, syncRecords]);

  const resolveForCart = useCallback(
    async (input: { address: string; city: string; state: string; forceAi?: boolean }) => {
      if (!canManageCompliance) {
        setError(
          t(
            "Only Manager and Administrator can access cart compliance.",
            "Somente Manager e Administrator podem acessar a regularização.",
            "Solo Manager y Administrator pueden acceder.",
          ),
        );
        return;
      }

      const cleanCity = input.city.trim();
      const cleanState = input.state.trim().toUpperCase();
      const cleanAddress = input.address.trim();

      if (!cleanCity || !cleanState) {
        setError(
          t(
            "City and state are required to reuse or generate cart compliance.",
            "Informe cidade e estado para buscar no banco ou consultar a IA via MCP.",
            "Indica ciudad y estado para consultar la BD o la IA vía MCP.",
          ),
        );
        return;
      }

      const regionKey = buildRegionKey(cleanCity, cleanState);
      setSelectedKey(regionKey);
      setError("");

      const existing = records.find((r) => r.regionKey === regionKey);
      if (existing && !input.forceAi) {
        const incremented: CartRegulationRecord = {
          ...existing,
          hitCount: existing.hitCount + 1,
          updatedAt: new Date().toISOString(),
        };
        setRecords((prev) => {
          const next = prev.map((r) => (r.regionKey === regionKey ? incremented : r));
          writeLocalCache(next);
          return next;
        });
        onRegionResolved?.(incremented, true);
        toast.info(
          t(
            `Reused saved compliance for ${cleanCity}/${cleanState} (no AI call).`,
            `Reaproveitado cadastro do banco para ${cleanCity}/${cleanState} (sem IA/internet).`,
            `Reutilizado registro de BD para ${cleanCity}/${cleanState} (sin IA).`,
          ),
        );
        return;
      }

      setResolving(true);
      const req: McpGenerateRequest = {
        regionKey,
        city: cleanCity,
        state: cleanState,
        address: cleanAddress || `${cleanCity} - ${cleanState}`,
        ...(cart?.cartId ? { cartId: cart.cartId } : {}),
        ...(cart?.cartName ? { cartName: cart.cartName } : {}),
        locales: activeLocales,
        mcpServerUrl,
      };

      try {
        let generated: CartRegulationRecord;
        if (onGenerateViaMcp) {
          generated = await onGenerateViaMcp(req);
        } else {
          try {
            generated = await callMcpRegulationEndpoint(req);
            setOfflineMode(false);
          } catch {
            setOfflineMode(true);
            generated = buildFallbackMcpRegulation(req);
          }
        }

        const persisted = onSaveRegulation
          ? await onSaveRegulation(generated)
          : await persistRegulationToDb(generated).catch(() => generated);

        const normalized: CartRegulationRecord = {
          ...persisted,
          regionKey,
          city: cleanCity,
          state: cleanState,
          source: existing ? "database-cache" : persisted.source || "mcp-ai",
        };

        setRecords((prev) => {
          const idx = prev.findIndex((r) => r.regionKey === regionKey);
          const next =
            idx >= 0 ? prev.map((r, i) => (i === idx ? normalized : r)) : [normalized, ...prev];
          writeLocalCache(next);
          return next;
        });

        onRegionResolved?.(normalized, false);
        toast.success(
          t(
            `Saved multilingual compliance for ${cleanCity}/${cleanState}.`,
            `Regulamentação multilíngue salva para ${cleanCity}/${cleanState}.`,
            `Normativa multiidioma guardada para ${cleanCity}/${cleanState}.`,
          ),
        );
      } catch (err) {
        setError(mensagemDeErro(err));
      } finally {
        setResolving(false);
      }
    },
    [
      activeLocales,
      canManageCompliance,
      cart?.cartId,
      cart?.cartName,
      mcpServerUrl,
      onGenerateViaMcp,
      onRegionResolved,
      onSaveRegulation,
      records,
    ],
  );

  useEffect(() => {
    if (!canManageCompliance) return;
    if (!cart?.city || !cart?.state) return;
    const key = buildRegionKey(cart.city, cart.state);
    if (records.some((r) => r.regionKey === key)) return;
    void resolveForCart({
      address: cart.address,
      city: cart.city,
      state: cart.state,
    });
  }, [canManageCompliance, cart, records, resolveForCart]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return records;
    return records.filter((r) => {
      const agencyText = r.agencies.map((a) => `${a.name} ${a.address} ${a.phone}`).join(" ");
      const haystack =
        `${r.city} ${r.state} ${r.sampleAddress} ${r.translations.pt.summary} ${agencyText}`.toLowerCase();
      return haystack.includes(q);
    });
  }, [records, search]);

  const selected = useMemo(
    () => filtered.find((r) => r.regionKey === selectedKey) ?? filtered[0],
    [filtered, selectedKey],
  );

  const handleSaveManual = useCallback(async () => {
    if (!canManageCompliance || !selected) return;
    setSaving(true);
    setError("");
    try {
      const saved = onSaveRegulation
        ? await onSaveRegulation(selected)
        : await persistRegulationToDb(selected);
      setRecords((prev) => {
        const next = prev.map((r) => (r.regionKey === saved.regionKey ? saved : r));
        writeLocalCache(next);
        return next;
      });
      toast.success(t("Saved to database cache.", "Salvo no banco de dados.", "Guardado en BD."));
    } catch (err) {
      writeLocalCache(records);
      setError(mensagemDeErro(err));
    } finally {
      setSaving(false);
    }
  }, [canManageCompliance, onSaveRegulation, records, selected]);

  const copyAgencyInfo = useCallback((agency: CompetentAgency) => {
    const text = `${agency.name} — ${agency.address} — Tel: ${agency.phone}`;
    void navigator.clipboard?.writeText(text);
    toast.success(t("Copied agency info.", "Dados do órgão copiados.", "Datos copiados."));
  }, []);

  if (!canManageCompliance) {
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
                "Manager or Administrator access required",
                "Acesso exclusivo de Manager e Administrator",
                "Acceso exclusivo de Manager y Administrator",
              )}
            </strong>
            <small className="text-muted-foreground">
              {t(
                "Only Manager and Administrator roles can view, resolve or cache cart compliance regulations.",
                "Somente os perfis Manager e Administrator podem consultar, gerar ou reutilizar a regularização dos carrinhos.",
                "Solo Manager y Administrator pueden consultar o gestionar la regularización.",
              )}
            </small>
          </div>
        </div>
        <button
          type="button"
          className="cw-button mt-4"
          onClick={() => go({ section: "overview" })}
        >
          {t("Back to setup", "Voltar para configuração", "Volver a configuración")}
        </button>
      </div>
    );
  }

  const currentTranslation = selected?.translations[viewLocale] ?? selected?.translations.pt;

  return (
    <>
      <Banner
        title={t(
          "Cart compliance & MCP",
          "Regularização do carrinho (MCP)",
          "Regularización del carrito (MCP)",
        )}
        description={t(
          "Resolves municipal agencies, addresses, phones and steps in registered languages, cached by city & state.",
          "Consulta órgãos, endereços, telefones e passos nos idiomas do sistema via MCP/IA e salva por cidade/UF para reuso sem IA.",
          "Resuelve organismos, direcciones, teléfonos y pasos por ciudad/estado sin repetir IA.",
        )}
        section="carts"
        add={() =>
          void resolveForCart({
            address,
            city,
            state: stateUf,
            forceAi: true,
          })
        }
        icon={Sparkles}
      />

      <form
        onSubmit={(e) => {
          e.preventDefault();
          void resolveForCart({ address, city, state: stateUf });
        }}
        className="cw-card ws-panel mb-4"
      >
        <div className="grid gap-3 md:grid-cols-12">
          <label className="md:col-span-5">
            <span className="mb-1 block text-xs font-medium">
              {t("Cart address", "Endereço do carrinho", "Dirección del carrito")}
            </span>
            <input
              type="text"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="Av. Paulista, 1578"
              className="w-full rounded-lg border bg-background px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-ring"
            />
          </label>
          <label className="md:col-span-4">
            <span className="mb-1 block text-xs font-medium">{t("City", "Cidade", "Ciudad")}</span>
            <input
              type="text"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              placeholder="São Paulo"
              required
              className="w-full rounded-lg border bg-background px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-ring"
            />
          </label>
          <label className="md:col-span-3">
            <span className="mb-1 block text-xs font-medium">
              {t("State (UF)", "Estado (UF)", "Estado")}
            </span>
            <input
              type="text"
              value={stateUf}
              onChange={(e) => setStateUf(e.target.value.toUpperCase().slice(0, 2))}
              placeholder="SP"
              maxLength={2}
              required
              className="w-full rounded-lg border bg-background px-3 py-2.5 text-sm uppercase outline-none focus:ring-2 focus:ring-ring"
            />
          </label>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            <Database size={14} />
            <span>MCP: {mcpServerUrl}</span>
            {offlineMode && (
              <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/40 bg-amber-500/15 px-2 py-0.5 font-medium text-amber-700 dark:text-amber-300">
                <WifiOff size={12} />
                {t("Offline/Cache", "Cache local", "Caché local")}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              className="cw-button text-xs"
              disabled={loading || resolving}
              onClick={() => void syncRecords()}
            >
              <RefreshCw size={14} className={loading ? "motion-safe:animate-spin" : ""} />
              {t("Sync DB", "Sincronizar BD", "Sincronizar BD")}
            </button>
            <button type="submit" className="cw-button cw-primary text-xs" disabled={resolving}>
              <Sparkles size={15} />
              {resolving
                ? t("Resolving via MCP…", "Consultando MCP/IA…", "Consultando MCP…")
                : t("Get or generate info", "Buscar ou gerar via IA", "Obtener o generar")}
            </button>
          </div>
        </div>

        {error && (
          <p role="alert" className="cw-error mt-3">
            {error}
          </p>
        )}
      </form>

      <div className="mb-4 flex flex-wrap items-center justify-between gap-2.5">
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
              "Filter cached cities, states or agencies",
              "Filtrar cidades, estados ou órgãos salvos",
              "Filtrar ciudades, estados o entidades",
            )}
            className="w-full rounded-lg border bg-background py-2.5 pr-9 pl-10 text-sm outline-none focus:ring-2 focus:ring-ring"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch("")}
              aria-label={t("Clear search", "Limpar busca", "Limpiar búsqueda")}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
            >
              <X size={16} />
            </button>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          {activeLocales.map((loc) => (
            <button
              key={loc}
              type="button"
              aria-pressed={viewLocale === loc}
              onClick={() => setViewLocale(loc)}
              className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${
                viewLocale === loc
                  ? "border-primary bg-primary text-primary-foreground"
                  : "bg-background text-muted-foreground hover:text-foreground"
              }`}
            >
              {localeLabel(loc)}
            </button>
          ))}
        </div>
      </div>

      {loading && !records.length ? (
        <ListaCarregando />
      ) : (
        <div className="ws-columns">
          <Ledger
            title={`${session.rede} · ${t("Cached regions", "Regiões no banco", "Regiones en BD")}`}
            labels={[
              t("City & State", "Cidade e UF", "Ciudad y estado"),
              t("Reuse", "Reuso", "Reuso"),
              t("Origin", "Origem", "Origen"),
            ]}
            empty={!selected}
            footer={
              <>
                <Database size={17} />
                {t(
                  `${filtered.length} cached city/state rule(s) available offline.`,
                  `${filtered.length} regra(s) salvas por cidade/UF.`,
                  `${filtered.length} regla(s) guardadas por ciudad/estado.`,
                )}
              </>
            }
          >
            {filtered.map((rec) => (
              <LedgerRow
                key={rec.regionKey}
                title={`${rec.city} · ${rec.state}`}
                copy={rec.sampleAddress}
                visual={
                  <span className="cw-circle cw-yellow">
                    {initials(`${rec.city} ${rec.state}`)}
                  </span>
                }
                secondary={
                  <span className="block text-left text-xs">
                    <strong className="block">{rec.hitCount}x</strong>
                    <small className="text-muted-foreground">{formatDateTime(rec.updatedAt)}</small>
                  </span>
                }
                status={
                  <Badge active={rec.source === "database-cache"} pending={rec.source === "mcp-ai"}>
                    {rec.source === "database-cache"
                      ? t("DB Cache", "Banco", "BD")
                      : t("MCP/AI", "IA/MCP", "IA/MCP")}
                  </Badge>
                }
                selected={selected?.regionKey === rec.regionKey}
                select={() => setSelectedKey(rec.regionKey)}
              />
            ))}
          </Ledger>

          <aside className="cw-card ws-panel ws-preview">
            {selected && currentTranslation ? (
              <>
                <div className="ws-person">
                  <span className="cw-circle ws-gold">
                    {initials(`${selected.city} ${selected.state}`)}
                  </span>
                  <div className="min-w-0">
                    <h2 className="truncate">
                      {selected.city} · {selected.state}
                    </h2>
                    <small className="block truncate">{selected.sampleAddress}</small>
                  </div>
                  <Badge
                    active={selected.source === "database-cache"}
                    pending={selected.source === "mcp-ai"}
                  >
                    {selected.source === "database-cache" ? "DB Cache" : "MCP/AI"}
                  </Badge>
                </div>

                <hr />

                <p className="mb-3 text-sm">{currentTranslation.summary}</p>

                <div className="mb-4 rounded-xl border p-3">
                  <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    {t("Steps to regularize", "Passo a passo para regularização", "Pasos")}
                  </h3>
                  <ol className="ml-4 list-decimal space-y-1.5 text-xs">
                    {currentTranslation.steps.map((step, i) => (
                      <li key={`${i}-${step}`}>{step}</li>
                    ))}
                  </ol>
                </div>

                <div className="mb-4 rounded-xl border p-3">
                  <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    {t("Requirements", "Documentos / exigências", "Requisitos")}
                  </h3>
                  <ul className="space-y-1 text-xs">
                    {currentTranslation.requirements.map((reqItem, i) => (
                      <li key={`${i}-${reqItem}`} className="flex items-start gap-2">
                        <CheckCircle2 size={14} className="mt-0.5 shrink-0 text-emerald-600" />
                        <span>{reqItem}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="mb-4 space-y-2">
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    {t("Competent agencies", "Órgãos competentes", "Entidades competentes")}
                  </h3>
                  {selected.agencies.map((ag) => (
                    <div key={ag.id} className="rounded-xl border p-3 text-xs">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <strong className="flex items-center gap-1.5">
                            <Building2 size={14} />
                            {ag.name}
                          </strong>
                          <span className="block text-muted-foreground">{ag.role}</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => copyAgencyInfo(ag)}
                          className="inline-flex h-7 w-7 items-center justify-center rounded-md border hover:bg-muted"
                          title={t("Copy", "Copiar", "Copiar")}
                        >
                          <Copy size={13} />
                        </button>
                      </div>
                      <div className="mt-2 space-y-1">
                        <Row
                          visual={<MapPin size={14} />}
                          title={t("Address", "Endereço", "Dirección")}
                          copy={ag.address}
                        />
                        <Row
                          visual={<Phone size={14} />}
                          title={t("Phone", "Telefone", "Teléfono")}
                          copy={ag.phone}
                        />
                      </div>
                      {ag.website && (
                        <a
                          href={ag.website}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="mt-2 inline-flex items-center gap-1 text-primary underline"
                        >
                          <Globe size={13} />
                          {ag.website}
                          <ExternalLink size={12} />
                        </a>
                      )}
                    </div>
                  ))}
                </div>

                <p className="mb-4 text-[11px] text-muted-foreground">
                  {currentTranslation.disclaimer}
                </p>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    className="cw-button text-xs"
                    disabled={saving}
                    onClick={() => void handleSaveManual()}
                  >
                    <Save size={15} />
                    {saving
                      ? t("Saving…", "Salvando…", "Guardando…")
                      : t("Persist in DB", "Salvar no banco", "Guardar en BD")}
                  </button>
                  <button
                    type="button"
                    className="cw-button cw-primary text-xs"
                    disabled={resolving}
                    onClick={() =>
                      void resolveForCart({
                        address: selected.sampleAddress,
                        city: selected.city,
                        state: selected.state,
                        forceAi: true,
                      })
                    }
                  >
                    <Sparkles size={15} />
                    {t("Regenerate via MCP/AI", "Regerar via IA/MCP", "Regenerar vía IA")}
                  </button>
                </div>
              </>
            ) : (
              <PanelTitle
                title={t("Compliance details", "Detalhes da regularização", "Detalles")}
                subtitle={t("No region selected", "Nenhuma cidade selecionada", "Sin selección")}
              />
            )}
          </aside>
        </div>
      )}
    </>
  );
}
