"use client";

import { Check, Leaf, LoaderCircle } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { api, readErrors } from "@/lib/client";
import { formatDateRange, formatDuration, formatEuro, formatKg, plural } from "@/lib/format";
import type { BookedRange, Booking, Journey, Quote, TransportMode } from "@/lib/types";
import { useAuth } from "./AuthProvider";
import { ModeIcon } from "./icons";

type Props = {
  stay: { slug: string; name: string; pricePerNight: string; maxGuests: number };
  origin: { slug: string; name: string };
  initialGuests: number;
  initialJourneys: Journey[];
  recommendedMode: TransportMode | null;
  defaultCheckIn: string;
  defaultCheckOut: string;
  today: string;
  booked: BookedRange[];
};

type QuoteResult = { key: string; quote: Quote | null; errors: ReturnType<typeof readErrors> | null };

export function BookingWidget(props: Props) {
  const { stay, origin, today, booked } = props;
  const router = useRouter();
  const { user } = useAuth();

  const [checkIn, setCheckIn] = useState(props.defaultCheckIn);
  const [checkOut, setCheckOut] = useState(props.defaultCheckOut);
  const [guests, setGuests] = useState(Math.min(props.initialGuests, stay.maxGuests));
  const [mode, setMode] = useState<TransportMode>(props.recommendedMode ?? props.initialJourneys[0]?.mode ?? "train");
  const [result, setResult] = useState<QuoteResult | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const requestKey = `${origin.slug}|${checkIn}|${checkOut}|${guests}|${mode}`;
  const pending = result?.key !== requestKey;
  const quote = pending ? null : result?.quote ?? null;
  const errors = pending ? null : result?.errors ?? null;
  const journeys = result?.quote?.journeys ?? props.initialJourneys;

  // Ask the API for a fresh quote whenever the trip changes (debounced).
  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const data = await api<Quote>("quote", {
          method: "POST",
          signal: controller.signal,
          body: { stay: stay.slug, origin: origin.slug, check_in: checkIn, check_out: checkOut, guests, transport_mode: mode },
        });
        setResult({ key: requestKey, quote: data, errors: null });
      } catch (error) {
        if (controller.signal.aborted) return;
        setResult({ key: requestKey, quote: null, errors: readErrors(error) });
      }
    }, 250);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [requestKey, stay.slug, origin.slug, checkIn, checkOut, guests, mode]);

  async function confirm() {
    if (!quote) return;
    if (!user) {
      const next = `${window.location.pathname}${window.location.search}`;
      router.push(`/login?next=${encodeURIComponent(next)}`);
      return;
    }
    setSubmitting(true);
    setSubmitError(null);
    try {
      const booking = await api<Booking>("bookings", {
        method: "POST",
        body: { stay: stay.slug, origin: origin.slug, check_in: checkIn, check_out: checkOut, guests, transport_mode: mode },
      });
      router.push(`/trips?booked=${booking.reference}`);
    } catch (error) {
      const { fields, general } = readErrors(error);
      setSubmitError(general ?? Object.values(fields)[0] ?? "We couldn't complete the booking.");
      setSubmitting(false);
    }
  }

  const fieldError = (name: string) => errors?.fields[name];

  return (
    <div className="card p-5 sm:p-6">
      <p className="flex items-baseline gap-1.5">
        <span className="font-display text-3xl font-semibold text-ink">{formatEuro(stay.pricePerNight)}</span>
        <span className="text-sm text-ink-soft">per night</span>
      </p>

      <div className="mt-5 grid grid-cols-2 gap-3">
        <div>
          <label htmlFor="check-in" className="field-label">
            Check-in
          </label>
          <input
            id="check-in"
            type="date"
            className="field px-2.5"
            min={today}
            value={checkIn}
            aria-invalid={Boolean(fieldError("check_in"))}
            onChange={(e) => setCheckIn(e.target.value)}
          />
        </div>
        <div>
          <label htmlFor="check-out" className="field-label">
            Check-out
          </label>
          <input
            id="check-out"
            type="date"
            className="field px-2.5"
            min={checkIn || today}
            value={checkOut}
            aria-invalid={Boolean(fieldError("check_out"))}
            onChange={(e) => setCheckOut(e.target.value)}
          />
        </div>
      </div>

      <div className="mt-3">
        <label htmlFor="guests" className="field-label">
          Travellers
        </label>
        <select id="guests" className="field" value={guests} onChange={(e) => setGuests(Number(e.target.value))}>
          {Array.from({ length: stay.maxGuests }, (_, i) => i + 1).map((n) => (
            <option key={n} value={n}>
              {plural(n, "traveller")}
            </option>
          ))}
        </select>
      </div>

      {booked.length > 0 ? (
        <p className="mt-3 text-xs text-ink-soft">
          Already booked: {booked.map((b) => formatDateRange(b.check_in, b.check_out)).join(" · ")}
        </p>
      ) : null}

      <fieldset className="mt-6">
        <legend className="field-label">Getting there from {origin.name}</legend>
        <div className="space-y-2">
          {journeys.map((journey) => (
            <label
              key={journey.mode}
              className={`flex cursor-pointer items-center gap-3 rounded-2xl border p-3 transition-colors ${
                mode === journey.mode ? "border-forest bg-mint/60" : "border-sand hover:border-moss"
              }`}
            >
              <input
                type="radio"
                name="transport"
                value={journey.mode}
                checked={mode === journey.mode}
                onChange={() => setMode(journey.mode)}
                className="sr-only"
              />
              <span className={`grid size-9 shrink-0 place-items-center rounded-full ${mode === journey.mode ? "bg-forest text-cream" : "bg-sand text-ink"}`}>
                <ModeIcon mode={journey.mode} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold text-ink">
                  {journey.label}
                  {journey.mode === props.recommendedMode ? <Leaf className="ml-1 inline size-3.5 text-moss" aria-label="recommended" /> : null}
                </span>
                <span className="block text-xs text-ink-soft">
                  {formatDuration(journey.duration_minutes)} · {formatKg(journey.co2e_kg_trip)} CO₂e return
                </span>
              </span>
              <span className="shrink-0 text-right text-sm font-semibold text-ink">
                {journey.ticketed ? formatEuro(journey.price_trip) : <span className="text-xs font-normal text-ink-soft">not booked</span>}
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <div className="mt-6 min-h-40" aria-live="polite">
        {pending ? (
          <p className="flex items-center gap-2 py-6 text-sm text-ink-soft">
            <LoaderCircle className="size-4 animate-spin" aria-hidden /> Updating your trip…
          </p>
        ) : errors ? (
          <div className="rounded-2xl bg-clay/10 p-4 text-sm text-clay-deep">
            {[errors.general, ...Object.values(errors.fields)].filter(Boolean).map((message) => (
              <p key={message}>{message}</p>
            ))}
          </div>
        ) : quote ? (
          <QuoteSummary quote={quote} stayPrice={stay.pricePerNight} />
        ) : null}
      </div>

      {submitError ? <p className="mt-3 rounded-xl bg-clay/10 p-3 text-sm text-clay-deep">{submitError}</p> : null}

      <button type="button" className="btn-accent mt-5 w-full py-3 text-base" disabled={!quote || submitting} onClick={confirm}>
        {submitting ? <LoaderCircle className="size-4 animate-spin" aria-hidden /> : <Check className="size-4" aria-hidden />}
        {user === null ? "Sign in to book" : "Book stay + journey"}
      </button>
      <p className="mt-2 text-center text-xs text-ink-soft">Payment is simulated in this demo. Nothing is charged.</p>
    </div>
  );
}

function QuoteSummary({ quote, stayPrice }: { quote: Quote; stayPrice: string }) {
  const { footprint } = quote;
  const widthOf = (kg: number) => `${Math.max(2, (kg / Math.max(footprint.baseline_kg, 1)) * 100)}%`;

  return (
    <div className="space-y-5">
      <dl className="space-y-2 text-sm">
        <div className="flex justify-between gap-4">
          <dt className="text-ink-soft">
            {formatEuro(stayPrice)} × {plural(quote.nights, "night")}
          </dt>
          <dd className="text-ink">{formatEuro(quote.stay_price, { cents: true })}</dd>
        </div>
        <div className="flex justify-between gap-4">
          <dt className="text-ink-soft">
            {quote.journey.ticketed ? `${quote.journey.label}, return for ${plural(quote.guests, "traveller")}` : "Own transport"}
          </dt>
          <dd className="text-ink">{formatEuro(quote.transport_price, { cents: true })}</dd>
        </div>
        <div className="flex justify-between gap-4 border-t border-sand pt-2 text-base font-semibold">
          <dt>Total</dt>
          <dd>{formatEuro(quote.total_price, { cents: true })}</dd>
        </div>
      </dl>

      <div className="rounded-2xl bg-mint/60 p-4">
        <p className="flex items-center gap-2 text-sm font-semibold text-forest">
          <Leaf className="size-4" aria-hidden />
          {footprint.saved_pct > 0
            ? `${footprint.saved_pct}% lower footprint than a typical trip`
            : "Your trip footprint"}
        </p>
        <div className="mt-3 space-y-2 text-xs">
          <div>
            <div className="mb-1 flex justify-between text-ink">
              <span>This trip (journey + {plural(quote.nights, "night")})</span>
              <span className="font-semibold">{formatKg(footprint.total_kg)} CO₂e</span>
            </div>
            <div className="h-2 rounded-full bg-paper">
              <div className="h-full rounded-full bg-forest" style={{ width: widthOf(footprint.total_kg) }} />
            </div>
          </div>
          <div>
            <div className="mb-1 flex justify-between text-ink-soft">
              <span>Driving + conventional hotel</span>
              <span className="font-semibold">{formatKg(footprint.baseline_kg)} CO₂e</span>
            </div>
            <div className="h-2 rounded-full bg-paper">
              <div className="h-full rounded-full bg-clay/70" style={{ width: widthOf(footprint.baseline_kg) }} />
            </div>
          </div>
        </div>
        <p className="mt-3 text-xs text-ink-soft">
          {formatDuration(quote.journey.duration_minutes)} each way · {quote.journey.summary}.
        </p>
      </div>
    </div>
  );
}
