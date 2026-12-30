import { t } from "@/lib/i18n";
import { Minus, Plus } from "lucide-react";

import { Input } from "@/components/ui/input";
import { QUANTIDADE_MAXIMA } from "@/lib/reposicao/regras";

interface QuantityControlProps {
  minimum?: number | undefined;
  maximum?: number | undefined;
  itemNumber: number;
  value: string;
  errorId: string | undefined;
  onChange: (value: string) => void;
}

export function QuantityControl({
  minimum = 1,
  maximum = QUANTIDADE_MAXIMA,
  itemNumber,
  value,
  errorId,
  onChange,
}: QuantityControlProps) {
  const quantity = Number(value);

  function adjust(step: number) {
    const next = Math.trunc(quantity) + step;
    onChange(String(Math.min(maximum, Math.max(minimum, next))));
  }

  return (
    <div className="mt-7">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-[21px] leading-tight">
          {t("How many units?", "Quantas unidades?", "¿Cuántas unidades?")}
        </h2>
        <div className="flex items-center rounded-[15px] border border-(--request-line) bg-card">
          <button
            type="button"
            className="grid size-11 place-items-center rounded-xl text-primary"
            aria-label={
              t(
                "Decrease quantity for item ",
                "Diminuir quantidade do insumo ",
                "Reducir la cantidad del insumo ",
              ) + itemNumber
            }
            disabled={quantity <= minimum}
            onClick={() => adjust(-1)}
          >
            <Minus aria-hidden="true" size={17} />
          </button>
          <Input
            type="number"
            inputMode="numeric"
            min={minimum}
            max={maximum}
            step={1}
            aria-label={t("Quantity ", "Quantidade ", "Cantidad ") + itemNumber}
            aria-invalid={errorId ? true : undefined}
            aria-describedby={errorId}
            value={value}
            onChange={(event) => onChange(event.target.value)}
            className="w-11 border-none bg-card px-0 text-center font-bold tabular-nums shadow-none [appearance:textfield] md:text-base [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
          />
          <button
            type="button"
            className="grid size-11 place-items-center rounded-xl text-primary"
            aria-label={
              t(
                "Increase quantity for item ",
                "Aumentar quantidade do insumo ",
                "Aumentar la cantidad del insumo ",
              ) + itemNumber
            }
            disabled={quantity >= maximum}
            onClick={() => adjust(1)}
          >
            <Plus aria-hidden="true" size={17} />
          </button>
        </div>
      </div>
      {(minimum > 1 || maximum < QUANTIDADE_MAXIMA) && (
        <p className="mt-2 text-sm text-muted-foreground">
          {t("Allowed quantity", "Quantidade permitida", "Cantidad permitida")} · {minimum}–
          {maximum}
        </p>
      )}
      <div
        role="group"
        aria-label={
          t(
            "Quick quantities for item ",
            "Atalhos de quantidade do insumo ",
            "Cantidades rápidas del insumo ",
          ) + itemNumber
        }
        className="mt-2.5 grid grid-cols-3 gap-[11px]"
      >
        {[minimum, minimum + 1, minimum + 2]
          .filter((n) => n <= maximum)
          .map((n) => (
            <button
              key={n}
              className="request-option text-[22px]"
              type="button"
              aria-pressed={quantity === n}
              onClick={() => onChange(String(n))}
            >
              {n}
            </button>
          ))}
      </div>
    </div>
  );
}
