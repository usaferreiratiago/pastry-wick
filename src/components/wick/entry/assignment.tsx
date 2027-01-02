import {
  ArrowLeftRight,
  Check,
  CircleCheck,
  LockKeyhole,
  LogOut,
  MapPin,
  MapPinOff,
  RefreshCw,
  Store,
  UserRound,
} from "lucide-react";
import { useEffect, useState } from "react";
import type { Sessao } from "@/lib/sessao";
import { t } from "@/lib/i18n";
import { BackBar, Help, Identity } from "./shared";
import "./entry.css";
import { Language } from "../language";

export type Dialog = "confirm" | "choose" | "logout" | "blocked";
type Props = {
  session: Sessao;
  screen: Dialog;
  change: (next: Dialog | null) => void;
  close: () => Promise<boolean>;
  choose: (id: string) => Promise<boolean>;
  refresh: () => Promise<void>;
  canReturn: boolean;
};

const shortName = (value: string) => value.replace(/^(Carrinho|Cart|Carrito)\s+/i, "");

export function Assignment({ session, screen, change, close, choose, canReturn, refresh }: Props) {
  const [current, pick] = useState(session.locationId);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const locations = session.locations ?? [];
  const location = locations.find((l) => l.id === current) ?? locations[0];
  const logout = screen === "logout";
  const blocked = screen === "blocked" || (!locations.length && !logout);
  const list = screen === "choose" && !blocked;

  useEffect(() => {
    pick(session.locationId);
  }, [session.locationId]);

  useEffect(() => {
    window.scrollTo(0, 0);
    setFailed(false);
  }, [screen]);

  const back = () =>
    change(canReturn ? null : screen === "confirm" || blocked ? "logout" : "confirm");

  const identity = (
    <Identity
      name={session.nome}
      detail={
        (session.perfil === "central"
          ? t("Dispatch", "Central", "Central")
          : t("Operator", "Operador", "Operador")) +
        " · " +
        session.rede
      }
    />
  );

  const illustration = (
    <div className="flex h-46.25 items-center justify-center rounded-2xl bg-primary p-2">
      <img src="/wick/cart.svg" className="h-full max-w-full" alt="" />
    </div>
  );

  const title = logout
    ? t("My account", "Minha conta", "Mi cuenta")
    : blocked
      ? t("Cart access", "Acesso ao ponto", "Acceso al punto")
      : list
        ? t("Switch location", "Trocar de ponto", "Cambiar de punto")
        : t("Access", "Acesso", "Acceso");

  async function act(fn: () => Promise<boolean>) {
    if (busy) return;
    setBusy(true);
    setFailed(false);
    try {
      if (!(await fn())) setFailed(true);
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="entry-shell mx-auto flex max-w-122.5 flex-col gap-7 px-5 py-5">
      <BackBar title={title} back={back} />
      <fieldset disabled={busy} className="flex min-w-0 grow flex-col gap-6">
        {logout ? (
          <>
            {illustration}
            <div>
              <h1>{t("Sign out?", "Sair da conta?", "¿Cerrar sesión?")}</h1>
              <Language />
              <p className="intro">
                {t(
                  "You’ll need to sign in again to request or track supplies on this device.",
                  "Para acompanhar ou pedir uma reposição neste aparelho, você vai precisar entrar de novo.",
                  "Para pedir o seguir una reposición aquí tendrás que iniciar sesión de nuevo.",
                )}
              </p>
            </div>
            {identity}
          </>
        ) : blocked ? (
          <>
            <span className="grid size-16 place-items-center rounded-full bg-[#fce7dd] text-primary">
              <MapPinOff size={29} />
            </span>
            <div>
              <h1>{t("No cart assigned", "Ponto sem vínculo", "Sin carrito asignado")}</h1>
              <p className="intro">
                {t(
                  "Your account has no access to this location.",
                  "Sua conta não tem acesso a este ponto.",
                  "Tu cuenta no tiene acceso a este punto.",
                )}
              </p>
            </div>
            {identity}
            <Help title={t("Need access?", "Precisa de acesso?", "¿Necesitas acceso?")}>
              {t(
                "Ask a manager to assign your cart, then check again.",
                "Peça à central que vincule seu carrinho e confira novamente.",
                "Pide a la central que te asigne un carrito y vuelve a comprobarlo.",
              )}
            </Help>
          </>
        ) : (
          <>
            <div>
              <Language />
              <h1>
                {list
                  ? t("Where will you work?", "Onde você vai trabalhar?", "¿Dónde vas a trabajar?")
                  : t("Confirm your cart", "Confirme seu carrinho", "Confirma tu carrito")}
              </h1>
              <p className="intro">
                {t(
                  "The dispatch team will deliver your supplies here.",
                  "É para este ponto que a central vai enviar os insumos.",
                  "La central enviará los insumos a este punto.",
                )}
              </p>
            </div>
            {identity}
            {list ? (
              <>
                <div className="grid gap-3">
                  <p className="text-[11px] font-bold tracking-widest text-muted-foreground uppercase">
                    {t("Your locations", "Seus pontos", "Tus puntos")}
                  </p>
                  {locations.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      className="flex items-center gap-3 rounded-[18px] border bg-white p-4 text-left aria-pressed:border-2 aria-pressed:border-primary"
                      aria-pressed={item.id === location?.id}
                      onClick={() => {
                        pick(item.id);
                        change("confirm");
                      }}
                    >
                      <span className="grid size-12 shrink-0 place-items-center rounded-full bg-[#fff0c4] text-primary">
                        <Store size={21} />
                      </span>
                      <span className="grow">
                        <strong className="block text-lg">{shortName(item.name)}</strong>
                        <span className="text-sm text-muted-foreground">{item.address}</span>
                      </span>
                      {item.id === location?.id && (
                        <CircleCheck size={20} className="shrink-0 text-primary" />
                      )}
                    </button>
                  ))}
                </div>
                <Help
                  title={t("Can’t find your cart?", "Seu ponto não aparece?", "¿Falta tu punto?")}
                >
                  {t(
                    "Ask your dispatch team to check your assignments.",
                    "Peça à central que confira os pontos vinculados à sua conta.",
                    "Pide a la central que revise los puntos asignados a tu cuenta.",
                  )}
                </Help>
              </>
            ) : (
              location && (
                <section className="rounded-4xl border bg-white p-2.5 pb-5">
                  {illustration}
                  <h2
                    className="mx-2 mt-5 flex items-center justify-between gap-2"
                    style={{ fontSize: "22px" }}
                  >
                    {shortName(location.name)}
                    <CircleCheck size={22} className="shrink-0 text-emerald-700" />
                  </h2>
                  <span className="mx-2 mt-4 flex items-start gap-2 text-sm text-muted-foreground">
                    <MapPin size={19} className="shrink-0 text-primary" />
                    {location.address ?? session.rede}
                  </span>
                </section>
              )
            )}
          </>
        )}
        <div className="mt-auto grid gap-3 pt-3">
          {failed && (
            <p role="alert" className="notice">
              {logout
                ? t("Could not sign out.", "Falha ao sair.", "No se pudo cerrar la sesión.")
                : t(
                    "Could not update your access. Try again.",
                    "Não foi possível atualizar seu acesso. Tente de novo.",
                    "No se pudo actualizar tu acceso. Inténtalo de nuevo.",
                  )}
            </p>
          )}
          {logout ? (
            <>
              <button type="button" className="alt-action" onClick={back}>
                <Store size={19} />
                {t("Stay signed in", "Continuar na conta", "Continuar en la cuenta")}
              </button>
              <button type="button" className="main-action" onClick={() => void act(close)}>
                <LogOut size={19} />
                {t("Confirm sign out", "Confirmar saída", "Confirmar cierre de sesión")}
              </button>
            </>
          ) : blocked ? (
            <>
              <button type="button" className="alt-action" onClick={() => void act(close)}>
                <LockKeyhole size={19} />
                {t("Back to sign in", "Voltar ao login", "Volver al inicio de sesión")}
              </button>
              <button
                type="button"
                className="main-action"
                onClick={() =>
                  void act(async () => {
                    await refresh();
                    change("choose");
                    return true;
                  })
                }
              >
                <RefreshCw size={19} />
                {t("Check again", "Verificar de novo", "Volver a comprobar")}
              </button>
            </>
          ) : list ? (
            <button type="button" className="text-action" onClick={() => void act(close)}>
              <UserRound size={19} />
              {t("Use another account", "Usar outra conta", "Usar otra cuenta")}
            </button>
          ) : (
            <>
              <button type="button" className="alt-action" onClick={() => change("choose")}>
                <ArrowLeftRight size={20} />
                {t("Switch location", "Trocar de ponto", "Cambiar de punto")}
              </button>
              <button
                type="button"
                className="main-action"
                onClick={() => location && void act(() => choose(location.id))}
              >
                <Check size={20} />
                {t("Confirm cart", "Confirmar carrinho", "Confirmar carrito")}
              </button>
            </>
          )}
        </div>
      </fieldset>
    </main>
  );
}
