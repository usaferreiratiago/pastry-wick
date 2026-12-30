import { cn } from "@/lib/utils";
export function WickLogo({
  tom = "claro",
  className,
}: {
  tom?: "claro" | "escuro";
  className?: string;
}) {
  return (
    <img
      className={cn("h-auto w-28", className)}
      src={tom === "escuro" ? "/wick/logo-inverse.svg" : "/wick/logo.svg"}
      width="110"
      height="30"
      alt="Wick"
    />
  );
}
