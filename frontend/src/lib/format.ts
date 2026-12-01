const euro0 = new Intl.NumberFormat("en-GB", { style: "currency", currency: "EUR", maximumFractionDigits: 0 });
const euro2 = new Intl.NumberFormat("en-GB", { style: "currency", currency: "EUR", minimumFractionDigits: 2 });
const dayMonth = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
const dayMonthYear = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

export function formatEuro(value: string | number, { cents = false } = {}): string {
  const amount = typeof value === "string" ? Number(value) : value;
  return (cents ? euro2 : euro0).format(amount);
}

export function formatDuration(minutes: number): string {
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest ? `${hours}h ${String(rest).padStart(2, "0")}` : `${hours}h`;
}

export function formatKg(kg: number): string {
  if (kg >= 1000) return `${(kg / 1000).toFixed(1)} t`;
  if (kg < 10) return `${kg.toFixed(1)} kg`;
  return `${Math.round(kg)} kg`;
}

function toDate(iso: string): Date {
  return new Date(`${iso}T00:00:00Z`);
}

export function formatDate(iso: string): string {
  return dayMonthYear.format(toDate(iso));
}

export function formatDateRange(checkIn: string, checkOut: string): string {
  const start = toDate(checkIn);
  const end = toDate(checkOut);
  const sameYear = start.getUTCFullYear() === end.getUTCFullYear();
  return `${(sameYear ? dayMonth : dayMonthYear).format(start)} – ${dayMonthYear.format(end)}`;
}

export function plural(count: number, one: string, many = `${one}s`): string {
  return `${count} ${count === 1 ? one : many}`;
}

/** Today's date (YYYY-MM-DD) in France, where the stays are. */
export function todayInFrance(now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris" }).format(now);
}

export function addDays(iso: string, days: number): string {
  const date = toDate(iso);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

/** The next Friday → Sunday weekend at least `minDaysAhead` days away. */
export function nextWeekend(today: string, minDaysAhead = 3): { checkIn: string; checkOut: string } {
  let start = addDays(today, minDaysAhead);
  while (toDate(start).getUTCDay() !== 5) start = addDays(start, 1);
  return { checkIn: start, checkOut: addDays(start, 2) };
}
