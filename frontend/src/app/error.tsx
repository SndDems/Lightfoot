"use client";

import { CloudOff } from "lucide-react";
import { useEffect } from "react";

export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="container-page flex flex-col items-center py-24 text-center">
      <CloudOff className="size-12 text-clay" aria-hidden />
      <h1 className="mt-4 text-3xl font-semibold text-ink">We lost the trail for a moment</h1>
      <p className="mt-3 max-w-md text-ink-soft">
        Something went wrong while loading this page. If you&apos;re running Lightfoot locally, check that the Django
        API is running on port 8000.
      </p>
      <button type="button" onClick={() => retry()} className="btn-primary mt-6">
        Try again
      </button>
    </div>
  );
}
