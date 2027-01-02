import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import {
  Camera,
  Check,
  CheckCheck,
  LockKeyhole,
  MapPin,
  MessageSquare,
  Plus,
  Search,
  Send,
  ShieldAlert,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { getLocale, t } from "@/lib/i18n";
import { initials } from "../central/presentation";
import { recordAuditEvent } from "./audit-log";
import { roleCapabilities, roleLabel, type AccessRole, type Controls } from "./model";
import { Banner, PanelTitle } from "./shared";

export type ChatParticipantKind = AccessRole | "supplier";

export type ChatParticipant = {
  id: string;
  name: string;
  role: ChatParticipantKind;
  state?: string | undefined; // ex.: "SP", "MG"
  avatarUrl?: string | undefined;
};

export type ChatGroupKind = "operators" | "suppliers" | "mixed";

export type ChatConversation = {
  id: string;
  type: "direct" | "group";
  title: string;
  groupKind?: ChatGroupKind | undefined;
  state?: string | undefined; // ex.: "SP", "MG"
  avatarUrl?: string | undefined;
  participantIds: string[];
  createdBy: string;
  createdByName: string;
  createdAt: string; // ISO-8601
  updatedAt: string; // ISO-8601
};

export type ChatMessage = {
  id: string;
  conversationId: string;
  senderId: string;
  senderName: string;
  senderRole: ChatParticipantKind;
  senderAvatarUrl?: string | undefined;
  text: string;
  createdAt: string; // ISO-8601
  readBy: string[]; // IDs de quem visualizou
};

export type ChatDatabaseAdapter = {
  loadConversations?: () => Promise<ChatConversation[]>;
  saveConversation?: (conversation: ChatConversation) => Promise<ChatConversation>;
  loadMessages?: (conversationId: string) => Promise<ChatMessage[]>;
  sendMessage?: (message: ChatMessage) => Promise<ChatMessage>;
  markAsRead?: (conversationId: string, readerId: string, messageIds: string[]) => Promise<void>;
  deleteHistory?: (conversationId: string, actorId: string) => Promise<void>;
};

const STORAGE_KEY_CONVERSATIONS = "wick.chat.conversations.v1";
const STORAGE_KEY_MESSAGES = "wick.chat.messages.v1";
const MAX_AVATAR_BYTES = 2 * 1024 * 1024;

const BRAZIL_STATES = [
  "AC",
  "AL",
  "AP",
  "AM",
  "BA",
  "CE",
  "DF",
  "ES",
  "GO",
  "MA",
  "MT",
  "MS",
  "MG",
  "PA",
  "PB",
  "PR",
  "PE",
  "PI",
  "RJ",
  "RN",
  "RS",
  "RO",
  "RR",
  "SC",
  "SP",
  "SE",
  "TO",
] as const;

function participantRoleLabel(role: ChatParticipantKind): string {
  if (role === "supplier") return t("Supplier", "Fornecedor", "Proveedor");
  return roleLabel(role);
}

function formatMessageTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString(getLocale(), {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function readLocal<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeLocal<T>(key: string, value: T): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignora erros de quota/storage privado.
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

async function fetchConversationsApi(signal?: AbortSignal): Promise<ChatConversation[]> {
  const res = await fetch("/api/v1/chat/conversations", {
    method: "GET",
    credentials: "include",
    headers: getAuthHeaders(),
    ...(signal ? { signal } : {}),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const body = (await res.json()) as { data?: ChatConversation[] } | ChatConversation[];
  return Array.isArray(body) ? body : (body.data ?? []);
}

async function saveConversationApi(conversation: ChatConversation): Promise<ChatConversation> {
  const res = await fetch("/api/v1/chat/conversations", {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json", ...getAuthHeaders() },
    body: JSON.stringify(conversation),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const body = (await res.json()) as { data?: ChatConversation } | ChatConversation;
  return "data" in body && body.data ? body.data : (body as ChatConversation);
}

async function fetchMessagesApi(
  conversationId: string,
  signal?: AbortSignal,
): Promise<ChatMessage[]> {
  const res = await fetch(
    `/api/v1/chat/conversations/${encodeURIComponent(conversationId)}/messages`,
    {
      method: "GET",
      credentials: "include",
      headers: getAuthHeaders(),
      ...(signal ? { signal } : {}),
    },
  );
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const body = (await res.json()) as { data?: ChatMessage[] } | ChatMessage[];
  return Array.isArray(body) ? body : (body.data ?? []);
}

async function sendMessageApi(message: ChatMessage): Promise<ChatMessage> {
  const res = await fetch(
    `/api/v1/chat/conversations/${encodeURIComponent(message.conversationId)}/messages`,
    {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json", ...getAuthHeaders() },
      body: JSON.stringify(message),
    },
  );
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const body = (await res.json()) as { data?: ChatMessage } | ChatMessage;
  return "data" in body && body.data ? body.data : (body as ChatMessage);
}

async function markAsReadApi(
  conversationId: string,
  readerId: string,
  messageIds: string[],
): Promise<void> {
  const res = await fetch(`/api/v1/chat/conversations/${encodeURIComponent(conversationId)}/read`, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json", ...getAuthHeaders() },
    body: JSON.stringify({ readerId, messageIds }),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
}

async function deleteHistoryApi(conversationId: string, actorId: string): Promise<void> {
  const res = await fetch(
    `/api/v1/chat/conversations/${encodeURIComponent(conversationId)}/messages`,
    {
      method: "DELETE",
      credentials: "include",
      headers: { "Content-Type": "application/json", ...getAuthHeaders() },
      body: JSON.stringify({ actorId }),
    },
  );
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
}

function ChatAvatar({
  name,
  avatarUrl,
  size = "md",
  fallbackIcon,
}: {
  name: string;
  avatarUrl?: string | undefined;
  size?: "sm" | "md" | "lg";
  fallbackIcon?: React.ReactNode;
}) {
  const [failed, setFailed] = useState(false);
  const src = avatarUrl?.trim() ?? "";
  const dims =
    size === "lg"
      ? "h-14 w-14 text-base"
      : size === "sm"
        ? "h-8 w-8 text-[11px]"
        : "h-10 w-10 text-xs";

  if (src && !failed) {
    return (
      <span
        className={`relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full border border-border bg-muted ${dims}`}
      >
        <img
          src={src}
          alt={name}
          className="h-full w-full object-cover"
          onError={() => setFailed(true)}
        />
      </span>
    );
  }

  return (
    <span className={`cw-circle ws-gold inline-flex shrink-0 items-center justify-center ${dims}`}>
      {fallbackIcon ?? (name.trim() ? initials(name) : "?")}
    </span>
  );
}

export function Chat({
  session,
  participants: externalParticipants,
  db,
}: Pick<Controls, "session"> & {
  participants?: ChatParticipant[] | undefined;
  db?: ChatDatabaseAdapter | undefined;
}) {
  const actorRole: AccessRole =
    (session as unknown as { role?: AccessRole }).role ?? "administrator";
  const actorId: string =
    (session as unknown as { id?: string; userId?: string }).id ??
    (session as unknown as { id?: string; userId?: string }).userId ??
    session.nome;
  const actorName: string = session.nome;
  const actorAvatar: string | undefined = (session as unknown as { avatarUrl?: string }).avatarUrl;
  const isAdmin = roleCapabilities(actorRole).ownerFullPower;
  const isManager = actorRole === "manager" || isAdmin;
  const isOperator = actorRole === "operator";

  const participants = useMemo(() => {
    const list = externalParticipants ?? [];
    if (list.some((p) => p.id === actorId)) return list;
    return [{ id: actorId, name: actorName, role: actorRole, avatarUrl: actorAvatar }, ...list];
  }, [externalParticipants, actorId, actorName, actorRole, actorAvatar]);

  const participantsById = useMemo(
    () => new Map(participants.map((p) => [p.id, p])),
    [participants],
  );

  const [conversations, setConversations] = useState<ChatConversation[]>(() =>
    readLocal<ChatConversation[]>(STORAGE_KEY_CONVERSATIONS, []),
  );
  const [messagesByConv, setMessagesByConv] = useState<Record<string, ChatMessage[]>>(() =>
    readLocal<Record<string, ChatMessage[]>>(STORAGE_KEY_MESSAGES, {}),
  );
  const [selectedId, setSelectedId] = useState<string | undefined>(conversations[0]?.id);
  const [search, setSearch] = useState("");
  const [text, setText] = useState("");
  const [syncError, setSyncError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [showNewGroup, setShowNewGroup] = useState(false);
  const [showNewDirect, setShowNewDirect] = useState(false);

  // Estado de criação de grupo
  const [groupTitle, setGroupTitle] = useState("");
  const [groupState, setGroupState] = useState("SP");
  const [groupKind, setGroupKind] = useState<ChatGroupKind>("suppliers");
  const [groupAvatarUrl, setGroupAvatarUrl] = useState("");
  const [groupMemberIds, setGroupMemberIds] = useState<string[]>([]);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const groupPhotoInputId = useId();
  const groupPhotoInputRef = useRef<HTMLInputElement>(null);
  const endRef = useRef<HTMLDivElement>(null);

  // Carrega conversas do backend (ou adapter injetado)
  useEffect(() => {
    const controller = new AbortController();
    const load = async () => {
      try {
        const list = db?.loadConversations
          ? await db.loadConversations()
          : await fetchConversationsApi(controller.signal);
        if (controller.signal.aborted) return;
        setConversations(list);
        writeLocal(STORAGE_KEY_CONVERSATIONS, list);
        setSyncError(null);
        setSelectedId((prev) => prev ?? list[0]?.id);
      } catch (err) {
        if (controller.signal.aborted) return;
        setSyncError(err instanceof Error ? err.message : "Falha ao carregar conversas");
      }
    };
    void load();
    return () => controller.abort();
  }, [db]);

  const activeConversation = conversations.find((c) => c.id === selectedId);
  const activeMessages = useMemo(
    () => (activeConversation ? (messagesByConv[activeConversation.id] ?? []) : []),
    [activeConversation, messagesByConv],
  );

  // Carrega mensagens da conversa ativa do backend
  useEffect(() => {
    const convId = activeConversation?.id;
    if (!convId) return;
    const controller = new AbortController();
    const loadMsgs = async () => {
      try {
        const list = db?.loadMessages
          ? await db.loadMessages(convId)
          : await fetchMessagesApi(convId, controller.signal);
        if (controller.signal.aborted) return;
        setMessagesByConv((prev) => {
          const next = { ...prev, [convId]: list };
          writeLocal(STORAGE_KEY_MESSAGES, next);
          return next;
        });
        setSyncError(null);
      } catch (err) {
        if (controller.signal.aborted) return;
        setSyncError(err instanceof Error ? err.message : "Falha ao carregar mensagens");
      }
    };
    void loadMsgs();
    return () => controller.abort();
  }, [activeConversation?.id, db]);

  // Marca mensagens recebidas como visualizadas ao abrir a conversa
  useEffect(() => {
    const conversationId = activeConversation?.id;
    if (!conversationId) return;
    const unreadIds = activeMessages.filter((m) => !m.readBy.includes(actorId)).map((m) => m.id);
    if (unreadIds.length === 0) return;

    setMessagesByConv((prev) => {
      const list = prev[conversationId] ?? [];
      const updated = list.map((m) =>
        unreadIds.includes(m.id) ? { ...m, readBy: [...m.readBy, actorId] } : m,
      );
      const next = { ...prev, [conversationId]: updated };
      writeLocal(STORAGE_KEY_MESSAGES, next);
      return next;
    });

    const markRead = db?.markAsRead ?? markAsReadApi;
    void markRead(conversationId, actorId, unreadIds).catch(() => {
      // Mantém estado local otimista se offline.
    });
  }, [activeConversation?.id, activeMessages, actorId, db]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [activeMessages.length, selectedId]);

  const filteredConversations = useMemo(() => {
    const q = search.trim().toLowerCase();
    return conversations.filter((c) => {
      if (!q) return true;
      return [c.title, c.state ?? "", c.groupKind ?? ""].join(" ").toLowerCase().includes(q);
    });
  }, [conversations, search]);

  const eligibleParticipants = useMemo(() => {
    return participants.filter((p) => {
      if (p.id === actorId) return false;
      if (isAdmin || isManager) return true;
      if (isOperator) return p.role === "operator" || p.role === "supplier";
      return false;
    });
  }, [participants, actorId, isAdmin, isManager, isOperator]);

  const eligibleForGroup = useMemo(() => {
    if (isOperator) {
      return eligibleParticipants.filter((p) => p.role === "supplier");
    }
    if (groupKind === "operators") {
      return eligibleParticipants.filter((p) => p.role === "operator");
    }
    if (groupKind === "suppliers") {
      return eligibleParticipants.filter((p) => p.role === "supplier");
    }
    return eligibleParticipants;
  }, [eligibleParticipants, isOperator, groupKind]);

  const handleGroupPhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.currentTarget.files?.[0];
    if (!file) return;
    setPhotoError(null);
    if (!file.type.startsWith("image/")) {
      setPhotoError(t("Select a valid image.", "Selecione uma imagem válida.", "Imagen inválida."));
      return;
    }
    if (file.size > MAX_AVATAR_BYTES) {
      setPhotoError(t("Max size is 2 MB.", "Tamanho máximo: 2 MB.", "Tamaño máximo: 2 MB."));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") setGroupAvatarUrl(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleCreateDirect = useCallback(
    async (target: ChatParticipant) => {
      const existing = conversations.find(
        (c) =>
          c.type === "direct" &&
          c.participantIds.includes(actorId) &&
          c.participantIds.includes(target.id),
      );
      if (existing) {
        setSelectedId(existing.id);
        setShowNewDirect(false);
        return;
      }

      setBusy(true);
      setSyncError(null);
      const now = new Date().toISOString();
      const conv: ChatConversation = {
        id: `dir-${Date.now()}`,
        type: "direct",
        title: target.name,
        avatarUrl: target.avatarUrl,
        participantIds: [actorId, target.id],
        createdBy: actorId,
        createdByName: actorName,
        createdAt: now,
        updatedAt: now,
      };
      try {
        const saveConv = db?.saveConversation ?? saveConversationApi;
        const saved = await saveConv(conv);
        const next = [saved, ...conversations];
        setConversations(next);
        writeLocal(STORAGE_KEY_CONVERSATIONS, next);
        setSelectedId(saved.id);
        setShowNewDirect(false);

        recordAuditEvent({
          action: "CREATE",
          entity: "system",
          entityId: saved.id,
          entityLabel: `Chat 1:1 · ${target.name}`,
          actorId,
          actorName,
          actorRole,
          summary: `Iniciou conversa direta com ${target.name} (${participantRoleLabel(target.role)}).`,
        });
      } catch (err) {
        setSyncError(err instanceof Error ? err.message : "Falha ao criar conversa");
      } finally {
        setBusy(false);
      }
    },
    [conversations, actorId, actorName, actorRole, db],
  );

  const handleCreateGroup = useCallback(async () => {
    setBusy(true);
    setSyncError(null);
    const trimmed = groupTitle.trim() || `Grupo ${groupState}`;
    const now = new Date().toISOString();
    const conv: ChatConversation = {
      id: `grp-${Date.now()}`,
      type: "group",
      title: trimmed,
      groupKind: isOperator ? "suppliers" : groupKind,
      state: groupState,
      avatarUrl: groupAvatarUrl || undefined,
      participantIds: Array.from(new Set([actorId, ...groupMemberIds])),
      createdBy: actorId,
      createdByName: actorName,
      createdAt: now,
      updatedAt: now,
    };

    try {
      const saveConv = db?.saveConversation ?? saveConversationApi;
      const saved = await saveConv(conv);
      const next = [saved, ...conversations];
      setConversations(next);
      writeLocal(STORAGE_KEY_CONVERSATIONS, next);
      setSelectedId(saved.id);
      setShowNewGroup(false);
      setGroupTitle("");
      setGroupAvatarUrl("");
      setGroupMemberIds([]);
      setPhotoError(null);

      recordAuditEvent({
        action: "CREATE",
        entity: "system",
        entityId: saved.id,
        entityLabel: `Grupo · ${saved.title}`,
        actorId,
        actorName,
        actorRole,
        summary: `Criou grupo de chat (${saved.state ?? "BR"}) com ${saved.participantIds.length} participantes.`,
      });
    } catch (err) {
      setSyncError(err instanceof Error ? err.message : "Falha ao criar grupo");
    } finally {
      setBusy(false);
    }
  }, [
    groupTitle,
    groupState,
    groupKind,
    groupAvatarUrl,
    groupMemberIds,
    isOperator,
    actorId,
    actorName,
    actorRole,
    conversations,
    db,
  ]);

  const handleSend = useCallback(async () => {
    const clean = text.trim();
    if (!clean || !activeConversation) return;
    setBusy(true);
    setSyncError(null);
    const now = new Date().toISOString();
    const msg: ChatMessage = {
      id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      conversationId: activeConversation.id,
      senderId: actorId,
      senderName: actorName,
      senderRole: actorRole,
      senderAvatarUrl: actorAvatar,
      text: clean,
      createdAt: now,
      readBy: [actorId],
    };

    try {
      const sendMsg = db?.sendMessage ?? sendMessageApi;
      const saved = await sendMsg(msg);
      setMessagesByConv((prev) => {
        const next = {
          ...prev,
          [activeConversation.id]: [...(prev[activeConversation.id] ?? []), saved],
        };
        writeLocal(STORAGE_KEY_MESSAGES, next);
        return next;
      });
      setConversations((prev) => {
        const next = prev.map((c) =>
          c.id === activeConversation.id ? { ...c, updatedAt: now } : c,
        );
        writeLocal(STORAGE_KEY_CONVERSATIONS, next);
        return next;
      });
      setText("");

      recordAuditEvent({
        action: "CREATE",
        entity: "system",
        entityId: saved.id,
        entityLabel: `Mensagem · ${activeConversation.title}`,
        actorId,
        actorName,
        actorRole,
        summary: `Enviou mensagem na conversa "${activeConversation.title}".`,
      });
    } catch (err) {
      setSyncError(err instanceof Error ? err.message : "Falha ao enviar mensagem");
    } finally {
      setBusy(false);
    }
  }, [text, activeConversation, actorId, actorName, actorRole, actorAvatar, db]);

  const handleDeleteHistory = useCallback(async () => {
    if (!isAdmin || !activeConversation) return;
    setBusy(true);
    setSyncError(null);
    try {
      const delHistory = db?.deleteHistory ?? deleteHistoryApi;
      await delHistory(activeConversation.id, actorId);
      setMessagesByConv((prev) => {
        const next = { ...prev, [activeConversation.id]: [] };
        writeLocal(STORAGE_KEY_MESSAGES, next);
        return next;
      });

      recordAuditEvent({
        action: "DELETE",
        entity: "system",
        entityId: activeConversation.id,
        entityLabel: `Histórico · ${activeConversation.title}`,
        actorId,
        actorName,
        actorRole,
        summary: `Administrador deletou todo o histórico de mensagens da conversa "${activeConversation.title}".`,
      });
    } catch (err) {
      setSyncError(err instanceof Error ? err.message : "Falha ao deletar histórico");
    } finally {
      setBusy(false);
    }
  }, [isAdmin, activeConversation, actorId, actorName, actorRole, db]);

  return (
    <>
      <Banner
        title={t(
          "Team & Supplier Chat",
          "Chat de Equipe e Fornecedores",
          "Chat de Equipo y Proveedores",
        )}
        description={t(
          "Direct chats and state groups (SP, MG, etc.) with photos, read receipts and full audit logging.",
          "Conversas diretas e grupos por estado (SP, MG, etc.) com fotos, confirmação de leitura e auditoria completa.",
          "Chats directos y grupos por estado (SP, MG, etc.) con fotos, confirmación de lectura y auditoría.",
        )}
        section="overview"
        add={() => setShowNewGroup(true)}
        icon={MessageSquare}
      />

      {syncError && (
        <p role="alert" className="cw-error mb-4">
          {syncError}
        </p>
      )}

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div className="relative min-w-55 flex-1">
          <Search
            size={18}
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.currentTarget.value)}
            placeholder={t(
              "Search chats or states (SP, MG...)",
              "Buscar conversas ou estados (SP, MG...)",
              "Buscar chats o estados...",
            )}
            className="w-full rounded-lg border bg-background py-2.5 pr-9 pl-10 text-sm outline-none focus:ring-2 focus:ring-ring"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch("")}
              aria-label={t("Clear search", "Limpar busca", "Limpiar búsqueda")}
              className="absolute right-2.5 top-1/2 cursor-pointer -translate-y-1/2 text-muted-foreground"
            >
              <X size={16} />
            </button>
          )}
        </div>
        <button
          type="button"
          className="cw-button cursor-pointer text-xs"
          onClick={() => setShowNewDirect(true)}
        >
          <Plus size={15} />
          {t("Direct chat", "Nova conversa", "Chat directo")}
        </button>
        <button
          type="button"
          className="cw-button cw-primary cursor-pointer text-xs"
          onClick={() => {
            setGroupKind("suppliers");
            setShowNewGroup(true);
          }}
        >
          <Users size={15} />
          {t("New state group", "Novo grupo por estado", "Nuevo grupo por estado")}
        </button>
      </div>

      {/* Modal de nova conversa direta */}
      {showNewDirect && (
        <div className="cw-card ws-panel mb-4">
          <PanelTitle
            title={t("Start direct chat", "Iniciar conversa direta", "Iniciar chat directo")}
            subtitle={participantRoleLabel(actorRole)}
            back={() => setShowNewDirect(false)}
          />
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            {eligibleParticipants.map((p) => (
              <button
                key={p.id}
                type="button"
                disabled={busy}
                onClick={() => void handleCreateDirect(p)}
                className="flex cursor-pointer items-center gap-3 rounded-xl border p-3 text-left transition hover:bg-muted/60 disabled:cursor-not-allowed"
              >
                <ChatAvatar name={p.name} avatarUrl={p.avatarUrl} size="sm" />
                <div className="min-w-0">
                  <strong className="block truncate text-sm">{p.name}</strong>
                  <small className="text-muted-foreground">
                    {participantRoleLabel(p.role)}
                    {p.state ? ` · ${p.state}` : ""}
                  </small>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Modal de criação de grupo por estado */}
      {showNewGroup && (
        <div className="cw-card ws-panel mb-4">
          <PanelTitle
            title={t("Create state group", "Criar grupo por estado", "Crear grupo por estado")}
            subtitle={
              isOperator
                ? t("Suppliers by state", "Fornecedores por estado", "Proveedores por estado")
                : t(
                    "Operators or suppliers by state",
                    "Operadores ou fornecedores por estado",
                    "Operadores o proveedores por estado",
                  )
            }
            back={() => setShowNewGroup(false)}
          />

          <div className="mt-4 grid gap-4 md:grid-cols-2">
            <div className="flex items-center gap-3 rounded-xl border p-3">
              <ChatAvatar
                name={groupTitle || groupState}
                avatarUrl={groupAvatarUrl}
                size="lg"
                fallbackIcon={<MapPin size={22} />}
              />
              <div>
                <input
                  ref={groupPhotoInputRef}
                  id={groupPhotoInputId}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handleGroupPhotoChange}
                  className="sr-only"
                />
                <label
                  htmlFor={groupPhotoInputId}
                  className="cw-button inline-flex cursor-pointer items-center gap-1.5 text-xs"
                >
                  <Camera size={14} />
                  {groupAvatarUrl
                    ? t("Change group photo", "Trocar foto do grupo", "Cambiar foto")
                    : t("Upload group photo", "Foto do grupo (ex.: SP)", "Subir foto")}
                </label>
                {photoError && <p className="mt-1 text-xs text-destructive">{photoError}</p>}
              </div>
            </div>

            <div className="space-y-3">
              <label className="ws-field">
                <span>{t("Group name", "Nome do grupo", "Nombre del grupo")}</span>
                <input
                  type="text"
                  value={groupTitle}
                  onChange={(e) => setGroupTitle(e.currentTarget.value)}
                  placeholder={`Ex.: Grupo ${groupState} · ${groupState === "SP" ? "São Paulo" : "Minas Gerais"}`}
                />
              </label>
              <div className="grid grid-cols-2 gap-2">
                <label className="ws-field">
                  <span>{t("State", "Estado", "Estado")}</span>
                  <select value={groupState} onChange={(e) => setGroupState(e.currentTarget.value)}>
                    {BRAZIL_STATES.map((uf) => (
                      <option key={uf} value={uf}>
                        {uf}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="ws-field">
                  <span>{t("Audience", "Público", "Público")}</span>
                  <select
                    value={isOperator ? "suppliers" : groupKind}
                    disabled={isOperator}
                    onChange={(e) => setGroupKind(e.currentTarget.value as ChatGroupKind)}
                  >
                    <option value="suppliers">
                      {t("Suppliers", "Fornecedores", "Proveedores")}
                    </option>
                    {!isOperator && (
                      <>
                        <option value="operators">
                          {t("Operators", "Operadores", "Operadores")}
                        </option>
                        <option value="mixed">
                          {t("Operators + Suppliers", "Operadores + Fornecedores", "Mixto")}
                        </option>
                      </>
                    )}
                  </select>
                </label>
              </div>
            </div>
          </div>

          <div className="mt-4">
            <p className="mb-2 text-xs font-semibold uppercase text-muted-foreground">
              {t("Select participants", "Selecionar participantes", "Seleccionar participantes")}
            </p>
            <div className="flex flex-wrap gap-2">
              {eligibleForGroup.map((p) => {
                const checked = groupMemberIds.includes(p.id);
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() =>
                      setGroupMemberIds((prev) =>
                        checked ? prev.filter((id) => id !== p.id) : [...prev, p.id],
                      )
                    }
                    className={`inline-flex cursor-pointer items-center gap-2 rounded-full border px-3 py-1.5 text-xs transition ${
                      checked ? "border-primary bg-primary/10 font-semibold" : "hover:bg-muted/60"
                    }`}
                  >
                    <ChatAvatar name={p.name} avatarUrl={p.avatarUrl} size="sm" />
                    <span>{p.name}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="mt-4 flex justify-end gap-2">
            <button
              type="button"
              className="cw-button cursor-pointer"
              onClick={() => setShowNewGroup(false)}
            >
              {t("Cancel", "Cancelar", "Cancelar")}
            </button>
            <button
              type="button"
              disabled={busy}
              className="cw-button cw-primary cursor-pointer disabled:cursor-not-allowed"
              onClick={() => void handleCreateGroup()}
            >
              <Users size={15} />
              {t("Create group", "Criar grupo", "Crear grupo")}
            </button>
          </div>
        </div>
      )}

      <div className="ws-columns">
        {/* Lista de conversas e grupos */}
        <aside className="cw-card ws-panel space-y-2">
          <PanelTitle
            title={t("Conversations", "Conversas", "Conversaciones")}
            subtitle={`${filteredConversations.length}`}
          />
          {filteredConversations.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">
              {t("No conversations found.", "Nenhuma conversa encontrada.", "Sin conversaciones.")}
            </p>
          ) : (
            <div className="space-y-1.5">
              {filteredConversations.map((c) => {
                const msgs = messagesByConv[c.id] ?? [];
                const last = msgs[msgs.length - 1];
                const unread = msgs.filter((m) => !m.readBy.includes(actorId)).length;
                const isSelected = c.id === activeConversation?.id;

                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setSelectedId(c.id)}
                    className={`flex w-full cursor-pointer items-center gap-3 rounded-xl border p-3 text-left transition ${
                      isSelected
                        ? "border-primary bg-primary/5"
                        : "border-transparent hover:bg-muted/60"
                    }`}
                  >
                    <ChatAvatar
                      name={c.title}
                      avatarUrl={c.avatarUrl}
                      size="md"
                      fallbackIcon={c.type === "group" ? <Users size={18} /> : undefined}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <strong className="truncate text-sm">{c.title}</strong>
                        {c.state && (
                          <span className="shrink-0 rounded bg-muted px-1.5 py-0.5 text-[10px] font-semibold">
                            {c.state}
                          </span>
                        )}
                      </div>
                      <small className="block truncate text-muted-foreground">
                        {last
                          ? `${last.senderName}: ${last.text}`
                          : t("No messages yet", "Sem mensagens ainda", "Sin mensajes")}
                      </small>
                    </div>
                    {unread > 0 && (
                      <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1.5 text-[10px] font-bold text-primary-foreground">
                        {unread}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </aside>

        {/* Área da conversa ativa */}
        <section className="cw-card ws-panel flex min-h-120 flex-col">
          {activeConversation ? (
            <>
              <header className="flex flex-wrap items-center justify-between gap-3 border-b pb-3">
                <div className="flex min-w-0 items-center gap-3">
                  <ChatAvatar
                    name={activeConversation.title}
                    avatarUrl={activeConversation.avatarUrl}
                    size="md"
                    fallbackIcon={
                      activeConversation.type === "group" ? <Users size={18} /> : undefined
                    }
                  />
                  <div className="min-w-0">
                    <h2 className="truncate text-base font-semibold">{activeConversation.title}</h2>
                    <small className="block truncate text-muted-foreground">
                      {activeConversation.type === "group"
                        ? `${t("Group", "Grupo", "Grupo")}${activeConversation.state ? ` · ${activeConversation.state}` : ""} · ${activeConversation.participantIds.length} ${t("members", "participantes", "miembros")}`
                        : t(
                            "Direct chat · Logged & stored",
                            "Conversa direta · Gravada e auditada",
                            "Chat directo",
                          )}
                    </small>
                  </div>
                </div>

                {isAdmin ? (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleDeleteHistory()}
                    className="cw-button inline-flex cursor-pointer items-center gap-1.5 text-xs text-destructive disabled:cursor-not-allowed"
                    title={t(
                      "Administrator only: delete chat history",
                      "Exclusivo Administrador: deletar histórico",
                      "Solo Administrador",
                    )}
                  >
                    <Trash2 size={14} />
                    {t("Delete history", "Deletar histórico", "Eliminar historial")}
                  </button>
                ) : (
                  <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                    <LockKeyhole size={13} />
                    {t("History locked (Admin only)", "Histórico protegido (Admin)", "Solo Admin")}
                  </span>
                )}
              </header>

              <div className="my-4 flex-1 space-y-3 overflow-y-auto pr-1">
                {activeMessages.length === 0 ? (
                  <div className="flex h-full flex-col items-center justify-center py-12 text-center text-muted-foreground">
                    <ShieldAlert size={26} className="mb-2 opacity-60" />
                    <p className="text-sm">
                      {t(
                        "No messages in this history.",
                        "Nenhuma mensagem neste histórico.",
                        "Sin mensajes en este historial.",
                      )}
                    </p>
                  </div>
                ) : (
                  activeMessages.map((msg) => {
                    const isMine = msg.senderId === actorId;
                    const seenByOthers = msg.readBy.filter((id) => id !== msg.senderId);
                    const seenNames = seenByOthers
                      .map((id) => participantsById.get(id)?.name ?? id)
                      .join(", ");
                    const allRead =
                      activeConversation.participantIds.length > 1 &&
                      seenByOthers.length >= activeConversation.participantIds.length - 1;

                    return (
                      <div
                        key={msg.id}
                        className={`flex items-end gap-2.5 ${isMine ? "justify-end" : "justify-start"}`}
                      >
                        {!isMine && (
                          <ChatAvatar
                            name={msg.senderName}
                            avatarUrl={
                              msg.senderAvatarUrl ?? participantsById.get(msg.senderId)?.avatarUrl
                            }
                            size="sm"
                          />
                        )}
                        <div
                          className={`max-w-[78%] rounded-2xl border px-3.5 py-2.5 text-sm ${
                            isMine ? "border-primary/30 bg-primary/10" : "bg-muted/40"
                          }`}
                        >
                          <div className="mb-0.5 flex items-center gap-2 text-[11px] text-muted-foreground">
                            <strong className="text-foreground">{msg.senderName}</strong>
                            <span>{participantRoleLabel(msg.senderRole)}</span>
                          </div>
                          <p className="whitespace-pre-wrap wrap-break-word">{msg.text}</p>
                          <div className="mt-1 flex items-center justify-end gap-1.5 text-[10px] text-muted-foreground">
                            <span>{formatMessageTime(msg.createdAt)}</span>
                            <span
                              title={
                                seenByOthers.length > 0
                                  ? `${t("Seen by", "Visualizado por", "Visto por")}: ${seenNames}`
                                  : t("Sent", "Enviada", "Enviada")
                              }
                              className={allRead ? "text-emerald-600 dark:text-emerald-400" : ""}
                            >
                              {seenByOthers.length > 0 ? (
                                <CheckCheck size={14} />
                              ) : (
                                <Check size={14} />
                              )}
                            </span>
                          </div>
                        </div>
                        {isMine && (
                          <ChatAvatar name={actorName} avatarUrl={actorAvatar} size="sm" />
                        )}
                      </div>
                    );
                  })
                )}
                <div ref={endRef} />
              </div>

              <form
                className="flex items-center gap-2 border-t pt-3"
                onSubmit={(e) => {
                  e.preventDefault();
                  void handleSend();
                }}
              >
                <input
                  type="text"
                  value={text}
                  onChange={(e) => setText(e.currentTarget.value)}
                  placeholder={t(
                    "Type a message...",
                    "Digite uma mensagem...",
                    "Escribe un mensaje...",
                  )}
                  className="flex-1 rounded-lg border bg-background px-3.5 py-2.5 text-sm outline-none focus:ring-2 focus:ring-ring"
                />
                <button
                  type="submit"
                  disabled={busy || !text.trim()}
                  className="cw-button cw-primary cursor-pointer px-4 py-2.5 text-sm disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Send size={16} />
                  {t("Send", "Enviar", "Enviar")}
                </button>
              </form>
            </>
          ) : (
            <div className="flex flex-1 flex-col items-center justify-center text-center text-muted-foreground">
              <MessageSquare size={28} className="mb-2 opacity-60" />
              <p className="text-sm">
                {t(
                  "Select or start a conversation.",
                  "Selecione ou inicie uma conversa.",
                  "Selecciona una conversación.",
                )}
              </p>
            </div>
          )}
        </section>
      </div>
    </>
  );
}
