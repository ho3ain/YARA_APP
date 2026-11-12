import { AppText } from "@/src/components/ui/AppText";
import { Button } from "@/src/components/ui/Button";
import { Sheet } from "@/src/components/ui/Sheet";
import { Avatar } from "@/src/components/avatar/Avatar";
import React, { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { haptics } from "@/src/lib/haptics";
import { avatarForSeed, nextAvatarSeed } from "@/src/lib/avatar/avatar.presets";
import {
  AVATAR_COLOR_IDS,
  AVATAR_COLOR_LABELS,
  avatarColorOptions,
} from "@/src/lib/avatar/avatar.constants";
import { AVATAR_ICON_LABELS, type AvatarIconName, type AvatarValue } from "@/src/lib/avatar/avatar.types";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";

/**
 * AvatarPickerSheet — the ONE avatar picker (P6 §16/§19/§20/§42/§43).
 *
 * Opens on the canonical Sheet with the current avatar; edits live in LOCAL
 * DRAFT state (server state is never touched until «تأیید»), so closing the
 * sheet discards the draft by construction. «تصویر دیگری» shuffles a
 * deterministic preview seed; nothing is persisted from it. The confirm
 * button rides the P1 Button contract (loading keeps dimensions, blocks
 * duplicate submits, recovers after failure).
 *
 * Two integration shapes, one component:
 *  - Profile: `onConfirm` runs the mutation; `confirming` mirrors isPending.
 *  - Care-recipient form: `onConfirm` applies the pick to the form draft.
 *
 * Accessibility: every cell announces its Persian option name + selected
 * state; selection is never color-only (ring + `accessibilityState.selected`).
 */
type AvatarPickerSheetProps = {
  visible: boolean;
  /** The currently persisted (or form-drafted) avatar — the sheet opens on it. */
  value: AvatarValue | null;
  onConfirm: (value: AvatarValue) => void;
  onClose: () => void;
  /** Mirrors the caller's mutation pending state (Profile save flow). */
  confirming?: boolean;
  /** Long name for the default preview label. */
  fallbackName?: string;
};

export function AvatarPickerSheet({
  visible,
  value,
  onConfirm,
  onClose,
  confirming = false,
  fallbackName,
}: AvatarPickerSheetProps) {
  const theme = useAppTheme();
  const styles = createStyles(theme);

  // Draft resets to the persisted value each time the sheet opens — closing
  // without confirming can never leak a selection (§43).
  const [draft, setDraft] = useState<AvatarValue | null>(value);
  const [shuffleSeed, setShuffleSeed] = useState("yara");
  const [source, setSource] = useState<{ visible: boolean; value: AvatarValue | null }>({ visible: false, value: null });
  if (source.visible !== visible || source.value !== value) {
    setSource({ visible, value });
    if (visible) {
      setDraft(value);
      setShuffleSeed(`open-${value?.icon ?? "none"}-${value?.color ?? "none"}`);
    }
  }

  const colorOptions = avatarColorOptions(theme);
  const hasColor = draft?.color != null;
  const previewValue: AvatarValue = draft ?? avatarForSeed(shuffleSeed, theme);

  const selectColor = (color: string) => {
    haptics.selection();
    setDraft((prev) => ({
      color,
      icon: prev?.icon ?? null,
    }));
  };

  const selectIcon = (icon: AvatarIconName) => {
    haptics.selection();
    setDraft((prev) => ({
      color: prev?.color ?? colorOptions.brand,
      icon,
    }));
  };

  const shuffle = () => {
    haptics.selection();
    const seed = nextAvatarSeed(shuffleSeed);
    setShuffleSeed(seed);
    setDraft(avatarForSeed(seed, theme));
  };

  const confirm = () => {
    if (!draft || confirming) return; // duplicate-submit guard (§42)
    onConfirm(draft);
  };

  return (
    <Sheet visible={visible} onClose={onClose} title="انتخاب آواتار">
      <View style={styles.content}>
        <AppText variant="captionMd" color="tertiary" align="center" style={styles.hint}>
          این تصویر نمایندهٔ شما در یارا است.
        </AppText>

        <View style={styles.preview}>
          <Avatar
            value={previewValue}
            size="xl"
            fallbackName={fallbackName}
            label={`آواتار انتخاب‌شده${previewValue.icon ? `: ${AVATAR_ICON_LABELS[previewValue.icon]}` : ""}`}
          />
        </View>

        <AppText variant="labelMd" style={styles.sectionLabel}>
          رنگ
        </AppText>
        <View style={styles.colorRow}>
          {AVATAR_COLOR_IDS.map((colorId) => {
            const hex = colorOptions[colorId];
            const isSelected = draft?.color === hex;
            return (
              <Pressable
                key={colorId}
                onPress={() => selectColor(hex)}
                accessibilityRole="button"
                accessibilityLabel={AVATAR_COLOR_LABELS[colorId]}
                accessibilityState={{ selected: isSelected }}
                hitSlop={6}
                style={[
                  styles.colorCell,
                  { backgroundColor: hex },
                  isSelected ? styles.cellSelected : null,
                ]}
                testID={`avatar-color-${colorId}`}
              >
                {isSelected ? (
                  <AppIconSelected />
                ) : null}
              </Pressable>
            );
          })}
        </View>

        <AppText variant="labelMd" style={styles.sectionLabel}>
          نماد
        </AppText>
        <View style={styles.iconGrid}>
          {(Object.keys(AVATAR_ICON_LABELS) as AvatarIconName[]).map((iconName) => {
            const isSelected = draft?.icon === iconName;
            return (
              <Pressable
                key={iconName}
                onPress={() => selectIcon(iconName)}
                accessibilityRole="button"
                accessibilityLabel={AVATAR_ICON_LABELS[iconName]}
                accessibilityState={{ selected: isSelected }}
                hitSlop={6}
                style={[
                  styles.iconCell,
                  isSelected ? styles.cellSelected : null,
                ]}
                testID={`avatar-icon-${iconName}`}
              >
                <Avatar value={{ color: draft?.color ?? null, icon: iconName }} size="sm" />
                <AppText variant="captionSm" color={isSelected ? "primary" : "tertiary"} numberOfLines={1}>
                  {AVATAR_ICON_LABELS[iconName]}
                </AppText>
              </Pressable>
            );
          })}
        </View>

        <Button
          title="تصویر دیگری"
          variant="ghost"
          onPress={shuffle}
          disabled={confirming}
          fullWidth
        />

        <View style={styles.actions}>
          <Button title="انصراف" variant="outline" onPress={onClose} disabled={confirming} />
          <Button
            title={confirming ? "در حال ذخیره…" : "تأیید"}
            onPress={confirm}
            disabled={!draft}
            loading={confirming}
          />
        </View>
      </View>
    </Sheet>
  );
}

/** The check glyph on a selected cell — selection is also text/label-announced. */
function AppIconSelected() {
  return (
    <View style={{ alignItems: "center", justifyContent: "center" }}>
      <AppText variant="labelMd" color="inverse">
        ✓
      </AppText>
    </View>
  );
}

const createStyles = (theme: AppTheme) =>
  StyleSheet.create({
    content: {
      gap: theme.spacing[12],
    },
    hint: {
      marginBottom: theme.spacing[4],
    },
    preview: {
      alignItems: "center",
      paddingVertical: theme.spacing[8],
    },
    sectionLabel: {
      marginTop: theme.spacing[8],
    },
    colorRow: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: theme.spacing[12],
    },
    colorCell: {
      width: theme.accessibility.touchTarget,
      height: theme.accessibility.touchTarget,
      borderRadius: theme.radius.pill,
      borderWidth: 2,
      borderColor: "transparent",
      alignItems: "center",
      justifyContent: "center",
    },
    iconGrid: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: theme.spacing[8],
    },
    iconCell: {
      width: 72,
      minHeight: theme.accessibility.touchTarget,
      borderRadius: theme.radius.md,
      borderWidth: 2,
      borderColor: "transparent",
      alignItems: "center",
      justifyContent: "center",
      gap: theme.spacing[4],
      paddingVertical: theme.spacing[8],
      backgroundColor: theme.colors.background.secondary,
    },
    cellSelected: {
      borderColor: theme.colors.action.primary,
    },
    actions: {
      flexDirection: "row",
      gap: theme.spacing[12],
      marginTop: theme.spacing[8],
      justifyContent: "space-between",
    },
  });
