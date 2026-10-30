import React from "react";
import { Pressable, StyleSheet, View } from "react-native";
// The sheet is a modal outside Screen; its bottom controls must clear the system inset.
// eslint-disable-next-line no-restricted-imports
import { useSafeAreaInsets } from "react-native-safe-area-context"; // ui-audit:allow(safearea-import)
import { Sheet } from "@/src/components/ui/Sheet";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";
import { CARE_AVATAR_IDS, CARE_AVATAR_LABELS, CARE_COLOR_IDS, CARE_COLOR_LABELS, type CareAvatarId, type CareColorId } from "../avatar/careAvatar";
import { CareAvatarIllustration } from "./CareAvatarIllustration";

type Props = { visible: boolean; onClose: () => void; persona: CareAvatarId; color: CareColorId; onPersona: (id: CareAvatarId) => void; onColor: (id: CareColorId) => void };

/** Changes the creation form directly, never the profile API. */
export function CareAvatarPickerSheet({ visible, onClose, persona, color, onPersona, onColor }: Props) {
  const theme = useAppTheme();
  const insets = useSafeAreaInsets();
  const styles = createStyles(theme);
  return (
    <Sheet visible={visible} onClose={onClose}>
      <View style={{ paddingBottom: Math.max(insets.bottom, theme.spacing.xs) }}>
        <View style={styles.grabber} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" />
        <View style={styles.grid} accessibilityRole="radiogroup">
          {CARE_AVATAR_IDS.map((id, index) => (
            <Pressable key={id} onPress={() => onPersona(id)} accessibilityRole="radio"
              accessibilityLabel={CARE_AVATAR_LABELS[id]} accessibilityState={{ checked: persona === id }}
              style={({ pressed }) => [styles.cell, pressed && styles.pressed]}>
              <View style={[styles.portrait, { backgroundColor: theme.colors.avatar[CARE_COLOR_IDS[index % CARE_COLOR_IDS.length]] }, persona === id && styles.selected]}>
                <CareAvatarIllustration persona={id} size={theme.spacing["4xl"]} />
              </View>
            </Pressable>
          ))}
        </View>
        <View style={styles.colors} accessibilityRole="radiogroup">
          {CARE_COLOR_IDS.map((id) => (
            <Pressable key={id} onPress={() => onColor(id)} accessibilityRole="radio" accessibilityLabel={CARE_COLOR_LABELS[id]}
              accessibilityState={{ checked: color === id }} style={styles.swatchTouch}>
              <View style={[styles.swatch, { backgroundColor: theme.colors.avatar[id] }, color === id && styles.selected]} />
            </Pressable>
          ))}
        </View>
      </View>
    </Sheet>
  );
}
function createStyles(theme: AppTheme) {
  return StyleSheet.create({
    grabber: { alignSelf: "center", width: theme.spacing[32], height: theme.spacing.xs, borderRadius: theme.radius.pill, backgroundColor: theme.colors.border.strong, marginBottom: theme.spacing.md },
    grid: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-around", rowGap: theme.spacing.sm },
    cell: { width: "25%", alignItems: "center", justifyContent: "center", minHeight: theme.accessibility.touchTarget },
    portrait: { width: theme.spacing["5xl"], height: theme.spacing["5xl"], borderRadius: theme.radius.pill, alignItems: "center", justifyContent: "center", borderWidth: theme.borders.medium, borderColor: theme.colors.raw.transparent, overflow: "hidden" },
    selected: { borderColor: theme.colors.avatar.ink },
    colors: { flexDirection: "row", justifyContent: "center", marginTop: theme.spacing.md },
    swatchTouch: { width: theme.accessibility.touchTarget, height: theme.accessibility.touchTarget, alignItems: "center", justifyContent: "center" },
    swatch: { width: theme.spacing.xxl, height: theme.spacing.xxl, borderRadius: theme.radius.pill, borderWidth: theme.borders.medium, borderColor: theme.colors.raw.transparent },
    pressed: { opacity: theme.motion.pressed.opacity },
  });
}
