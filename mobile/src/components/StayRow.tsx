import { Pressable, StyleSheet, Text, View } from "react-native";
import type { StayListItem } from "../api/types";
import { formatDuration, formatEuro, formatKg } from "../lib/format";
import { colors, fallbackLandscape, landscapeColors } from "../theme";
import { EcoBadge } from "./EcoBadge";
import { ModeIcon } from "./ModeIcon";

export function StayRow({ stay, onPress }: { stay: StayListItem; onPress: () => void }) {
  const band = landscapeColors[stay.landscape] ?? fallbackLandscape;
  const { journey } = stay;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${stay.name}, ${stay.area}`}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
    >
      <View style={[styles.band, { backgroundColor: band.background }]}>
        <Text style={[styles.type, { color: band.text }]}>{stay.stay_type_label}</Text>
        <EcoBadge score={stay.eco_score} />
      </View>
      <View style={styles.body}>
        <Text style={styles.place}>
          {stay.area} · {stay.region}
        </Text>
        <Text style={styles.name}>{stay.name}</Text>
        <Text style={styles.tagline} numberOfLines={2}>
          {stay.tagline}
        </Text>
        <View style={styles.footer}>
          {journey ? (
            <View style={styles.journey}>
              <View style={styles.modeIcon}>
                <ModeIcon mode={journey.mode} color={colors.forest} />
              </View>
              <View>
                <Text style={styles.journeyTime}>
                  {formatDuration(journey.duration_minutes)} by {journey.label.toLowerCase()}
                </Text>
                <Text style={styles.journeyCarbon}>{formatKg(journey.co2e_kg_per_person)} CO₂e each way</Text>
              </View>
            </View>
          ) : (
            <View />
          )}
          <View style={styles.price}>
            <Text style={styles.priceValue}>{formatEuro(stay.price_per_night)}</Text>
            <Text style={styles.priceUnit}>per night</Text>
          </View>
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    marginHorizontal: 16,
    marginBottom: 14,
    borderRadius: 20,
    overflow: "hidden",
    backgroundColor: colors.paper,
    borderWidth: 1,
    borderColor: colors.sand,
  },
  pressed: { opacity: 0.85 },
  band: {
    height: 64,
    paddingHorizontal: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  type: { fontSize: 13, fontWeight: "700", letterSpacing: 0.4 },
  body: { padding: 14, gap: 4 },
  place: { fontSize: 12, color: colors.inkSoft },
  name: { fontSize: 19, fontWeight: "700", color: colors.ink },
  tagline: { fontSize: 14, color: colors.inkSoft, lineHeight: 20 },
  footer: {
    marginTop: 10,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: colors.sand,
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-between",
    gap: 12,
  },
  journey: { flexDirection: "row", alignItems: "center", gap: 8, flexShrink: 1 },
  modeIcon: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.mint,
  },
  journeyTime: { fontSize: 14, fontWeight: "600", color: colors.ink },
  journeyCarbon: { fontSize: 12, color: colors.inkSoft },
  price: { alignItems: "flex-end" },
  priceValue: { fontSize: 18, fontWeight: "700", color: colors.ink },
  priceUnit: { fontSize: 11, color: colors.inkSoft },
});
