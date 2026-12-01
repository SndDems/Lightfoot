import Link from "next/link";
import { formatDuration, formatEuro, formatKg } from "@/lib/format";
import type { StayCardData } from "@/lib/types";
import { EcoScore } from "./EcoScore";
import { ModeIcon } from "./icons";
import { StayArt } from "./StayArt";

export function StayCard({ stay, query }: { stay: StayCardData; query: string }) {
  const { journey } = stay;
  return (
    <Link
      href={`/stays/${stay.slug}${query ? `?${query}` : ""}`}
      className="group card flex flex-col overflow-hidden transition-transform duration-300 hover:-translate-y-1"
    >
      <div className="relative aspect-[16/10] overflow-hidden">
        <StayArt
          slug={stay.slug}
          stayType={stay.stay_type}
          landscape={stay.landscape}
          label={`Illustration of ${stay.name}`}
          className="size-full transition-transform duration-500 group-hover:scale-105"
        />
        <div className="absolute inset-x-3 top-3 flex items-center justify-between">
          <span className="rounded-full bg-paper/90 px-2.5 py-1 text-xs font-semibold text-ink backdrop-blur">
            {stay.stay_type_label}
          </span>
          <EcoScore score={stay.eco_score} />
        </div>
      </div>

      <div className="flex flex-1 flex-col gap-2 p-5">
        <p className="text-xs font-medium text-ink-soft">
          {stay.area} · {stay.region}
        </p>
        <h3 className="text-xl leading-tight font-semibold text-ink group-hover:text-forest">{stay.name}</h3>
        <p className="line-clamp-2 text-sm text-ink-soft">{stay.tagline}</p>

        <div className="mt-auto flex items-end justify-between gap-3 border-t border-sand pt-4">
          {journey ? (
            <div className="flex items-center gap-2 text-sm">
              <span className="grid size-8 place-items-center rounded-full bg-mint text-forest">
                <ModeIcon mode={journey.mode} />
              </span>
              <span>
                <span className="block font-semibold text-ink">
                  {formatDuration(journey.duration_minutes)} by {journey.label.toLowerCase()}
                </span>
                <span className="block text-xs text-ink-soft">
                  {formatKg(journey.co2e_kg_per_person)} CO₂e each way
                </span>
              </span>
            </div>
          ) : (
            <span className="text-sm text-ink-soft">Sleeps {stay.max_guests}</span>
          )}
          <p className="shrink-0 text-right">
            <span className="font-display text-lg font-semibold text-ink">{formatEuro(stay.price_per_night)}</span>
            <span className="block text-xs text-ink-soft">per night</span>
          </p>
        </div>
      </div>
    </Link>
  );
}
