import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  useEffect,
  useRef,
  useState,
  type MouseEvent,
  type ReactNode,
} from "react";
import logo from "@/assets/sendfast-logo.png";
import { AccountPage } from "@/pages/AccountPage";
import { DocsPage } from "@/pages/DocsPage";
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
  { path: "/docs", label: "Docs", title: "Documentation" },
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
          ? "shrink-0 rounded-lg bg-foreground/10 px-3 py-2 font-medium sm:py-1.5"
          : "shrink-0 rounded-lg px-3 py-2 text-ink-secondary hover:text-foreground sm:py-1.5"
      }
    >
      {label}
    </a>
  );
}

/**
 * The page links. On a phone they don't all fit: the row scrolls sideways, keeps the current
 * page in view, and fades at an edge that has more behind it.
 */
function NavBar({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLElement>(null);
  const [more, setMore] = useState({ left: false, right: false });
  const path = usePath();
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let touched = false;
    const read = () =>
      setMore({
        left: el.scrollLeft > 4,
        right: el.scrollLeft + el.clientWidth < el.scrollWidth - 4,
      });
    const center = () => {
      const here = el.querySelector<HTMLElement>('[aria-current="page"]');
      if (here)
        el.scrollTo({
          left: here.offsetLeft - (el.clientWidth - here.offsetWidth) / 2,
          behavior: "instant",
        });
    };
    // The row's size settles as the logo and fonts load; keep the page centred until the reader moves it.
    const settle = () => {
      if (!touched) center();
      read();
    };
    const touch = () => (touched = true);
    center();
    read();
    el.addEventListener("scroll", read, { passive: true });
    el.addEventListener("pointerdown", touch);
    el.addEventListener("wheel", touch, { passive: true });
    void document.fonts?.ready.then(settle);
    const ro = new ResizeObserver(settle);
    ro.observe(el);
    ro.observe(el.parentElement!);
    return () => {
      el.removeEventListener("scroll", read);
      el.removeEventListener("pointerdown", touch);
      el.removeEventListener("wheel", touch);
      ro.disconnect();
    };
  }, [path]);
  const fade = `${more.left ? "transparent, #000 1.5rem" : "#000, #000"}, ${more.right ? "#000 calc(100% - 1.5rem), transparent" : "#000, #000"}`;
  return (
    <nav
      ref={ref}
      aria-label="Pages"
      style={{
        maskImage: `linear-gradient(to right, ${fade})`,
        WebkitMaskImage: `linear-gradient(to right, ${fade})`,
      }}
      className="relative order-last flex w-full gap-1 overflow-x-auto whitespace-nowrap text-sm [scrollbar-width:none] lg:order-none lg:w-auto [&::-webkit-scrollbar]:hidden"
    >
      {children}
    </nav>
  );
}

export function App() {
  const path = usePath();
  const page = PAGES.find((p) => path.startsWith(p.path)) ?? PAGES[0];
  useEffect(() => {
    document.title = `${page.title} · SendFast RevOps Dashboard`;
  }, [page]);
  return (
    <QueryClientProvider client={queryClient}>
      <div className="min-h-screen bg-background">
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4"
        >
          Skip to content
        </a>
        <header className="glass-bar sticky top-[max(0.5rem,env(safe-area-inset-top))] z-20 mx-2 mt-[max(0.5rem,env(safe-area-inset-top))] flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-1 rounded-2xl px-3 py-2 sm:mx-auto sm:px-4">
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
          <NavBar>
            {PAGES.map((p) => (
              <NavLink
                key={p.path}
                path={p.path}
                label={p.label}
                active={p === page}
              />
            ))}
          </NavBar>
        </header>

        <main
          id="main"
          className="mx-auto max-w-6xl px-4 pb-[max(4rem,env(safe-area-inset-bottom))] pt-6 sm:pt-8"
        >
          <h1 className="font-display text-4xl tracking-tight sm:text-5xl">
            {page.title}
          </h1>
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
            ) : page.path === "/docs" ? (
              <DocsPage />
            ) : (
              <PipelinePage />
            )}
          </div>
        </main>
      </div>
    </QueryClientProvider>
  );
}
