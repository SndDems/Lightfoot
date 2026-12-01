import {
  BatteryCharging,
  Bike,
  Bus,
  Car,
  CarFront,
  Droplets,
  Footprints,
  HandHeart,
  House,
  Recycle,
  Sprout,
  Sun,
  TrainFront,
  Wheat,
  type LucideIcon,
} from "lucide-react";
import type { FeatureCategory, LastMileMode, TransportMode } from "@/lib/types";

const MODE_ICONS: Record<TransportMode | LastMileMode, LucideIcon> = {
  train: TrainFront,
  coach: Bus,
  ev: BatteryCharging,
  bike: Bike,
  car: Car,
  walk: Footprints,
  pickup: CarFront,
  bus: Bus,
};

const FEATURE_ICONS: Record<FeatureCategory, LucideIcon> = {
  energy: Sun,
  water: Droplets,
  food: Wheat,
  waste: Recycle,
  building: House,
  nature: Sprout,
  community: HandHeart,
  mobility: Bike,
};

export function ModeIcon({ mode, className = "size-4" }: { mode: TransportMode | LastMileMode; className?: string }) {
  const Icon = MODE_ICONS[mode] ?? TrainFront;
  return <Icon className={className} aria-hidden />;
}

export function FeatureIcon({ category, className = "size-4" }: { category: FeatureCategory; className?: string }) {
  const Icon = FEATURE_ICONS[category] ?? Sprout;
  return <Icon className={className} aria-hidden />;
}
