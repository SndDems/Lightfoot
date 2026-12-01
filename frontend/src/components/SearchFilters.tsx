"use client";

import { SlidersHorizontal } from "lucide-react";
import Form from "next/form";
import { MAX_GUESTS, TRAVEL_TIMES } from "@/lib/constants";
import type { Catalog } from "@/lib/types";
import { FeatureIcon } from "./icons";
import { OriginSelect } from "./OriginSelect";

export type FilterValues = {
  from: string;
  guests: number;
  max_minutes: string;
  check_in: string;
  check_out: string;
  type: string[];
  landscape: string[];
  features: string[];
  sort: string;
};

/** GET form: every change re-runs the search through client-side navigation. */
export function SearchFilters({ catalog, values, today }: { catalog: Catalog; values: FilterValues; today: string }) {
  return (
    <Form
      action="/stays"
      replace
      scroll={false}
      className="space-y-6"
      onChange={(event) => event.currentTarget.requestSubmit()}
    >
      <input type="hidden" name="sort" value={values.sort} />
      <div className="flex items-center gap-2 text-sm font-semibold text-ink">
        <SlidersHorizontal className="size-4 text-clay" aria-hidden />
        Refine your search
      </div>

      <div>
        <label htmlFor="filter-from" className="field-label">
          Leaving from
        </label>
        <OriginSelect id="filter-from" origins={catalog.origins} value={values.from} mode="field" />
      </div>

      <div>
        <label htmlFor="filter-time" className="field-label">
          Travel time
        </label>
        <select id="filter-time" name="max_minutes" defaultValue={values.max_minutes} className="field">
          {TRAVEL_TIMES.map((t) => (
            <option key={t.value} value={t.value}>
              {t.label}
            </option>
          ))}
        </select>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label htmlFor="filter-in" className="field-label">
            Check-in
          </label>
          <input id="filter-in" type="date" name="check_in" min={today} defaultValue={values.check_in} className="field px-2.5" />
        </div>
        <div>
          <label htmlFor="filter-out" className="field-label">
            Check-out
          </label>
          <input id="filter-out" type="date" name="check_out" min={today} defaultValue={values.check_out} className="field px-2.5" />
        </div>
      </div>

      <div>
        <label htmlFor="filter-guests" className="field-label">
          Guests
        </label>
        <select id="filter-guests" name="guests" defaultValue={String(values.guests)} className="field">
          {Array.from({ length: MAX_GUESTS }, (_, i) => i + 1).map((n) => (
            <option key={n} value={n}>
              {n} {n === 1 ? "guest" : "guests"}
            </option>
          ))}
        </select>
      </div>

      <fieldset>
        <legend className="field-label">Setting</legend>
        <div className="flex flex-wrap gap-2">
          {catalog.landscapes.map((l) => (
            <label key={l.value} className="cursor-pointer">
              <input type="checkbox" name="landscape" value={l.value} defaultChecked={values.landscape.includes(l.value)} className="peer sr-only" />
              <span className="inline-block rounded-full border border-sand-deep bg-paper px-3 py-1.5 text-xs font-medium text-ink-soft transition-colors peer-checked:border-forest peer-checked:bg-forest peer-checked:text-cream peer-focus-visible:outline-2 peer-focus-visible:outline-clay hover:border-forest">
                {l.label}
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend className="field-label">Type of stay</legend>
        <div className="flex flex-wrap gap-2">
          {catalog.stay_types.map((t) => (
            <label key={t.value} className="cursor-pointer">
              <input type="checkbox" name="type" value={t.value} defaultChecked={values.type.includes(t.value)} className="peer sr-only" />
              <span className="inline-block rounded-full border border-sand-deep bg-paper px-3 py-1.5 text-xs font-medium text-ink-soft transition-colors peer-checked:border-forest peer-checked:bg-forest peer-checked:text-cream peer-focus-visible:outline-2 peer-focus-visible:outline-clay hover:border-forest">
                {t.label}
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend className="field-label">Must have</legend>
        <div className="space-y-1.5">
          {catalog.features.map((f) => (
            <label key={f.slug} className="flex cursor-pointer items-center gap-2.5 rounded-lg px-1 py-1 text-sm text-ink hover:bg-sand/50">
              <input type="checkbox" name="features" value={f.slug} defaultChecked={values.features.includes(f.slug)} className="size-4 accent-forest" />
              <FeatureIcon category={f.category} className="size-4 text-moss" />
              {f.name}
            </label>
          ))}
        </div>
      </fieldset>

      <noscript>
        <button type="submit" className="btn-primary w-full">
          Update results
        </button>
      </noscript>
    </Form>
  );
}
