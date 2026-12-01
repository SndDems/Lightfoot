import { formatDuration, formatEuro, formatKg, plural } from "@/lib/format";
import type { Journey, TransportMode } from "@/lib/types";
import { ModeIcon } from "./icons";

/** Every way to get there, with the footprint drawn to scale. */
export function JourneyComparison({
  journeys,
  recommended,
  guests,
}: {
  journeys: Journey[];
  recommended: TransportMode | null;
  guests: number;
}) {
  const worst = Math.max(...journeys.map((j) => j.co2e_kg_trip), 1);

  return (
    <ul className="space-y-3">
      {journeys.map((journey) => {
        const isRecommended = journey.mode === recommended;
        return (
          <li
            key={journey.mode}
            className={`rounded-2xl border p-4 ${isRecommended ? "border-moss bg-mint/50" : "border-sand bg-paper"}`}
          >
            <div className="flex flex-wrap items-start gap-3">
              <span
                className={`grid size-10 shrink-0 place-items-center rounded-full ${
                  journey.ticketed ? "bg-mint text-forest" : "bg-sand text-ink-soft"
                }`}
              >
                <ModeIcon mode={journey.mode} className="size-5" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="flex flex-wrap items-center gap-2 font-semibold text-ink">
                  {journey.label}
                  {isRecommended ? (
                    <span className="rounded-full bg-forest px-2 py-0.5 text-[11px] font-semibold tracking-wide text-cream uppercase">
                      Recommended
                    </span>
                  ) : null}
                  {!journey.ticketed ? (
                    <span className="rounded-full bg-sand px-2 py-0.5 text-[11px] font-semibold tracking-wide text-ink-soft uppercase">
                      For comparison
                    </span>
                  ) : null}
                </p>
                <p className="text-sm text-ink-soft">{journey.summary}</p>
              </div>
              <div className="text-right text-sm">
                <p className="font-semibold text-ink">{formatDuration(journey.duration_minutes)}</p>
                <p className="text-ink-soft">
                  {journey.ticketed ? `${formatEuro(journey.price_trip)} return` : "not booked"}
                </p>
              </div>
            </div>

            <div className="mt-3 flex items-center gap-3">
              <div className="h-2 flex-1 overflow-hidden rounded-full bg-sand/70" aria-hidden>
                <div
                  className={`h-full rounded-full ${journey.ticketed ? "bg-moss" : "bg-clay"}`}
                  style={{ width: `${Math.max(2, (journey.co2e_kg_trip / worst) * 100)}%` }}
                />
              </div>
              <p className="w-36 shrink-0 text-right text-xs text-ink-soft">
                <span className="font-semibold text-ink">{formatKg(journey.co2e_kg_trip)}</span> CO₂e return
              </p>
            </div>
          </li>
        );
      })}
      <li className="px-1 text-xs text-ink-soft">
        Return trip for {plural(guests, "traveller")}. Car emissions are shared by everyone in the car; train and
        coach emissions are per seat.
      </li>
    </ul>
  );
}
