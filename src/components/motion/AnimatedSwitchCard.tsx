import React, { useEffect } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import Animated, { interpolateColor, useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import { AppText } from "@/src/components/ui/AppText";
import { useMotion } from "@/src/lib/motion/accessibility";
import { easingFor } from "@/src/lib/motion/easing";
import { useAppTheme } from "@/src/theme/useAppTheme";
import { AnimatedSwitch } from "./AnimatedSwitch";
import { Collapse } from "./Collapse";

/** One animated surface owns both the switch header and its measured body. */
export function AnimatedSwitchCard({ title, subtitle, selected, onChange, children }: { title: string; subtitle: string; selected: boolean; onChange: (value: boolean) => void; children: React.ReactNode }) {
  const theme = useAppTheme();
  const motion = useMotion();
  const progress = useSharedValue(selected ? 1 : 0);
  const duration = motion.duration("normal");
  useEffect(() => { progress.value = withTiming(selected ? 1 : 0, { duration, easing: easingFor("standard") }); }, [selected, duration, progress]);
  const bg = theme.colors.background.surface;
  const active = theme.colors.action.primarySoft;
  const border = theme.colors.border.primary;
  const accent = theme.colors.action.primary;
  const surface = useAnimatedStyle(() => ({ backgroundColor: interpolateColor(progress.value, [0, 1], [bg, active]), borderColor: interpolateColor(progress.value, [0, 1], [border, accent]) }));
  const styles = StyleSheet.create({
    card: { borderRadius: theme.radius.lg, borderWidth: theme.borders.thin, overflow: "hidden" },
    header: { flexDirection: "row-reverse", alignItems: "center", gap: theme.spacing.sm, paddingHorizontal: theme.spacing.md, paddingVertical: theme.spacing.sm },
    text: { flex: 1, gap: theme.spacing.xxs, minHeight: theme.accessibility.touchTarget, justifyContent: "center" },
    title: { textAlign: "right" }, subtitle: { textAlign: "right" },
    separator: { height: StyleSheet.hairlineWidth, backgroundColor: theme.colors.border.secondary, marginHorizontal: theme.spacing.md },
    body: { paddingHorizontal: theme.spacing.md, paddingVertical: theme.spacing.md, gap: theme.spacing.sm },
  });
  return <Animated.View style={[styles.card, surface]}>
    <View style={styles.header}>
      <Pressable onPress={() => onChange(!selected)} accessibilityRole="button" accessibilityLabel={`${title}؛ ${selected ? "فعال" : "غیرفعال"}`} style={styles.text}>
        <AppText variant="bodyMd" weight="semibold" style={styles.title}>{title}</AppText>
        <AppText variant="captionMd" color="secondary" style={styles.subtitle}>{subtitle}</AppText>
      </Pressable>
      <AnimatedSwitch label={title} value={selected} onValueChange={onChange} />
    </View>
    <Collapse expanded={selected}><View><View style={styles.separator} /><View style={styles.body}>{children}</View></View></Collapse>
  </Animated.View>;
}
