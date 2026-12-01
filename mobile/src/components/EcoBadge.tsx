import Ionicons from "@expo/vector-icons/Ionicons";
import { StyleSheet, Text, View } from "react-native";
import { colors } from "../theme";

export function EcoBadge({ score }: { score: number }) {
  return (
    <View style={styles.badge} accessible accessibilityLabel={`Eco score ${score} out of 100`}>
      <Ionicons name="leaf" size={12} color={colors.forest} />
      <Text style={styles.text}>{score}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: colors.mint,
  },
  text: { fontSize: 12, fontWeight: "700", color: colors.forest },
});
