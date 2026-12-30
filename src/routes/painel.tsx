import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Access } from "@/components/wick/access";
import { Central } from "@/components/wick/central";

export const Route = createFileRoute("/painel")({
  head: () => ({ meta: [{ title: "Wick · Replenishment queue" }] }),
  validateSearch: (raw: Record<string, unknown>) => ({
    ...(raw["setup"] === "overview" ? { setup: "overview" as const } : {}),
    ...(raw["access"] === "login" ? { access: "login" as const } : {}),
    ...(typeof raw["order"] === "string" && raw["order"] ? { order: raw["order"] } : {}),
  }),
  component: Dashboard,
});
function Dashboard() {
  const { order, setup, access } = Route.useSearch();
  const go = useNavigate();
  return (
    <Access
      profile="central"
      entry={access}
      onEnter={(profile, setup) => {
        if (profile === "central")
          void go({ to: "/painel", search: setup ? { setup: "overview" } : {}, replace: true });
        else void go({ to: "/app", search: {}, replace: true });
      }}
    >
      {(session) => (
        <Central
          key={order ?? setup}
          initialSetup={setup}
          session={session}
          initialOrderId={order}
        />
      )}
    </Access>
  );
}
