/** Shown while the server checks the session and role, so the screen never looks frozen. */
export default function DashboardLoading() {
  return (
    <div className="min-h-dvh bg-background" role="status" aria-busy="true" aria-live="polite">
      <div className="flex h-14 items-center gap-3 border-b border-border bg-card px-4">
        <div className="h-8 w-8 animate-pulse rounded-full bg-muted" />
        <div className="h-4 w-28 animate-pulse rounded bg-muted" />
      </div>
      <div className="space-y-4 p-4">
        <div className="h-8 w-2/3 animate-pulse rounded bg-muted" />
        <div className="grid grid-cols-2 gap-3">
          {[0, 1, 2, 3].map((n) => (
            <div key={n} className="h-28 animate-pulse rounded-2xl bg-muted" />
          ))}
        </div>
      </div>
      <span className="sr-only">Chargement…</span>
    </div>
  );
}
