import { Stack, useLocalSearchParams } from "expo-router";
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useStay } from "../../src/api/hooks";
import { EcoBadge } from "../../src/components/EcoBadge";
import { JourneyList } from "../../src/components/JourneyList";
import { StateView } from "../../src/components/StateView";
import { DEFAULT_ORIGIN, WEB_URL } from "../../src/config";
import { formatEuro, formatKg } from "../../src/lib/format";
import { colors, fallbackLandscape, landscapeColors } from "../../src/theme";

export default function StayScreen() {
  const { slug, origin = DEFAULT_ORIGIN } = useLocalSearchParams<{ slug: string; origin?: string }>();
  const { data: stay, error, isPending, refetch } = useStay(slug, origin);
  const insets = useSafeAreaInsets();

  if (isPending) return <StateView />;
  if (error) return <StateView error={error} onRetry={() => refetch()} />;
  if (!stay) return <StateView error={new Error("This stay isn't available any more.")} />;

  const band = landscapeColors[stay.landscape] ?? fallbackLandscape;
  // Booking, accounts and payment live on the website; the app hands over with the same search.
  const bookingUrl = `${WEB_URL}/stays/${stay.slug}?from=${encodeURIComponent(origin)}`;

  return (
    <View style={styles.screen}>
      <Stack.Screen options={{ title: stay.name }} />
      <ScrollView contentContainerStyle={{ paddingBottom: 110 + insets.bottom }}>
        <View style={[styles.hero, { backgroundColor: band.background }]}>
          <Text style={[styles.heroType, { color: band.text }]}>{stay.stay_type_label}</Text>
          <EcoBadge score={stay.eco_score} />
        </View>

        <View style={styles.content}>
          <Text style={styles.place}>
            {stay.area} · {stay.region}
          </Text>
          <Text style={styles.name}>{stay.name}</Text>
          <Text style={styles.tagline}>{stay.tagline}</Text>
          <Text style={styles.facts}>
            Sleeps {stay.max_guests} · {stay.bedrooms} {stay.bedrooms === 1 ? "bedroom" : "bedrooms"} · about{" "}
            {formatKg(stay.carbon_per_night_kg)} CO₂e a night
          </Text>

          <Text style={styles.heading}>Getting there from {stay.origin?.name ?? "home"}</Text>
          <Text style={styles.note}>
            Nearest station: {stay.station_name}, then {stay.last_mile_label.toLowerCase()}
            {stay.last_mile_km > 0 ? ` (${stay.last_mile_km} km)` : ""}.
          </Text>
          <JourneyList journeys={stay.journeys} recommended={stay.recommended_mode} />

          <Text style={styles.heading}>About the stay</Text>
          {stay.description.split(/\n{2,}/).map((paragraph) => (
            <Text key={paragraph.slice(0, 32)} style={styles.paragraph}>
              {paragraph}
            </Text>
          ))}
          {stay.host_note ? (
            <View style={styles.hostNote}>
              <Text style={styles.hostQuote}>“{stay.host_note}”</Text>
              <Text style={styles.hostName}>{stay.host_name}, your host</Text>
            </View>
          ) : null}

          <Text style={styles.heading}>Why it made the cut</Text>
          {stay.features.map((feature) => (
            <View key={feature.slug} style={styles.feature}>
              <Text style={styles.featureName}>{feature.name}</Text>
              <Text style={styles.featureText}>{feature.description}</Text>
            </View>
          ))}
        </View>
      </ScrollView>

      <View style={[styles.bookBar, { paddingBottom: 12 + insets.bottom }]}>
        <View>
          <Text style={styles.price}>{formatEuro(stay.price_per_night)}</Text>
          <Text style={styles.priceUnit}>a night, plus the journey</Text>
        </View>
        <Pressable onPress={() => Linking.openURL(bookingUrl)} accessibilityRole="link" style={styles.bookButton}>
          <Text style={styles.bookText}>Book on the web</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.cream },
  hero: { height: 150, padding: 16, flexDirection: "row", alignItems: "flex-end", justifyContent: "space-between" },
  heroType: { fontSize: 14, fontWeight: "700", letterSpacing: 0.6 },
  content: { padding: 16, gap: 6 },
  place: { fontSize: 13, color: colors.inkSoft },
  name: { fontSize: 28, fontWeight: "700", color: colors.forestDeep },
  tagline: { fontSize: 16, color: colors.inkSoft, lineHeight: 22 },
  facts: { marginTop: 4, fontSize: 13, color: colors.ink },
  heading: { marginTop: 22, marginBottom: 4, fontSize: 20, fontWeight: "700", color: colors.ink },
  note: { marginBottom: 8, fontSize: 13, color: colors.inkSoft },
  paragraph: { fontSize: 15, lineHeight: 22, color: colors.inkSoft, marginBottom: 8 },
  hostNote: { marginTop: 4, padding: 14, borderRadius: 16, backgroundColor: colors.paper, borderWidth: 1, borderColor: colors.sand },
  hostQuote: { fontSize: 15, fontStyle: "italic", color: colors.ink, lineHeight: 22 },
  hostName: { marginTop: 8, fontSize: 13, fontWeight: "600", color: colors.inkSoft },
  feature: { paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: colors.sand },
  featureName: { fontSize: 15, fontWeight: "600", color: colors.ink },
  featureText: { fontSize: 13, color: colors.inkSoft, lineHeight: 18 },
  bookBar: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    paddingTop: 12,
    paddingHorizontal: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: colors.paper,
    borderTopWidth: 1,
    borderTopColor: colors.sand,
  },
  price: { fontSize: 20, fontWeight: "700", color: colors.ink },
  priceUnit: { fontSize: 12, color: colors.inkSoft },
  bookButton: { paddingHorizontal: 20, paddingVertical: 12, borderRadius: 999, backgroundColor: colors.clay },
  bookText: { color: colors.cream, fontWeight: "700", fontSize: 15 },
});
