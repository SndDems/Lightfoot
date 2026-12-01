import { ImageResponse } from "next/og";
import { SHARE_IMAGE_SIZE, ShareCard } from "@/components/og/ShareCard";

export const alt = "Lightfoot: sustainable stays close to home, with the low-carbon journey included";
export const size = SHARE_IMAGE_SIZE;
export const contentType = "image/png";

export default function Image() {
  return new ImageResponse(
    (
      <ShareCard
        eyebrow="Slow travel, close to home"
        title="Somewhere wonderful. Not somewhere far."
        text="Curated, sustainable stays you can reach by train, coach or bike, booked together with the journey."
      />
    ),
    size,
  );
}
