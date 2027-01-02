import { Link, Navigate } from "@tanstack/react-router";
import { useQueryClient, useQuery, type QueryClient } from "@tanstack/react-query";
import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useSyncExternalStore,
  useState,
  type ReactNode,
} from "react";
import { ArrowLeftRight, LogOut } from "lucide-react";
import { usandoExemploLocal } from "@/lib/api";
import {
  readSession,
  clearSession,
  sessionQueryKey,
  sessionScope,
  type Sessao,
} from "@/lib/sessao";
import { getLocale, subscribeLocale, t } from "@/lib/i18n";
import { Language } from "./language";
import { SignIn } from "./entry/sign-in";
import { Assignment, type Dialog } from "./entry/assignment";
import { accessApi } from "@/lib/api/access";
import { demoOperation } from "@/lib/api/demo-setup";
import type { Perfil } from "@/lib/api";

const actions = createContext<{ show: (screen: Dialog) => void; switchable: boolean } | null>(null);

const sessionChangeKey = "wick.session.change";

function isAdministratorSession(session: Sessao | null | undefined): boolean {
  if (!session) return false;
  const raw = session as Sessao & { role?: string; roles?: string[] };
  if (raw.role === "administrator") return true;
  if (Array.isArray(raw.roles) && raw.roles.includes("administrator")) return true;
  return false;
}

function withFullAccess(session: Sessao): Sessao {
  if (!isAdministratorSession(session)) return session;
  return {
    ...session,
    canManageSetup: true,
  };
}

function notifyOtherTabs() {
  try {
    // Only a random change marker is shared. The session stays in the HTTP-only cookie.
    localStorage.setItem(sessionChangeKey, crypto.randomUUID());
  } catch {
    // Browsers with disabled storage still recheck the session on focus.
  }
}

function discardPrivateData(cache: QueryClient, keepScope: string | null = null) {
  cache.removeQueries({
    predicate: ({ queryKey }) =>
      queryKey[0] !== sessionQueryKey[0] && (!keepScope || queryKey[1] !== keepScope),
  });
  cache.getMutationCache().clear();
}

async function resetSession(cache: QueryClient) {
  clearSession();
  await cache.cancelQueries();
  discardPrivateData(cache);
  cache.setQueryData(sessionQueryKey, null);
}

export function SessionControls() {
  const account = useContext(actions);
  return (
    <div className="flex flex-wrap items-center gap-3 text-sm font-semibold">
      <Language />
      {account?.switchable && (
        <button
          type="button"
          className="inline-flex min-h-11 cursor-pointer items-center gap-2"
          onClick={() => account.show("choose")}
        >
          <ArrowLeftRight size={17} />
          {t("Switch location", "Trocar de ponto", "Cambiar de punto")}
        </button>
      )}
      {usandoExemploLocal && (
        <Link className="inline-flex min-h-11 cursor-pointer items-center gap-2" to="/">
          <ArrowLeftRight size={17} />
          {t("Switch view", "Trocar perfil", "Cambiar perfil")}
        </Link>
      )}
      {account && (
        <button
          type="button"
          className="inline-flex min-h-11 cursor-pointer items-center gap-2"
          onClick={() => account.show("logout")}
        >
          <LogOut size={17} />
          {t("Sign out", "Sair", "Salir")}
        </button>
      )}
    </div>
  );
}

