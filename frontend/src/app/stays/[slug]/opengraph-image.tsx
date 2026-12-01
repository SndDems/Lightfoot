import { ImageResponse } from "next/og";
import { SHARE_IMAGE_SIZE, ShareCard } from "@/components/og/ShareCard";
import { getStaySummary } from "@/lib/api";
import { formatEuro } from "@/lib/format";

export const alt = "A sustainable stay on Lightfoot";
export const size = SHARE_IMAGE_SIZE;
export const contentType = "image/png";

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const stay = await getStaySummary((await params).slug);
  if (!stay) {
    return new ImageResponse(<ShareCard eyebrow="Lightfoot" title="Stay not found" text="" />, size);
  }
  return new ImageResponse(
    (
      <ShareCard
        eyebrow={`${stay.stay_type_label} · ${stay.area}, ${stay.region}`}
        title={stay.name}
        text={stay.tagline}
        badges={[`Eco score ${stay.eco_score}/100`, `From ${formatEuro(stay.price_per_night)} a night`]}
      />
    ),
    size,
  );
}
