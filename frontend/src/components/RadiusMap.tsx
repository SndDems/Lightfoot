import { formatDuration } from "@/lib/format";
import type { Origin, StayCardData } from "@/lib/types";

const SIZE = 360;
const CENTER = SIZE / 2;
const RADIUS = 150;

function band(minutes: number | undefined) {
  if (minutes === undefined) return { fill: "var(--color-ink-soft)", label: "" };
  if (minutes <= 150) return { fill: "var(--color-forest)", label: "Under 2½h" };
  if (minutes <= 270) return { fill: "var(--color-moss)", label: "2½–4½h" };
  return { fill: "var(--color-clay)", label: "Over 4½h" };
}

/** Stays plotted around home, at their real bearing and distance. */
export function RadiusMap({ origin, stays, query }: { origin: Origin; stays: StayCardData[]; query: string }) {
  const kmPerLng = 111.32 * Math.cos((origin.latitude * Math.PI) / 180);
  const points = stays.map((stay) => {
    const dx = (stay.longitude - origin.longitude) * kmPerLng;
    const dy = (stay.latitude - origin.latitude) * 110.57;
    return { stay, dx, dy, km: Math.hypot(dx, dy) };
  });
  const farthest = Math.max(200, ...points.map((p) => p.km));
  const ringStep = farthest > 600 ? 200 : 100;
  const maxKm = Math.ceil(farthest / ringStep) * ringStep;
  const rings = Array.from({ length: maxKm / ringStep }, (_, i) => (i + 1) * ringStep);
  const scale = RADIUS / maxKm;

  return (
    <figure className="card p-4 sm:p-5">
      <svg viewBox={`0 0 ${SIZE} ${SIZE}`} className="mx-auto w-full max-w-[22rem]" role="img" aria-labelledby="radius-map-title">
        <title id="radius-map-title">{`Map of stays by distance from ${origin.name}`}</title>
        <circle cx={CENTER} cy={CENTER} r={RADIUS + 12} fill="var(--color-mint)" opacity={0.45} />
        {rings.map((km) => (
          <g key={km}>
            <circle
              cx={CENTER}
              cy={CENTER}
              r={km * scale}
              fill="none"
              stroke="var(--color-moss)"
              strokeOpacity={0.45}
              strokeDasharray="3 5"
            />
            <text
              x={CENTER + 4}
              y={CENTER - km * scale - 4}
              className="fill-ink-soft text-[10px]"
            >
              {km} km
            </text>
          </g>
        ))}
        <text x={CENTER} y={14} textAnchor="middle" className="fill-ink-soft text-[10px] font-semibold">
          N
        </text>

        {points.map(({ stay, dx, dy }) => {
          const x = Math.round(CENTER + dx * scale);
          const y = Math.round(CENTER - dy * scale);
          const { fill } = band(stay.journey?.duration_minutes);
          const anchor = x > CENTER + 60 ? "end" : x < CENTER - 60 ? "start" : "middle";
          return (
            <a key={stay.slug} href={`/stays/${stay.slug}${query ? `?${query}` : ""}`} className="group">
              <title>
                {`${stay.name}${stay.journey ? ` · ${formatDuration(stay.journey.duration_minutes)} by ${stay.journey.label.toLowerCase()}` : ""}`}
              </title>
              <circle cx={x} cy={y} r={12} fill="transparent" />
              <circle cx={x} cy={y} r={6} fill={fill} stroke="var(--color-paper)" strokeWidth={2} className="transition-all group-hover:[r:8]" />
              <text
                x={x}
                y={y - 11}
                textAnchor={anchor}
                className="pointer-events-none fill-ink text-[11px] font-semibold opacity-0 transition-opacity group-hover:opacity-100 group-focus:opacity-100"
              >
                {stay.name}
              </text>
            </a>
          );
        })}

        <circle cx={CENTER} cy={CENTER} r={8} fill="var(--color-clay)" stroke="var(--color-paper)" strokeWidth={3} />
        <text x={CENTER} y={CENTER + 22} textAnchor="middle" className="fill-ink text-[12px] font-semibold">
          {origin.name}
        </text>
      </svg>
      <figcaption className="mt-3 flex flex-wrap justify-center gap-x-4 gap-y-1 text-xs text-ink-soft">
        <span className="w-full text-center">Door-to-door time by the recommended low-carbon option:</span>
        {[120, 200, 300].map((m) => {
          const { fill, label } = band(m);
          return (
            <span key={label} className="inline-flex items-center gap-1.5">
              <span className="size-2.5 rounded-full" style={{ background: fill }} />
              {label}
            </span>
          );
        })}
      </figcaption>
    </figure>
  );
}
