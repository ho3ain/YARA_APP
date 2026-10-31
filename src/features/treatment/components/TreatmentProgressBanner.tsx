import React, { useMemo, useState } from "react";
import { Image, Pressable, StyleSheet, View } from "react-native";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";
import { Collapse } from "@/src/components/motion/Collapse";
import { AppIcon } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import type { AppTheme } from "@/src/theme/types";
import { useAppTheme } from "@/src/theme/useAppTheme";
import { TreatmentProgressCard } from "./TreatmentProgressCard";

type Props = React.ComponentProps<typeof TreatmentProgressCard>;
const doctor = require("../../../../assets/images/treatment-doctor.png");

/** Explicit treatment-banner gradient exception; the original data/actions remain expandable. */
export function TreatmentProgressBanner(props: Props) {
  const theme = useAppTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const [expanded, setExpanded] = useState(false);
  return <View testID="treatment-progress-banner" style={styles.wrap}>
    <Pressable accessibilityRole="button" accessibilityLabel="نمایش جزئیات وضعیت درمان" accessibilityState={{ expanded }}
      onPress={() => setExpanded((value) => !value)} style={({ pressed }) => [styles.pressable, pressed && styles.pressed]}>
      <View style={styles.surface}>
        <Svg style={StyleSheet.absoluteFill} width="100%" height="100%" pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <Defs><LinearGradient id="treatment-banner-gradient" x1="0" y1="0" x2="1" y2="1"><Stop offset="0" stopColor={theme.colors.header.primary.to} /><Stop offset="1" stopColor={theme.colors.header.secondary.from} /></LinearGradient></Defs>
          <Rect width="100%" height="100%" fill="url(#treatment-banner-gradient)" />
        </Svg>
        <View style={styles.copy}>
          <AppText variant="headingSm" weight="bold" align="right" style={styles.title}>وضعیت درمان</AppText>
          <AppText variant="bodySm" align="right" style={styles.subtitle}>نگاهی به روند و پیگیری درمان</AppText>
          <View style={styles.link}><AppText variant="labelMd" weight="semibold" style={styles.title}>مشاهده جزئیات</AppText><AppIcon name={expanded ? "ChevronUp" : "ChevronLeft"} size={theme.icons.sm} color={theme.colors.header.primary.foreground} /></View>
        </View>
      </View>
      <Image source={doctor} style={styles.doctor} resizeMode="contain" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" />
    </Pressable>
    <Collapse expanded={expanded}><View style={styles.details}><TreatmentProgressCard {...props} /></View></Collapse>
  </View>;
}
function createStyles(theme: AppTheme) {
  return StyleSheet.create({
    wrap: { marginTop: theme.spacing.lg },
    pressable: { paddingTop: theme.spacing[64] + theme.spacing[32], overflow: "hidden" },
    surface: { minHeight: theme.spacing[64] * 2, borderRadius: theme.radius.xl, overflow: "hidden", justifyContent: "center" },
    copy: { alignItems: "flex-end", paddingVertical: theme.spacing.lg, paddingRight: theme.spacing.lg, paddingLeft: theme.spacing[64] * 2, gap: theme.spacing.xs },
    title: { color: theme.colors.header.primary.foreground },
    subtitle: { color: theme.colors.header.primary.foreground },
    link: { marginTop: theme.spacing.xs, flexDirection: "row-reverse", alignItems: "center", gap: theme.spacing.xxs },
    doctor: { position: "absolute", left: theme.spacing.xs, bottom: 0, width: theme.spacing[64] * 2, height: theme.spacing[64] * 3.5 },
    details: { marginTop: theme.spacing.md },
    pressed: { opacity: theme.motion.pressed.opacity },
  });
}
