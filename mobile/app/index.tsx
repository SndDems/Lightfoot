import { useRouter } from "expo-router";
import { useState } from "react";
import { ActivityIndicator, FlatList, RefreshControl, StyleSheet, Text, View } from "react-native";
import { useOrigins, useStays } from "../src/api/hooks";
import type { Sort } from "../src/api/types";
import { Chips } from "../src/components/Chips";
import { StateView } from "../src/components/StateView";
import { StayRow } from "../src/components/StayRow";
import { DEFAULT_ORIGIN } from "../src/config";
import { colors } from "../src/theme";

const SORTS: { value: Sort; label: string }[] = [
  { value: "time", label: "Quickest" },
  { value: "carbon", label: "Lowest carbon" },
  { value: "eco", label: "Eco score" },
  { value: "price", label: "Price" },
];

export default function SearchScreen() {
  const router = useRouter();
  const [origin, setOrigin] = useState(DEFAULT_ORIGIN);
  const [sort, setSort] = useState<Sort>("time");
  const origins = useOrigins();
  const stays = useStays(origin, sort);

  const items = stays.data?.pages.flatMap((page) => page.results) ?? [];
  const count = stays.data?.pages[0]?.count;
  const originName = origins.data?.find((o) => o.slug === origin)?.name ?? "";

  return (
    <FlatList
      testID="stay-list"
      style={styles.screen}
      data={items}
      keyExtractor={(stay) => stay.slug}
      renderItem={({ item }) => (
        <StayRow
          stay={item}
          onPress={() => router.push({ pathname: "/stays/[slug]", params: { slug: item.slug, origin } })}
        />
      )}
      ListHeaderComponent={
        <View style={styles.header}>
          <Text style={styles.eyebrow}>Slow travel, close to home</Text>
          <Text style={styles.title}>Somewhere wonderful.</Text>
          <Text style={[styles.title, styles.accent]}>Not somewhere far.</Text>

          <Text style={styles.label}>Leaving from</Text>
          <Chips
            label="Departure city"
            options={(origins.data ?? []).map((o) => ({ value: o.slug, label: o.name }))}
            value={origin}
            onChange={setOrigin}
          />
          <Text style={styles.label}>Sort by</Text>
          <Chips label="Sort order" options={SORTS} value={sort} onChange={setSort} />

          {count !== undefined ? (
            <Text style={styles.count}>
              {count} {count === 1 ? "stay" : "stays"} within reach of {originName}
            </Text>
          ) : null}
        </View>
      }
      ListEmptyComponent={
        stays.isPending ? (
          <ActivityIndicator style={styles.spinner} color={colors.forest} />
        ) : stays.error ? (
          <StateView error={stays.error} onRetry={() => stays.refetch()} />
        ) : (
          <Text style={styles.empty}>No stays match yet. Try another city.</Text>
        )
      }
      ListFooterComponent={
        stays.isFetchingNextPage ? <ActivityIndicator style={styles.spinner} color={colors.forest} /> : undefined
      }
      onEndReached={() => {
        if (stays.hasNextPage && !stays.isFetchingNextPage) stays.fetchNextPage();
      }}
      onEndReachedThreshold={0.5}
      refreshControl={
        <RefreshControl
          refreshing={stays.isRefetching && !stays.isFetchingNextPage}
          onRefresh={() => void stays.refetch()}
          tintColor={colors.forest}
        />
      }
    />
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.cream },
  header: { paddingTop: 20, paddingBottom: 8 },
  eyebrow: {
    marginHorizontal: 16,
    fontSize: 12,
    fontWeight: "700",
    letterSpacing: 1.4,
    textTransform: "uppercase",
    color: colors.clay,
  },
  title: { marginHorizontal: 16, fontSize: 30, fontWeight: "700", color: colors.forestDeep },
  accent: { color: colors.clay, fontStyle: "italic" },
  label: { marginHorizontal: 16, marginTop: 18, marginBottom: 8, fontSize: 13, fontWeight: "600", color: colors.inkSoft },
  count: { marginHorizontal: 16, marginTop: 20, marginBottom: 6, fontSize: 15, fontWeight: "600", color: colors.ink },
  spinner: { marginVertical: 24 },
  empty: { margin: 32, textAlign: "center", color: colors.inkSoft },
});
