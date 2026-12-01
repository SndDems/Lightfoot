import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { ModeIcon } from "@/components/icons";
import { BlockSkeleton } from "@/components/Skeletons";
import { getMethodology } from "@/lib/api";

export const metadata: Metadata = {
  title: "How we count carbon",
  description: "The emission factors and assumptions behind every footprint shown on Lightfoot.",
  alternates: { canonical: "/methodology" },
};

export default function MethodologyPage() {
  return (
    <div className="container-page max-w-4xl py-12">
      <p className="eyebrow">Methodology</p>
      <h1 className="mt-2 text-4xl font-semibold text-forest-deep sm:text-5xl">How we count carbon</h1>
      <div className="mt-6 space-y-4 text-lg text-ink-soft">
        <p>
          Every trip on Lightfoot has two parts: the return journey from your home city, and the nights you spend at
          the stay. We estimate both in kilograms of CO₂-equivalent (CO₂e) and compare them with a typical
          alternative: driving your own petrol car there and back, and sleeping in a conventional hotel.
        </p>
        <p>
          These are estimates for comparing options, not certified carbon accounting. We use rounded averages in line
          with public European datasets such as ADEME&apos;s Base Carbone and the European Environment Agency. Real
          emissions vary with the train line, the car, how full it is and the season.
        </p>
      </div>

      <Suspense fallback={<BlockSkeleton className="mt-10 h-96" />}>
        <Factors />
      </Suspense>

      <section className="mt-12 space-y-4 text-ink-soft">
        <h2 className="text-2xl font-semibold text-ink">How a journey is built</h2>
        <ol className="list-decimal space-y-2 pl-5">
          <li>
            We measure the straight-line distance from your city to the stay&apos;s nearest station (for rail and coach) or
            to the stay itself (for cars and bikes), then multiply it by a route factor because roads and railways
            don&apos;t run in straight lines.
          </li>
          <li>Rail and coach trips end with the stay&apos;s last mile: a walk, bikes lent by the host, a host pickup or a local bus.</li>
          <li>
            Train and coach emissions are counted per seat. Car emissions are counted per vehicle and shared by everyone
            in it, so a full car does better than a solo driver.
          </li>
          <li>
            Each stay&apos;s night-time footprint (energy, laundry, food waste) is assessed by our curators. We compare
            it with an estimate for a conventional hotel room.
          </li>
        </ol>
        <p>
          The <strong className="text-ink">recommended</strong> option is the lowest-carbon journey we can book that
          is still a reasonable trip. Long bike rides are shown but never recommended by default.
        </p>
      </section>
    </div>
  );
}

async function Factors() {
  await connection();
  const m = await getMethodology();
  return (
    <section className="mt-10 space-y-8">
      <div className="card overflow-x-auto">
        <table className="w-full min-w-[36rem] text-left text-sm">
          <caption className="px-5 pt-5 text-left font-display text-xl font-semibold text-ink">Main journey</caption>
          <thead className="text-xs tracking-wide text-ink-soft uppercase">
            <tr className="border-b border-sand">
              <th className="px-5 py-3 font-semibold">Mode</th>
              <th className="px-5 py-3 font-semibold">kg CO₂e per km</th>
              <th className="px-5 py-3 font-semibold">Basis</th>
              <th className="px-5 py-3 font-semibold">Average speed</th>
              <th className="px-5 py-3 font-semibold">Route factor</th>
            </tr>
          </thead>
          <tbody>
            {m.modes.map((mode) => (
              <tr key={mode.mode} className="border-b border-sand/70 last:border-0">
                <td className="px-5 py-3 font-semibold text-ink">
                  <span className="inline-flex items-center gap-2">
                    <ModeIcon mode={mode.mode} className="size-4 text-moss" />
                    {mode.label}
                  </span>
                </td>
                <td className="px-5 py-3 tabular-nums">{mode.kg_per_km.toFixed(3)}</td>
                <td className="px-5 py-3 text-ink-soft">{mode.basis}</td>
                <td className="px-5 py-3 text-ink-soft tabular-nums">
                  {mode.average_speed_kmh[0] === mode.average_speed_kmh[1]
                    ? `${mode.average_speed_kmh[0]} km/h`
                    : `${mode.average_speed_kmh[0]}–${mode.average_speed_kmh[1]} km/h`}
                </td>
                <td className="px-5 py-3 text-ink-soft tabular-nums">×{mode.route_factor}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <div className="card p-5">
          <h2 className="font-display text-xl font-semibold text-ink">Last mile</h2>
          <ul className="mt-3 space-y-2 text-sm">
            {m.last_mile.map((leg) => (
              <li key={leg.mode} className="flex items-center justify-between gap-4">
                <span className="inline-flex items-center gap-2 text-ink">
                  <ModeIcon mode={leg.mode} className="size-4 text-moss" />
                  {leg.label}
                </span>
                <span className="text-ink-soft tabular-nums">{leg.kg_per_km.toFixed(2)} kg/km</span>
              </li>
            ))}
          </ul>
        </div>
        <div className="card space-y-3 p-5 text-sm text-ink-soft">
          <h2 className="font-display text-xl font-semibold text-ink">The comparison</h2>
          <p>{m.baseline}</p>
          <p>
            A conventional hotel night is estimated at <strong className="text-ink">{m.conventional_night_kg} kg CO₂e</strong>.
            Cars seat up to {m.vehicle_seats}; bigger groups need more than one.
          </p>
        </div>
      </div>
    </section>
  );
}
