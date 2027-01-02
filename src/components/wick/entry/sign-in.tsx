import { useEffect, useState, useRef, type FormEvent } from "react";
import { Link } from "@tanstack/react-router";
import {
  ArrowRight,
  Building2,
  CheckCheck,
  CircleAlert,
  CircleCheck,
  ContactRound,
  KeyRound,
  LockKeyhole,
  Mail,
  ShieldAlert,
} from "lucide-react";
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/components/ui/input-otp";
import { usandoExemploLocal, type Perfil } from "@/lib/api";
import { accessApi } from "@/lib/api/access";
import { demoCode, demoOperation, demoPassword } from "@/lib/api/demo-setup";
import type { Purpose } from "@/lib/api/setup";
import { t } from "@/lib/i18n";
import { Language } from "../language";
import { WickLogo } from "../logo";
import { BackBar, Help, Identity } from "./shared";
import "./entry.css";

type Screen = "login" | Purpose | "reset";
type ErrorKind = "credentials" | "code" | "unavailable" | "membership" | "password" | "mismatch";
const problem: Record<ErrorKind, () => string> = {
  credentials: () =>
    t(
      "Check your email, password and organization.",
      "Confira o e-mail, a senha e a rede.",
      "Verifica el correo, la contraseña y la organización.",
    ),
  membership: () =>
    t(
      "Check your organization or ask a manager to restore access.",
      "Confira a rede ou peça ao gestor para liberar o acesso.",
      "Verifica tu organización o pide acceso al responsable.",
    ),
  code: () =>
    t(
      "Check the email and code. Ask your manager for a new code if needed.",
      "Confira o e-mail e o código. Se necessário, peça outro à central.",
      "Verifica tu correo y el código. Si es necesario, solicita otro al equipo central.",
    ),
  unavailable: () =>
    t(
      "Service unavailable. Please try again.",
      "Serviço indisponível. Tente novamente.",
      "Servicio no disponible. Inténtalo de nuevo.",
    ),
  password: () =>
    t(
      "Use at least 8 characters and at most 72 bytes.",
      "Use pelo menos 8 caracteres e no máximo 72 bytes.",
      "Usa al menos 8 caracteres y un máximo de 72 bytes.",
    ),
  mismatch: () =>
    t("The passwords do not match.", "As senhas não coincidem.", "Las contraseñas no coinciden."),
};

function Brand({ desktop }: { desktop: boolean }) {
  return (
    <aside className="entry-banner">
      <div aria-hidden="true" className="awning">
        {Array.from({ length: 15 }, (_, i) => (
          <span key={i} />
        ))}
      </div>
      <div className="wordmark">
        <WickLogo tom="escuro" className="w-full" />
        <div
          className={`mt-4 text-[11px] font-bold tracking-widest text-secondary uppercase ${desktop ? "min-[850px]:hidden" : ""}`}
        >
          {desktop ? t("Dispatch", "Central", "Central") : t("Supplies", "Reposição", "Reposición")}
        </div>
      </div>
      <div className="dispatch-title">
        <strong>
          {t("Supply", "Central de", "Central de")}
          <em>{t("dispatch", "reposições", "reposición")}</em>
        </strong>
        <p>
          {t(
            "Track every request from the first call for supplies to delivery at the cart.",
            "Acompanhe cada pedido, da primeira solicitação até a entrega no carrinho.",
            "Sigue cada pedido desde la primera solicitud hasta la entrega en el carrito.",
          )}
        </p>
      </div>
      <img className="cart-art" src="/wick/cart.svg" alt="" />
    </aside>
  );
}

interface Props {
  desktop: boolean;
  initial?: "login" | "activation" | undefined;
  enter: (profile: Perfil | undefined, activated: boolean) => Promise<boolean>;
}

