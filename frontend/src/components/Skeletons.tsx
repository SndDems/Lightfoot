export function CardGridSkeleton({ count = 6 }: { count?: number }) {
  return (
    <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3" aria-hidden>
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="card overflow-hidden">
          <div className="aspect-[16/10] animate-pulse bg-sand" />
          <div className="space-y-3 p-5">
            <div className="h-3 w-1/3 animate-pulse rounded bg-sand" />
            <div className="h-5 w-2/3 animate-pulse rounded bg-sand" />
            <div className="h-3 w-full animate-pulse rounded bg-sand" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function BlockSkeleton({ className = "h-40" }: { className?: string }) {
  return <div className={`animate-pulse rounded-3xl bg-sand/70 ${className}`} aria-hidden />;
}

export function LoadingNote({ children }: { children: React.ReactNode }) {
  return (
    <p className="sr-only" role="status">
      {children}
    </p>
  );
}
