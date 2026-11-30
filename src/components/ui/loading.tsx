"use client";

import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import Image from "next/image";
import { AlertTriangle, Inbox, RotateCw } from "lucide-react";
import { cn } from "@/src/lib/utils";
import { useLanguage } from "@/src/i18n/LanguageContext";
import { Button } from "@/src/components/ui/button";
import { Skeleton } from "@/src/components/ui/skeleton";

/**
 * One loading system for the whole app.
 *
 *  - Spinner       small, inline (buttons, rows). CSS only, no JavaScript timers.
 *  - BrandLoader   the logo inside a soft ring, for whole screens.
 *  - PageLoader    BrandLoader that only appears after a short delay, so quick loads show nothing
 *                  instead of a flash, and that explains itself when the network is slow.
 *  - QueryState    wraps any react-query result so a load always ends in content, an empty
 *                  state or an error with a retry button.
 *
 * Motion respects prefers-reduced-motion (app/globals.css stops all animation then).
 */

/** True only once `active` has stayed true for `delayMs`. Prevents spinner flashes on fast loads. */
export function useDelayedFlag(active: boolean, delayMs = 200): boolean {
  const [shown, setShown] = useState(false);
  useEffect(() => {
    if (!active) return;
    const timer = setTimeout(() => setShown(true), delayMs);
    return () => {
      clearTimeout(timer);
      setShown(false);
    };
  }, [active, delayMs]);
  return active && shown;
}

export function Spinner({ className, size = 20 }: { className?: string; size?: number }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      width={size}
      height={size}
      className={cn("animate-spin text-primary motion-reduce:animate-none", className)}
      fill="none"
    >
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity="0.2" strokeWidth="3" />
      <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

export function BrandLoader({ label, className }: { label?: string; className?: string }) {
  const { t } = useLanguage();
  const text = label ?? t.loadState.label;
  return (
    <div className={cn("flex flex-col items-center gap-4 text-center", className)} role="status" aria-live="polite">
      <div className="relative flex h-20 w-20 items-center justify-center">
        <span className="absolute inset-0 rounded-full border-4 border-primary/15" />
        <span className="absolute inset-0 animate-spin rounded-full border-4 border-transparent border-t-primary motion-reduce:animate-none" />
        <Image src="/logo.png" alt="" width={96} height={96} priority className="h-11 w-11 animate-pulse object-contain motion-reduce:animate-none" />
      </div>
      <p className="text-sm font-medium text-muted-foreground">{text}</p>
    </div>
  );
}

/** After this long the loader says the connection is slow and offers to retry. */
export function useSlowLoading(active: boolean, slowAfterMs = 10_000): boolean {
  return useDelayedFlag(active, slowAfterMs);
}

/**
 * ONE splash screen for the whole app.
 *
 * Opening a page goes through several stages in a row (server loading.tsx, session check, role
 * check). Giving every stage its own loader made the screen restart and blink. Instead a stage only
 * *asks* for the splash (`PageLoader` / `useSplashRequest`), and a single `AppSplash`, mounted once
 * above every route, stays on screen until nobody asks any more. Properties:
 *  - fast loads (< 150 ms) show nothing at all, so there is no flash;
 *  - once shown it stays at least 500 ms and fades out, so it never flickers;
 *  - a stage handing over to the next one (a request ends and another starts) keeps it visible;
 *  - after 10 s it says the connection is slow and offers a retry;
 *  - it is a plain overlay: the page below is never remounted by it.
 */
const bus = { count: 0, lastSeen: 0, listeners: new Set<() => void>() };
const emit = () => bus.listeners.forEach((listener) => listener());
const subscribeBus = (listener: () => void) => {
  bus.listeners.add(listener);
  return () => { bus.listeners.delete(listener); };
};

export function useSplashRequest(active = true) {
  useEffect(() => {
    if (!active) return;
    bus.count += 1;
    bus.lastSeen = Date.now();
    emit();
    return () => {
      bus.count -= 1;
      bus.lastSeen = Date.now();
      emit();
    };
  }, [active]);
}

/** The splash picture itself. `loading.tsx` renders it directly (server side) and AppSplash renders the same thing, so the hand-over is invisible. */
export function SplashView({ label, slow, onRetry, fading = false }: { label?: string; slow?: boolean; onRetry?: () => void; fading?: boolean }) {
  const { t } = useLanguage();
  useEffect(() => {
    // While a server-side splash is on screen, tell AppSplash so it can take over instantly.
    const mark = () => { bus.lastSeen = Date.now(); };
    mark();
    const timer = setInterval(mark, 400);
    return () => { clearInterval(timer); mark(); };
  }, []);
  return (
    <div
      className={cn("fixed inset-0 z-[100] flex flex-col items-center justify-center gap-4 bg-background px-6 transition-opacity duration-200 motion-reduce:transition-none", fading ? "opacity-0" : "opacity-100")}
      aria-busy="true"
    >
      <BrandLoader label={label ?? t.loadState.label} />
      {slow ? (
        <div className="max-w-xs text-center" role="alert">
          <p className="text-sm text-muted-foreground">{t.loadState.slow}</p>
          <Button variant="outline" className="mt-3 gap-2" onClick={onRetry ?? (() => window.location.reload())}>
            <RotateCw className="h-4 w-4" /> {t.loadState.retry}
          </Button>
        </div>
      ) : null}
    </div>
  );
}

export function AppSplash() {
  const wanted = useSyncExternalStore(subscribeBus, () => bus.count > 0, () => false);
  const [phase, setPhase] = useState<"off" | "on" | "fading">("off");
  const shownAt = useRef(0);
  const slow = useDelayedFlag(phase === "on", 10_000);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    if (wanted) {
      const continuing = Date.now() - bus.lastSeen < 1500 && phase !== "off";
      const takeOver = Date.now() - bus.lastSeen < 1500;
      timer = setTimeout(() => {
        if (phase === "off") shownAt.current = Date.now();
        setPhase("on");
      }, continuing || takeOver ? 0 : 150);
    } else if (phase === "on") {
      // Wait a moment: the next stage may be about to ask for the splash again.
      const stay = Math.max(120, 500 - (Date.now() - shownAt.current));
      timer = setTimeout(() => setPhase("fading"), stay);
    } else if (phase === "fading") {
      timer = setTimeout(() => setPhase("off"), 220);
    }
    return () => clearTimeout(timer);
  }, [wanted, phase]);

  if (phase === "off") return null;
  return <SplashView slow={slow} fading={phase === "fading"} />;
}

