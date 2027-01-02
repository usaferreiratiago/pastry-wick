import { t } from "@/lib/i18n";
import {
  ArrowRight,
  Clock3,
  MapPin,
  MessageSquareText,
  Plus,
  Trash2,
  TriangleAlert,
} from "lucide-react";
import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { useCriarReposicao, useInsumos } from "@/hooks/use-reposicoes";
import type { Insumo, NovaReposicaoInput, Reposicao } from "@/lib/api";
import {
  supplyName,
  packaging,
  supplyImage,
  cartName,
  quantityLabel,
} from "@/lib/reposicao/presentation";
import {
  ITENS_MAXIMOS,
  OBSERVACAO_MAXIMA,
  validarNovaReposicao,
  type ErrosNovaReposicao,
} from "@/lib/reposicao/regras";

import { QuantityControl } from "./quantity-control";
import { ListaVazia, mensagemDeErro } from "./estados-de-lista";
import { RequestHeader, RequestReview } from "./request-review";
import "./new-request.css";
import { Language } from "./language";
import { WickLogo } from "./logo";

interface NewRequestProps {
  local: string;
  solicitante: string;
  endereco?: string | null | undefined;
  initialSupplyId?: string | undefined;
  onBack?: (() => void) | undefined;
  onCreate?: ((request: Reposicao) => void) | undefined;
}

interface LineItem {
  insumoId: string;
  quantidade: string;
}

interface Review {
  request: NovaReposicaoInput;
  catalog: Insumo[];
  endereco: string | null;
}

const REALTIME_POLL_MS = 5000;

const PENDING_SUPPLIES = [
  { key: "ice", src: "/wick/ice.svg", label: () => t("Ice", "Gelo", "Hielo") },
  {
    key: "dough",
    src: "/wick/dough.svg",
    label: () => t("Pastry dough", "Massa de pastel", "Masa para empanadas"),
  },
  { key: "pastel", src: "/wick/pastel.svg", label: () => t("Pastel", "Pastel", "Pastel") },
  {
    key: "sugarcane",
    src: "/wick/sugarcane.svg",
    label: () => t("Sugarcane", "Cana", "Caña de azúcar"),
  },
  { key: "oil", src: "/wick/oil.svg", label: () => t("Oil", "Óleo", "Aceite") },
  { key: "coconut", src: "/wick/coconut.svg", label: () => t("Coconut", "Coco", "Coco") },
  { key: "juice", src: "/wick/juice.svg", label: () => t("Juice", "Suco", "Jugo") },
  { key: "soda", src: "/wick/soda.svg", label: () => t("Soda", "Refrigerante", "Refresco") },
  { key: "water", src: "/wick/water.svg", label: () => t("Water", "Água", "Agua") },
  { key: "beer", src: "/wick/beer.svg", label: () => t("Beer", "Cerveja", "Cerveza") },
] as const;

function validateCatalog(review: Review, catalog: Insumo[]): ErrosNovaReposicao | null {
  const errors = validarNovaReposicao(review.request, catalog);
  if (errors) return errors;

  const changed = review.request.itens.some(({ insumoId }) => {
    const previous = review.catalog.find((item) => item.id === insumoId);
    const current = catalog.find((item) => item.id === insumoId);
    return previous?.nome !== current?.nome || previous?.unidadeMedida !== current?.unidadeMedida;
  });
  return changed
    ? {
        itens: [],
        geral: t(
          "The catalog changed. Review the supplies and package sizes.",
          "O catálogo mudou. Confira os insumos e as embalagens.",
          "El catálogo cambió. Revisa los insumos y sus presentaciones.",
        ),
      }
    : null;
}

function deliveryMessage(location: string) {
  const cart = cartName(location);
  const point = cart.replace(/^Carrinho /, "carrinho ").replace(" · MASP", ", no MASP");
  return t(
    "The central team will deliver your supplies to " + cart + ".",
    "A central vai enviar a reposição para o " + point + ".",
    "El equipo central enviará los insumos a " + cart + ".",
  );
}

