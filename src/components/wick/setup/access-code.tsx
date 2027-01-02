import { Link } from "@tanstack/react-router";
import { ArrowLeft, Clock3, KeyRound, LockKeyhole } from "lucide-react";
import { useEffect, useState } from "react";
import type { AccessCode, Member } from "@/hooks/use-setup";
import { usandoExemploLocal } from "@/lib/api";
import { t } from "@/lib/i18n";
import { dateTime, initials } from "../central/presentation";
import { roleLabel } from "./model";
import { Info, Note, Row, Success } from "./shared";

export function CodeReceipt({
  member,
  code,
  back,
  retry,
  busy,
  error,
}: {
  member: Member;
  code: AccessCode | undefined;
  back: () => void;
  retry: () => void;
  busy: boolean;
  error: string;
}) {
  const activation = member.status === "INVITED";
  const start = activation
    ? t("First sign-in", "Primeiro acesso", "Primer acceso")
    : t("Forgot password", "Esqueci a senha", "Olvidé mi contraseña");

  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!code) return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [code]);

  const expiresAtMs = code ? Date.parse(code.expiresAt) : Number.NaN;
  const hasValidExpiry = Number.isFinite(expiresAtMs);
  const expired = Boolean(code) && hasValidExpiry && now >= expiresAtMs;
  const showCode = Boolean(code) && !expired;

  const instructions = [
    [t("Open Wick", "Abrir a Wick", "Abrir Wick"), start],
    [
      t("Enter your details", "Informar os dados", "Introducir los datos"),
      t(
        "Enter the registered email and code.",
        "Digite o e-mail cadastrado e o código recebido.",
        "Introduce tu correo y el código recibido.",
      ),
    ],
    [
      t("Create a password", "Criar a senha", "Crear la contraseña"),
      t(
        "Set a private password and sign in.",
        "Defina uma senha pessoal e entre.",
        "Elige una contraseña personal e inicia sesión.",
      ),
    ],
  ];

  return (
    <>
      {showCode && code && (
        <Success
          title={
            activation
              ? t(
                  "Activation code ready",
                  "Código de ativação gerado",
                  "Código de activación generado",
                )
              : t(
                  "Recovery code ready",
                  "Código de recuperação gerado",
                  "Código de recuperación generado",
                )
          }
          description={
            activation
              ? t(
                  "Access is pending until the member creates a password.",
                  "A conta fica pendente até a pessoa criar a senha.",
                  "La cuenta está pendiente hasta que la persona cree su contraseña.",
                )
              : t(
                  "The member can now reset their password.",
                  "A pessoa já pode redefinir a senha.",
                  "La persona ya puede cambiar su contraseña.",
                )
          }
          label={t("Code generated", "Código gerado", "Código generado")}
        />
      )}
      <div className="ws-columns">
        <section className="cw-card ws-panel">
          <div className="ws-person">
            <span className="cw-circle cw-green">{initials(member.fullName)}</span>
            <div>
              <h2>{member.fullName}</h2>
              <small>{roleLabel(member.role)}</small>
            </div>
          </div>
          <Info name={t("Account email", "E-mail de acesso", "Correo de acceso")}>
            {member.email}
          </Info>
          {showCode && code ? (
            <div className="ws-code">
              <h3>
                {activation
                  ? t("Activation code", "Código de ativação", "Código de activación")
                  : t("Recovery code", "Código de recuperação", "Código de recuperación")}
              </h3>
              <div aria-hidden="true">
                {code.code.split("").map((digit, index) => (
                  <span key={`${index}-${digit}`}>{digit}</span>
                ))}
              </div>
              <span className="sr-only">{code.code}</span>
              <p>
                {t("Single use · Expires ", "Uso único · Válido até ", "Un solo uso · Caduca ")}
                <time dateTime={code.expiresAt}>{dateTime(code.expiresAt)}</time>
              </p>
            </div>
          ) : (
            <>
              {activation && !expired && (
                <p>
                  {t(
                    "The account is saved. Generate a code to finish activation.",
                    "Conta cadastrada. Gere um código para concluir a ativação.",
                    "La cuenta está guardada. Genera un código para completar la activación.",
                  )}
                </p>
              )}
              {(expired || error) && (
                <p role="alert" className="cw-error">
                  {expired
                    ? t("This code expired.", "O código expirou.", "El código caducó.")
                    : error}
                </p>
              )}
              <button
                type="button"
                className="cw-button cw-primary cursor-pointer disabled:cursor-not-allowed"
                disabled={busy}
                onClick={retry}
              >
                <KeyRound size={20} />
                {t("Generate a new code", "Gerar novo código", "Generar otro código")}
              </button>
            </>
          )}
          {showCode && (
            <Row
              visual={<LockKeyhole size={18} />}
              title={
                t(
                  "Share this code only with ",
                  "Informe o código somente a ",
                  "Comparte el código solo con ",
                ) +
                member.fullName +
                "."
              }
            />
          )}
          <footer className="ws-actions">
            <button
              type="button"
              className="cw-button cursor-pointer disabled:cursor-not-allowed"
              onClick={back}
              disabled={busy}
            >
              <ArrowLeft size={19} />
              {t("Back to team", "Voltar à equipe", "Volver al equipo")}
            </button>
            {usandoExemploLocal && activation && showCode && (
              <Link to="/app" search={{ access: "activation" }} className="cw-button cw-primary">
                {t("Try first sign-in", "Testar primeiro acesso", "Probar primer acceso")}
              </Link>
            )}
          </footer>
        </section>
        <aside className="cw-card ws-panel">
          <h3>{start}</h3>
          <div className="ws-steps">
            {instructions.map(([title, copy], i) => (
              <Row
                key={title}
                visual={<span className="cw-circle cw-yellow">{i + 1}</span>}
                title={title ?? ""}
                copy={copy ?? ""}
              />
            ))}
          </div>
          <Note
            icon={Clock3}
            title={t("If the code expires", "Se o código expirar", "Si el código caduca")}
          >
            {t(
              "Issue another code from this profile. Only the latest code works.",
              "Gere outro código neste perfil. Somente o mais recente funciona.",
              "Genera otro código desde este perfil. Solo funciona el más reciente.",
            )}
          </Note>
        </aside>
      </div>
    </>
  );
}
