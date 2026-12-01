import { ArrowLeft, BedDouble, Quote, Users } from "lucide-react";
import type { Metadata } from "next";
import { cookies } from "next/headers";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { BookingWidget } from "@/components/BookingWidget";
import { EcoScore } from "@/components/EcoScore";
import { FeatureIcon } from "@/components/icons";
import { JourneyComparison } from "@/components/JourneyComparison";
import { OriginSelect } from "@/components/OriginSelect";
import { BlockSkeleton, LoadingNote } from "@/components/Skeletons";
import { StayArt } from "@/components/StayArt";
import { getCatalog, getStay, getStaySummary } from "@/lib/api";
import { MAX_GUESTS } from "@/lib/constants";
import { addDays, formatDuration, formatKg, nextWeekend, plural, todayInFrance } from "@/lib/format";
import { ORIGIN_COOKIE, first, resolveOrigin } from "@/lib/origin";
import { OPEN_GRAPH, jsonLdScript, stayJsonLd } from "@/lib/site";
import type { BookedRange } from "@/lib/types";

type Props = PageProps<"/stays/[slug]">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const stay = await getStaySummary(slug);
  if (!stay) notFound(); // renders the not-found page, marked noindex
  const url = `/stays/${stay.slug}`;
  // One canonical URL per stay, whatever the ?from= and ?guests= of the visit.
  return {
    title: stay.name,
    description: stay.tagline,
    alternates: { canonical: url },
    openGraph: { ...OPEN_GRAPH, title: stay.name, description: stay.tagline, url },
  };
}

