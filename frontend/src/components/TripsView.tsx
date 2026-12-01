"use client";

import { CircleCheck, LoaderCircle, Luggage } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { api, readErrors } from "@/lib/client";
import { formatDateRange, formatDuration, formatEuro, formatKg, plural } from "@/lib/format";
import type { Booking, BookingList } from "@/lib/types";
import { useAuth } from "./AuthProvider";
import { ModeIcon } from "./icons";
import { BlockSkeleton } from "./Skeletons";
import { StayArt } from "./StayArt";

// Average petrol car, per vehicle-km (same factor as the API's baseline).
const PETROL_CAR_KG_PER_KM = 0.19;

export function TripsView({ highlight }: { highlight?: string }) {
  const { user } = useAuth();
  const [data, setData] = useState<{ userId: number; list: BookingList } | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    const controller = new AbortController();
    api<BookingList>("bookings", { signal: controller.signal })
      .then((list) => setData({ userId: user.id, list }))
      .catch((error) => {
        if (!controller.signal.aborted) setLoadError(readErrors(error).general);
      });
    return () => controller.abort();
  }, [user]);

  if (user === null) {
    return (
      <div className="card mx-auto max-w-lg p-10 text-center">
        <Luggage className="mx-auto size-10 text-moss" aria-hidden />
        <h2 className="mt-4 text-2xl font-semibold">Sign in to see your trips</h2>
        <p className="mt-2 text-ink-soft">Your bookings, journeys and carbon savings live here.</p>
        <Link href="/login?next=/trips" className="btn-primary mt-6">
          Sign in
        </Link>
      </div>
    );
  }

  if (loadError) {
    return <p className="rounded-2xl bg-clay/10 p-4 text-clay-deep">{loadError}</p>;
  }

  const list = data && user && data.userId === user.id ? data.list : null;
  if (!list) {
    return (
      <div className="space-y-6" aria-busy>
        <BlockSkeleton className="h-28" />
        <BlockSkeleton className="h-48" />
      </div>
    );
  }

  const replaceBooking = (updated: Booking) =>
    setData((current) =>
      current
        ? {
            ...current,
            list: {
              ...current.list,
              results: current.list.results.map((b) => (b.reference === updated.reference ? updated : b)),
            },
          }
        : current,
    );

  const { summary } = list;
  const justBooked = highlight ? list.results.find((b) => b.reference === highlight) : undefined;

  return (
    <div className="space-y-10">
      {justBooked ? (
        <div role="status" className="flex items-start gap-3 rounded-3xl bg-forest p-5 text-cream">
          <CircleCheck className="mt-0.5 size-6 shrink-0 text-sun" aria-hidden />
          <div>
            <p className="font-semibold">You&apos;re going to {justBooked.stay.name}!</p>
            <p className="text-sm text-cream/80">
              Booking {justBooked.reference} is confirmed: your stay and your {justBooked.transport_label.toLowerCase()} journey
              from {justBooked.origin.name}. That trip avoids about {formatKg(justBooked.saved_co2e_kg)} CO₂e.
            </p>
          </div>
        </div>
      ) : null}

      <dl className="grid gap-4 sm:grid-cols-3">
        <SummaryStat label="confirmed trips" value={String(summary.trips)} />
        <SummaryStat label="CO₂e for all your trips, journeys included" value={formatKg(summary.co2e_kg)} />
        <SummaryStat
          label={`CO₂e avoided, like skipping ${Math.round(summary.co2e_saved_kg / PETROL_CAR_KG_PER_KM).toLocaleString("en-GB")} km of solo driving`}
          value={formatKg(summary.co2e_saved_kg)}
          highlight
        />
      </dl>

      {list.results.length === 0 ? (
        <div className="card p-10 text-center">
          <p className="text-ink-soft">No trips yet. Your next adventure might be closer than you think.</p>
          <Link href="/stays" className="btn-primary mt-5">
            Find a stay
          </Link>
        </div>
      ) : (
        <ul className="space-y-5">
          {list.results.map((booking) => (
            <BookingCard
              key={booking.reference}
              booking={booking}
              highlighted={booking.reference === highlight}
              onChange={replaceBooking}
            />
          ))}
        </ul>
      )}
    </div>
  );
}