/** A stage that is waiting for the session or the role. Shows nothing itself: the app splash is on screen. */
export function PageLoader({ label }: { label?: string; onRetry?: () => void; delayMs?: number }) {
  const { t } = useLanguage();
  useSplashRequest(true);
  return <div className="min-h-dvh" aria-busy="true"><span className="sr-only" role="status">{label ?? t.loadState.label}</span></div>;
}

export function EmptyState({ title, hint, icon, className }: { title?: string; hint?: string; icon?: ReactNode; className?: string }) {
  const { t } = useLanguage();
  return (
    <div className={cn("flex flex-col items-center gap-2 rounded-2xl border border-dashed border-border bg-card/50 px-6 py-10 text-center", className)}>
      <div className="text-muted-foreground/60">{icon ?? <Inbox className="h-9 w-9" />}</div>
      <p className="font-medium text-foreground">{title ?? t.loadState.empty}</p>
      {hint ? <p className="max-w-sm text-sm text-muted-foreground">{hint}</p> : null}
    </div>
  );
}

export function ErrorPanel({ message, onRetry, className }: { message?: string; onRetry?: () => void; className?: string }) {
  const { t } = useLanguage();
  return (
    <div role="alert" className={cn("flex flex-col items-center gap-3 rounded-2xl border border-destructive/30 bg-destructive/5 px-6 py-8 text-center", className)}>
      <AlertTriangle className="h-8 w-8 text-destructive" />
      <p className="text-sm text-foreground">{message ?? t.loadState.error}</p>
      {onRetry ? (
        <Button variant="outline" className="gap-2" onClick={onRetry}>
          <RotateCw className="h-4 w-4" /> {t.loadState.retry}
        </Button>
      ) : null}
    </div>
  );
}

/** Default skeleton: a title bar and a few cards. */
export function ListSkeleton({ rows = 3, className }: { rows?: number; className?: string }) {
  return (
    <div className={cn("space-y-3", className)} aria-hidden="true">
      {Array.from({ length: rows }, (_, i) => (
        <Skeleton key={i} className="h-20 w-full rounded-2xl" />
      ))}
    </div>
  );
}

type QueryLike = { isLoading: boolean; isError: boolean; refetch: () => unknown; data?: unknown };

/**
 * Every load must end somewhere: skeleton while loading (after a short delay, no flash), a slow
 * connection notice with retry after 10 s, an error panel with retry, or the empty state.
 */
export function QueryState({
  query,
  isEmpty,
  skeleton,
  empty,
  children,
}: {
  query: QueryLike;
  isEmpty?: boolean;
  skeleton?: ReactNode;
  empty?: ReactNode;
  children: ReactNode;
}) {
  const { t } = useLanguage();
  const showSkeleton = useDelayedFlag(query.isLoading, 120);
  const slow = useSlowLoading(query.isLoading);
  if (query.isLoading) {
    return (
      <div role="status" aria-live="polite" aria-busy="true">
        <span className="sr-only">{t.loadState.label}</span>
        {showSkeleton ? (skeleton ?? <ListSkeleton />) : null}
        {slow ? (
          <div className="mt-4 text-center">
            <p className="text-sm text-muted-foreground">{t.loadState.slow}</p>
            <Button variant="outline" className="mt-2 gap-2" onClick={() => void query.refetch()}>
              <RotateCw className="h-4 w-4" /> {t.loadState.retry}
            </Button>
          </div>
        ) : null}
      </div>
    );
  }
  if (query.isError) return <ErrorPanel onRetry={() => void query.refetch()} />;
  if (isEmpty) return <>{empty ?? <EmptyState />}</>;
  return <>{children}</>;
}
