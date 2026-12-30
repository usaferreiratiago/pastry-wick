import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Access } from "@/components/wick/access";
import { Operator } from "@/components/wick/operator";

export const Route = createFileRoute("/app")({
  head: () => ({
    meta: [
      { title: "Wick · Cart operator" },
      {
        name: "description",
        content: "Request supplies, track your delivery and confirm receipt.",
      },
    ],
  }),
  validateSearch: (raw: Record<string, unknown>) => ({
    ...(raw["access"] === "activation" || raw["access"] === "login"
      ? { access: raw["access"] as "activation" | "login" }
      : {}),
    ...(typeof raw["order"] === "string" && raw["order"] ? { order: raw["order"] } : {}),
  }),
  component: Cart,
});

function Cart() {
  const { order, access } = Route.useSearch();
  const go = useNavigate();
  const navigate = Route.useNavigate();
  return (
    <Access
      profile="operador"
      entry={access}
      onEnter={(profile, setup) => {
        if (profile === "central")
          void go({ to: "/painel", search: setup ? { setup: "overview" } : {}, replace: true });
        else void go({ to: "/app", search: {}, replace: true });
      }}
    >
      {(session) => (
        <Operator
          session={session}
          orderId={order}
          select={(id) => void navigate({ search: id ? { order: id } : {}, replace: !id })}
        />
      )}
    </Access>
  );
}