export function NovaReposicaoForm({
  local,
  solicitante,
  endereco = null,
  initialSupplyId,
  onBack,
  onCreate,
}: NewRequestProps) {
  const queryClient = useQueryClient();
  const supplies = useInsumos();
  const { refetch: refetchSupplies } = supplies;
  const create = useCriarReposicao();
  const [rows, setRows] = useState<LineItem[]>(() =>
    initialSupplyId
      ? [
          {
            insumoId: initialSupplyId,
            quantidade: String(
              supplies.data?.find((s) => s.id === initialSupplyId)?.minQuantity ?? 1,
            ),
          },
        ]
      : [],
  );
  const [adding, setAdding] = useState(false);
  const [urgent, setUrgent] = useState(false);
  const [showNote, setShowNote] = useState(false);
  const [note, setNote] = useState("");
  const [errors, setErrors] = useState<ErrosNovaReposicao | null>(null);
  const [review, setReview] = useState<Review | null>(null);
  const [sending, setSending] = useState(false);
  const submissionInProgress = useRef(false);
  const initializedInitialSupply = useRef(false);
  const attempt = useRef<{ payload: string; key: string } | null>(null);
  const id = useId();
  const context = useRef<{ local: string; solicitante: string; endereco: string | null } | null>(
    null,
  );

  // Recheck after catalog refresh. The user may have signed out or changed locations.
  useEffect(() => {
    context.current = { local, solicitante, endereco };
    return () => {
      context.current = null;
    };
  }, [local, solicitante, endereco]);

  // Sincroniza quantidade mínima do insumo inicial quando o catálogo chega pela primeira vez.
  useEffect(() => {
    if (!initialSupplyId || initializedInitialSupply.current || !supplies.data) return;
    const match = supplies.data.find((s) => s.id === initialSupplyId);
    if (!match) return;
    initializedInitialSupply.current = true;
    setRows((prev) =>
      prev.map((row) =>
        row.insumoId === initialSupplyId
          ? { ...row, quantidade: String(match.minQuantity ?? 1) }
          : row,
      ),
    );
  }, [initialSupplyId, supplies.data]);

  // Tracking em tempo real do catálogo de insumos (polling quando visível + foco/reconexão)
  useEffect(() => {
    let active = true;

    const syncCatalog = () => {
      if (!active) return;
      if (typeof document !== "undefined" && document.visibilityState === "hidden") return;
      void queryClient.invalidateQueries({ queryKey: ["insumos"] });
      void refetchSupplies();
    };

    syncCatalog();

    const intervalId = window.setInterval(syncCatalog, REALTIME_POLL_MS);
    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") syncCatalog();
    };
    const onOnline = () => syncCatalog();

    document.addEventListener("visibilitychange", onVisibilityChange);
    window.addEventListener("online", onOnline);

    return () => {
      active = false;
      window.clearInterval(intervalId);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      window.removeEventListener("online", onOnline);
    };
  }, [queryClient, refetchSupplies]);

  function choose(insumoId: string) {
    const row = {
      insumoId,
      quantidade: String(supplies.data?.find((s) => s.id === insumoId)?.minQuantity ?? 1),
    };
    setRows(adding ? [...rows, row] : [row]);
    setAdding(false);
    setErrors(null);
  }

  function remove(insumoId: string) {
    setRows((existing) => existing.filter((row) => row.insumoId !== insumoId));
    setErrors(null);
  }

  function reviewRequest(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supplies.data || submissionInProgress.current) return;

    const request: NovaReposicaoInput = {
      local,
      solicitante,
      prioridade: urgent ? "urgente" : "normal",
      observacao: note.trim(),
      itens: rows.map((row) => ({
        insumoId: row.insumoId,
        quantidade: row.quantidade.trim() === "" ? Number.NaN : Number(row.quantidade),
      })),
    };
    const issues = validarNovaReposicao(request, supplies.data);
    setErrors(issues);
    if (!issues) {
      setReview({ request, catalog: supplies.data, endereco });
    } else {
      const index = issues.itens.findIndex(Boolean);
      event.currentTarget
        .querySelectorAll<HTMLInputElement>('input[type="number"]')
        [index]?.focus();
    }
  }

  function isCurrent(review: Review) {
    const active = context.current;
    if (!active) return false;
    if (
      review.request.local !== active.local ||
      review.request.solicitante !== active.solicitante ||
      review.endereco !== active.endereco
    ) {
      setErrors({
        itens: [],
        geral: t(
          "The destination or requester changed. Review the request.",
          "O destino ou solicitante mudou. Revise o pedido.",
          "El destino o el solicitante cambió. Revisa la solicitud.",
        ),
      });
      setReview(null);
      return false;
    }
    return true;
  }

  async function send() {
    if (!review || submissionInProgress.current || !isCurrent(review)) return;
    const { request } = review;

    // A second click may arrive before React renders the pending state.
    submissionInProgress.current = true;
    setSending(true);
    try {
      const current = await refetchSupplies({ throwOnError: true });
      if (!isCurrent(review)) return;
      if (!current.data)
        throw new Error(
          t(
            "Could not verify the catalog.",
            "Não foi possível verificar o catálogo.",
            "No se pudo verificar el catálogo.",
          ),
        );
      const issues = validateCatalog(review, current.data);
      if (issues) {
        setErrors(issues);
        setReview(null);
        return;
      }

      // Keep the key if the operator returns to review after an error without changing the payload.
      const payload = JSON.stringify(request);
      if (attempt.current?.payload !== payload) {
        attempt.current = { payload, key: crypto.randomUUID() };
      }
      const created = await create.mutateAsync({
        ...request,
        idempotencyKey: attempt.current.key,
      });
      attempt.current = null;

      // Atualiza imediatamente o tracking de reposições e insumos em tempo real
      await Promise.allSettled([
        queryClient.invalidateQueries({ queryKey: ["reposicoes"] }),
        queryClient.invalidateQueries({ queryKey: ["insumos"] }),
      ]);

      if (!isCurrent(review)) return;
      setReview(null);
      setRows([]);
      setUrgent(false);
      setShowNote(false);
      setNote("");
      if (onCreate) onCreate(created);
      else
        toast.success(
          t(
            "Request sent to the central team.",
            "Reposição solicitada. A central já pode assumir.",
            "Solicitud enviada al equipo central.",
          ),
        );
    } catch (error) {
      toast.error(mensagemDeErro(error));
    } finally {
      submissionInProgress.current = false;
      setSending(false);
    }
  }

  if (review) {
    return (
      <RequestReview
        {...review}
        sending={sending}
        onEdit={() => setReview(null)}
        onSend={() => void send()}
      />
    );
  }

  const catalog = supplies.data ?? [];
  const first = rows[0];
  const firstSupply = catalog.find((i) => i.id === first?.insumoId);
  const unavailable = rows.length === 1 && !firstSupply;
  const selected = new Set(rows.map((row) => row.insumoId));

  if (!first || adding || unavailable || !supplies.data) {
    return (
      <section className="wick-new-request">
        <RequestHeader
          title={
            adding
              ? t("Add supply", "Adicionar insumo", "Añadir insumo")
              : t("New request", "Nova reposição", "Nueva solicitud")
          }
          onBack={adding ? () => setAdding(false) : onBack}
        />
        <header className="flex min-h-11 items-center justify-between">
          <WickLogo className="w-27.5" />
          <span
            className="inline-flex items-center gap-1.5 rounded-full bg-(--tracking-light-green) px-3 py-1.5 text-xs font-bold text-(--tracking-success)"
            aria-live="polite"
          >
            <span className="size-2 rounded-full bg-current" aria-hidden="true" />
            {supplies.isFetching
              ? t("Syncing", "Sincronizando", "Sincronizando")
              : t("Live", "Ao vivo", "En vivo")}
          </span>
        </header>
        <Language />
        <p className="mt-4 mb-7 text-(--request-caption)">
          {adding
            ? t(
                "Choose another supply for this request.",
                "Escolha outro insumo para o pedido.",
                "Elige otro insumo para la solicitud.",
              )
            : t(
                "Choose a supply to get started.",
                "Escolha um insumo para começar.",
                "Elige un insumo para empezar.",
              )}
        </p>
        {supplies.isPending ? (
          <ul
            role="status"
            aria-label={t("Loading supplies", "Carregando insumos", "Cargando insumos")}
            className="grid grid-cols-2 gap-x-3 gap-y-3.5"
          >
            {PENDING_SUPPLIES.map((item) => (
              <li key={item.key}>
                <div className="supply-choice pointer-events-none flex h-full w-full flex-col items-center justify-center opacity-75">
                  <img
                    src={item.src}
                    alt=""
                    className="h-16 w-16 object-contain opacity-60"
                    onError={(e) => {
                      const img = e.currentTarget;
                      if (img.dataset["fallbackApplied"]) return;
                      img.dataset["fallbackApplied"] = "1";
                      img.src = "/wick/box.svg";
                    }}
                  />
                  <span className="mx-1 mt-3 text-[17px] leading-tight font-bold">
                    {item.label()}
                  </span>
                  <Skeleton className="mt-2 h-4 w-20 rounded-md" />
                </div>
              </li>
            ))}
          </ul>
        ) : supplies.isError ? (
          <div role="alert">
            <p className="font-semibold">
              {t(
                "Could not load supplies.",
                "Não foi possível carregar os insumos.",
                "No se pudieron cargar los insumos.",
              )}
            </p>
            <p className="mt-1 text-(--request-caption)">{mensagemDeErro(supplies.error)}</p>
            <Button
              type="button"
              variant="outline"
              className="mt-3 cursor-pointer"
              onClick={() => void refetchSupplies()}
            >
              {t("Try again", "Tentar de novo", "Volver a intentar")}
            </Button>
          </div>
        ) : catalog.length === 0 ? (
          <ListaVazia
            titulo={t(
              "No supplies available.",
              "Nenhum insumo disponível.",
              "No hay insumos disponibles.",
            )}
          >
            {t(
              "Ask the central team to update the catalog.",
              "Consulte a central para atualizar o catálogo.",
              "Pide al equipo central que actualice el catálogo.",
            )}
          </ListaVazia>
        ) : (
          <>
            {unavailable && (
              <p className="mb-4 text-destructive" role="alert">
                {t(
                  "This supply is no longer in the catalog. Choose another.",
                  "Este insumo não está no catálogo. Escolha outro.",
                  "Este insumo ya no está en el catálogo. Elige otro.",
                )}
              </p>
            )}
            <ul className="grid grid-cols-2 gap-x-3 gap-y-3.5">
              {catalog.map((supply) => (
                <li key={supply.id}>
                  <button
                    type="button"
                    className="supply-choice h-full w-full cursor-pointer disabled:cursor-not-allowed"
                    disabled={selected.has(supply.id)}
                    onClick={() => choose(supply.id)}
                  >
                    <img
                      src={supplyImage(supply.nome)}
                      alt=""
                      onError={(e) => {
                        const img = e.currentTarget;
                        if (img.dataset["fallbackApplied"]) return;
                        img.dataset["fallbackApplied"] = "1";
                        img.src = "/wick/box.svg";
                      }}
                    />
                    <span className="mx-1 mt-3 text-[17px] leading-tight font-bold">
                      {supplyName(supply.nome)}
                    </span>
                    <span className="mx-1 mt-1.5 text-sm text-(--request-caption)">
                      {packaging(supply.unidadeMedida)}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
        <p className="mt-13.25 flex min-h-19.25 items-start gap-3 rounded-2xl bg-(--request-yellow) p-4 text-[15px] leading-[1.4] font-semibold text-[oklch(0.5_0.14_58)]">
          <MapPin size={20} aria-hidden="true" className="mt-0.5 shrink-0" />
          {deliveryMessage(local)}
        </p>
      </section>
    );
  }

  const parsedFirstQty = Number(first.quantidade);
  const summary =
    firstSupply && rows.length === 1
      ? quantityLabel({
          ...firstSupply,
          quantidade: Number.isFinite(parsedFirstQty) ? parsedFirstQty : 0,
        })
      : rows.length + t(" supplies", " insumos", " insumos");
  const canAdd = rows.length < Math.min(ITENS_MAXIMOS, catalog.length);

  return (
    <form onSubmit={reviewRequest} noValidate className="wick-new-request">
      <RequestHeader
        title={t("Request supplies", "Pedir reposição", "Solicitar insumos")}
        onBack={initialSupplyId && onBack ? onBack : () => setRows([])}
      />
      <Language />
      <ul className="mt-7.25 space-y-6">
        {rows.map((row, index) => {
          const supply = catalog.find((i) => i.id === row.insumoId);
          const error = errors?.itens[index];
          const errorId = `${id}-error-${index}`;
          return (
            <li key={row.insumoId}>
              <div className="flex min-h-35.75 items-center justify-between gap-2 rounded-4xl bg-primary py-3 pr-3 pl-4.5 text-white">
                <div>
                  <h2 className="text-2xl">
                    {supply
                      ? supplyName(supply.nome)
                      : t("Unavailable supply", "Insumo indisponível", "Insumo no disponible")}
                  </h2>
                  {supply && <p className="mt-3">{packaging(supply.unidadeMedida)}</p>}
                  {rows.length > 1 && (
                    <button
                      type="button"
                      aria-label={
                        t("Remove item ", "Remover insumo ", "Quitar insumo ") + (index + 1)
                      }
                      className="flex cursor-pointer items-center gap-2 text-sm font-semibold"
                      onClick={() => remove(row.insumoId)}
                    >
                      <Trash2 size={16} aria-hidden="true" /> {t("Remove", "Remover", "Quitar")}
                    </button>
                  )}
                </div>
                <img
                  src={supplyImage(supply?.nome ?? "")}
                  alt=""
                  className="size-29.75 max-w-[43%] object-contain"
                  onError={(e) => {
                    const img = e.currentTarget;
                    if (img.dataset["fallbackApplied"]) return;
                    img.dataset["fallbackApplied"] = "1";
                    img.src = "/wick/box.svg";
                  }}
                />
              </div>
              <QuantityControl
                minimum={supply?.minQuantity}
                maximum={supply?.maxQuantity}
                itemNumber={index + 1}
                value={row.quantidade}
                errorId={error ? errorId : undefined}
                onChange={(value) => {
                  setRows((existing) =>
                    existing.map((l) =>
                      l.insumoId === row.insumoId ? { ...l, quantidade: value } : l,
                    ),
                  );
                  setErrors(null);
                }}
              />
              {error && (
                <p id={errorId} role="alert" className="mt-2 text-sm text-destructive">
                  {error}
                </p>
              )}
            </li>
          );
        })}
      </ul>

      <fieldset className="mt-9">
        <legend className="text-[21px] font-bold tracking-tight">
          {t("How much is left?", "Quanto ainda tem?", "¿Cuánto queda?")}
        </legend>
        <div className="mt-3.5 grid grid-cols-2 gap-3">
          <button
            className="request-option cursor-pointer"
            type="button"
            aria-pressed={!urgent}
            onClick={() => setUrgent(false)}
          >
            <Clock3 aria-hidden="true" size={18} /> {t("Running low", "Acabando", "Queda poco")}
          </button>
          <button
            className="request-option urgent cursor-pointer"
            type="button"
            aria-pressed={urgent}
            onClick={() => setUrgent(true)}
          >
            <TriangleAlert aria-hidden="true" size={18} /> {t("Out of stock", "Acabou", "Agotado")}
          </button>
        </div>
        <p className="mt-5 text-[15px] leading-[1.4] text-(--request-caption)">
          {t(
            "If you’re out of stock, the central team gets an urgent request.",
            "Se o insumo acabou, a central recebe um pedido urgente.",
            "Si se agotó el insumo, el equipo central recibirá una solicitud urgente.",
          )}
        </p>
      </fieldset>
      <div className="mt-2 flex flex-wrap justify-between gap-x-2 text-sm font-semibold text-primary">
        <button
          type="button"
          className="flex cursor-pointer items-center gap-1.5 disabled:cursor-not-allowed"
          onClick={() => setAdding(true)}
          disabled={!canAdd}
        >
          <Plus size={17} aria-hidden="true" />{" "}
          {t("Add supply", "Adicionar insumo", "Añadir insumo")}
        </button>
        <button
          type="button"
          aria-expanded={showNote}
          aria-controls={id}
          className="flex cursor-pointer items-center gap-1.5"
          onClick={() => setShowNote(!showNote)}
        >
          <MessageSquareText size={16} aria-hidden="true" /> {t("Note", "Observação", "Nota")}
        </button>
      </div>
      <div id={id} hidden={!showNote} className="my-2">
        <Textarea
          value={note}
          aria-label={t("Note (optional)", "Observação (opcional)", "Nota (opcional)")}
          onChange={(e) => {
            setNote(e.target.value);
            setErrors(null);
          }}
          maxLength={OBSERVACAO_MAXIMA}
          rows={3}
          placeholder={t(
            "Please deliver the ice before lunch.",
            "O gelo precisa chegar antes do almoço.",
            "El hielo debe llegar antes del almuerzo.",
          )}
          aria-invalid={errors?.observacao ? true : undefined}
          className="bg-card"
        />
        <p className="mt-1 text-right text-xs text-(--request-caption) tabular-nums">
          {note.length}/{OBSERVACAO_MAXIMA}
        </p>
        {errors?.observacao && (
          <p role="alert" className="text-sm text-destructive">
            {errors.observacao}
          </p>
        )}
      </div>
      {errors?.geral && (
        <p role="alert" className="my-3 text-sm text-destructive">
          {errors.geral}
        </p>
      )}
      <footer className="mt-auto pt-2">
        <div
          className="mb-8 flex items-center justify-between gap-2 border-t border-(--request-line) pt-6"
          aria-live="polite"
        >
          <strong className="text-lg">{summary}</strong>
          <span
            className={
              urgent
                ? "text-[15px] font-bold text-(--request-alert)"
                : "text-[15px] font-semibold text-(--request-caption)"
            }
          >
            {urgent ? t("Urgent", "Urgente", "Urgente") : "Normal"}
          </span>
        </div>
        <Button
          type="submit"
          aria-busy={sending || create.isPending}
          disabled={sending || create.isPending}
          className="send-request cursor-pointer disabled:cursor-not-allowed"
        >
          <ArrowRight aria-hidden="true" className="size-5!" />{" "}
          {t("Review request", "Revisar pedido", "Revisar solicitud")}
        </Button>
      </footer>
    </form>
  );
}
