import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";
import { colors } from "../theme";

/** Full-screen loading or error state, with a retry button for errors. */
export function StateView({ error, onRetry }: { error?: Error | null; onRetry?: () => void }) {
  return (
    <View style={styles.center}>
      {error ? (
        <>
          <Text style={styles.message}>{error.message}</Text>
          {onRetry ? (
            <Pressable onPress={onRetry} accessibilityRole="button" style={styles.button}>
              <Text style={styles.buttonText}>Try again</Text>
            </Pressable>
          ) : null}
        </>
      ) : (
        <ActivityIndicator color={colors.forest} size="large" />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: "center", justifyContent: "center", padding: 32, gap: 16, backgroundColor: colors.cream },
  message: { fontSize: 15, color: colors.inkSoft, textAlign: "center" },
  button: { paddingHorizontal: 18, paddingVertical: 10, borderRadius: 999, backgroundColor: colors.forest },
  buttonText: { color: colors.cream, fontWeight: "700" },
});
