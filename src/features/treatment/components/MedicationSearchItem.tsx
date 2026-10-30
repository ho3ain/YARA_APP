import React, { useMemo } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { AppIcon } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import type { CatalogMedication } from "@/src/lib/api/endpoints/medication";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";
import { presentMedicationForm } from "../utils/medicationCatalogPresentation";

type Props = { item: CatalogMedication; searchQuery: string; onPress: (item: CatalogMedication) => void; alternate?: boolean };

/** Identity details are taken verbatim from the catalogue, never inferred. */
export const MedicationSearchItem = React.memo(function MedicationSearchItem({ item, onPress, alternate = false }: Props) {
  const theme = useAppTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);
  const form = presentMedicationForm(item.dosage_form);
  const details = [item.name, form.label, item.strength?.trim()].filter(Boolean).join(" · ");
  const generic = item.generic_name?.trim();
  const english = generic && /[A-Za-z]/.test(generic) && generic.toLocaleLowerCase() !== item.name.trim().toLocaleLowerCase() ? generic : null;
  return (
    <Pressable onPress={() => onPress(item)} accessibilityRole="button"
      accessibilityLabel={[details, english].filter(Boolean).join("، ")}
      style={({ pressed }) => [styles.row, alternate && styles.alternate, pressed && styles.pressed]}>
      <AppIcon name="ChevronRight" size={theme.icons.sm} color={theme.colors.text.tertiary} />
      <View style={styles.texts}>
        <AppText variant="bodyMd" weight="medium" align="right">{details}</AppText>
        {english ? <AppText variant="captionMd" color="tertiary" align="right" family="english">{english}</AppText> : null}
      </View>
      <AppIcon name={form.icon} size={theme.icons.md} color={theme.colors.action.primary} />
    </Pressable>
  );
});
function makeStyles(theme: AppTheme) {
  return StyleSheet.create({
    row: { flexDirection: "row-reverse", alignItems: "center", minHeight: theme.accessibility.touchTarget,
      paddingHorizontal: theme.spacing.md, paddingVertical: theme.spacing.sm, gap: theme.spacing.md,
      marginBottom: theme.spacing.xs, borderRadius: theme.radius.md, borderWidth: theme.borders.thin,
      borderColor: theme.colors.border.secondary, backgroundColor: theme.colors.background.surface },
    alternate: { backgroundColor: theme.colors.background.tinted },
    pressed: { opacity: theme.motion.pressed.opacity },
    texts: { flex: 1, minWidth: 0, gap: theme.spacing.xxs },
  });
}
