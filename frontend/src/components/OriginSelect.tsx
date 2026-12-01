"use client";

import { MapPin } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { useTransition } from "react";
import { ORIGIN_COOKIE } from "@/lib/origin";
import type { Origin } from "@/lib/types";

function rememberOrigin(slug: string) {
  document.cookie = `${ORIGIN_COOKIE}=${encodeURIComponent(slug)}; path=/; max-age=${60 * 60 * 24 * 365}; samesite=lax`;
}

/**
 * Picks the traveller's home city and remembers it in a cookie.
 * - `navigate`: also reloads the current page for the new city.
 * - `field`: just a form field named "from" (e.g. inside a search form).
 */
export function OriginSelect({
  origins,
  value,
  mode = "navigate",
  id = "origin",
  className = "",
}: {
  origins: Origin[];
  value: string;
  mode?: "navigate" | "field";
  id?: string;
  className?: string;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [pending, startTransition] = useTransition();

  return (
    <div className={`relative ${className}`}>
      <MapPin className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-clay" aria-hidden />
      <select
        key={value}
        id={id}
        name="from"
        defaultValue={value}
        aria-busy={pending}
        className={`field appearance-none pl-9 ${pending ? "opacity-70" : ""}`}
        onChange={(event) => {
          const slug = event.target.value;
          rememberOrigin(slug);
          if (mode !== "navigate") return;
          const params = new URLSearchParams(window.location.search);
          params.set("from", slug);
          startTransition(() => router.replace(`${pathname}?${params}`, { scroll: false }));
        }}
      >
        {origins.map((origin) => (
          <option key={origin.slug} value={origin.slug}>
            {origin.name}
            {origin.country !== "France" ? ` (${origin.country})` : ""}
          </option>
        ))}
      </select>
    </div>
  );
}