export function SignIn({ desktop, initial, enter }: Props) {
  const [screen, setScreen] = useState<Screen>(initial ?? "login");
  const [purpose, setPurpose] = useState<Purpose>("activation");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ErrorKind | null>(null);
  const demo = usandoExemploLocal;
  const defaultEmail = desktop ? "ana@example.test" : "lucas@example.test";
  const [email, setEmail] = useState(demo ? (initial === "activation" ? "" : defaultEmail) : "");
  const [password, setPassword] = useState(demo ? demoPassword : "");
  const [confirmation, setConfirmation] = useState("");
  const [code, setCode] = useState("");
  const configured = (import.meta.env["VITE_TENANT_ID"] as string | undefined)?.trim();
  const [tenant, setTenant] = useState(configured ?? "");
  const heading = useRef<HTMLHeadingElement>(null);
  const login = screen === "login";
  const reset = screen === "reset";
  const first = screen === "activation";
  const verify = !login && !reset;
  const failed = login && error === "credentials";
  const match = password !== "" && confirmation === password;
  const forgot = t("Forgot password?", "Esqueci a senha", "Olvidé mi contraseña");
  const firstLabel = t("First sign-in", "Primeiro acesso", "Primer acceso");
  const accessTitle = first
    ? firstLabel
    : reset
      ? t("Create a password", "Criar senha", "Crear contraseña")
      : t("Recover access", "Recuperar acesso", "Recuperar acceso");
  const title = login
    ? failed
      ? t("Couldn’t sign in", "Não foi possível entrar", "No se pudo iniciar sesión")
      : desktop
        ? t("Sign in to dispatch", "Entrar na central", "Entrar a la central")
        : t("Sign in to Wick", "Entrar na Wick", "Iniciar sesión en Wick")
    : first
      ? t("Activate your account", "Ative sua conta", "Activa tu cuenta")
      : reset
        ? t("Choose a password", "Escolha uma senha", "Elige una contraseña")
        : t("Forgot your password?", "Esqueceu a senha?", "¿Olvidaste tu contraseña?");
  const intro = login
    ? desktop
      ? t("Use your dispatch account.", "Use sua conta da central.", "Usa tu cuenta de la central.")
      : t(
          "Use the account linked to your cart.",
          "Use a conta vinculada ao seu carrinho.",
          "Usa la cuenta vinculada a tu carrito.",
        )
    : first
      ? t(
          "Ask your dispatch team for the activation code linked to your account.",
          "Peça o código de ativação da sua conta à central da sua rede.",
          "Pide a la central el código de activación de tu cuenta.",
        )
      : reset
        ? t(
            "Use at least 8 characters. Keep your password private.",
            "Use pelo menos 8 caracteres. Não compartilhe sua senha.",
            "Usa al menos 8 caracteres y no compartas tu contraseña.",
          )
        : t(
            "Ask your dispatch team for a temporary code to set a new password.",
            "Peça um código temporário à central para definir uma nova senha.",
            "Solicita un código temporal a la central para crear otra contraseña.",
          );

  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }, [screen]);

  function change(next: Screen) {
    setScreen(next);
    setError(null);
    setPassword("");
    setConfirmation("");
    setCode("");
    if (next === "activation" || next === "recovery") setPurpose(next);
    if (demo) {
      if (next === "login") {
        setEmail(defaultEmail);
        setPassword(demoPassword);
      }
      if (next === "activation" && login) setEmail("julia@example.test");
      if (next === "recovery" && !email) setEmail(defaultEmail);
    }
  }

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    if (
      reset &&
      ([...password].length < 8 ||
        !password.trim() ||
        new TextEncoder().encode(password).length > 72)
    ) {
      setError("password");
      return;
    }
    if (reset && !match) {
      setError("mismatch");
      return;
    }
    const account = {
      tenantId: (configured || tenant).trim(),
      email: email.trim().toLowerCase(),
    };
    const challenge = { ...account, purpose, code: code.trim() };
    setBusy(true);
    setError(null);
    try {
      const result = verify
        ? await accessApi.verify(challenge)
        : reset
          ? await accessApi.reset({ ...challenge, password })
          : await accessApi.login({ ...account, password });
      if (result === "unavailable") {
        setError("unavailable");
        return;
      }
      if (result === "invalid") {
        if (reset) change(purpose);
        setError(login ? "credentials" : "code");
        return;
      }
      if (verify) {
        setScreen("reset");
        setPassword("");
        return;
      }
      if (!(await enter(result === "ok" ? undefined : result, reset && purpose === "activation")))
        setError("membership");
    } catch {
      setError("unavailable");
    } finally {
      setBusy(false);
    }
  }

  const codeLabel = first
    ? t("Activation code", "Código de ativação", "Código de activación")
    : t("Recovery code", "Código de recuperação", "Código de recuperación");
  const showSample = demo && verify && demoOperation.hasSampleCode(email, purpose);

  return (
    <main className={`entry-shell ${desktop ? "desktop" : "mx-auto max-w-122.5"}`}>
      {(desktop || (login && !failed)) && <Brand desktop={desktop} />}
      <section className="form-area">
        {!desktop && (!login || failed) && (
          <div className="mb-8">
            <BackBar
              title={failed ? t("Sign in", "Entrar", "Entrar") : accessTitle}
              back={() => change("login")}
            />
          </div>
        )}
        <div
          className={`mb-5 flex items-center justify-between gap-2 ${!desktop && login && !failed ? "flex-wrap-reverse" : ""}`}
        >
          {desktop ? (
            <span className="text-xs font-extrabold tracking-widest text-primary uppercase">
              <span className="hidden sm:inline">{demo ? "Pastel da Vila" : "Wick"} / </span>
              {t("Dispatch", "Central", "Central")}
            </span>
          ) : verify || failed ? (
            <span
              className={`grid size-16 place-items-center rounded-full ${failed ? "bg-orange-100 text-primary" : "bg-[#fff0c4]"}`}
            >
              {failed ? (
                <ShieldAlert size={31} />
              ) : first ? (
                <ContactRound size={30} />
              ) : (
                <KeyRound size={28} />
              )}
            </span>
          ) : reset ? (
            <span className="inline-flex items-center gap-2 font-bold text-emerald-700">
              <CircleCheck size={20} />
              {t("Code verified", "Código validado", "Código verificado")}
            </span>
          ) : demo ? (
            <Link className="font-bold text-primary" to="/">
              {t("Switch view", "Trocar perfil", "Cambiar perfil")}
            </Link>
          ) : (
            <span />
          )}
          <Language />
        </div>
        <h1 className="outline-none" ref={heading} tabIndex={-1}>
          {title}
        </h1>
        <p className="intro">{intro}</p>
        {reset && (
          <div className="mt-6">
            <Identity
              name={email}
              detail={t("Verified account", "Conta verificada", "Cuenta verificada")}
            />
          </div>
        )}
        {demo && (
          <div className="mt-4 rounded-xl bg-[#fff0c4] px-3 py-2 text-sm">
            <strong>{t("Demo", "Demonstração", "Demostración")} · </strong>
            {t(
              "Use fictional details only.",
              "Use apenas dados fictícios.",
              "Usa solo datos ficticios.",
            )}{" "}
            {showSample && (
              <strong>
                {codeLabel} {demoCode}
              </strong>
            )}
          </div>
        )}
        <form onSubmit={submit} className="mt-7">
          <fieldset disabled={busy} className="grid min-w-0 gap-5.5 text-sm font-bold">
            {!reset && (
              <>
                {!demo && !configured && (
                  <label>
                    {t("Organization ID", "ID da rede", "ID de la organización")}
                    <span className="input-box">
                      <Building2 />
                      <input
                        autoComplete="organization"
                        name="tenant"
                        value={tenant}
                        onChange={(e) => setTenant(e.currentTarget.value)}
                        required={!login}
                        placeholder={
                          login
                            ? t(
                                "Optional for a single organization",
                                "Opcional para uma única rede",
                                "Opcional para una sola organización",
                              )
                            : ""
                        }
                      />
                    </span>
                  </label>
                )}
                <label>
                  {t("Email", "E-mail", "Correo electrónico")}
                  <span className="input-box">
                    <Mail />
                    <input
                      type="email"
                      name="email"
                      required
                      maxLength={254}
                      value={email}
                      autoComplete={demo ? "off" : "username"}
                      onChange={(e) => setEmail(e.currentTarget.value)}
                    />
                  </span>
                </label>
              </>
            )}
            {verify ? (
              <div>
                <label htmlFor="wick-code">{codeLabel}</label>
                <InputOTP
                  id="wick-code"
                  value={code}
                  onChange={setCode}
                  inputMode="numeric"
                  pattern="[0-9]*"
                  maxLength={6}
                  required
                  autoComplete="one-time-code"
                  containerClassName="mt-2"
                >
                  <InputOTPGroup className="grid w-full grid-cols-6 gap-2">
                    {Array.from({ length: 6 }, (_, i) => (
                      <InputOTPSlot
                        index={i}
                        key={i}
                        className="h-14.5 w-full rounded-[13px] border bg-white text-2xl font-extrabold shadow-none first:rounded-l-[13px] last:rounded-r-[13px]"
                      />
                    ))}
                  </InputOTPGroup>
                </InputOTP>
              </div>
            ) : (
              <>
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <label htmlFor="wick-password">
                      {login
                        ? t("Password", "Senha", "Contraseña")
                        : t("New password", "Nova senha", "Nueva contraseña")}
                    </label>
                    {login && !desktop && (
                      <button
                        type="button"
                        className="text-primary"
                        onClick={() => change("recovery")}
                      >
                        {forgot}
                      </button>
                    )}
                  </div>
                  <div
                    className="input-box"
                    style={failed ? { borderColor: "var(--primary)" } : undefined}
                  >
                    <LockKeyhole />
                    <input
                      id="wick-password"
                      type="password"
                      name="password"
                      autoComplete={demo ? "off" : reset ? "new-password" : "current-password"}
                      required
                      maxLength={reset ? 72 : undefined}
                      value={password}
                      onChange={(e) => setPassword(e.currentTarget.value)}
                    />
                  </div>
                </div>
                {reset && (
                  <>
                    <label>
                      {t("Confirm password", "Confirmar nova senha", "Confirmar contraseña")}
                      <span className="input-box">
                        <LockKeyhole />
                        <input
                          type="password"
                          name="confirmation"
                          required
                          maxLength={72}
                          value={confirmation}
                          autoComplete="new-password"
                          onChange={(e) => setConfirmation(e.currentTarget.value)}
                        />
                      </span>
                    </label>
                    {match && (
                      <span className="flex gap-2 text-emerald-700">
                        <CheckCheck size={19} />
                        {t("Passwords match", "As senhas coincidem", "Las contraseñas coinciden")}
                      </span>
                    )}
                  </>
                )}
              </>
            )}
            {error && (
              <p role="alert" className="notice">
                <CircleAlert size={19} />
                {problem[error]()}
              </p>
            )}
            {verify && (
              <Help title={t("Need a code?", "Não tem o código?", "¿Necesitas un código?")}>
                {t(
                  "Ask your manager. Only the latest code works, for 15 minutes.",
                  "Fale com o gestor. Só o código mais recente vale, por 15 minutos.",
                  "Consulta a tu responsable. Solo funciona el último código durante 15 minutos.",
                )}
              </Help>
            )}
            <button
              type="submit"
              className="main-action mt-1"
              disabled={verify && code.length !== 6}
            >
              <ArrowRight size={20} />
              {busy
                ? "…"
                : verify
                  ? t("Verify code", "Validar código", "Verificar código")
                  : reset
                    ? t("Save and sign in", "Salvar senha e entrar", "Guardar e iniciar sesión")
                    : failed
                      ? t("Try again", "Tentar novamente", "Reintentar")
                      : t("Sign in", "Entrar", "Entrar")}
            </button>
          </fieldset>
        </form>
        {login ? (
          <div className="mt-3">
            {desktop && (
              <button
                type="button"
                className="text-action"
                disabled={busy}
                onClick={() => change("recovery")}
              >
                {forgot}
              </button>
            )}
            <button
              type="button"
              className="alt-action"
              disabled={busy}
              onClick={() => change("activation")}
            >
              <KeyRound size={21} />
              {firstLabel}
            </button>
          </div>
        ) : (
          <button
            type="button"
            className="text-action mt-3"
            disabled={busy}
            onClick={() => change("login")}
          >
            {t("Back to sign in", "Voltar ao login", "Volver al inicio de sesión")}
          </button>
        )}
        {desktop && demo && (
          <Link
            to="/"
            className="mt-4 block text-center text-sm font-semibold text-muted-foreground"
          >
            {t("Switch view", "Trocar perfil", "Cambiar perfil")}
          </Link>
        )}
      </section>
    </main>
  );
}
