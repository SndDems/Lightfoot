"use client";

import { SlidersHorizontal, X } from "lucide-react";
import { useState, type ReactNode } from "react";

/** Collapsible on phones, always open from the `lg` breakpoint. */
export function FiltersPanel({ children, activeCount }: { children: ReactNode; activeCount: number }) {
  const [open, setOpen] = useState(false);
  return (
    <div>
      <button
        type="button"
        className="btn-ghost w-full lg:hidden"
        aria-expanded={open}
        aria-controls="search-filters"
        onClick={() => setOpen((v) => !v)}
      >
        {open ? <X className="size-4" aria-hidden /> : <SlidersHorizontal className="size-4" aria-hidden />}
        {open ? "Hide filters" : `Filters${activeCount ? ` (${activeCount})` : ""}`}
      </button>
      <div id="search-filters" className={`${open ? "mt-4 block" : "hidden"} card p-5 lg:sticky lg:top-24 lg:mt-0 lg:block`}>
        {children}
      </div>
    </div>
  );
}
