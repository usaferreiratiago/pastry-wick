import { ArrowLeft, BadgeCheck, Headset } from "lucide-react";
import type { ReactNode } from "react";
import { t } from "@/lib/i18n";

export function BackBar({ title, back }: { title: string; back: () => void }) {
  return (
    <header className="grid min-h-11 grid-cols-[44px_1fr_44px] items-center gap-2 text-center">
      <button
        className="grid size-11 place-items-center rounded-full bg-white hover:bg-amber-100"
        type="button"
        onClick={back}
        aria-label={t("Back", "Voltar", "Volver")}
      >
        <ArrowLeft size={20} />
      </button>
      <strong className="text-lg leading-tight">{title}</strong>
    </header>
  );
}

export function Help({ title, children }: { title: string; children: ReactNode }) {
  return (
    <aside className="flex gap-3 rounded-[17px] bg-[#fff0c4] px-4 py-5 text-sm leading-5">
      <span className="grid size-10 shrink-0 place-items-center rounded-full bg-secondary">
        <Headset size={20} />
      </span>
      <div>
        <strong className="block text-[15px]">{title}</strong>
        <p className="mt-1">{children}</p>
      </div>
    </aside>
  );
}

export function Identity({ name, detail }: { name: string; detail: string }) {
  const initials =
    name
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0])
      .join("")
      .toUpperCase() || "W";
  return (
    <div className="flex min-h-21 items-center gap-3 rounded-[19px] border bg-white px-4 py-3">
      <span className="grid size-12 shrink-0 place-items-center rounded-full bg-[#fff0c4] text-lg font-bold text-primary">
        {initials}
      </span>
      <div className="grow">
        <strong>{name}</strong>
        <p className="mt-1 text-sm text-muted-foreground">{detail}</p>
      </div>
      <BadgeCheck className="shrink-0 text-emerald-700" size={19} />
    </div>
  );
}