export default function StayPage({ params, searchParams }: Props) {
  return (
    <div className="container-page py-8">
      <Suspense
        fallback={
          <div className="space-y-6">
            <LoadingNote>Loading stay…</LoadingNote>
            <BlockSkeleton className="h-6 w-40" />
            <BlockSkeleton className="aspect-[21/9] w-full" />
            <div className="grid gap-8 lg:grid-cols-[1fr_24rem]">
              <BlockSkeleton className="h-96" />
              <BlockSkeleton className="h-[32rem]" />
            </div>
          </div>
        }
      >
        <StayContent params={params} searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

/** The first Friday → Sunday from three days out that isn't already booked. */
function defaultDates(today: string, booked: BookedRange[]) {
  let { checkIn, checkOut } = nextWeekend(today);
  for (let week = 0; week < 12; week++) {
    const clash = booked.some((b) => b.check_in < checkOut && b.check_out > checkIn);
    if (!clash) break;
    checkIn = addDays(checkIn, 7);
    checkOut = addDays(checkOut, 7);
  }
  return { checkIn, checkOut };
}

async function StayContent({ params, searchParams }: Pick<Props, "params" | "searchParams">) {
  const [{ slug }, query, cookieStore] = await Promise.all([params, searchParams, cookies()]);
  const catalog = await getCatalog();
  const origin = resolveOrigin(catalog.origins, first(query.from), cookieStore.get(ORIGIN_COOKIE)?.value);
  const guests = Math.min(Math.max(Number(first(query.guests)) || 2, 1), MAX_GUESTS);
  const stay = await getStay(slug, { from: origin.slug, guests });

  const today = todayInFrance();
  const { checkIn, checkOut } = defaultDates(today, stay.booked);
  const recommended = stay.journeys.find((j) => j.mode === stay.recommended_mode);
  const paragraphs = stay.description.split(/\n{2,}/);

  return (
    <article>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdScript(stayJsonLd(stay)) }} />
      <Link
        href={`/stays?from=${origin.slug}&guests=${stay.guests}`}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-ink-soft hover:text-forest"
      >
        <ArrowLeft className="size-4" aria-hidden /> All stays from {origin.name}
      </Link>

      <header className="mt-4 mb-6 flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-3xl">
          <p className="eyebrow">
            {stay.stay_type_label} · {stay.area}, {stay.region}
          </p>
          <h1 className="mt-2 text-4xl font-semibold text-forest-deep sm:text-5xl">{stay.name}</h1>
          <p className="mt-3 text-lg text-ink-soft">{stay.tagline}</p>
        </div>
        <ul className="flex flex-wrap gap-2 text-sm text-ink">
          <li className="inline-flex items-center gap-1.5 rounded-full bg-paper px-3 py-1.5 ring-1 ring-sand">
            <Users className="size-4 text-moss" aria-hidden /> Sleeps {stay.max_guests}
          </li>
          <li className="inline-flex items-center gap-1.5 rounded-full bg-paper px-3 py-1.5 ring-1 ring-sand">
            <BedDouble className="size-4 text-moss" aria-hidden /> {plural(stay.bedrooms, "bedroom")}
          </li>
          <li>
            <EcoScore score={stay.eco_score} />
          </li>
        </ul>
      </header>

      <div className="overflow-hidden rounded-[2rem] shadow-card">
        <StayArt
          slug={stay.slug}
          stayType={stay.stay_type}
          landscape={stay.landscape}
          label={`Illustration of ${stay.name}`}
          className="aspect-[4/3] w-full sm:aspect-[21/9]"
        />
      </div>

      <div className="mt-10 grid gap-10 lg:grid-cols-[1fr_24rem] lg:items-start">
        <div className="min-w-0 space-y-12">
          <section aria-labelledby="about-title">
            <h2 id="about-title" className="text-2xl font-semibold text-ink">
              About the stay
            </h2>
            <div className="mt-4 space-y-4 text-ink-soft">
              {paragraphs.map((p) => (
                <p key={p.slice(0, 32)}>{p}</p>
              ))}
            </div>
            {stay.host_note ? (
              <figure className="mt-6 rounded-3xl bg-paper p-6 ring-1 ring-sand">
                <Quote className="size-6 text-clay" aria-hidden />
                <blockquote className="mt-2 font-display text-lg text-ink italic">{stay.host_note}</blockquote>
                <figcaption className="mt-3 text-sm font-semibold text-ink-soft">{stay.host_name}, your host</figcaption>
              </figure>
            ) : null}
          </section>

          <section aria-labelledby="sustainability-title">
            <div className="flex items-center gap-5">
              <EcoScore score={stay.eco_score} size="lg" />
              <div>
                <h2 id="sustainability-title" className="text-2xl font-semibold text-ink">
                  Why it made the cut
                </h2>
                <p className="text-sm text-ink-soft">
                  An eco score of {stay.eco_score}/100 from the features our curators checked. A night here is about{" "}
                  {formatKg(stay.carbon_per_night_kg)} CO₂e, against an estimated 20 kg for a conventional hotel room.
                </p>
              </div>
            </div>
            <ul className="mt-6 grid gap-3 sm:grid-cols-2">
              {stay.features.map((feature) => (
                <li key={feature.slug} className="flex gap-3 rounded-2xl bg-paper p-4 ring-1 ring-sand">
                  <span className="grid size-9 shrink-0 place-items-center rounded-full bg-mint text-forest">
                    <FeatureIcon category={feature.category} />
                  </span>
                  <span>
                    <span className="block text-sm font-semibold text-ink">{feature.name}</span>
                    <span className="block text-sm text-ink-soft">{feature.description}</span>
                  </span>
                </li>
              ))}
            </ul>
          </section>

          <section aria-labelledby="journey-title">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <h2 id="journey-title" className="text-2xl font-semibold text-ink">
                  Getting there
                </h2>
                <p className="mt-1 text-sm text-ink-soft">
                  Nearest station: {stay.station_name}, then {stay.last_mile_label.toLowerCase()}
                  {stay.last_mile_km > 0 ? ` (${stay.last_mile_km} km)` : ""}.
                </p>
              </div>
              <div className="w-full sm:w-56">
                <label htmlFor="journey-origin" className="field-label">
                  Leaving from
                </label>
                <OriginSelect id="journey-origin" origins={catalog.origins} value={origin.slug} />
              </div>
            </div>
            {recommended ? (
              <p className="mt-4 rounded-2xl bg-forest px-5 py-4 text-sm text-cream">
                From {origin.name}, the lowest-carbon way is the <strong>{recommended.label.toLowerCase()}</strong>:{" "}
                {formatDuration(recommended.duration_minutes)} door to door and {formatKg(recommended.co2e_kg_per_person)}{" "}
                CO₂e per person each way.
              </p>
            ) : null}
            <div className="mt-5">
              <JourneyComparison journeys={stay.journeys} recommended={stay.recommended_mode} guests={stay.guests} />
            </div>
          </section>
        </div>

        <aside className="lg:sticky lg:top-24" aria-label="Book this stay">
          <BookingWidget
            key={`${origin.slug}-${stay.guests}`}
            stay={{ slug: stay.slug, name: stay.name, pricePerNight: stay.price_per_night, maxGuests: stay.max_guests }}
            origin={{ slug: origin.slug, name: origin.name }}
            initialGuests={stay.guests}
            initialJourneys={stay.journeys}
            recommendedMode={stay.recommended_mode}
            defaultCheckIn={checkIn}
            defaultCheckOut={checkOut}
            today={today}
            booked={stay.booked}
          />
        </aside>
      </div>
    </article>
  );
}
