import { useRef } from "react";
import { Pressable, ScrollView, type ScrollViewInstance, StyleSheet, Text } from "react-native";
import { colors } from "../theme";

/** A horizontally scrolling single choice, e.g. the departure city or the sort order. */
export function Chips<T extends string>({
  options,
  value,
  onChange,
  label,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  label: string;
}) {
  const scroller = useRef<ScrollViewInstance>(null);
  const scrolled = useRef(false);

  return (
    <ScrollView
      ref={scroller}
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.row}
      accessibilityLabel={label}
    >
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <Pressable
            key={option.value}
            onPress={() => onChange(option.value)}
            onLayout={(event) => {
              // Bring the initial choice into view once, e.g. Paris in an alphabetical list of cities.
              if (selected && !scrolled.current) {
                scrolled.current = true;
                scroller.current?.scrollTo({ x: Math.max(0, event.nativeEvent.layout.x - 16), animated: false });
              }
            }}
            accessibilityRole="radio"
            accessibilityState={{ selected }}
            style={[styles.chip, selected && styles.selected]}
          >
            <Text style={[styles.text, selected && styles.selectedText]}>{option.label}</Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  row: { paddingHorizontal: 16, gap: 8 },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: colors.paper,
    borderWidth: 1,
    borderColor: colors.sandDeep,
  },
  selected: { backgroundColor: colors.forest, borderColor: colors.forest },
  text: { fontSize: 14, fontWeight: "600", color: colors.inkSoft },
  selectedText: { color: colors.cream },
});
