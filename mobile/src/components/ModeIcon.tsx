import Ionicons from "@expo/vector-icons/Ionicons";
import type { ComponentProps } from "react";

type IconName = ComponentProps<typeof Ionicons>["name"];

const ICONS: Record<string, IconName> = {
  train: "train-outline",
  coach: "bus-outline",
  ev: "flash-outline",
  bike: "bicycle-outline",
  car: "car-outline",
};

export function ModeIcon({ mode, size = 18, color }: { mode: string; size?: number; color: string }) {
  return <Ionicons name={ICONS[mode] ?? "navigate-outline"} size={size} color={color} />;
}
