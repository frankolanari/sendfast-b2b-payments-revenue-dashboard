import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { MouseEvent } from "react";
import logo from "@/assets/sendfast-logo.png";
import { AccountPage } from "@/pages/AccountPage";
import { OverviewPage } from "@/pages/OverviewPage";
import { PipelinePage } from "@/pages/PipelinePage";
import { RiskPage } from "@/pages/RiskPage";
import { RevenuePage } from "@/pages/RevenuePage";
import { TeamPage } from "@/pages/TeamPage";
import { navigate, usePath } from "@/state/filters";

const queryClient = new QueryClient({
  defaultOptions: { queries: { staleTime: Infinity, retry: 1 } },
});

// In the owner's order (2026-11-30); the first is the page the dashboard opens on.
const PAGES = [
  { path: "/pipeline", label: "Pipeline & funnel", title: "Pipeline & funnel" },
  { path: "/forecast", label: "Forecast", title: "Forecast" },
  {
    path: "/revenue",
    label: "Revenue & retention",
    title: "Revenue & retention",
  },
  { path: "/team", label: "Team", title: "Team" },
  {
    path: "/risk",
    label: "Account & deal risk",
    title: "Account & deal risk",
  },
  { path: "/accounts", label: "Account 360", title: "Account 360" },
] as const;

function NavLink({
  path,
  label,
  active,
}: {
  path: string;
  label: string;
  active: boolean;
}) {
  const go = (e: MouseEvent) => {
    e.preventDefault();
    navigate(path);
  };
  return (
    <a
      href={path}
      onClick={go}
      aria-current={active ? "page" : undefined}
      className={
        active
          ? "rounded-lg bg-foreground/10 px-3 py-1.5 font-medium"
          : "rounded-lg px-3 py-1.5 text-ink-secondary hover:text-foreground"
      }
    >
      {label}
    </a>
  );
}

export function App() {
  const path = usePath();
  const page = PAGES.find((p) => path.startsWith(p.path)) ?? PAGES[0];
  return (
    <QueryClientProvider client={queryClient}>
      <div className="min-h-screen bg-background">
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4"
        >
          Skip to content
        </a>
        <header className="glass-bar sticky top-2 z-20 mx-auto mt-2 flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-1 rounded-2xl px-4 py-2">
          <a
            href="/pipeline"
            onClick={(e) => {
              e.preventDefault();
              navigate("/pipeline");
            }}
            className="shrink-0 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {/* The owner's wordmark (2026-12-02): light text and three chevrons, for the dark header. */}
            <img src={logo} alt="SendFast" className="h-6 w-auto" />
          </a>
          <nav
            className="order-last flex w-full gap-1 overflow-x-auto whitespace-nowrap text-sm lg:order-none lg:w-auto"
            aria-label="Pages"
          >
            {PAGES.map((p) => (
              <NavLink
                key={p.path}
                path={p.path}
                label={p.label}
                active={p === page}
              />
            ))}
          </nav>
        </header>

        <main id="main" className="mx-auto max-w-6xl px-4 pb-16 pt-8">
          <h1 className="font-display text-5xl tracking-tight">{page.title}</h1>
          <div className="mt-6">
            {page.path === "/forecast" ? (
              <OverviewPage />
            ) : page.path === "/team" ? (
              <TeamPage />
            ) : page.path === "/revenue" ? (
              <RevenuePage />
            ) : page.path === "/risk" ? (
              <RiskPage />
            ) : page.path === "/accounts" ? (
              <AccountPage />
            ) : (
              <PipelinePage />
            )}
          </div>
        </main>

        <footer className="mx-auto max-w-6xl px-4 pb-10 text-xs text-muted-foreground">
          SendFast is a fictional business. Every figure here is synthetic data,
          generated for this demo.
        </footer>
      </div>
    </QueryClientProvider>
  );
}