function SummaryStat({ label, value, highlight = false }: { label: string; value: string; highlight?: boolean }) {
  return (
    <div className={`rounded-3xl px-5 py-4 ${highlight ? "bg-mint" : "bg-paper ring-1 ring-sand"}`}>
      <dt className="sr-only">{label}</dt>
      <dd>
        <span className="font-display text-3xl font-semibold text-forest">{value}</span>
        <span className="mt-1 block text-sm text-ink-soft">{label}</span>
      </dd>
    </div>
  );
}

function BookingCard({
  booking,
  highlighted,
  onChange,
}: {
  booking: Booking;
  highlighted: boolean;
  onChange: (b: Booking) => void;
}) {
  const [cancelling, setCancelling] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const cancelled = booking.status === "cancelled";

  async function cancel() {
    if (!window.confirm(`Cancel your trip to ${booking.stay.name}? The stay and journey will both be released.`)) return;
    setCancelling(true);
    setError(null);
    try {
      onChange(await api<Booking>(`bookings/${booking.reference}/cancel`, { method: "POST" }));
    } catch (err) {
      setError(readErrors(err).general ?? "We couldn't cancel this booking.");
    } finally {
      setCancelling(false);
    }
  }

  return (
    <li
      className={`card grid overflow-hidden sm:grid-cols-[14rem_1fr] ${highlighted ? "ring-2 ring-moss" : ""} ${cancelled ? "opacity-70" : ""}`}
    >
      <StayArt
        slug={booking.stay.slug}
        stayType={booking.stay.stay_type}
        landscape={booking.stay.landscape}
        label={`Illustration of ${booking.stay.name}`}
        className="h-40 w-full sm:h-full"
      />
      <div className="flex flex-col gap-4 p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs font-medium text-ink-soft">
              {booking.reference} · {booking.stay.area}, {booking.stay.region}
            </p>
            <h3 className="text-2xl font-semibold">
              <Link href={`/stays/${booking.stay.slug}?from=${booking.origin.slug}`} className="hover:text-forest">
                {booking.stay.name}
              </Link>
            </h3>
            <p className="text-sm text-ink-soft">
              {formatDateRange(booking.check_in, booking.check_out)} · {plural(booking.nights, "night")} ·{" "}
              {plural(booking.guests, "traveller")}
            </p>
          </div>
          <span
            className={`rounded-full px-3 py-1 text-xs font-semibold uppercase ${
              cancelled ? "bg-sand text-ink-soft" : "bg-mint text-forest"
            }`}
          >
            {booking.status}
          </span>
        </div>

        <p className="flex items-start gap-2 text-sm text-ink">
          <span className="grid size-8 shrink-0 place-items-center rounded-full bg-mint text-forest">
            <ModeIcon mode={booking.transport_mode} />
          </span>
          <span>
            <span className="font-semibold">From {booking.origin.name}</span>: {booking.journey_summary} ·{" "}
            {formatDuration(booking.journey_minutes)} each way
          </span>
        </p>

        <div className="mt-auto flex flex-wrap items-end justify-between gap-4 border-t border-sand pt-4 text-sm">
          <div className="flex flex-wrap gap-x-6 gap-y-1">
            <span>
              <span className="text-ink-soft">Total </span>
              <span className="font-semibold">{formatEuro(booking.total_price, { cents: true })}</span>
            </span>
            <span>
              <span className="text-ink-soft">Footprint </span>
              <span className="font-semibold">{formatKg(booking.total_co2e_kg)} CO₂e</span>
            </span>
            <span className="text-moss">
              <span className="font-semibold">{formatKg(booking.saved_co2e_kg)}</span> avoided
            </span>
          </div>
          {booking.can_cancel ? (
            <button type="button" onClick={cancel} disabled={cancelling} className="btn-ghost px-4 py-2 text-xs">
              {cancelling ? <LoaderCircle className="size-3.5 animate-spin" aria-hidden /> : null}
              Cancel trip
            </button>
          ) : null}
        </div>
        {error ? <p className="text-sm text-clay-deep">{error}</p> : null}
      </div>
    </li>
  );
}
