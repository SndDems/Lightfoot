import { ArrowRight, MapPin, Search, Sprout, TrainFront } from "lucide-react";
import { cookies } from "next/headers";
import Form from "next/form";
import Link from "next/link";
import { Suspense } from "react";
import { OriginSelect } from "@/components/OriginSelect";
import { BlockSkeleton, CardGridSkeleton, LoadingNote } from "@/components/Skeletons";
import { StayArt } from "@/components/StayArt";
import { StayCard } from "@/components/StayCard";
import { getCatalog, getImpact, getStays } from "@/lib/api";
import { TRAVEL_TIMES } from "@/lib/constants";
import { formatDuration, formatKg } from "@/lib/format";
import { ORIGIN_COOKIE, resolveOrigin } from "@/lib/origin";

export default function HomePage() {
  return (
    <>
      <section className="relative overflow-hidden">
        <div className="container-page grid items-center gap-12 pt-12 pb-16 lg:grid-cols-[1.05fr_1fr] lg:pt-20">
          <div>
            <p className="eyebrow">Slow travel, close to home</p>
            <h1 className="mt-4 text-5xl leading-[1.04] font-semibold text-forest-deep sm:text-6xl">
              Somewhere wonderful.
              <span className="block text-clay italic">Not somewhere far.</span>
            </h1>
            <p className="mt-6 max-w-xl text-lg text-ink-soft">
              Lightfoot curates authentic, sustainable stays a short train ride from home, and books the journey with
              them, from your front door to theirs.
            </p>
            <Suspense fallback={<BlockSkeleton className="mt-8 h-44 sm:h-24" />}>
              <HeroSearch />
            </Suspense>
          </div>
          <Postcards />
        </div>
      </section>

      <section className="border-y border-sand bg-paper">
        <div className="container-page grid gap-8 py-14 md:grid-cols-3">
          {[
            {
              icon: MapPin,
              title: "Start from home",
              text: "Tell us where you live. We only show places you can reach by rail, coach, bike or shared electric car.",
            },
            {
              icon: Sprout,
              title: "Curated, not scraped",
              text: "Every stay is reviewed by a curator and scored on energy, water, food, building, nature and community.",
            },
            {
              icon: TrainFront,
              title: "Journey included",
              text: "Tickets and the last mile to the door (lent bikes, host pickups, local buses) are booked with your stay.",
            },
          ].map(({ icon: Icon, title, text }, i) => (
            <div key={title} className="flex gap-4">
              <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-mint text-forest">
                <Icon className="size-6" aria-hidden />
              </span>
              <div>
                <p className="text-xs font-semibold text-clay">Step {i + 1}</p>
                <h2 className="text-xl font-semibold text-ink">{title}</h2>
                <p className="mt-1 text-sm text-ink-soft">{text}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="container-page py-16">
        <Suspense
          fallback={
            <>
              <LoadingNote>Loading stays near you…</LoadingNote>
              <BlockSkeleton className="mb-8 h-20" />
              <CardGridSkeleton />
            </>
          }
        >
          <NearbyStays />
        </Suspense>
      </section>

      <section className="container-page">
        <div className="relative overflow-hidden rounded-[2rem] bg-forest-deep px-6 py-12 text-cream sm:px-12">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold tracking-[0.14em] text-sun uppercase">Radical transparency</p>
            <h2 className="mt-3 text-3xl font-semibold sm:text-4xl">We show the footprint of every option, even the ones we don&apos;t sell.</h2>
            <p className="mt-4 text-cream/80">
              Each stay lists the train, coach, electric car-share and bike options next to driving yourself, with
              the CO₂e of each. Our emission factors and assumptions are published, so you can check our maths.
            </p>
            <Link href="/methodology" className="mt-6 inline-flex items-center gap-2 rounded-full bg-cream px-5 py-2.5 text-sm font-semibold text-forest-deep hover:bg-sun">
              How we count carbon <ArrowRight className="size-4" aria-hidden />
            </Link>
          </div>
          <TrainFront className="absolute -right-6 -bottom-10 size-64 text-cream/5" aria-hidden />
        </div>
      </section>
    </>
  );
}

function Postcards() {
  const cards = [
    { slug: "hero-forest", type: "treehouse", landscape: "forest", caption: "Treehouses in old oaks", rotate: "-rotate-3", position: "left-0 top-[24%]" },
    { slug: "hero-coast-2", type: "cabin", landscape: "coast", caption: "Cabins above the tide", rotate: "rotate-2", position: "right-0 top-0" },
    { slug: "hero-mountain-3", type: "chalet", landscape: "mountains", caption: "Chalets a train ride away", rotate: "-rotate-1", position: "right-[6%] bottom-0" },
  ] as const;
  return (
    <div className="relative mx-auto hidden h-[33rem] w-full max-w-lg sm:block" aria-hidden>
      {cards.map((card) => (
        <figure key={card.slug} className={`absolute w-[56%] ${card.position} ${card.rotate} rounded-2xl bg-paper p-2.5 pb-3 shadow-card`}>
          <StayArt slug={card.slug} stayType={card.type} landscape={card.landscape} label="" className="aspect-[4/3] w-full rounded-xl" />
          <figcaption className="mt-2 px-1 font-display text-sm text-ink-soft italic">{card.caption}</figcaption>
        </figure>
      ))}
    </div>
  );
}

async function HeroSearch() {
  const remembered = (await cookies()).get(ORIGIN_COOKIE)?.value;
  const catalog = await getCatalog();
  const origin = resolveOrigin(catalog.origins, remembered);

  return (
    <Form action="/stays" className="card mt-8 grid gap-3 p-3 sm:grid-cols-[1.3fr_1fr_auto] sm:items-end sm:p-4">
      <div>
        <label htmlFor="hero-from" className="field-label">
          Leaving from
        </label>
        <OriginSelect id="hero-from" origins={catalog.origins} value={origin.slug} mode="field" />
      </div>
      <div>
        <label htmlFor="hero-time" className="field-label">
          Travel time
        </label>
        <select id="hero-time" name="max_minutes" defaultValue="240" className="field">
          {TRAVEL_TIMES.map((t) => (
            <option key={t.value} value={t.value}>
              {t.label}
            </option>
          ))}
        </select>
      </div>
      <button type="submit" className="btn-accent h-[42px]">
        <Search className="size-4" aria-hidden />
        Find stays
      </button>
    </Form>
  );
}

async function NearbyStays() {
  const remembered = (await cookies()).get(ORIGIN_COOKIE)?.value;
  const catalog = await getCatalog();
  const origin = resolveOrigin(catalog.origins, remembered);
  const [stays, impact] = await Promise.all([getStays({ from: origin.slug, sort: "time" }), getImpact()]);

  const closest = stays.results[0];
  const withinFour = stays.results.filter((s) => (s.journey?.duration_minutes ?? Infinity) <= 240).length;
  const query = new URLSearchParams({ from: origin.slug }).toString();

  return (
    <>
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow">Closest escapes from {origin.name}</p>
          <h2 className="mt-2 text-3xl font-semibold text-ink sm:text-4xl">Pack light, leave the car at home</h2>
        </div>
        <Link href={`/stays?${query}`} className="btn-ghost">
          See all {stays.count} stays <ArrowRight className="size-4" aria-hidden />
        </Link>
      </div>

      <dl className="mb-10 grid gap-4 sm:grid-cols-3">
        <Stat label="stays within 4 hours by low-carbon transport" value={String(withinFour)} />
        {closest?.journey ? (
          <Stat label={`to ${closest.name}, the closest`} value={formatDuration(closest.journey.duration_minutes)} />
        ) : null}
        {impact.trips > 0 ? (
          <Stat label={`CO₂e avoided by ${impact.trips} Lightfoot trips so far`} value={formatKg(impact.co2e_saved_kg)} />
        ) : (
          <Stat label="sustainability criteria checked for every stay" value={String(catalog.features.length)} />
        )}
      </dl>

      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {stays.results.slice(0, 6).map((stay) => (
          <StayCard key={stay.slug} stay={stay} query={query} />
        ))}
      </div>
    </>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-sand bg-paper px-5 py-4">
      <dt className="sr-only">{label}</dt>
      <dd>
        <span className="font-display text-3xl font-semibold text-forest">{value}</span>
        <span className="mt-1 block text-sm text-ink-soft">{label}</span>
      </dd>
    </div>
  );
}
