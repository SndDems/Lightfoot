import { StyleSheet, Text, View } from "react-native";
import type { JourneyOption } from "../api/types";
import { formatDuration, formatEuro, formatKg } from "../lib/format";
import { colors } from "../theme";
import { ModeIcon } from "./ModeIcon";

/** Every way to get there, with each return trip's footprint drawn against the worst. */
export function JourneyList({ journeys, recommended }: { journeys: JourneyOption[]; recommended: string | null }) {
  const worst = Math.max(...journeys.map((journey) => journey.co2e_kg_trip), 1);
  return (
    <View style={styles.list}>
      {journeys.map((journey) => {
        const isRecommended = journey.mode === recommended;
        const share = Math.max(2, (journey.co2e_kg_trip / worst) * 100);
        return (
          <View key={journey.mode} style={[styles.item, isRecommended && styles.recommended]} testID={`journey-${journey.mode}`}>
            <View style={styles.header}>
              <ModeIcon mode={journey.mode} color={journey.ticketed ? colors.forest : colors.inkSoft} size={20} />
              <Text style={styles.label}>{journey.label}</Text>
              {isRecommended ? <Text style={styles.tag}>Recommended</Text> : null}
              <Text style={styles.time}>{formatDuration(journey.duration_minutes)}</Text>
            </View>
            <Text style={styles.summary}>{journey.summary}</Text>
            <View style={styles.footprint}>
              <View style={styles.track}>
                <View
                  style={[
                    styles.bar,
                    { width: `${share}%`, backgroundColor: journey.ticketed ? colors.moss : colors.clay },
                  ]}
                />
              </View>
              <Text style={styles.kg}>{formatKg(journey.co2e_kg_trip)} CO₂e</Text>
            </View>
            <Text style={styles.price}>
              {journey.ticketed ? `${formatEuro(journey.price_trip)} return, booked with the stay` : "For comparison: not booked"}
            </Text>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: 10 },
  item: { padding: 14, borderRadius: 16, borderWidth: 1, borderColor: colors.sand, backgroundColor: colors.paper, gap: 6 },
  recommended: { borderColor: colors.moss, backgroundColor: "#eef4ea" },
  header: { flexDirection: "row", alignItems: "center", gap: 8 },
  label: { fontSize: 15, fontWeight: "700", color: colors.ink, flexShrink: 1 },
  tag: {
    fontSize: 10,
    fontWeight: "700",
    textTransform: "uppercase",
    color: colors.cream,
    backgroundColor: colors.forest,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 999,
    overflow: "hidden",
  },
  time: { marginLeft: "auto", fontSize: 15, fontWeight: "600", color: colors.ink },
  summary: { fontSize: 13, color: colors.inkSoft, lineHeight: 18 },
  footprint: { flexDirection: "row", alignItems: "center", gap: 10 },
  track: { flex: 1, height: 8, borderRadius: 4, backgroundColor: colors.sand, overflow: "hidden" },
  bar: { height: "100%", borderRadius: 4 },
  kg: { width: 92, textAlign: "right", fontSize: 12, fontWeight: "600", color: colors.ink },
  price: { fontSize: 12, color: colors.inkSoft },
});