export function Access({
  profile,
  entry,
  onEnter,
  children,
}: {
  profile?: Perfil;
  entry?: "login" | "activation" | undefined;
  onEnter?: (profile: Perfil, setup: boolean) => void;
  children?: (session: Sessao) => ReactNode;
}) {
  useSyncExternalStore(subscribeLocale, getLocale, getLocale);
  const cache = useQueryClient();
  const [dialog, show] = useState<Dialog | null>(null);
  const [signedOut, setSignedOut] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [opened, setOpened] = useState(false);
  const busyRef = useRef(false);
  const demo = usandoExemploLocal;

  useEffect(() => {
    if (usandoExemploLocal) return;
    function onSessionChange(event: StorageEvent) {
      if (event.key !== sessionChangeKey) return;
      void resetSession(cache).then(() => cache.invalidateQueries({ queryKey: sessionQueryKey }));
    }
    window.addEventListener("storage", onSessionChange);
    return () => window.removeEventListener("storage", onSessionChange);
  }, [cache]);

  const session = useQuery({
    queryKey: sessionQueryKey,
    queryFn: ({ signal }) => readSession(signal),
    enabled: !usandoExemploLocal && typeof window !== "undefined",
    retry: false,
    refetchOnWindowFocus: true,
  });

  const rawCurrent = demo && profile ? demoOperation.session(profile) : session.data;
  const current = rawCurrent ? withFullAccess(rawCurrent) : null;
  const isAdmin = isAdministratorSession(current);
  const scope = sessionScope(current);

  useEffect(() => {
    // Wait until the previous screen unmounts so its observers cannot recreate discarded queries.
    if (!usandoExemploLocal && !session.isPending) discardPrivateData(cache, scope);
  }, [cache, scope, session.isPending]);

  if (!demo && session.isPending)
    return (
      <main role="status" className="p-8">
        {t("Loading…", "Carregando…", "Cargando…")}
      </main>
    );

  if (!demo && session.isError)
    return (
      <main className="p-8">
        <button type="button" className="cursor-pointer" onClick={() => void session.refetch()}>
          {t("Try again", "Tentar de novo", "Reintentar")}
        </button>
      </main>
    );

  async function refresh() {
    if (demo) {
      discardPrivateData(cache);
      return;
    }
    const next = await session.refetch({ throwOnError: true });
    discardPrivateData(cache, sessionScope(next.data ?? null));
  }

  async function close() {
    if (busyRef.current) return false;
    busyRef.current = true;
    try {
      if ((await accessApi.logout()) !== "ok") return false;
      setConfirming(false);
      if (demo) {
        discardPrivateData(cache);
        setSignedOut(true);
      } else {
        await resetSession(cache);
        notifyOtherTabs();
      }
      show(null);
      setOpened(false);
      return true;
    } finally {
      busyRef.current = false;
    }
  }

  async function enter(demoProfile: Perfil | undefined, activated: boolean) {
    if (busyRef.current) return false;
    busyRef.current = true;
    try {
      let role = demoProfile;
      let manager = demoProfile === "central" && demoOperation.session("central").canManageSetup;
      if (!demo) {
        await resetSession(cache);
        setConfirming(true);
        const auth = await session.refetch({ throwOnError: true });
        if (!auth.data) {
          setConfirming(false);
          return false;
        }
        const resolvedAuth = withFullAccess(auth.data);
        role = resolvedAuth.perfil;
        manager = resolvedAuth.canManageSetup || isAdministratorSession(resolvedAuth);
        notifyOtherTabs();
      } else {
        discardPrivateData(cache);
        setSignedOut(false);
        setOpened(true);
      }
      const needsCartConfirm = role === "operador" && !manager;
      setConfirming(needsCartConfirm);
      show(null);
      if (role && onEnter) onEnter(role, !!manager && (activated || demo));
      return true;
    } finally {
      busyRef.current = false;
    }
  }

  if (
    !current ||
    (demo && profile && (signedOut || (!opened && entry) || !demoOperation.active(profile)))
  ) {
    return (
      <SignIn
        desktop={profile === "central" || isAdmin}
        {...(entry ? { initial: entry } : {})}
        enter={enter}
      />
    );
  }

  if (!isAdmin && profile !== current.perfil)
    return <Navigate to={current.perfil === "central" ? "/painel" : "/app"} replace />;

  const operator = !isAdmin && profile === "operador";
  const verifyCart =
    operator && current.locations !== undefined && (confirming || !current.locationId);
  const screen = dialog ?? (verifyCart ? "confirm" : null);

  if (screen) {
    async function choose(id: string) {
      if (busyRef.current) return false;
      busyRef.current = true;
      try {
        const result = await accessApi.choose(id);
        if (result === "unavailable") return false;
        await refresh();
        if (result === "invalid") {
          show("blocked");
          return true;
        }
        if (!demo) notifyOtherTabs();
        setConfirming(false);
        show(null);
        return true;
      } finally {
        busyRef.current = false;
      }
    }
    return (
      <Assignment
        key={current.userId}
        session={current}
        screen={screen}
        change={show}
        choose={choose}
        close={close}
        refresh={refresh}
        canReturn={!verifyCart}
      />
    );
  }

  return (
    <actions.Provider
      key={sessionScope(current)}
      value={{ show, switchable: operator && !!current.locations }}
    >
      {children?.(current)}
    </actions.Provider>
  );
}
