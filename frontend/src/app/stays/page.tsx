import { Compass } from "lucide-react";
import type { Metadata } from "next";
import { cookies } from "next/headers";
import Link from "next/link";
import { Suspense } from "react";
import { FiltersPanel } from "@/components/FiltersPanel";
import { RadiusMap } from "@/components/RadiusMap";
import { SearchFilters, type FilterValues } from "@/components/SearchFilters";
import { BlockSkeleton, CardGridSkeleton, LoadingNote } from "@/components/Skeletons";
import { StayCard } from "@/components/StayCard";
import { SEARCH_PAGE_SIZE, getCatalog, getStays } from "@/lib/api";
import { MAX_GUESTS, SORTS } from "@/lib/constants";
import { formatDuration, formatKg, plural, todayInFrance } from "@/lib/format";
import { ORIGIN_COOKIE, all, first, resolveOrigin } from "@/lib/origin";

export const metadata: Metadata = {
  title: "Stays near you",
  description: "Sustainable stays you can reach without flying, sorted by how easy they are to get to from home.",
  alternates: { canonical: "/stays" },
};

export default function StaysPage(props: PageProps<"/stays">) {
  return (
    <div className="container-page py-10">
      <Suspense
        fallback={
          <div className="grid gap-8 lg:grid-cols-[18rem_1fr]">
            <LoadingNote>Finding stays near you…</LoadingNote>
            <BlockSkeleton className="hidden h-[36rem] lg:block" />
            <div className="space-y-6">
              <BlockSkeleton className="h-24" />
              <CardGridSkeleton count={4} />
            </div>
          </div>
        }
      >
        <StaysResults searchParams={props.searchParams} />
      </Suspense>
    </div>
  );
}

async function StaysResults({ searchParams }: { searchParams: PageProps<"/stays">["searchParams"] }) {
  const [params, cookieStore] = await Promise.all([searchParams, cookies()]);
  const catalog = await getCatalog();
  const origin = resolveOrigin(catalog.origins, first(params.from), cookieStore.get(ORIGIN_COOKIE)?.value);
  const guests = Math.min(Math.max(Number(first(params.guests)) || 2, 1), MAX_GUESTS);
  const sort = SORTS.some((s) => s.value === first(params.sort)) ? first(params.sort)! : "time";

  const values: FilterValues = {
    from: origin.slug,
    guests,
    max_minutes: first(params.max_minutes) ?? "",
    check_in: first(params.check_in) ?? "",
    check_out: first(params.check_out) ?? "",
    type: all(params.type),
    landscape: all(params.landscape),
    features: all(params.features),
    sort,
  };

  const data = await getStays({
    from: origin.slug,
    guests,
    sort,
    max_minutes: values.max_minutes,
    check_in: values.check_in,
    check_out: values.check_out,
    type: values.type,
    landscape: values.landscape,
    features: values.features,
  });

  const stayQuery = new URLSearchParams({ from: origin.slug, guests: String(guests) }).toString();
  const activeFilters =
    values.type.length + values.landscape.length + values.features.length + (values.max_minutes ? 1 : 0) + (values.check_in ? 1 : 0);
  const sortHref = (value: string) => {
    const next = new URLSearchParams();
    for (const [key, value] of Object.entries(params)) {
      for (const v of Array.isArray(value) ? value : value ? [value] : []) next.append(key, v);
    }
    next.set("from", origin.slug);
    next.set("sort", value);
    return `/stays?${next}`;
  };

  const lowestCarbon = data.results.reduce<(typeof data.results)[number] | null>(
    (best, s) => (s.journey && (!best?.journey || s.journey.co2e_kg_per_person < best.journey.co2e_kg_per_person) ? s : best),
    null,
  );

  return (
    <div className="grid gap-8 lg:grid-cols-[18rem_1fr]">
      <aside>
        <FiltersPanel activeCount={activeFilters}>
          <SearchFilters catalog={catalog} values={values} today={todayInFrance()} />
        </FiltersPanel>
      </aside>

      <section aria-labelledby="results-title" className="min-w-0">
        <div className="grid gap-6 xl:grid-cols-[1fr_20rem] xl:items-center">
          <div>
            <p className="eyebrow">Leaving from {origin.name}</p>
            <h1 id="results-title" className="mt-2 text-4xl font-semibold text-ink">
              {data.count === 0 ? "No stays match, yet" : `${plural(data.count, "stay")} within reach`}
            </h1>
            <p className="mt-3 max-w-xl text-ink-soft">
              Each stay shows the lowest-carbon way to get there from {origin.name} for {plural(guests, "traveller")}.
              {lowestCarbon?.journey
                ? ` The gentlest on the planet is ${lowestCarbon.name}: ${formatKg(lowestCarbon.journey.co2e_kg_per_person)} CO₂e each way, ${formatDuration(lowestCarbon.journey.duration_minutes)} by ${lowestCarbon.journey.label.toLowerCase()}.`
                : ""}
            </p>
            <nav className="mt-5 flex flex-wrap gap-2" aria-label="Sort results">
              {SORTS.map((s) => (
                <Link
                  key={s.value}
                  href={sortHref(s.value)}
                  replace
                  scroll={false}
                  aria-current={s.value === sort ? "true" : undefined}
                  className={`rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors ${
                    s.value === sort ? "bg-forest text-cream" : "bg-paper text-ink-soft ring-1 ring-sand-deep hover:text-forest"
                  }`}
                >
                  {s.label}
                </Link>
              ))}
            </nav>
          </div>
          {data.results.length > 0 ? <RadiusMap origin={origin} stays={data.results} query={stayQuery} /> : null}
        </div>

        {data.results.length === 0 ? (
          <div className="card mt-8 flex flex-col items-center gap-3 px-6 py-14 text-center">
            <Compass className="size-10 text-moss" aria-hidden />
            <p className="max-w-md text-ink-soft">
              Try a longer travel time, fewer must-haves or different dates. Our curators add new stays every month.
            </p>
            <Link href={`/stays?from=${origin.slug}`} className="btn-primary mt-2">
              Clear filters
            </Link>
          </div>
        ) : (
          <>
            <div className="mt-10 grid gap-6 sm:grid-cols-2 2xl:grid-cols-3">
              {data.results.map((stay) => (
                <StayCard key={stay.slug} stay={stay} query={stayQuery} />
              ))}
            </div>
            {data.count > data.results.length ? (
              <p className="mt-8 text-center text-sm text-ink-soft">
                Showing the first {SEARCH_PAGE_SIZE} of {data.count} stays. Add a filter to narrow them down.
              </p>
            ) : null}
          </>
        )}
      </section>
    </div>
  );
}
