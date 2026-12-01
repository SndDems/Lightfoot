// Same rules as the website (frontend/src/lib/format.ts).

export function formatEuro(value: string | number): string {
  return `€${Math.round(Number(value)).toLocaleString("en-GB")}`;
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
